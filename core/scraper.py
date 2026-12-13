"""
Solviqua Web, Media & Adversarial Intelligence Engine (`core/scraper.py`).

Implements:
- SSRF private-IP / loopback / link-local / cloud metadata URL guard (`validate_public_url`)
- Windows `asyncio.ProactorEventLoop` thread isolation for Playwright (`run_playwright_isolated`)
- `imageio-ffmpeg` executable directory bridge (`resolve_ffmpeg_binary`) + `shell=False` & `-nostdin` runner
- Automatic Deno / Node JS runtime detection for `yt-dlp`
- Requests session with retry adapter and disk response cache
- Adversarial edge/trick detectors: minimal search portals (e.g. google.com), Cloudflare/WAF 403/429 bot walls,
  unrendered JS SPAs, soft-404 pages, and strict DRM refusal for protected streams
"""
from __future__ import annotations

import asyncio
import hashlib
import ipaddress
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import threading
import time
from concurrent.futures import Future
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable
from urllib.parse import urlparse

from core.jobs import BIN_DIR, CACHE_DIR, IS_VERCEL, ToolError

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Solviqua/1.0"
)

BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "metadata.google.internal",
    "metadata.goog",
    "169.254.169.254",
    "0.0.0.0",
    "::1",
}

DRM_MARKERS = (
    "widevine",
    "playready",
    "fairplay",
    "com.apple.fps",
    "edef8ba9-79d6-4ace-a3c8-27dcd51d21ed",  # Widevine PSSH UUID
    "9a04f079-9840-4286-ab92-e65be0885f95",  # PlayReady PSSH UUID
    "skd://",
    "sample-aes",
    "method=sample-aes",
    "keyformat=\"urn:uuid:",
    "contentprotection",
    "cenc:default_kid",
)

WAF_BODY_MARKERS = (
    "cf-browser-verification",
    "just a moment...",
    "attention required! | cloudflare",
    "verify you are human",
    "datadome",
    "perimeterx",
    "akamai ghost",
    "incapsula incident",
)

MINIMAL_PORTAL_HOSTS = {
    "google.com",
    "www.google.com",
    "bing.com",
    "www.bing.com",
    "duckduckgo.com",
    "www.duckduckgo.com",
    "start.duckduckgo.com",
    "baidu.com",
    "www.baidu.com",
    "yahoo.com",
    "www.yahoo.com",
    "search.yahoo.com",
    "yandex.com",
    "ecosia.org",
}


@dataclass
class AdversarialFinding:
    code: str
    severity: str  # "info" | "warning" | "critical"
    title: str
    explanation: str
    fix_hint: str


@dataclass
class FetchDiagnostic:
    url: str
    final_url: str
    status_code: int
    content_type: str
    elapsed_ms: int
    body_text: str
    headers: dict[str, str]
    confidence: str  # "High" | "Medium" | "Low (Restricted)"
    findings: list[AdversarialFinding] = field(default_factory=list)
    from_cache: bool = False


def _is_forbidden_ip(ip_str: str) -> bool:
    try:
        ip_obj = ipaddress.ip_address(ip_str)
    except ValueError:
        return True
    return (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
    )


