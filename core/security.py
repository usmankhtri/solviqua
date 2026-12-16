"""Centralized Security Layer for Solviqua (`core/security.py`).

Every studio, upload handler, outbound fetcher, XML/HTML parser, regular
expression evaluator, and archive extractor routes untrusted input through
these six mandatory guardrails:
  1. SSRF & DNS-rebinding defense (single DNS resolve, private/metadata IP
     block, pinned-IP HostHeaderSSLAdapter, manual redirect hop validation).
  2. ReDoS protection (timeout-bounded `regex` with static complexity fallback).
  3. XXE & XML-bomb defense (`defusedxml` + hardened `lxml` parser + fail-closed
     DOCTYPE/ENTITY rejection).
  4. HTML/Markdown sanitization (`nh3` with strict allowlist fallback).
  5. Magic-byte upload validation (`filetype` with binary header inspection).
  6. Zip-Slip & Zip-Bomb archive guards (traversal, symlink, and ratio caps).
"""

from __future__ import annotations

import ipaddress
import os
import re
import socket
import zipfile
from html import escape as html_escape
from html.parser import HTMLParser
from io import BytesIO
from pathlib import Path
from typing import Any, Iterable
from urllib.parse import urljoin, urlparse
import xml.etree.ElementTree as std_ET

try:  # Optional in minimal local sandbox; installed in Vercel/Cloud Run
    import regex as _regex_mod  # type: ignore
except ImportError:  # pragma: no cover - fallback active in minimal sandbox
    _regex_mod = None

try:
    import defusedxml.ElementTree as _defused_ET  # type: ignore
except ImportError:  # pragma: no cover
    _defused_ET = None

try:
    from lxml import etree as _lxml_etree  # type: ignore
except ImportError:  # pragma: no cover
    _lxml_etree = None

try:
    import nh3 as _nh3  # type: ignore
except ImportError:  # pragma: no cover
    _nh3 = None

try:
    import filetype as _filetype  # type: ignore
except ImportError:  # pragma: no cover
    _filetype = None

try:
    import requests as _requests  # type: ignore
    from requests.adapters import HTTPAdapter as _HTTPAdapter  # type: ignore
except ImportError:  # pragma: no cover
    _requests = None
    _HTTPAdapter = object  # type: ignore


class SecurityError(ValueError):
    """Raised whenever untrusted input violates a platform security boundary."""


# ---------------------------------------------------------------------------
# 1. SSRF & DNS-Rebinding Defense
# ---------------------------------------------------------------------------

_BLOCKED_NETWORKS = (
    ipaddress.ip_network("0.0.0.0/8"),
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("100.64.0.0/10"),      # CGNAT / Tailscale / cloud internal
    ipaddress.ip_network("127.0.0.0/8"),        # Loopback
    ipaddress.ip_network("169.254.0.0/16"),     # Link-local & cloud metadata (AWS/GCP/Azure)
    ipaddress.ip_network("172.16.0.0/12"),      # Private RFC1918
    ipaddress.ip_network("192.0.0.0/24"),
    ipaddress.ip_network("192.168.0.0/16"),     # Private RFC1918
    ipaddress.ip_network("198.18.0.0/15"),      # Benchmark / internal
    ipaddress.ip_network("224.0.0.0/4"),        # Multicast
    ipaddress.ip_network("240.0.0.0/4"),        # Reserved
    ipaddress.ip_network("::/128"),             # Unspecified
    ipaddress.ip_network("::1/128"),            # Loopback
    ipaddress.ip_network("fc00::/7"),           # Unique local IPv6
    ipaddress.ip_network("fe80::/10"),          # Link-local IPv6
    ipaddress.ip_network("ff00::/8"),           # Multicast IPv6
    ipaddress.ip_network("fd00:ec2::/32"),      # AWS IMDSv2 IPv6
)

_BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "metadata.google.internal",
    "metadata.goog",
    "metadata",
    "instance-data",
}

_BLOCKED_SUFFIXES = (
    ".local",
    ".internal",
    ".localhost",
    ".localdomain",
    ".home.arpa",
)


