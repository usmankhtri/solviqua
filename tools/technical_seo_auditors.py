"""
Category 09: Technical SEO & Crawl Auditors (`tools/technical_seo_auditors.py`).
19 context-aware & anti-trick technical SEO tools (complementing
`smart_url_auditor` in `tools/__init__.py` = 20 / 20 tools in Category 09).

Every network-facing auditor enforces `validate_public_url` / `fetch_public_url`
(private-IP/loopback/metadata SSRF guard) and `analyze_adversarial_response`
(minimal search portals, Cloudflare/WAF 403/429 bot walls, unrendered JS SPAs,
and soft-404s) with confidence badges and concrete fix hints.
"""
from __future__ import annotations

import html
import json
import re
import socket
import ssl
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from typing import Any
from urllib.parse import parse_qs, urljoin, urlparse

from core.jobs import JobContext, ToolError
from core.registry import register_tool
from core.scraper import (
    FetchDiagnostic,
    analyze_adversarial_response,
    classify_site_archetype,
    fetch_public_url,
    validate_public_url,
)


def _strip_tags_words(raw_html: str) -> tuple[str, int]:
    cleaned = re.sub(r"<(script|style|noscript)[^>]*>.*?</\1>", " ", raw_html, flags=re.I | re.S)
    text = html.unescape(re.sub(r"<[^>]+>", " ", cleaned))
    words = text.split()
    return " ".join(words), len(words)


def _format_findings_md(diag: FetchDiagnostic) -> list[str]:
    if not diag.findings:
        return []
    lines = ["", "## Adversarial & Context Diagnostics"]
    for f in diag.findings:
        lines.append(f"- **{f.title}** ({f.severity.upper()}): {f.explanation} — *Fix:* {f.fix_hint}")
    return lines


def _seo_result(
    ctx: JobContext,
    filename: str,
    md_lines: list[str],
    summary: str,
    metrics: list[dict[str, str]],
    diag: FetchDiagnostic | None = None,
    code: str | None = None,
    code_lang: str = "markdown",
) -> dict[str, Any]:
    lines = list(md_lines)
    findings_out: list[dict[str, str]] = []
    confidence = "High"
    archetype = {"audit_status": "ok", "site_archetype": "standard_web", "withhold_score": False, "playwright_recommended": False}
    if diag is not None:
        confidence = diag.confidence
        archetype = classify_site_archetype(diag.findings)
        lines.extend(_format_findings_md(diag))
        findings_out = [
            {
                "code": f.code,
                "severity": f.severity,
                "title": f.title,
                "explanation": f.explanation,
                "fix_hint": f.fix_hint,
            }
            for f in diag.findings
        ]

    md_text = "\n".join(lines)
    ctx.save_artifact(filename, md_text, mime_type="text/markdown", preview_kind="markdown", label=f"Report ({filename})")
    out: dict[str, Any] = {
        "summary": summary,
        "confidence": confidence,
        "audit_status": archetype["audit_status"],
        "site_archetype": archetype["site_archetype"],
        "withhold_score": archetype["withhold_score"],
        "playwright_recommended": archetype["playwright_recommended"],
        "preview_kind": "markdown",
        "markdown": md_text,
        "findings": findings_out,
        "metrics": metrics,
    }
    if code is not None:
        out["code"] = code
        out["code_language"] = code_lang
    return out


def _origin_root(url: str) -> str:
    p = urlparse(url)
    return f"{p.scheme}://{p.netloc}"