def validate_public_url(raw_url: str, *, resolve_dns: bool = True) -> str:
    """
    Validate a user-supplied URL against SSRF attacks.
    Blocks non-HTTP(S) schemes, credentials in authority, private/loopback/link-local/metadata IPs,
    and DNS records that resolve to internal ranges.
    """
    url = raw_url.strip()
    if not url:
        raise ToolError(
            "URL cannot be empty.",
            code="EMPTY_URL",
            hint="Enter a valid public https:// URL such as https://example.com.",
        )

    if not re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", url):
        url = f"https://{url}"

    parsed = urlparse(url)
    if parsed.scheme.lower() not in ("http", "https"):
        raise ToolError(
            f"Unsupported URL scheme '{parsed.scheme}'. Only http:// and https:// are permitted.",
            code="INVALID_URL_SCHEME",
            hint="Remove file://, javascript:, or data: prefixes and use a public web URL.",
        )

    hostname = (parsed.hostname or "").strip().lower().rstrip(".")
    if not hostname:
        raise ToolError(
            "Could not parse a valid hostname from the URL.",
            code="MISSING_HOSTNAME",
            hint="Provide a full domain such as https://example.com.",
        )

    if parsed.username or parsed.password:
        raise ToolError(
            "Embedded credentials in URLs are blocked for security.",
            code="CREDENTIALS_IN_URL",
            hint="Remove username:password@ from the URL.",
        )

    if hostname in BLOCKED_HOSTNAMES or hostname.endswith(".local") or hostname.endswith(".internal"):
        raise ToolError(
            f"Blocked private or local target '{hostname}' (SSRF guard triggered).",
            code="SSRF_BLOCKED",
            hint="Solviqua only inspects publicly routable internet hosts. Use a public domain like https://example.com.",
        )

    # Direct IP literal check
    try:
        ipaddress.ip_address(hostname)
        if _is_forbidden_ip(hostname):
            raise ToolError(
                f"Blocked non-public IP address '{hostname}' (SSRF guard triggered).",
                code="SSRF_BLOCKED",
                hint="Private, loopback (127.0.0.1), and cloud metadata (169.254.169.254) addresses are strictly blocked.",
            )
    except ValueError:
        pass

    if resolve_dns:
        try:
            infos = socket.getaddrinfo(hostname, parsed.port or (443 if parsed.scheme == "https" else 80), type=socket.SOCK_STREAM)
            for info in infos:
                ip_addr = info[4][0]
                if _is_forbidden_ip(ip_addr):
                    raise ToolError(
                        f"Domain '{hostname}' resolved to restricted internal IP '{ip_addr}' (SSRF guard triggered).",
                        code="SSRF_DNS_BLOCKED",
                        hint="Target domain points to an internal/private network address and cannot be fetched.",
                    )
        except socket.gaierror as exc:
            raise ToolError(
                f"DNS resolution failed for '{hostname}': {exc}",
                code="DNS_RESOLUTION_FAILED",
                hint="Check the domain spelling or verify network connectivity.",
            ) from exc

    return parsed.geturl()


def detect_drm_content(manifest_or_url: str) -> tuple[bool, str]:
    """Detect DRM-encrypted HLS/DASH manifests or protected media streams and strictly refuse."""
    lower = manifest_or_url.lower()
    for marker in DRM_MARKERS:
        if marker in lower:
            return (
                True,
                f"Strict DRM refusal: detected protected stream marker ('{marker}'). Solviqua only inspects unencrypted public streams.",
            )
    return (False, "")