def is_blocked_ip(ip_str: str) -> bool:
    """Return True if an IP address is private, loopback, link-local, or metadata."""
    try:
        addr = ipaddress.ip_address(ip_str.strip())
    except ValueError:
        return True

    # Unwrap IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1 or ::ffff:169.254.169.254)
    if isinstance(addr, ipaddress.IPv6Address) and addr.ipv4_mapped is not None:
        addr = addr.ipv4_mapped

    if (
        addr.is_private
        or addr.is_loopback
        or addr.is_link_local
        or addr.is_multicast
        or addr.is_reserved
        or addr.is_unspecified
    ):
        return True

    return any(addr in net for net in _BLOCKED_NETWORKS)


def validate_public_url(url: str) -> tuple[str, str, int]:
    """Validate URL scheme, credentials, and host syntax; return (scheme, host, port)."""
    if not isinstance(url, str) or not url.strip():
        raise SecurityError("URL must be a non-empty string.")
    parsed = urlparse(url.strip())
    scheme = (parsed.scheme or "").lower()
    if scheme not in {"http", "https"}:
        raise SecurityError(f"Unsupported URL scheme: {scheme or 'missing'}")
    if parsed.username or parsed.password:
        raise SecurityError("Embedded credentials in URLs are not permitted.")
    host = (parsed.hostname or "").strip().lower().rstrip(".")
    if not host:
        raise SecurityError("URL hostname is missing.")
    if host in _BLOCKED_HOSTNAMES or any(host.endswith(sfx) for sfx in _BLOCKED_SUFFIXES):
        raise SecurityError(f"Blocked internal hostname: {host}")

    # Direct IP literal check before DNS lookup
    parsed_ip = None
    try:
        parsed_ip = ipaddress.ip_address(host)
    except ValueError:
        parsed_ip = None
    if parsed_ip is not None and is_blocked_ip(host):
        raise SecurityError(f"Blocked non-public IP address: {host}")

    port = parsed.port or (443 if scheme == "https" else 80)
    if port < 1 or port > 65535:
        raise SecurityError("Invalid TCP port.")
    return scheme, host, port


def resolve_and_pin_host(hostname: str, port: int) -> str:
    """Resolve DNS exactly once, reject any non-public IP, and return pinned IP."""
    parsed_ip = None
    try:
        parsed_ip = ipaddress.ip_address(hostname)
    except ValueError:
        parsed_ip = None
    if parsed_ip is not None:
        if is_blocked_ip(hostname):
            raise SecurityError(f"Blocked non-public IP address: {hostname}")
        return hostname

    try:
        infos = socket.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
    except OSError as exc:
        raise SecurityError(f"Could not resolve hostname '{hostname}': {exc}") from exc

    if not infos:
        raise SecurityError(f"Hostname '{hostname}' resolved to no addresses.")

    resolved_ips: list[str] = []
    for info in infos:
        ip_str = info[4][0]
        if is_blocked_ip(ip_str):
            raise SecurityError(f"Hostname '{hostname}' resolved to blocked IP '{ip_str}'.")
        if ip_str not in resolved_ips:
            resolved_ips.append(ip_str)

    return resolved_ips[0]


class HostHeaderSSLAdapter(_HTTPAdapter):  # type: ignore[misc]
    """Pinned-IP HTTPS adapter preserving TLS SNI & hostname verification."""

    def __init__(self, expected_hostname: str, *args: Any, **kwargs: Any) -> None:
        self._expected_hostname = expected_hostname
        super().__init__(*args, **kwargs)

    def init_poolmanager(self, *args: Any, **kwargs: Any) -> Any:
        kwargs["assert_hostname"] = self._expected_hostname
        kwargs["server_hostname"] = self._expected_hostname
        return super().init_poolmanager(*args, **kwargs)