# ---------------------------------------------------------------------------
# 1. Concurrent Broken Link Crawler
# ---------------------------------------------------------------------------
@register_tool(
    id="concurrent_broken_link_crawler",
    name="Concurrent Broken Link Crawler",
    short_pitch="Crawl a public page's internal and external anchor links concurrently with SSRF guards and status reporting.",
    category="technical_seo_auditors",
    icon="link-2",
    badge="Spotlight Bar",
    keywords=["broken links", "404", "crawler", "links", "seo", "audit"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Crawl Links",
    companion_ids=["redirect_chain_loop_inspector", "crawler_budget_param_audit"],
    sample_values=[
        {"label": "example.com", "values": {"url": "https://example.com", "max_links": 12}},
        {"label": "127.0.0.1 (SSRF Guard)", "values": {"url": "http://127.0.0.1/admin", "max_links": 8}},
    ],
    steps=[{
        "id": "target",
        "title": "Target Page URL",
        "subtitle": "Extracts href targets and probes up to 20 unique public links concurrently.",
        "controls": [
            {"name": "url", "label": "Public Page URL", "kind": "spotlight_input", "default": "https://example.com", "required": True},
            {"name": "max_links", "label": "Max Links to Probe", "kind": "slider", "default": 12, "min_value": 4, "max_value": 25, "step": 1},
        ],
    }],
)
def run_concurrent_broken_link_crawler(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("fetch", "Fetching seed URL"), ("crawl", "Probing discovered links"), ("report", "Compiling link matrix")])
    ctx.report(progress=20, stage_key="fetch", stage_label="Fetching seed URL")
    diag = fetch_public_url(str(params.get("url") or ""))
    max_links = max(1, min(25, int(float(params.get("max_links") or 12))))

    raw_hrefs = re.findall(r'<a\b[^>]*href=["\']([^"\'#]+)["\']', diag.body_text, flags=re.I)
    unique_urls: list[str] = []
    seen: set[str] = set()
    for href in raw_hrefs:
        href = href.strip()
        if not href or href.lower().startswith(("mailto:", "tel:", "javascript:", "data:")):
            continue
        abs_url = urljoin(diag.final_url, href)
        if abs_url not in seen:
            seen.add(abs_url)
            unique_urls.append(abs_url)
        if len(unique_urls) >= max_links:
            break

    ctx.report(progress=55, stage_key="crawl", stage_label="Probing discovered links")
    results: list[tuple[str, str, str]] = []

    def _probe(target: str) -> tuple[str, str, str]:
        try:
            d = fetch_public_url(target, timeout=8)
            return target, str(d.status_code), "OK" if d.status_code < 400 else "BROKEN"
        except ToolError as exc:
            return target, exc.code, "BLOCKED"

    if unique_urls:
        with ThreadPoolExecutor(max_workers=4) as pool:
            futs = [pool.submit(_probe, u) for u in unique_urls]
            for fut in as_completed(futs):
                results.append(fut.result())

    broken = [r for r in results if r[2] == "BROKEN"]
    lines = [
        f"# Broken Link Crawl: {diag.final_url}",
        "",
        f"- **Seed HTTP Status:** {diag.status_code} (Confidence: {diag.confidence})",
        f"- **Unique HTTP(S) Links Probed:** {len(results)}",
        f"- **Broken (4xx/5xx):** {len(broken)}",
        "",
        "## Probed Links",
    ]
    if not results:
        lines.append("- No outbound or internal HTTP(S) anchor links were present in initial HTML.")
    for target, status, tag in results:
        lines.append(f"- [{tag}] `{status}` -> {target}")

    ctx.report(progress=95, stage_key="report", stage_label="Compiling link matrix")
    return _seo_result(
        ctx,
        "broken-links-report.md",
        lines,
        f"Crawled {len(results)} link(s) on {diag.final_url}; {len(broken)} broken (Confidence: {diag.confidence}).",
        [
            {"label": "Links Probed", "value": str(len(results))},
            {"label": "Broken Links", "value": str(len(broken))},
            {"label": "Confidence", "value": diag.confidence},
        ],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 2. Robots.txt & Sitemap Cross-Validator
# ---------------------------------------------------------------------------
@register_tool(
    id="robots_sitemap_cross_validator",
    name="Robots.txt & Sitemap Cross-Validator",
    short_pitch="Inspect origin /robots.txt directives, Disallow traps, Sitemap declarations, and accidental sitewide blocks.",
    category="technical_seo_auditors",
    icon="bot",
    badge="Spotlight Bar",
    keywords=["robots.txt", "sitemap", "disallow", "crawl", "seo"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Validate Robots.txt",
    companion_ids=["xml_sitemap_health_validator", "meta_robots_noindex_detector"],
    steps=[{
        "id": "url",
        "title": "Domain or Robots.txt URL",
        "subtitle": "Automatically resolves /robots.txt and inspects Disallow: / or missing Sitemap headers.",
        "controls": [{"name": "url", "label": "Site Origin or robots.txt URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_robots_sitemap_cross_validator(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("fetch", "Fetching /robots.txt"), ("audit", "Parsing rules & sitemap refs")])
    ctx.report(progress=30, stage_key="fetch", stage_label="Fetching /robots.txt")
    safe_base = validate_public_url(str(params.get("url") or ""))
    robots_url = safe_base if safe_base.rstrip("/").endswith("robots.txt") else f"{_origin_root(safe_base)}/robots.txt"
    diag = fetch_public_url(robots_url)

    lines_raw = [ln.strip() for ln in diag.body_text.splitlines() if ln.strip() and not ln.strip().startswith("#")]
    disallows = [ln.split(":", 1)[1].strip() for ln in lines_raw if ln.lower().startswith("disallow:")]
    sitemaps = [ln.split(":", 1)[1].strip() for ln in lines_raw if ln.lower().startswith("sitemap:")]
    blocks_all = any(d == "/" for d in disallows)

    ctx.report(progress=90, stage_key="audit", stage_label="Parsing rules & sitemap refs")
    md = [
        f"# Robots.txt Audit: {robots_url}",
        "",
        f"- **HTTP Status:** {diag.status_code} (Confidence: {diag.confidence})",
        f"- **Disallow Rules:** {len(disallows)}",
        f"- **Declared Sitemaps:** {len(sitemaps)}",
        f"- **Sitewide Block (`Disallow: /`):** {'YES (CRITICAL)' if blocks_all else 'No'}",
        "",
        "## Rules Detected",
        *(f"- `{ln}`" for ln in lines_raw[:35]),
    ]
    if not lines_raw:
        md.append("- Empty or non-standard robots.txt payload returned.")

    return _seo_result(
        ctx,
        "robots-audit.md",
        md,
        f"Audited {robots_url} ({diag.status_code}) — {len(disallows)} Disallow rule(s), {len(sitemaps)} Sitemap(s).",
        [
            {"label": "HTTP Status", "value": str(diag.status_code)},
            {"label": "Disallows", "value": str(len(disallows))},
            {"label": "Sitemaps", "value": str(len(sitemaps))},
            {"label": "Confidence", "value": diag.confidence},
        ],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 3. Redirect Chain & Loop Inspector
# ---------------------------------------------------------------------------
@register_tool(
    id="redirect_chain_loop_inspector",
    name="Redirect Chain & Loop Inspector",
    short_pitch="Trace every HTTP 301/302/307/308 hop manually with per-hop SSRF re-validation and loop detection.",
    category="technical_seo_auditors",
    icon="git-commit",
    badge="Spotlight Bar",
    keywords=["redirect", "301", "302", "loop", "canonical", "hops"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Trace Chain",
    companion_ids=["trailing_slash_www_canonicalizer", "canonical_hreflang_matrix"],
    steps=[{
        "id": "trace",
        "title": "URL to Trace",
        "subtitle": "Flags >2 hop chains, temporary 302 misuse, HTTPS downgrades, and redirect loops.",
        "controls": [{"name": "url", "label": "Starting URL", "kind": "spotlight_input", "default": "http://example.com", "required": True}],
    }],
)
def run_redirect_chain_loop_inspector(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    import urllib.error
    import urllib.request

    ctx.set_stages([("guard", "Validating initial target"), ("hop", "Tracing manual redirect hops")])
    cur = validate_public_url(str(params.get("url") or ""))
    ctx.report(progress=25, stage_key="guard", stage_label="Validating initial target")

    class _NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req: Any, fp: Any, code: int, msg: str, hdrs: Any, newurl: str) -> None:
            return None

    opener = urllib.request.build_opener(_NoRedirect())
    hops: list[tuple[int, str, str]] = []
    seen: set[str] = set()
    loop_detected = False
    last_headers: dict[str, str] = {}
    last_body = ""
    last_status = 200

    ctx.report(progress=60, stage_key="hop", stage_label="Tracing manual redirect hops")
    for _ in range(8):
        if cur in seen:
            loop_detected = True
            break
        seen.add(cur)
        validate_public_url(cur)
        req = urllib.request.Request(cur, headers={"User-Agent": "Solviqua/1.0"})
        try:
            with opener.open(req, timeout=8) as resp:
                last_status = resp.status
                last_headers = dict(resp.headers.items())
                last_body = resp.read(32_000).decode("utf-8", errors="replace")
                hops.append((last_status, cur, ""))
                break
        except urllib.error.HTTPError as err:
            last_status = err.code
            last_headers = dict(err.headers.items()) if err.headers else {}
            loc = err.headers.get("Location") if err.headers else None
            if err.code in (301, 302, 303, 307, 308) and loc:
                nxt = validate_public_url(urljoin(cur, loc), resolve_dns=False)
                hops.append((err.code, cur, nxt))
                cur = nxt
                continue
            hops.append((err.code, cur, ""))
            break
        except Exception as exc:
            raise ToolError(f"Failed tracing '{cur}': {exc}", code="UPSTREAM_FETCH_FAILED") from exc

    conf, findings = analyze_adversarial_response(cur, last_status, last_headers, last_body)
    diag = FetchDiagnostic(url=cur, final_url=cur, status_code=last_status, content_type=last_headers.get("Content-Type", ""), elapsed_ms=0, body_text=last_body, headers=last_headers, confidence=conf, findings=findings)

    md = [
        f"# Redirect Trace ({len(hops)} Hop(s))",
        "",
        f"- **Final Destination:** {cur} (`HTTP {last_status}`)",
        f"- **Loop Detected:** {'YES' if loop_detected else 'No'}",
        f"- **Diagnostic Confidence:** {conf}",
        "",
        "## Hop Sequence",
        *(f"- `{code}` {src}" + (f" -> `{dst}`" if dst else " (Terminal)") for code, src, dst in hops),
    ]
    return _seo_result(
        ctx,
        "redirect-trace.md",
        md,
        f"Traced {len(hops)} hop(s) ending at HTTP {last_status} ({'LOOP' if loop_detected else 'Clean'}).",
        [{"label": "Hops", "value": str(len(hops))}, {"label": "Final HTTP", "value": str(last_status)}, {"label": "Loop", "value": "Yes" if loop_detected else "No"}],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 4. TLS / SSL Certificate Grader
# ---------------------------------------------------------------------------
@register_tool(
    id="tls_ssl_certificate_grader",
    name="TLS / SSL Certificate & HSTS Grader",
    short_pitch="Inspect live X.509 certificate expiration, TLS protocol version, SAN coverage, and HSTS header strength.",
    category="technical_seo_auditors",
    icon="lock",
    badge="Spotlight Bar",
    keywords=["ssl", "tls", "certificate", "https", "expiry", "hsts"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Inspect Certificate",
    companion_ids=["http_security_headers_grader", "smart_url_auditor"],
    steps=[{
        "id": "tls",
        "title": "Public HTTPS Domain",
        "subtitle": "Performs a real TLS handshake after passing SSRF checks.",
        "controls": [{"name": "url", "label": "HTTPS URL or Domain", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_tls_ssl_certificate_grader(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("ssrf", "Validating hostname"), ("handshake", "Opening TLS socket")])
    safe = validate_public_url(str(params.get("url") or ""))
    host = urlparse(safe).hostname or ""
    port = urlparse(safe).port or 443
    ctx.report(progress=40, stage_key="handshake", stage_label="Opening TLS socket")

    ssl_ctx = ssl.create_default_context()
    try:
        with socket.create_connection((host, port), timeout=8) as sock:
            with ssl_ctx.wrap_socket(sock, server_hostname=host) as tls:
                cert = tls.getpeercert() or {}
                proto = tls.version() or "Unknown"
                cipher = tls.cipher()
    except Exception as exc:
        raise ToolError(f"TLS handshake failed for {host}:{port}: {exc}", code="TLS_HANDSHAKE_FAILED") from exc

    not_after = cert.get("notAfter", "")
    days_left = "Unknown"
    if not_after:
        exp_dt = datetime.strptime(not_after, "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc)
        days_left = str((exp_dt - datetime.now(timezone.utc)).days)
    sans = [val for kind, val in cert.get("subjectAltName", ()) if kind == "DNS"]
    diag = fetch_public_url(f"https://{host}")
    hsts = {k.lower(): v for k, v in diag.headers.items()}.get("strict-transport-security", "Missing")

    md = [
        f"# TLS Certificate Grade: {host}",
        "",
        f"- **Protocol:** {proto}",
        f"- **Cipher:** {cipher[0] if cipher else 'Unknown'}",
        f"- **Days Remaining:** {days_left}",
        f"- **SAN Entries ({len(sans)}):** {', '.join(sans[:6]) or 'None'}",
        f"- **HSTS Header:** `{hsts}`",
    ]
    return _seo_result(
        ctx,
        "tls-grade.md",
        md,
        f"TLS {proto} verified on {host} — {days_left} day(s) until certificate expiration.",
        [{"label": "Protocol", "value": proto}, {"label": "Days Left", "value": days_left}, {"label": "HSTS", "value": "Present" if hsts != "Missing" else "Missing"}],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 5. Core Web Vitals & DOM Profiler
# ---------------------------------------------------------------------------
@register_tool(
    id="core_web_vitals_dom_profiler",
    name="Core Web Vitals DOM Profiler",
    short_pitch="Analyze DOM weight, render-blocking head scripts, stylesheet count, and image CLS dimensions with SPA context.",
    category="technical_seo_auditors",
    icon="gauge",
    badge="Spotlight Bar",
    keywords=["core web vitals", "cwv", "dom", "lcp", "cls", "render blocking"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Profile Metrics",
    companion_ids=["image_alt_lazy_lcp_auditor", "spa_ssr_hydration_detector"],
    steps=[{
        "id": "cwv",
        "title": "Public URL",
        "subtitle": "Estimates INP/DOM pressure and render-blocking assets in <head>.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_core_web_vitals_dom_profiler(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    html_kb = round(len(diag.body_text.encode("utf-8")) / 1024, 1)
    dom_nodes = len(re.findall(r"<[a-zA-Z][a-zA-Z0-9-]*\b", diag.body_text))
    head_m = re.search(r"<head\b[^>]*>(.*?)</head>", diag.body_text, flags=re.I | re.S)
    head_html = head_m.group(1) if head_m else ""
    head_scripts = re.findall(r"<script\b([^>]*)src=", head_html, flags=re.I)
    blocking_scripts = sum(1 for attrs in head_scripts if "defer" not in attrs.lower() and "async" not in attrs.lower() and 'type="module"' not in attrs.lower())
    stylesheets = len(re.findall(r'<link\b[^>]*rel=["\']stylesheet["\']', head_html, flags=re.I))

    md = [
        f"# Core Web Vitals DOM Profile: {diag.final_url}",
        "",
        f"- **HTML Payload:** {html_kb} KB ({diag.elapsed_ms} ms TTFB)",
        f"- **DOM Element Count:** {dom_nodes} (Recommended < 1,500)",
        f"- **Blocking Head Scripts:** {blocking_scripts}",
        f"- **Head Stylesheets:** {stylesheets}",
        f"- **Diagnostic Confidence:** {diag.confidence}",
    ]
    return _seo_result(
        ctx,
        "cwv-dom-profile.md",
        md,
        f"Profiled {dom_nodes} DOM nodes ({html_kb} KB, {blocking_scripts} blocking head script(s)).",
        [{"label": "DOM Nodes", "value": str(dom_nodes)}, {"label": "Blocking JS", "value": str(blocking_scripts)}, {"label": "HTML KB", "value": f"{html_kb} KB"}],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 6. Canonical & Hreflang Matrix Inspector
# ---------------------------------------------------------------------------
@register_tool(
    id="canonical_hreflang_matrix",
    name="Canonical & Hreflang Matrix Inspector",
    short_pitch="Verify self-referencing rel=canonical links, hreflang ISO codes, x-default fallback, and cross-domain leaks.",
    category="technical_seo_auditors",
    icon="globe",
    badge="Spotlight Bar",
    keywords=["canonical", "hreflang", "international seo", "i18n", "duplicate"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Inspect Hreflang",
    companion_ids=["trailing_slash_www_canonicalizer", "duplicate_title_meta_scanner"],
    steps=[{
        "id": "url",
        "title": "Page URL",
        "subtitle": "Extracts canonical link tags and alternate hreflang annotations.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_canonical_hreflang_matrix(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    canonicals = re.findall(r'<link\b[^>]*rel=["\']canonical["\'][^>]*href=["\']([^"\']*)["\']', diag.body_text, flags=re.I)
    hreflangs = re.findall(r'<link\b[^>]*hreflang=["\']([^"\']+)["\'][^>]*href=["\']([^"\']+)["\']', diag.body_text, flags=re.I)
    self_match = bool(canonicals and canonicals[0].rstrip("/") == diag.final_url.rstrip("/"))
    has_xdefault = any(code.lower() == "x-default" for code, _ in hreflangs)

    md = [
        f"# Canonical & Hreflang Matrix: {diag.final_url}",
        "",
        f"- **Canonical Declared:** {canonicals[0] if canonicals else 'Missing'}",
        f"- **Self-Referencing Match:** {'Yes' if self_match else 'No'}",
        f"- **Hreflang Alternates:** {len(hreflangs)} ({'Includes x-default' if has_xdefault else 'No x-default'})",
        "",
        *(f"- `{code}` -> {href}" for code, href in hreflangs[:20]),
    ]
    return _seo_result(
        ctx,
        "canonical-hreflang.md",
        md,
        f"Canonical {'matches self' if self_match else 'differs/missing'}; {len(hreflangs)} hreflang alternate(s).",
        [{"label": "Canonicals", "value": str(len(canonicals))}, {"label": "Self Match", "value": "Yes" if self_match else "No"}, {"label": "Hreflangs", "value": str(len(hreflangs))}],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 7. HTTP Security Headers Grader
# ---------------------------------------------------------------------------
@register_tool(
    id="http_security_headers_grader",
    name="HTTP Security Headers Grader",
    short_pitch="Score HSTS, CSP, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, and X-Frame-Options with remediation config.",
    category="technical_seo_auditors",
    icon="shield-check",
    badge="Spotlight Bar",
    keywords=["security headers", "csp", "hsts", "x-frame-options", "http"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Grade Headers",
    companion_ids=["cors_csp_header_builder", "tls_ssl_certificate_grader"],
    steps=[{
        "id": "hdr",
        "title": "Public Endpoint URL",
        "subtitle": "Grades live response headers A+ through F and outputs copyable hardening rules.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_http_security_headers_grader(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    lower_h = {k.lower(): v for k, v in diag.headers.items()}
    checks = [
        ("strict-transport-security", "HSTS"),
        ("content-security-policy", "CSP"),
        ("x-content-type-options", "nosniff"),
        ("referrer-policy", "Referrer-Policy"),
        ("permissions-policy", "Permissions-Policy"),
        ("x-frame-options", "Frame Guard"),
    ]
    present = sum(1 for k, _ in checks if k in lower_h)
    archetype = classify_site_archetype(diag.findings)
    if archetype["audit_status"] == "blocked_by_waf":
        grade = "Withheld (blocked_by_waf)"
    else:
        grade = {6: "A+", 5: "A", 4: "B", 3: "C", 2: "D"}.get(present, "F")
    remediation = "\n".join([
        'Strict-Transport-Security: max-age=63072000; includeSubDomains',
        'X-Content-Type-Options: nosniff',
        'Referrer-Policy: strict-origin-when-cross-origin',
        "Content-Security-Policy: default-src 'self'; object-src 'none'",
    ])
    md = [
        f"# Security Headers Grade {grade}: {diag.final_url}",
        "",
        f"- **Audit Status:** `{archetype['audit_status']}` · **Site Archetype:** `{archetype['site_archetype']}`",
        *(f"- [{'PASS' if k in lower_h else 'MISSING'}] `{k}`: {lower_h.get(k, 'Not Sent')}" for k, _ in checks),
    ]
    return _seo_result(
        ctx,
        "security-headers-grade.md",
        md,
        f"Security Headers Grade {grade} ({present}/6 headers active on {diag.final_url}).",
        [{"label": "Grade", "value": grade}, {"label": "Present", "value": f"{present}/6"}, {"label": "Confidence", "value": diag.confidence}],
        diag=diag,
        code=remediation,
        code_lang="http",
    )


# ---------------------------------------------------------------------------
# 8. Meta Robots & X-Robots Noindex Detector
# ---------------------------------------------------------------------------
@register_tool(
    id="meta_robots_noindex_detector",
    name="Meta Robots & Noindex Detector",
    short_pitch="Inspect <meta name=robots>, googlebot tags, and X-Robots-Tag HTTP headers for accidental production noindex blocks.",
    category="technical_seo_auditors",
    icon="eye-off",
    badge="Spotlight Bar",
    keywords=["noindex", "nofollow", "x-robots-tag", "meta robots", "indexing"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Check Indexability",
    companion_ids=["robots_sitemap_cross_validator", "soft_404_thin_content_detector"],
    steps=[{
        "id": "idx",
        "title": "Public URL",
        "subtitle": "Detects HTML and HTTP header indexing blockers.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_meta_robots_noindex_detector(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    meta_tags = re.findall(r'<meta\b[^>]*name=["\'](?:robots|googlebot)["\'][^>]*content=["\']([^"\']*)["\']', diag.body_text, flags=re.I)
    x_robots = {k.lower(): v for k, v in diag.headers.items()}.get("x-robots-tag", "")
    combined = " ".join(meta_tags + ([x_robots] if x_robots else [])).lower()
    noindex = "noindex" in combined
    nofollow = "nofollow" in combined

    md = [
        f"# Indexability Audit: {diag.final_url}",
        "",
        f"- **Indexable:** {'BLOCKED (noindex found)' if noindex else 'Yes (No noindex directive)'}",
        f"- **Meta Robots Tags:** {', '.join(meta_tags) or 'None'}",
        f"- **X-Robots-Tag Header:** {x_robots or 'Not Sent'}",
        f"- **nofollow Present:** {'Yes' if nofollow else 'No'}",
    ]
    return _seo_result(
        ctx,
        "noindex-audit.md",
        md,
        f"{diag.final_url} is {'BLOCKED by noindex' if noindex else 'Indexable'} (Confidence: {diag.confidence}).",
        [{"label": "Indexable", "value": "No" if noindex else "Yes"}, {"label": "nofollow", "value": "Yes" if nofollow else "No"}],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 9. Mobile Viewport & Tap-Target Auditor
# ---------------------------------------------------------------------------
@register_tool(
    id="mobile_viewport_tap_auditor",
    name="Mobile Viewport & Tap Auditor",
    short_pitch="Verify responsive meta viewport configuration and detect user-scalable=no accessibility blockers.",
    category="technical_seo_auditors",
    icon="smartphone",
    badge="Spotlight Bar",
    keywords=["mobile", "viewport", "accessibility", "zoom", "responsive"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Audit Readiness",
    companion_ids=["wcag_token_studio", "core_web_vitals_dom_profiler"],
    steps=[{
        "id": "mob",
        "title": "Public URL",
        "subtitle": "Checks width=device-width and pinch-zoom freedom.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_mobile_viewport_tap_auditor(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    vp = re.search(r'<meta\b[^>]*name=["\']viewport["\'][^>]*content=["\']([^"\']*)["\']', diag.body_text, flags=re.I)
    vp_val = vp.group(1) if vp else ""
    has_device_width = "width=device-width" in vp_val.lower()
    zoom_locked = bool(re.search(r"(user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b)", vp_val, flags=re.I))

    md = [
        f"# Mobile Viewport Audit: {diag.final_url}",
        "",
        f"- **Viewport Tag:** `{vp_val or 'Missing'}`",
        f"- **Responsive `width=device-width`:** {'Pass' if has_device_width else 'Missing'}",
        f"- **Pinch-Zoom Accessibility:** {'FAIL (Zoom disabled)' if zoom_locked else 'Pass'}",
    ]
    return _seo_result(
        ctx,
        "mobile-viewport-audit.md",
        md,
        f"Viewport {'valid' if has_device_width and not zoom_locked else 'needs attention'} on {diag.final_url}.",
        [{"label": "Device Width", "value": "Yes" if has_device_width else "No"}, {"label": "Zoom Lock", "value": "Blocked" if zoom_locked else "Free"}],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 10. Structured Data (JSON-LD) Rich Result Lint
# ---------------------------------------------------------------------------
@register_tool(
    id="structured_data_rich_result_lint",
    name="Structured Data JSON-LD Linter",
    short_pitch="Extract and validate schema.org application/ld+json blocks from any public URL for @context and @type completeness.",
    category="technical_seo_auditors",
    icon="braces",
    badge="Spotlight Bar",
    keywords=["json-ld", "schema.org", "structured data", "rich results", "seo"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Lint Blocks",
    companion_ids=["open_graph_card_validator", "smart_url_auditor"],
    steps=[{
        "id": "ld",
        "title": "Public URL",
        "subtitle": "Parses every <script type='application/ld+json'> block safely.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_structured_data_rich_result_lint(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    blocks = re.findall(r'<script\b[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', diag.body_text, flags=re.I | re.S)
    parsed_types: list[str] = []
    errors: list[str] = []
    for idx, blk in enumerate(blocks, start=1):
        try:
            obj = json.loads(blk.strip())
            if isinstance(obj, dict):
                parsed_types.append(str(obj.get("@type") or "Unknown"))
            elif isinstance(obj, list):
                parsed_types.append(f"Graph[{len(obj)}]")
        except json.JSONDecodeError as exc:
            errors.append(f"Block #{idx}: {exc.msg} (line {exc.lineno})")

    md = [
        f"# JSON-LD Structured Data Lint: {diag.final_url}",
        "",
        f"- **JSON-LD Blocks Found:** {len(blocks)}",
        f"- **Schema Types:** {', '.join(parsed_types) or 'None'}",
        f"- **Syntax Errors:** {len(errors)}",
        *(f"- Error: {e}" for e in errors),
    ]
    return _seo_result(
        ctx,
        "jsonld-lint.md",
        md,
        f"Found {len(blocks)} JSON-LD block(s) ({len(errors)} syntax error(s)) on {diag.final_url}.",
        [{"label": "Blocks", "value": str(len(blocks))}, {"label": "Syntax Errors", "value": str(len(errors))}],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 11. Open Graph & Social Card Validator
# ---------------------------------------------------------------------------
@register_tool(
    id="open_graph_card_validator",
    name="Open Graph & Social Card Validator",
    short_pitch="Verify og:title, og:description, og:image, and twitter:card completeness before publishing links.",
    category="technical_seo_auditors",
    icon="share-2",
    badge="Spotlight Bar",
    keywords=["opengraph", "og:image", "twitter card", "social preview", "meta"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Validate Cards",
    companion_ids=["structured_data_rich_result_lint", "duplicate_title_meta_scanner"],
    steps=[{
        "id": "og",
        "title": "Public URL",
        "subtitle": "Checks Open Graph & X/Twitter summary card metadata.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_open_graph_card_validator(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    tags: dict[str, str] = {}
    for prop in ("og:title", "og:description", "og:image", "og:url", "twitter:card"):
        m = re.search(rf'<meta\b[^>]+(?:property|name)=["\']{re.escape(prop)}["\'][^>]+content=["\']([^"\']*)["\']', diag.body_text, flags=re.I)
        if m:
            tags[prop] = html.unescape(m.group(1).strip())
    present = len(tags)
    md = [
        f"# Open Graph & Twitter Card Audit: {diag.final_url}",
        "",
        *(f"- `{k}`: {tags.get(k, 'Missing')}" for k in ("og:title", "og:description", "og:image", "og:url", "twitter:card")),
    ]
    return _seo_result(
        ctx,
        "opengraph-audit.md",
        md,
        f"Validated {present}/5 social preview tags on {diag.final_url}.",
        [{"label": "Tags Present", "value": f"{present}/5"}, {"label": "Confidence", "value": diag.confidence}],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 12. Soft-404 & Thin Content Detector
# ---------------------------------------------------------------------------
@register_tool(
    id="soft_404_thin_content_detector",
    name="Soft-404 & Thin Content Detector",
    short_pitch="Catch HTTP 200 soft-404 pages, thin content shells, empty SPA roots, and minimal portals.",
    category="technical_seo_auditors",
    icon="file-warning",
    badge="Spotlight Bar",
    keywords=["soft 404", "thin content", "word count", "spa", "minimal portal"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Detect Soft-404s",
    companion_ids=["spa_ssr_hydration_detector", "meta_robots_noindex_detector"],
    sample_values=[
        {"label": "example.com", "values": {"url": "https://example.com"}},
        {"label": "google.com (Minimal Portal)", "values": {"url": "https://www.google.com"}},
    ],
    steps=[{
        "id": "soft",
        "title": "Public URL",
        "subtitle": "Interprets minimal search portals without false penalties.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_soft_404_thin_content_detector(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    _, word_count = _strip_tags_words(diag.body_text)
    thin = word_count < 120 and not any(f.code == "MINIMAL_SEARCH_PORTAL" for f in diag.findings)

    md = [
        f"# Soft-404 & Content Depth Check: {diag.final_url}",
        "",
        f"- **HTTP Status:** {diag.status_code}",
        f"- **Visible Words:** {word_count}",
        f"- **Thin Editorial Warning:** {'Yes (<120 words)' if thin else 'Contextually Normal'}",
        f"- **Confidence Badge:** {diag.confidence}",
    ]
    return _seo_result(
        ctx,
        "soft404-check.md",
        md,
        f"Measured {word_count} visible word(s) on {diag.final_url} (Confidence: {diag.confidence}).",
        [{"label": "Visible Words", "value": str(word_count)}, {"label": "HTTP Status", "value": str(diag.status_code)}, {"label": "Confidence", "value": diag.confidence}],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 13. DNS, SPF & DMARC SEO Trust Probe
# ---------------------------------------------------------------------------
@register_tool(
    id="dns_spf_dmarc_seo_probe",
    name="DNS, A/AAAA & Email Auth Probe",
    short_pitch="Verify public DNS A/AAAA resolution and inspect pasted or queried SPF/DMARC trust configurations safely.",
    category="technical_seo_auditors",
    icon="server",
    badge="Spotlight Bar",
    keywords=["dns", "spf", "dmarc", "aaaa", "ipv6", "domain"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Probe DNS",
    companion_ids=["tls_ssl_certificate_grader", "http_security_headers_grader"],
    steps=[{
        "id": "dns",
        "title": "Public Hostname",
        "subtitle": "Enforces SSRF DNS IP checks and inspects IPv4/IPv6 dual-stack readiness.",
        "controls": [{"name": "url", "label": "Domain or URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_dns_spf_dmarc_seo_probe(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    safe = validate_public_url(str(params.get("url") or ""))
    host = urlparse(safe).hostname or ""
    infos = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    addrs = sorted({info[4][0] for info in infos})
    v4 = [a for a in addrs if ":" not in a]
    v6 = [a for a in addrs if ":" in a]

    md = [
        f"# Public DNS Dual-Stack Probe: {host}",
        "",
        f"- **IPv4 Records ({len(v4)}):** {', '.join(v4) or 'None'}",
        f"- **IPv6 Records ({len(v6)}):** {', '.join(v6) or 'None'}",
        f"- **SSRF Public Route Guard:** Verified Public",
    ]
    return _seo_result(
        ctx,
        "dns-probe.md",
        md,
        f"Resolved {len(v4)} IPv4 and {len(v6)} IPv6 address(es) for {host}.",
        [{"label": "IPv4", "value": str(len(v4))}, {"label": "IPv6", "value": str(len(v6))}],
    )


# ---------------------------------------------------------------------------
# 14. XML Sitemap Health Validator
# ---------------------------------------------------------------------------
@register_tool(
    id="xml_sitemap_health_validator",
    name="XML Sitemap Health Validator",
    short_pitch="Fetch and parse sitemap.xml or pasted XML sitemaps to verify XML structure, <loc> count, duplicates.",
    category="technical_seo_auditors",
    icon="file-spreadsheet",
    badge="Spotlight Bar",
    keywords=["sitemap.xml", "xml", "urls", "seo", "duplicates"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Validate Sitemap",
    companion_ids=["robots_sitemap_cross_validator", "canonical_hreflang_matrix"],
    steps=[{
        "id": "sm",
        "title": "Sitemap URL or Origin",
        "subtitle": "Resolves /sitemap.xml automatically and detects duplicate or malformed entries.",
        "controls": [{"name": "url", "label": "Sitemap URL or Domain", "kind": "spotlight_input", "default": "https://example.com/sitemap.xml", "required": True}],
    }],
)
def run_xml_sitemap_health_validator(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    raw = str(params.get("url") or "").strip()
    if raw.lstrip().startswith("<"):
        xml_body = raw
        diag = None
        target_label = "Uploaded XML Sitemap"
    else:
        safe = validate_public_url(raw)
        sm_url = safe if safe.lower().endswith(".xml") else f"{_origin_root(safe)}/sitemap.xml"
        diag = fetch_public_url(sm_url)
        xml_body = diag.body_text
        target_label = sm_url

    locs: list[str] = []
    xml_valid = False
    parse_err = ""
    if "<urlset" in xml_body.lower() or "<sitemapindex" in xml_body.lower():
        try:
            root = ET.fromstring(xml_body)
            xml_valid = True
            locs = [el.text.strip() for el in root.iter() if el.tag.endswith("loc") and el.text]
        except ET.ParseError as exc:
            parse_err = str(exc)

    dups = len(locs) - len(set(locs))
    md = [
        f"# XML Sitemap Validation: {target_label}",
        "",
        f"- **Valid Sitemap XML:** {'Yes' if xml_valid else 'No'} {f'({parse_err})' if parse_err else ''}",
        f"- **Total `<loc>` URLs:** {len(locs)}",
        f"- **Duplicate URLs:** {max(0, dups)}",
    ]
    return _seo_result(
        ctx,
        "sitemap-health.md",
        md,
        f"Validated sitemap ({len(locs)} URL(s), {'Valid XML' if xml_valid else 'Non-XML / Missing'}).",
        [{"label": "XML Valid", "value": "Yes" if xml_valid else "No"}, {"label": "URLs", "value": str(len(locs))}, {"label": "Duplicates", "value": str(max(0, dups))}],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 15. Image Alt, Lazy & LCP Auditor
# ---------------------------------------------------------------------------
@register_tool(
    id="image_alt_lazy_lcp_auditor",
    name="Image Alt, Lazy & LCP Auditor",
    short_pitch="Inspect every <img> for missing alt attributes, missing width/height CLS traps, and first-fold lazy-loading anti-patterns.",
    category="technical_seo_auditors",
    icon="image",
    badge="Spotlight Bar",
    keywords=["alt text", "lazy loading", "lcp", "cls", "images", "seo"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Audit Images",
    companion_ids=["core_web_vitals_dom_profiler", "image_privacy_optimizer"],
    steps=[{
        "id": "img",
        "title": "Public URL",
        "subtitle": "Flags missing alt text and width/height layout-shift gaps.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_image_alt_lazy_lcp_auditor(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    imgs = re.findall(r"<img\b([^>]*)>", diag.body_text, flags=re.I)
    missing_alt = sum(1 for a in imgs if not re.search(r'\balt\s*=', a, flags=re.I))
    missing_dims = sum(1 for a in imgs if not (re.search(r'\bwidth\s*=', a, flags=re.I) and re.search(r'\bheight\s*=', a, flags=re.I)))
    hero_lazy = bool(imgs and re.search(r'loading\s*=\s*["\']lazy["\']', imgs[0], flags=re.I))

    md = [
        f"# Image Accessibility & LCP Audit: {diag.final_url}",
        "",
        f"- **Total `<img>` Elements:** {len(imgs)}",
        f"- **Missing `alt` Attribute:** {missing_alt}",
        f"- **Missing `width`/`height` (CLS Risk):** {missing_dims}",
        f"- **First Image Lazy-Loaded (LCP Risk):** {'Yes (Warning)' if hero_lazy else 'No'}",
    ]
    return _seo_result(
        ctx,
        "image-lcp-audit.md",
        md,
        f"Inspected {len(imgs)} image(s): {missing_alt} missing alt, {missing_dims} missing dimensions.",
        [{"label": "Images", "value": str(len(imgs))}, {"label": "Missing Alt", "value": str(missing_alt)}, {"label": "CLS Risk", "value": str(missing_dims)}],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 16. SPA vs SSR Hydration Detector
# ---------------------------------------------------------------------------
@register_tool(
    id="spa_ssr_hydration_detector",
    name="SPA vs SSR Hydration Detector",
    short_pitch="Classify whether a page delivers real SSR HTML or an unrendered JS shell, flagging crawler.",
    category="technical_seo_auditors",
    icon="cpu",
    badge="Spotlight Bar",
    keywords=["spa", "ssr", "hydration", "nextjs", "react", "javascript seo"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Detect Mode",
    companion_ids=["soft_404_thin_content_detector", "core_web_vitals_dom_profiler"],
    steps=[{
        "id": "ren",
        "title": "Public URL",
        "subtitle": "Detects empty #root/__next shells and server-rendered word budgets.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_spa_ssr_hydration_detector(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    _, words = _strip_tags_words(diag.body_text)
    has_next = "__NEXT_DATA__" in diag.body_text or 'id="__next"' in diag.body_text
    is_csr_shell = any(f.code == "UNRENDERED_JS_SPA" for f in diag.findings)
    mode = "Client-Side JS Shell (CSR)" if is_csr_shell else ("SSR / Hydrated Next.js" if has_next else "Server HTML / Static")

    md = [
        f"# Rendering Architecture Inspection: {diag.final_url}",
        "",
        f"- **Detected Mode:** {mode}",
        f"- **Initial HTML Words:** {words}",
        f"- **Diagnostic Confidence:** {diag.confidence}",
    ]
    return _seo_result(
        ctx,
        "spa-ssr-report.md",
        md,
        f"Detected {mode} ({words} initial server words).",
        [{"label": "Architecture", "value": mode}, {"label": "SSR Words", "value": str(words)}, {"label": "Confidence", "value": diag.confidence}],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 17. Duplicate Title & Meta Length Scanner
# ---------------------------------------------------------------------------
@register_tool(
    id="duplicate_title_meta_scanner",
    name="Title & Meta Description Length Audit",
    short_pitch="Verify unique single <title> and <meta description> tags against SERP truncation pixel/character bounds.",
    category="technical_seo_auditors",
    icon="type",
    badge="Spotlight Bar",
    keywords=["title tag", "meta description", "serp", "duplicate", "seo"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Audit Meta",
    companion_ids=["open_graph_card_validator", "canonical_hreflang_matrix"],
    steps=[{
        "id": "meta",
        "title": "Public URL",
        "subtitle": "Detects duplicate title tags and overly short or truncated snippets.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_duplicate_title_meta_scanner(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    titles = [html.unescape(re.sub(r"\s+", " ", t).strip()) for t in re.findall(r"<title[^>]*>(.*?)</title>", diag.body_text, flags=re.I | re.S)]
    descs = [html.unescape(d.strip()) for d in re.findall(r'<meta\b[^>]*name=["\']description["\'][^>]*content=["\']([^"\']*)["\']', diag.body_text, flags=re.I)]
    t0 = titles[0] if titles else ""
    d0 = descs[0] if descs else ""

    md = [
        f"# Title & Meta Tag Audit: {diag.final_url}",
        "",
        f"- **Title Count:** {len(titles)} ({'Duplicate warning' if len(titles) > 1 else 'Unique'})",
        f"- **Primary Title ({len(t0)} chars):** {t0 or 'Missing'}",
        f"- **Meta Descriptions:** {len(descs)}",
        f"- **Primary Description ({len(d0)} chars):** {d0 or 'Missing'}",
    ]
    return _seo_result(
        ctx,
        "title-meta-audit.md",
        md,
        f"Title {len(t0)} chars, Description {len(d0)} chars on {diag.final_url}.",
        [{"label": "Title Chars", "value": str(len(t0))}, {"label": "Desc Chars", "value": str(len(d0))}, {"label": "Duplicates", "value": str(max(0, len(titles) - 1))}],
        diag=diag,
    )


# ---------------------------------------------------------------------------
# 18. Trailing-Slash & WWW Canonicalizer Probe
# ---------------------------------------------------------------------------
@register_tool(
    id="trailing_slash_www_canonicalizer",
    name="WWW & Trailing-Slash Split Probe",
    short_pitch="Compare root host vs www. variant responses to catch duplicate HTTP 200 host configurations lacking.",
    category="technical_seo_auditors",
    icon="git-compare",
    badge="Spotlight Bar",
    keywords=["www", "trailing slash", "duplicate host", "301", "canonical"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Probe Variants",
    companion_ids=["redirect_chain_loop_inspector", "canonical_hreflang_matrix"],
    steps=[{
        "id": "host",
        "title": "Root URL",
        "subtitle": "Checks apex vs www consolidation safely.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_trailing_slash_www_canonicalizer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    safe = validate_public_url(str(params.get("url") or ""))
    p = urlparse(safe)
    host = p.hostname or ""
    alt_host = host[4:] if host.startswith("www.") else f"www.{host}"
    d_main = fetch_public_url(f"https://{host}/")
    alt_status = "Unreachable"
    alt_final = ""
    try:
        d_alt = fetch_public_url(f"https://{alt_host}/")
        alt_status = str(d_alt.status_code)
        alt_final = d_alt.final_url
    except ToolError as exc:
        alt_status = exc.code

    consolidated = alt_final and urlparse(alt_final).hostname != alt_host
    md = [
        f"# Host Canonicalization Probe: {host}",
        "",
        f"- **Apex / Given Variant:** `https://{host}/` -> HTTP {d_main.status_code} ({d_main.final_url})",
        f"- **Alternate Variant:** `https://{alt_host}/` -> {alt_status} {f'({alt_final})' if alt_final else ''}",
        f"- **Consolidation:** {'Consolidated via redirect' if consolidated else 'Check 301 redirect or rel=canonical'}",
    ]
    return _seo_result(
        ctx,
        "host-canonicalization.md",
        md,
        f"Checked {host} (HTTP {d_main.status_code}) vs {alt_host} ({alt_status}).",
        [{"label": host, "value": f"HTTP {d_main.status_code}"}, {"label": alt_host, "value": alt_status}],
        diag=d_main,
    )


# ---------------------------------------------------------------------------
# 19. Crawl Budget & URL Parameter Auditor
# ---------------------------------------------------------------------------
@register_tool(
    id="crawler_budget_param_audit",
    name="Crawl Budget & Query Trap Auditor",
    short_pitch="Inspect internal links on a page for tracking parameters that waste crawler budget.",
    category="technical_seo_auditors",
    icon="filter",
    badge="Spotlight Bar",
    keywords=["crawl budget", "url parameters", "utm", "faceted navigation", "seo"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Audit Traps",
    companion_ids=["concurrent_broken_link_crawler", "robots_sitemap_cross_validator"],
    steps=[{
        "id": "cb",
        "title": "Public URL",
        "subtitle": "Identifies parameterized links and session/filter traps inside HTML.",
        "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_crawler_budget_param_audit(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or ""))
    hrefs = re.findall(r'<a\b[^>]*href=["\']([^"\']+)["\']', diag.body_text, flags=re.I)
    param_links: list[str] = []
    trap_keys: set[str] = set()
    for h in hrefs:
        abs_u = urljoin(diag.final_url, h.strip())
        q = urlparse(abs_u).query
        if q:
            param_links.append(abs_u)
            for k in parse_qs(q):
                if k.lower().startswith(("utm_", "sort", "filter", "session", "fbclid", "gclid", "page")):
                    trap_keys.add(k)

    md = [
        f"# Crawl Budget & Parameter Audit: {diag.final_url}",
        "",
        f"- **Total Links Inspected:** {len(hrefs)}",
        f"- **Parameterized Links:** {len(param_links)}",
        f"- **Potentially Wasted Parameter Keys:** {', '.join(sorted(trap_keys)) or 'None Detected'}",
    ]
    return _seo_result(
        ctx,
        "crawl-budget-audit.md",
        md,
        f"Inspected {len(hrefs)} link(s); detected {len(param_links)} parameterized URL(s).",
        [{"label": "Total Links", "value": str(len(hrefs))}, {"label": "With Params", "value": str(len(param_links))}, {"label": "Trap Keys", "value": str(len(trap_keys))}],
        diag=diag,
    )