def analyze_adversarial_response(
    url: str,
    status_code: int,
    headers: dict[str, str],
    body_text: str,
) -> tuple[str, list[AdversarialFinding]]:
    """Evaluate HTTP response for trick/edge conditions and return (confidence_badge, findings)."""
    findings: list[AdversarialFinding] = []
    lower_body = body_text[:40000].lower()
    lower_headers = {k.lower(): v for k, v in headers.items()}
    host = (urlparse(url).hostname or "").lower()

    # 1. Cloudflare / WAF Bot Wall Detection
    if status_code in (403, 429, 503) or any(m in lower_body for m in WAF_BODY_MARKERS) or "cf-mitigated" in lower_headers:
        findings.append(
            AdversarialFinding(
                code="WAF_BOT_WALL",
                severity="warning",
                title="WAF / Bot Challenge Detected (blocked_by_waf)",
                explanation=f"Origin returned HTTP {status_code} with an anti-bot challenge interstitial instead of full page content. False scores are withheld.",
                fix_hint="Status: blocked_by_waf. Re-run with Playwright headless browser rendering enabled, allowlist your self-hosted IP, or inspect a public staging URL.",
            )
        )

    # 2. Minimal Search Portal Edge Case (e.g., google.com, duckduckgo.com)
    if host in MINIMAL_PORTAL_HOSTS:
        findings.append(
            AdversarialFinding(
                code="MINIMAL_SEARCH_PORTAL",
                severity="info",
                title="Minimal Search Portal Architecture",
                explanation="This domain intentionally omits editorial headings, long-form copy, and heavy metadata to maximize query speed.",
                fix_hint="Archetype classified as minimal_search_portal. Do not penalize missing H1/meta-length counts or emit artificially low scores.",
            )
        )

    # 3. Unrendered JS Single-Page Application Detection
    has_spa_root = bool(re.search(r'<div[^>]+id=["\'](?:root|app|__next|__nuxt)["\'][^>]*>\s*</div>', lower_body))
    visible_text = re.sub(r"<(script|style)[^>]*>.*?</\1>", "", lower_body, flags=re.S)
    visible_text = re.sub(r"<[^>]+>", " ", visible_text)
    visible_words = len(visible_text.split())
    if has_spa_root and visible_words < 40 and status_code == 200:
        findings.append(
            AdversarialFinding(
                code="UNRENDERED_JS_SPA",
                severity="warning",
                title="Client-Rendered JavaScript SPA Shell",
                explanation="Initial HTML contains an empty mount root with minimal server-rendered copy.",
                fix_hint="Escalate to Playwright headless browser rendering or enable SSR/SSG pre-rendering for search crawlers.",
            )
        )

    # 4. Soft-404 Detection
    if status_code == 200 and re.search(r"(page not found|404 not found|does not exist|nothing was found)", lower_body) and visible_words < 250:
        findings.append(
            AdversarialFinding(
                code="SOFT_404",
                severity="warning",
                title="Potential Soft-404 Page",
                explanation="Server returned HTTP 200 OK even though the page copy indicates missing content.",
                fix_hint="Return an explicit HTTP 404 or 410 status code so crawlers stop indexing dead URLs.",
            )
        )

    # 5. DRM Check
    is_drm, drm_msg = detect_drm_content(lower_body)
    if is_drm:
        findings.append(
            AdversarialFinding(
                code="DRM_PROTECTED",
                severity="critical",
                title="DRM-Encrypted Stream Refused",
                explanation=drm_msg,
                fix_hint="Only public, unencrypted streams and royalty-free media URLs are supported.",
            )
        )

    if any(f.code in ("WAF_BOT_WALL", "DRM_PROTECTED") for f in findings):
        confidence = "Low (Restricted)"
    elif any(f.code in ("UNRENDERED_JS_SPA", "SOFT_404", "MINIMAL_SEARCH_PORTAL") for f in findings):
        confidence = "Medium (Context-Adjusted)"
    else:
        confidence = "High"

    return confidence, findings


def classify_site_archetype(findings: list[AdversarialFinding]) -> dict[str, Any]:
    """Return structured anti-trick audit classification from adversarial findings."""
    codes = {f.code for f in findings}
    if "WAF_BOT_WALL" in codes:
        return {
            "audit_status": "blocked_by_waf",
            "site_archetype": "waf_challenge",
            "withhold_score": True,
            "playwright_recommended": True,
        }
    if "UNRENDERED_JS_SPA" in codes:
        return {
            "audit_status": "spa_unrendered",
            "site_archetype": "unrendered_js_spa",
            "withhold_score": True,
            "playwright_recommended": True,
        }
    if "MINIMAL_SEARCH_PORTAL" in codes:
        return {
            "audit_status": "ok_context_adjusted",
            "site_archetype": "minimal_search_portal",
            "withhold_score": False,
            "playwright_recommended": False,
        }
    return {
        "audit_status": "ok",
        "site_archetype": "standard_web",
        "withhold_score": False,
        "playwright_recommended": False,
    }