def safe_fetch_url(
    url: str,
    *,
    timeout: float = 10.0,
    max_redirects: int = 5,
    max_bytes: int = 10 * 1024 * 1024,
    headers: dict[str, str] | None = None,
) -> tuple[int, dict[str, str], bytes]:
    """Fetch a public HTTP(S) resource with DNS pinning and manual redirect checks."""
    if _requests is None:
        raise SecurityError("Outbound HTTP client is unavailable in this environment.")

    current_url = url.strip()
    visited = 0

    while True:
        scheme, host, port = validate_public_url(current_url)
        pinned_ip = resolve_and_pin_host(host, port)
        parsed = urlparse(current_url)
        ip_literal = f"[{pinned_ip}]" if ":" in pinned_ip else pinned_ip
        default_port = 443 if scheme == "https" else 80
        netloc = f"{ip_literal}:{port}" if port != default_port else ip_literal
        pinned_url = parsed._replace(netloc=netloc).geturl()

        req_headers = {"User-Agent": "Solviqua/1.0", "Host": host if port == default_port else f"{host}:{port}"}
        if headers:
            req_headers.update(headers)

        session = _requests.Session()
        if scheme == "https":
            session.mount("https://", HostHeaderSSLAdapter(expected_hostname=host))

        resp = session.get(
            pinned_url,
            headers=req_headers,
            timeout=timeout,
            allow_redirects=False,
            stream=True,
        )

        if resp.status_code in {301, 302, 303, 307, 308} and resp.headers.get("Location"):
            visited += 1
            if visited > max_redirects:
                resp.close()
                raise SecurityError("Too many HTTP redirects.")
            current_url = urljoin(current_url, resp.headers["Location"])
            resp.close()
            continue

        chunks: list[bytes] = []
        total = 0
        for chunk in resp.iter_content(chunk_size=65536):
            if not chunk:
                continue
            total += len(chunk)
            if total > max_bytes:
                resp.close()
                raise SecurityError(f"Response exceeded maximum size ({max_bytes} bytes).")
            chunks.append(chunk)
        resp.close()
        return resp.status_code, dict(resp.headers), b"".join(chunks)


# ---------------------------------------------------------------------------
# 2. ReDoS Protection
# ---------------------------------------------------------------------------

_NESTED_QUANTIFIER_RE = re.compile(
    r"\((?:[^()\\]|\\.)*[+*?]\s*\)[+*?{]"
    r"|\((?:[^()\\]|\\.)*\|(?:[^()\\]|\\.)*\)[+*]{1,}"
)


def _guard_regex_pattern(pattern: str, text: str, max_text_len: int = 250_000) -> None:
    if not isinstance(pattern, str) or len(pattern) > 2000:
        raise SecurityError("Regular expression exceeds safe length limit.")
    if len(text) > max_text_len:
        raise SecurityError("Input text exceeds safe matching size.")
    if _NESTED_QUANTIFIER_RE.search(pattern):
        raise SecurityError("Potentially catastrophic nested-quantifier regex rejected.")


def safe_regex_search(
    pattern: str,
    text: str,
    *,
    flags: int = 0,
    timeout: float = 0.25,
) -> Any:
    """Evaluate a user-supplied regex safely with timeout and complexity guards."""
    _guard_regex_pattern(pattern, text)
    if _regex_mod is not None:
        try:
            return _regex_mod.search(pattern, text, flags=flags, timeout=timeout)
        except TimeoutError as exc:
            raise SecurityError("Regular expression evaluation timed out.") from exc
    return re.search(pattern, text, flags=flags)


def safe_regex_findall(
    pattern: str,
    text: str,
    *,
    flags: int = 0,
    timeout: float = 0.25,
    max_matches: int = 5000,
) -> list[Any]:
    """Find regex matches with ReDoS protection and a bounded match count."""
    _guard_regex_pattern(pattern, text)
    if _regex_mod is not None:
        try:
            matches = _regex_mod.findall(pattern, text, flags=flags, timeout=timeout)
            return list(matches[:max_matches])
        except TimeoutError as exc:
            raise SecurityError("Regular expression evaluation timed out.") from exc
    return re.findall(pattern, text, flags=flags)[:max_matches]


# ---------------------------------------------------------------------------
# 3. XXE & XML-Bomb Defense
# ---------------------------------------------------------------------------

_DANGEROUS_XML_RE = re.compile(rb"<!\s*(?:DOCTYPE|ENTITY)\b", re.IGNORECASE)


def hardened_lxml_parser() -> Any:
    """Return an lxml XMLParser with external entities, DTDs, and network disabled."""
    if _lxml_etree is None:
        return None
    return _lxml_etree.XMLParser(
        resolve_entities=False,
        no_network=True,
        load_dtd=False,
        huge_tree=False,
        collect_ids=False,
    )


def parse_xml_safe(raw: bytes | str, *, max_bytes: int = 10 * 1024 * 1024) -> Any:
    """Parse XML while strictly blocking XXE external entities and XML bombs."""
    payload = raw.encode("utf-8") if isinstance(raw, str) else raw
    if len(payload) > max_bytes:
        raise SecurityError("XML payload exceeds maximum permitted size.")
    if _DANGEROUS_XML_RE.search(payload):
        raise SecurityError("XML DOCTYPE and ENTITY declarations are disallowed (XXE defense).")

    if _defused_ET is not None:
        try:
            return _defused_ET.fromstring(payload)
        except Exception as exc:
            raise SecurityError(f"Rejected unsafe or malformed XML: {exc}") from exc

    if _lxml_etree is not None:
        try:
            return _lxml_etree.fromstring(payload, parser=hardened_lxml_parser())
        except Exception as exc:
            raise SecurityError(f"Rejected unsafe or malformed XML: {exc}") from exc

    try:
        return std_ET.fromstring(payload)
    except Exception as exc:
        raise SecurityError(f"Malformed XML document: {exc}") from exc


# ---------------------------------------------------------------------------
# 4. HTML / Markdown Sanitization
# ---------------------------------------------------------------------------

_DEFAULT_ALLOWED_TAGS = {
    "p", "br", "strong", "em", "b", "i", "u", "code", "pre", "blockquote",
    "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "a", "hr",
    "table", "thead", "tbody", "tr", "th", "td", "span", "div",
}

_DEFAULT_ALLOWED_ATTRS: dict[str, set[str]] = {
    "a": {"href", "title", "rel"},
    "code": {"class"},
    "pre": {"class"},
    "th": {"colspan", "rowspan"},
    "td": {"colspan", "rowspan"},
}

_DROP_CONTENT_TAGS = {"script", "style", "iframe", "object", "embed", "svg", "math"}
_SAFE_URL_SCHEMES = ("http://", "https://", "mailto:", "/", "#")


class _SafeHTMLSanitizer(HTMLParser):
    def __init__(self, allowed_tags: set[str], allowed_attrs: dict[str, set[str]]) -> None:
        super().__init__(convert_charrefs=True)
        self.allowed_tags = allowed_tags
        self.allowed_attrs = allowed_attrs
        self._skip_depth = 0
        self._out: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        if t in _DROP_CONTENT_TAGS:
            self._skip_depth += 1
            return
        if self._skip_depth > 0 or t not in self.allowed_tags:
            return
        permitted = self.allowed_attrs.get(t, set())
        cleaned_attrs: list[str] = []
        for k, v in attrs:
            key = k.lower()
            if key.startswith("on") or key not in permitted:
                continue
            val = (v or "").strip()
            if key == "href":
                lowered = val.lower().replace(" ", "")
                if not any(lowered.startswith(prefix) for prefix in _SAFE_URL_SCHEMES):
                    continue
            cleaned_attrs.append(f' {key}="{html_escape(val, quote=True)}"')
        self._out.append(f"<{t}{''.join(cleaned_attrs)}>")

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t in _DROP_CONTENT_TAGS:
            if self._skip_depth > 0:
                self._skip_depth -= 1
            return
        if self._skip_depth > 0 or t not in self.allowed_tags:
            return
        if t not in {"br", "hr"}:
            self._out.append(f"</{t}>")

    def handle_data(self, data: str) -> None:
        if self._skip_depth == 0:
            self._out.append(html_escape(data, quote=False))

    def result(self) -> str:
        return "".join(self._out)