def fetch_public_url(raw_url: str, *, timeout: int = 12, use_cache: bool = True, cache_ttl: int = 300) -> FetchDiagnostic:
    """SSRF-guarded HTTP fetcher with retry logic, disk cache, and adversarial diagnostics."""
    safe_url = validate_public_url(raw_url, resolve_dns=True)

    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cache_key = hashlib.sha256(safe_url.encode("utf-8")).hexdigest()
    cache_file = CACHE_DIR / f"{cache_key}.json"

    if use_cache and cache_file.is_file():
        age = time.time() - cache_file.stat().st_mtime
        if age < cache_ttl:
            try:
                cached = json.loads(cache_file.read_text(encoding="utf-8"))
                confidence, findings = analyze_adversarial_response(
                    cached["final_url"], cached["status_code"], cached["headers"], cached["body_text"]
                )
                return FetchDiagnostic(
                    url=safe_url,
                    final_url=cached["final_url"],
                    status_code=cached["status_code"],
                    content_type=cached["content_type"],
                    elapsed_ms=cached["elapsed_ms"],
                    body_text=cached["body_text"],
                    headers=cached["headers"],
                    confidence=confidence,
                    findings=findings,
                    from_cache=True,
                )
            except Exception:
                pass

    start = time.perf_counter()
    from urllib.parse import urljoin

    max_hops = 5
    current_url = safe_url
    try:
        import requests
        from requests.adapters import HTTPAdapter
        from urllib3.util.retry import Retry

        session = requests.Session()
        retry = Retry(total=2, backoff_factor=0.4, status_forcelist=(502, 504))
        session.mount("http://", HTTPAdapter(max_retries=retry))
        session.mount("https://", HTTPAdapter(max_retries=retry))

        resp = None
        for _ in range(max_hops + 1):
            validate_public_url(current_url, resolve_dns=True)
            resp = session.get(
                current_url,
                headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml,*/*;q=0.8"},
                timeout=timeout,
                allow_redirects=False,
            )
            loc = resp.headers.get("Location") or resp.headers.get("location")
            if resp.status_code in (301, 302, 303, 307, 308) and loc:
                current_url = validate_public_url(urljoin(current_url, loc), resolve_dns=True)
                continue
            break

        assert resp is not None
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        body_text = resp.text[:250_000]
        headers = dict(resp.headers)
        status_code = resp.status_code
        final_url = current_url
        content_type = headers.get("Content-Type", "")
    except ImportError:
        import urllib.error
        import urllib.request

        class _NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, req: Any, fp: Any, code: int, msg: str, hdrs: Any, newurl: str) -> None:
                return None

        opener = urllib.request.build_opener(_NoRedirect())
        body_text = ""
        headers = {}
        status_code = 200
        final_url = current_url
        content_type = ""
        for _ in range(max_hops + 1):
            validate_public_url(current_url, resolve_dns=True)
            req = urllib.request.Request(current_url, headers={"User-Agent": USER_AGENT})
            try:
                with opener.open(req, timeout=timeout) as resp:
                    final_url = current_url
                    status_code = resp.status
                    headers = dict(resp.headers.items())
                    body_text = resp.read(250_000).decode("utf-8", errors="replace")
                    content_type = headers.get("Content-Type", "")
                break
            except urllib.error.HTTPError as exc:
                loc = exc.headers.get("Location") if exc.headers else None
                if exc.code in (301, 302, 303, 307, 308) and loc:
                    current_url = validate_public_url(urljoin(current_url, loc), resolve_dns=True)
                    continue
                final_url = current_url
                status_code = exc.code
                headers = dict(exc.headers.items()) if exc.headers else {}
                body_text = exc.read(250_000).decode("utf-8", errors="replace") if exc.fp else ""
                content_type = headers.get("Content-Type", "")
                break
        elapsed_ms = int((time.perf_counter() - start) * 1000)
    except ToolError:
        raise
    except Exception as exc:  # noqa: BLE001
        raise ToolError(
            f"Unable to fetch '{safe_url}': {exc}",
            code="UPSTREAM_FETCH_FAILED",
            hint="Verify the remote site is reachable and allows standard HTTPS requests.",
        ) from exc

    if use_cache:
        try:
            cache_file.write_text(
                json.dumps(
                    {
                        "final_url": final_url,
                        "status_code": status_code,
                        "content_type": content_type,
                        "elapsed_ms": elapsed_ms,
                        "headers": headers,
                        "body_text": body_text,
                    }
                ),
                encoding="utf-8",
            )
        except OSError:
            pass

    confidence, findings = analyze_adversarial_response(final_url, status_code, headers, body_text)
    return FetchDiagnostic(
        url=safe_url,
        final_url=final_url,
        status_code=status_code,
        content_type=content_type,
        elapsed_ms=elapsed_ms,
        body_text=body_text,
        headers=headers,
        confidence=confidence,
        findings=findings,
        from_cache=False,
    )


# ---------------------------------------------------------------------------
# Bounded Concurrent Batch URL Fetcher & Structured Auditor Builder
# ---------------------------------------------------------------------------

def fetch_urls_bounded(
    urls: list[str],
    *,
    max_workers: int = 6,
    per_host_timeout: float = 6.0,
    max_per_host: int = 2,
    use_cache: bool = True,
    ctx: Any | None = None,
) -> list[dict[str, Any]]:
    """
    Probe multiple public URLs concurrently with bounded ThreadPoolExecutor, per-host semaphores,
    SSRF validation on every hop, and cooperative job cancellation.
    """
    from concurrent.futures import ThreadPoolExecutor, as_completed

    deduped = list(dict.fromkeys(u.strip() for u in urls if u and u.strip()))[:50]
    host_locks: dict[str, threading.Semaphore] = {}
    lock_guard = threading.Lock()

    def _host_sem(url_str: str) -> threading.Semaphore:
        host = (urlparse(url_str).hostname or "default").lower()
        with lock_guard:
            if host not in host_locks:
                host_locks[host] = threading.Semaphore(max_per_host)
            return host_locks[host]

    def _probe_one(raw_u: str) -> dict[str, Any]:
        if ctx is not None:
            ctx.check_cancelled()
        sem = _host_sem(raw_u)
        with sem:
            if ctx is not None:
                ctx.check_cancelled()
            try:
                diag = fetch_public_url(raw_u, timeout=int(max(2, per_host_timeout)), use_cache=use_cache)
                return {
                    "url": raw_u,
                    "final_url": diag.final_url,
                    "status_code": diag.status_code,
                    "elapsed_ms": diag.elapsed_ms,
                    "content_type": diag.content_type,
                    "from_cache": diag.from_cache,
                    "ok": 200 <= diag.status_code < 400,
                    "error": None,
                }
            except ToolError as exc:
                return {
                    "url": raw_u,
                    "final_url": raw_u,
                    "status_code": 0,
                    "elapsed_ms": 0,
                    "content_type": "",
                    "from_cache": False,
                    "ok": False,
                    "error": exc.to_dict(),
                }

    results: list[dict[str, Any]] = []
    workers = max(1, min(max_workers, len(deduped) or 1))
    with ThreadPoolExecutor(max_workers=workers, thread_name_prefix="solviqua-probe") as pool:
        future_map = {pool.submit(_probe_one, u): idx for idx, u in enumerate(deduped)}
        ordered: dict[int, dict[str, Any]] = {}
        for fut in as_completed(future_map):
            if ctx is not None:
                ctx.check_cancelled()
            ordered[future_map[fut]] = fut.result()
        results = [ordered[i] for i in range(len(deduped)) if i in ordered]
    return results


def build_auditor_report(
    *,
    title: str,
    target: str,
    confidence: str,
    archetype: str,
    pillars: list[dict[str, Any]],
    evidence: list[dict[str, Any]],
    checklist: list[dict[str, Any]],
    withhold_score: bool = False,
) -> dict[str, Any]:
    """
    Standardized 5-part auditor structure:
    (1) Confidence Level (High / Partial / Blocked),
    (2) Detected Archetype,
    (3) Weighted Pillar Scores,
    (4) Concrete Live Evidence,
    (5) Impact-Ranked Fix Checklist (High / Medium / Low).
    """
    norm_conf = "Blocked" if "low" in confidence.lower() or "blocked" in confidence.lower() else (
        "Partial" if "medium" in confidence.lower() or "partial" in confidence.lower() else "High"
    )
    total_w = sum(float(p.get("weight", 1.0)) for p in pillars) or 1.0
    weighted_score = None if withhold_score else round(
        sum(float(p.get("score", 0.0)) * float(p.get("weight", 1.0)) for p in pillars) / total_w,
        1,
    )
    impact_order = {"High": 0, "Medium": 1, "Low": 2}
    ranked = sorted(checklist, key=lambda item: impact_order.get(str(item.get("impact", "Low")), 3))

    lines = [
        f"# {title}: `{target}`",
        "",
        f"- **Confidence Level:** `{norm_conf}` ({confidence})",
        f"- **Detected Archetype:** `{archetype}`",
        f"- **Weighted Overall Score:** `{'Withheld (Blocked/Unrendered)' if weighted_score is None else f'{weighted_score}/100'}`",
        "",
        "## Weighted Pillar Scores",
        "| Pillar | Weight | Score | Status |",
        "|---|---:|---:|---|",
    ]
    for p in pillars:
        sc = "Withheld" if withhold_score else f"{p.get('score', 0)}/100"
        lines.append(f"| {p['name']} | {int(round(float(p.get('weight', 0.25)) * 100))}% | {sc} | {p.get('status', 'Checked')} |")

    lines.extend(["", "## Concrete Live Evidence"])
    for ev in evidence:
        lines.append(f"- **{ev['label']}:** `{ev['value']}`")

    lines.extend(["", "## Impact-Ranked Fix Checklist"])
    if not ranked:
        lines.append("- [Low] No blocking defects detected; continue routine monitoring.")
    else:
        for item in ranked:
            lines.append(f"- **[{item.get('impact', 'Medium')}] {item['title']}:** {item['action']}")

    return {
        "confidence_level": norm_conf,
        "detected_archetype": archetype,
        "weighted_score": weighted_score,
        "pillars": pillars,
        "evidence": evidence,
        "fix_checklist": ranked,
        "markdown": "\n".join(lines),
    }


# ---------------------------------------------------------------------------
# Windows ProactorEventLoop Thread Isolation for Playwright
# ---------------------------------------------------------------------------

def run_playwright_isolated(
    coro_factory: Callable[[], Any],
    *,
    timeout: float = 45.0,
    ctx: Any | None = None,
) -> Any:
    """
    Execute an async Playwright coroutine inside a dedicated thread configured with
    `asyncio.ProactorEventLoop` on Windows (`sys.platform == 'win32'`), with cooperative
    cancellation & wall-clock timeout teardown.
    """
    try:
        __import__("playwright")
    except ImportError as exc:
        hint = (
            "Configure HEAVY_WORKER_URL to connect a companion Docker worker, or run Solviqua locally with Playwright installed."
            if IS_VERCEL
            else "Install Playwright (`pip install -r requirements-full.txt && python -m playwright install chromium`) and retry."
        )
        raise ToolError(
            "Headless browser engine (Playwright Chromium) is not available in this serverless runtime.",
            code="PLAYWRIGHT_MISSING",
            hint=hint,
            retryable=False,
        ) from exc

    future: Future[Any] = Future()
    loop_holder: dict[str, asyncio.AbstractEventLoop | None] = {"loop": None}

    def _teardown() -> None:
        lp = loop_holder.get("loop")
        if lp and lp.is_running():
            for task in asyncio.all_tasks(lp):
                lp.call_soon_threadsafe(task.cancel)

    if ctx is not None:
        ctx.register_cleanup(_teardown)

    def _worker() -> None:
        loop: asyncio.AbstractEventLoop | None = None
        try:
            loop = asyncio.ProactorEventLoop() if sys.platform == "win32" else asyncio.new_event_loop()
            loop_holder["loop"] = loop
            asyncio.set_event_loop(loop)
            result = loop.run_until_complete(asyncio.wait_for(coro_factory(), timeout=timeout))
            if not future.done():
                future.set_result(result)
        except Exception as exc:  # noqa: BLE001
            if not future.done():
                future.set_exception(exc)
        finally:
            if loop is not None:
                loop.close()

    thread = threading.Thread(target=_worker, name="solviqua-playwright", daemon=True)
    thread.start()
    thread.join(timeout=timeout + 2.0)
    if not future.done():
        _teardown()
        raise ToolError(
            f"Headless browser inspection timed out after {int(timeout)}s.",
            code="JOB_TIMEOUT",
            hint="Target page was slow or stalled. Retry or inspect static HTML first.",
            retryable=True,
        )
    return future.result()


# ---------------------------------------------------------------------------
# FFmpeg Bridge (`imageio-ffmpeg`) & JS Runtime Auto-Detection
# ---------------------------------------------------------------------------

def resolve_ffmpeg_binary() -> str | None:
    """
    Locate system `ffmpeg` or bridge `imageio-ffmpeg` into a properly named
    executable directory (`ffmpeg` / `ffmpeg.exe`) so tools like yt-dlp find it cleanly.
    """
    system_ff = shutil.which("ffmpeg")
    if system_ff:
        return system_ff

    try:
        import imageio_ffmpeg

        bundled = Path(imageio_ffmpeg.get_ffmpeg_exe()).resolve()
        bridge_dir = BIN_DIR.resolve()
        bridge_dir.mkdir(parents=True, exist_ok=True)
        target_name = "ffmpeg.exe" if sys.platform == "win32" else "ffmpeg"
        bridged = bridge_dir / target_name
        if not bridged.exists():
            try:
                bridged.symlink_to(bundled)
            except OSError:
                shutil.copy2(bundled, bridged)
        os.environ["PATH"] = f"{bridge_dir}{os.pathsep}{os.environ.get('PATH', '')}"
        return str(bridged)
    except Exception:
        return None


def run_ffmpeg_safe(
    args: list[str],
    *,
    timeout: int = 180,
    ctx: Any | None = None,
) -> subprocess.CompletedProcess[str]:
    """Invoke FFmpeg safely with `shell=False`, `-nostdin`, cooperative cancellation, and guaranteed termination."""
    ffmpeg = resolve_ffmpeg_binary()
    if not ffmpeg:
        hint = (
            "Configure HEAVY_WORKER_URL to offload media rendering to a Docker worker, or run Solviqua locally with FFmpeg."
            if IS_VERCEL
            else "Install imageio-ffmpeg (`pip install -r requirements-full.txt`) or system FFmpeg."
        )
        raise ToolError(
            "FFmpeg binary is not available on this runtime.",
            code="FFMPEG_MISSING",
            hint=hint,
            retryable=False,
        )
    cmd = [ffmpeg, "-nostdin", "-y", *args]
    proc = subprocess.Popen(
        cmd,
        shell=False,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    if ctx is not None:
        ctx.register_process(proc)
    try:
        stdout, stderr = proc.communicate(timeout=timeout)
        return subprocess.CompletedProcess(cmd, proc.returncode, stdout, stderr)
    except subprocess.TimeoutExpired as exc:
        proc.kill()
        proc.communicate()
        raise ToolError(
            f"FFmpeg media processing exceeded the {timeout}s timeout.",
            code="JOB_TIMEOUT",
            hint="Trim the input duration or choose a lighter preset and retry.",
            retryable=True,
        ) from exc
    finally:
        if ctx is not None:
            ctx.unregister_process(proc)


def detect_js_runtime() -> dict[str, str | None]:
    """Detect installed Deno or Node.js runtime for `yt-dlp` extraction pipelines."""
    deno = shutil.which("deno")
    node = shutil.which("node")
    return {
        "preferred": "deno" if deno else ("node" if node else None),
        "deno_path": deno,
        "node_path": node,
    }


def inspect_system_engines() -> dict[str, Any]:
    """Report live runtime availability for `/api/system-status` (real checks only)."""
    def _has_module(mod: str) -> bool:
        try:
            __import__(mod)
            return True
        except Exception:
            return False

    return {
        "python_version": sys.version.split()[0],
        "platform": sys.platform,
        "runtime_mode": "serverless" if IS_VERCEL else "container",
        "is_vercel": IS_VERCEL,
        "max_upload_mb": 4.2 if IS_VERCEL else 500,
        "heavy_worker_configured": bool((os.environ.get("HEAVY_WORKER_URL") or "").strip()),
        "ffmpeg": bool(resolve_ffmpeg_binary()),
        "tesseract": bool(shutil.which("tesseract")),
        "js_runtime": detect_js_runtime(),
        "engines": {
            "playwright": _has_module("playwright"),
            "beautifulsoup4": _has_module("bs4"),
            "yt_dlp": _has_module("yt_dlp"),
            "pymupdf": _has_module("fitz"),
            "pillow": _has_module("PIL"),
            "img2pdf": _has_module("img2pdf"),
            "segno": _has_module("segno"),
        },
    }