def sanitize_html(
    raw_html: str,
    *,
    allowed_tags: set[str] | None = None,
    allowed_attributes: dict[str, set[str]] | None = None,
) -> str:
    """Sanitize untrusted HTML via nh3 (with strict pure-Python allowlist fallback)."""
    tags = allowed_tags if allowed_tags is not None else _DEFAULT_ALLOWED_TAGS
    attrs = allowed_attributes if allowed_attributes is not None else _DEFAULT_ALLOWED_ATTRS

    if _nh3 is not None:
        return _nh3.clean(raw_html or "", tags=tags, attributes=attrs)

    parser = _SafeHTMLSanitizer(tags, attrs)
    parser.feed(raw_html or "")
    parser.close()
    return parser.result()


# ---------------------------------------------------------------------------
# 5. Magic-Byte Upload Validation
# ---------------------------------------------------------------------------

_MAGIC_SIGNATURES: list[tuple[bytes, str, str]] = [
    (b"%PDF-", "pdf", "application/pdf"),
    (b"\x89PNG\r\n\x1a\n", "png", "image/png"),
    (b"\xff\xd8\xff", "jpg", "image/jpeg"),
    (b"GIF87a", "gif", "image/gif"),
    (b"GIF89a", "gif", "image/gif"),
    (b"PK\x03\x04", "zip", "application/zip"),
    (b"PK\x05\x06", "zip", "application/zip"),
    (b"\x1f\x8b", "gz", "application/gzip"),
    (b"\x00asm", "wasm", "application/wasm"),
    (b"ID3", "mp3", "audio/mpeg"),
    (b"OggS", "ogg", "audio/ogg"),
    (b"fLaC", "flac", "audio/flac"),
    (b"SQLite format 3\x00", "sqlite", "application/vnd.sqlite3"),
]

_EXT_EQUIVALENTS: dict[str, set[str]] = {
    "jpg": {"jpg", "jpeg"},
    "jpeg": {"jpg", "jpeg"},
    "zip": {"zip", "docx", "xlsx", "pptx", "epub", "odt"},
    "txt": {"txt", "csv", "json", "md", "xml", "svg", "yaml", "yml", "html"},
}


def detect_magic_type(data: bytes) -> tuple[str, str]:
    """Detect (extension, mime) directly from binary magic bytes."""
    if not data:
        raise SecurityError("Uploaded file is empty.")

    if _filetype is not None:
        kind = _filetype.guess(data[:4096])
        if kind is not None:
            return kind.extension.lower(), kind.mime.lower()

    head = data[:64]
    if head.startswith(b"RIFF") and len(head) >= 12:
        fourcc = head[8:12]
        if fourcc == b"WEBP":
            return "webp", "image/webp"
        if fourcc == b"WAVE":
            return "wav", "audio/wav"
        if fourcc == b"AVI ":
            return "avi", "video/x-msvideo"

    if len(head) >= 12 and head[4:8] == b"ftyp":
        return "mp4", "video/mp4"

    for sig, ext, mime in _MAGIC_SIGNATURES:
        if head.startswith(sig):
            return ext, mime

    stripped = head.lstrip()
    if stripped.startswith((b"<svg", b"<?xml")):
        if b"<svg" in data[:512].lower():
            return "svg", "image/svg+xml"
        return "xml", "application/xml"

    # Plain UTF-8 text check (reject NUL bytes)
    if b"\x00" not in data[:4096]:
        try:
            data[:4096].decode("utf-8")
            return "txt", "text/plain"
        except UnicodeDecodeError:
            pass

    return "bin", "application/octet-stream"


def validate_upload_magic(
    data: bytes,
    allowed_extensions: Iterable[str],
) -> tuple[str, str]:
    """Verify uploaded file magic bytes match the caller's allowed extension set."""
    detected_ext, detected_mime = detect_magic_type(data)
    normalized_allowed = {e.lower().lstrip(".") for e in allowed_extensions}
    accepted = _EXT_EQUIVALENTS.get(detected_ext, {detected_ext})
    if not (accepted & normalized_allowed):
        raise SecurityError(
            f"Uploaded content signature '{detected_ext}' ({detected_mime}) does not match "
            f"allowed types: {sorted(normalized_allowed)}."
        )
    return detected_ext, detected_mime


# ---------------------------------------------------------------------------
# 6. Zip-Slip & Zip-Bomb Archive Guards
# ---------------------------------------------------------------------------

def _is_unsafe_archive_member(name: str) -> bool:
    if not name or "\x00" in name:
        return True
    normalized = name.replace("\\", "/")
    if normalized.startswith("/") or re.match(r"^[A-Za-z]:", normalized):
        return True
    parts = normalized.split("/")
    return any(part == ".." for part in parts)


def _is_zip_symlink(info: zipfile.ZipInfo) -> bool:
    mode = (info.external_attr >> 16) & 0o170000
    return mode == 0o120000


def inspect_zip_safe(
    zip_source: bytes | str | os.PathLike[str],
    *,
    max_ratio: float = 100.0,
    max_total_bytes: int = 250 * 1024 * 1024,
    max_entries: int = 2000,
) -> list[str]:
    """Inspect a ZIP archive for Zip-Slip traversal, symlinks, and Zip-Bomb ratios."""
    src = BytesIO(zip_source) if isinstance(zip_source, (bytes, bytearray)) else zip_source
    safe_names: list[str] = []
    total_uncompressed = 0
    total_compressed = 0

    try:
        zf_ctx = zipfile.ZipFile(src, "r")
    except zipfile.BadZipFile as exc:
        raise SecurityError(f"Invalid ZIP archive: {exc}") from exc

    with zf_ctx as zf:
        infos = zf.infolist()
        if len(infos) > max_entries:
            raise SecurityError(f"Archive contains too many entries ({len(infos)} > {max_entries}).")

        for info in infos:
            if _is_unsafe_archive_member(info.filename):
                raise SecurityError(f"Zip-Slip path traversal blocked: '{info.filename}'.")
            if _is_zip_symlink(info):
                raise SecurityError(f"Archive symlink entry blocked: '{info.filename}'.")

            uncompressed = max(0, info.file_size)
            compressed = max(1, info.compress_size)
            if uncompressed > 0 and (uncompressed / compressed) > max_ratio:
                raise SecurityError(
                    f"Zip-Bomb compression ratio blocked for '{info.filename}' "
                    f"({uncompressed / compressed:.1f}:1 > {max_ratio:.0f}:1)."
                )
            total_uncompressed += uncompressed
            total_compressed += info.compress_size
            if total_uncompressed > max_total_bytes:
                raise SecurityError(
                    f"Archive uncompressed size exceeded limit ({total_uncompressed} > {max_total_bytes})."
                )
            safe_names.append(info.filename)

        if total_compressed > 0 and (total_uncompressed / total_compressed) > max_ratio:
            raise SecurityError(
                f"Overall archive compression ratio exceeded limit ({total_uncompressed / total_compressed:.1f}:1)."
            )

    return safe_names


def extract_zip_safe(
    zip_source: bytes | str | os.PathLike[str],
    dest_dir: str | os.PathLike[str],
    *,
    max_ratio: float = 100.0,
    max_total_bytes: int = 250 * 1024 * 1024,
    max_entries: int = 2000,
) -> list[Path]:
    """Validate and safely extract a ZIP archive strictly within `dest_dir`."""
    inspect_zip_safe(
        zip_source,
        max_ratio=max_ratio,
        max_total_bytes=max_total_bytes,
        max_entries=max_entries,
    )
    root = Path(dest_dir).resolve()
    root.mkdir(parents=True, exist_ok=True)
    src = BytesIO(zip_source) if isinstance(zip_source, (bytes, bytearray)) else zip_source
    extracted: list[Path] = []
    written_total = 0

    with zipfile.ZipFile(src, "r") as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            target = (root / info.filename.replace("\\", "/")).resolve()
            if os.path.commonpath([str(root), str(target)]) != str(root):
                raise SecurityError(f"Zip-Slip extraction escape blocked: '{info.filename}'.")
            target.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(info, "r") as reader, target.open("wb") as writer:
                while True:
                    chunk = reader.read(65536)
                    if not chunk:
                        break
                    written_total += len(chunk)
                    if written_total > max_total_bytes:
                        raise SecurityError("Archive stream exceeded maximum uncompressed bytes.")
                    writer.write(chunk)
            extracted.append(target)

    return extracted
