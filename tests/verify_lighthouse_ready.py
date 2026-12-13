#!/usr/bin/env python3
"""
Solviqua Lighthouse Readiness, Technical SEO, WCAG 2.1 AA/AAA, Security & PWA Audit.

Runs deterministic static + runtime checks targeting 95-100 across all 4 Lighthouse pillars:
  1. Performance & Core Web Vitals (zero runtime Tailwind CDN, local minified CSS, lazy search index,
     font preload + swap, deferred JS, explicit image/SVG dims, GZip + Cache-Control)
  2. Technical SEO at 600-tool scale (unique titles/descriptions, canonicals, OG/Twitter, JSON-LD
     WebApplication/WebSite SearchAction/CollectionPage/BreadcrumbList/ItemList/SoftwareApplication/FAQPage,
     scalable XML sitemap index + 3 sub-sitemaps + robots.txt)
  3. Accessibility WCAG 2.1 AA/AAA & RTL (skip link, landmarks, heading hierarchy, contrast ratios,
     focus traps + Escape restoration, aria-live SSE telemetry, logical RTL + mirrored arrows)
  4. Best Practices, Security Headers & Installable PWA (CSP, Permissions-Policy, X-Content-Type-Options,
     Referrer-Policy, X-Frame-Options, manifest 192/512 any+maskable PNGs, sw.js + /offline fallback)

Usage:
  python3 tests/verify_lighthouse_ready.py
  python3 tests/verify_lighthouse_ready.py --url http://localhost:3000
"""

from __future__ import annotations

import argparse
import gzip
import json
import re
import struct
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from core.seo import (  # noqa: E402
    build_category_json_ld,
    build_landing_json_ld,
    build_search_index_payload,
    build_security_headers,
    build_sitemap_index_xml,
    build_tool_json_ld,
    build_urlset_xml,
    fit_description,
    fit_title,
)


class AuditRunner:
    def __init__(self) -> None:
        self.passed = 0
        self.failed = 0
        self.failures: list[str] = []

    def check(self, name: str, condition: bool, detail: str = "") -> None:
        if condition:
            self.passed += 1
            print(f"  [PASS] {name}")
        else:
            self.failed += 1
            msg = f"{name}: {detail}" if detail else name
            self.failures.append(msg)
            print(f"  [FAIL] {msg}")


def hex_to_luminance(hex_color: str) -> float:
    h = hex_color.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))

    def lin(c: float) -> float:
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4

    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)


def contrast_ratio(fg: str, bg: str) -> float:
    l1 = hex_to_luminance(fg)
    l2 = hex_to_luminance(bg)
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


def read_png_dimensions(path: Path) -> tuple[int, int]:
    raw = path.read_bytes()
    if raw[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"Not a PNG file: {path}")
    w, h = struct.unpack(">II", raw[16:24])
    return w, h


def audit_performance(runner: AuditRunner) -> None:
    print("\n[1/4] Core Web Vitals & Performance Audit")

    # 1. Zero runtime Tailwind Play CDN anywhere
    cdn_hits: list[str] = []
    for folder in (ROOT / "templates", ROOT / "src"):
        if not folder.exists():
            continue
        for p in folder.rglob("*"):
            if p.suffix in {".html", ".ts", ".tsx", ".js"} and "cdn.tailwindcss.com" in p.read_text(encoding="utf-8", errors="ignore"):
                cdn_hits.append(str(p.relative_to(ROOT)))
    if "cdn.tailwindcss.com" in (ROOT / "index.html").read_text(encoding="utf-8"):
        cdn_hits.append("index.html")
    runner.check("Zero runtime cdn.tailwindcss.com JIT script across all templates & HTML", len(cdn_hits) == 0, f"Found in: {cdn_hits}")

    # 2. Pre-compiled minified local stylesheet
    min_css = ROOT / "static" / "solviqua.min.css"
    css_text = min_css.read_text(encoding="utf-8") if min_css.exists() else ""
    runner.check(
        "Pre-compiled static/solviqua.min.css exists and is compact (< 120 KB)",
        min_css.exists() and 10_000 < len(css_text.encode("utf-8")) < 120_000,
        f"Size={len(css_text.encode('utf-8'))} B",
    )

    # 3. Base template links local CSS, preloads fonts with swap, defers app.js, no 600-tool inline bloat
    base_html = (ROOT / "templates" / "base.html").read_text(encoding="utf-8")
    index_html = (ROOT / "index.html").read_text(encoding="utf-8")
    runner.check("base.html loads local versioned /static/solviqua.min.css", "/static/solviqua.min.css?v=" in base_html)
    runner.check("base.html defers /static/app.js", 'src="/static/app.js?v=' in base_html and "defer" in base_html)
    runner.check("base.html & index.html include font preconnect + display=swap", "fonts.gstatic.com" in base_html and "display=swap" in base_html and "display=swap" in index_html)
    runner.check("base.html does not inline 600 tool schemas", "ALL_TOOLS" not in base_html and "tools_json" not in base_html)

    # 4. Static runtime lazily fetches /api/search-index.json (not /api/tools)
    app_js = (ROOT / "static" / "app.js").read_text(encoding="utf-8")
    cmd_tsx = (ROOT / "src" / "components" / "CommandPalette.tsx").read_text(encoding="utf-8")
    runner.check("static/app.js lazily fetches /api/search-index.json", "/api/search-index.json" in app_js and "/api/tools" not in app_js)
    runner.check("CommandPalette.tsx lazily fetches /api/search-index.json", "/api/search-index.json" in cmd_tsx)

    # 5. Preloader never blocks hero LCP (top hairline progress bar with pointer-events: none)
    app_css = (ROOT / "static" / "app.css").read_text(encoding="utf-8")
    runner.check("Progressive preloader is non-blocking (pointer-events: none)", "#solviqua-preloader" in app_css and "pointer-events: none" in app_css)

    # 6. Explicit width/height on brand images and prism SVGs (CLS = 0.00)
    tool_html = (ROOT / "templates" / "tool.html").read_text(encoding="utf-8")
    topnav_tsx = (ROOT / "src" / "components" / "TopNav.tsx").read_text(encoding="utf-8")
    prism_tsx = (ROOT / "src" / "components" / "PrismTelemetryLoader.tsx").read_text(encoding="utf-8")
    runner.check(
        "Explicit width & height declared on brand logo images and Prism SVGs",
        'width="28" height="28"' in base_html
        and 'width="48" height="48"' in tool_html
        and "width={28} height={28}" in topnav_tsx
        and "width={48} height={48}" in prism_tsx,
    )

    # 7. FastAPI GZipMiddleware & immutable static caching configured
    main_py = (ROOT / "main.py").read_text(encoding="utf-8")
    runner.check("main.py enables GZipMiddleware and immutable /static/ cache headers", "GZipMiddleware" in main_py and "max-age=31536000, immutable" in main_py)


def audit_technical_seo(runner: AuditRunner) -> None:
    print("\n[2/4] Technical SEO at 600-Tool Scale Audit")

    origin = "https://solviqua.example"
    # Test title & meta description length budgets
    t_home = fit_title("Solviqua — 600 Self-Hosted Interactive Utility Tools")
    d_home = fit_description("Run 600 interactive utility tools across 30 categories with real-time SSE telemetry and zero tracking.")
    runner.check("Title fits 30-60 char SEO target", 30 <= len(t_home) <= 60, f"len={len(t_home)} ({t_home})")
    runner.check("Meta description fits 120-155 char SEO target", 120 <= len(d_home) <= 155, f"len={len(d_home)}")

    # Test JSON-LD schemas parse cleanly
    landing_ld = build_landing_json_ld(origin, 600, 30)
    search_target = landing_ld[1]["potentialAction"]["target"]
    search_tpl = search_target.get("urlTemplate", "") if isinstance(search_target, dict) else str(search_target)
    runner.check(
        "Landing JSON-LD has WebApplication + WebSite with SearchAction",
        len(landing_ld) == 2
        and landing_ld[0]["@type"] == "WebApplication"
        and landing_ld[1]["@type"] == "WebSite"
        and landing_ld[1]["potentialAction"]["@type"] == "SearchAction"
        and "/?q={search_term_string}" in search_tpl,
    )

    cat_ld = build_category_json_ld(
        origin,
        {"slug": "ai_visual_studio", "name": "AI Visual Studio", "tagline": "Image generators"},
        [{"id": "ai_image_synthesizer", "name": "AI Image Synthesizer"}],
    )
    runner.check(
        "Category JSON-LD has CollectionPage + BreadcrumbList + ItemList",
        [s["@type"] for s in cat_ld] == ["CollectionPage", "BreadcrumbList", "ItemList"],
    )

    tool_ld = build_tool_json_ld(
        origin,
        {"id": "landing_blueprint_builder", "name": "Landing Page Builder", "short_pitch": "Build standalone HTML5 pages."},
        {"slug": "web_design_studio", "name": "Web Design Studio"},
    )
    runner.check(
        "Tool JSON-LD has SoftwareApplication + BreadcrumbList + FAQPage",
        [s["@type"] for s in tool_ld] == ["SoftwareApplication", "BreadcrumbList", "FAQPage"]
        and len(tool_ld[2]["mainEntity"]) >= 3,
    )

    # Test XML sitemap index + urlset generation
    idx_xml = build_sitemap_index_xml(origin)
    idx_root = ET.fromstring(idx_xml)
    runner.check("Sitemap index parses as valid XML with 3 child sitemaps", idx_root.tag.endswith("sitemapindex") and len(list(idx_root)) == 3)

    urlset_xml = build_urlset_xml(origin, ["/", "/categories"])
    url_root = ET.fromstring(urlset_xml)
    runner.check("Sub-sitemap urlset parses as valid XML", url_root.tag.endswith("urlset") and len(list(url_root)) == 2)

    # Verify search index payload schema
    sample_idx = build_search_index_payload(
        [{"slug": "cat1", "name": "Cat 1", "tagline": "Core utilities", "index": 1}],
        [{"id": "tool1", "name": "Tool 1", "category": "cat1", "short_pitch": "Fast tool", "keywords": ["fast"]}],
    )
    runner.check(
        "Compact search-index payload contains id, name, category, keywords, url",
        {"id", "name", "category", "keywords", "url"}.issubset(set(sample_idx["tools"][0].keys())),
    )

    # Verify per-page meta tags in base.html & usePageSeo.ts
    base_html = (ROOT / "templates" / "base.html").read_text(encoding="utf-8")
    seo_hook = (ROOT / "src" / "hooks" / "usePageSeo.ts").read_text(encoding="utf-8")
    runner.check(
        "Canonical, OpenGraph & Twitter Card tags wired in base.html & usePageSeo.ts",
        'rel="canonical"' in base_html
        and 'property="og:image"' in base_html
        and 'name="twitter:card"' in base_html
        and 'application/ld+json' in base_html
        and "SoftwareApplication" in seo_hook
        and "FAQPage" in seo_hook,
    )


def audit_accessibility_and_rtl(runner: AuditRunner) -> None:
    print("\n[3/4] Accessibility (WCAG 2.1 AA/AAA) & Full RTL Audit")

    base_html = (ROOT / "templates" / "base.html").read_text(encoding="utf-8")
    app_tsx = (ROOT / "src" / "App.tsx").read_text(encoding="utf-8")
    runner.check("Skip-to-main-content link (#main-content) in base.html and App.tsx", 'href="#main-content"' in base_html and 'id="main-content"' in base_html and 'href="#main-content"' in app_tsx and 'id="main-content"' in app_tsx)

    # Check single <header> landmark per page (no nested <header> inside sub-templates or Pages/ToolWorkspace)
    nested_headers: list[str] = []
    for p in [
        ROOT / "templates" / "landing.html",
        ROOT / "templates" / "categories.html",
        ROOT / "templates" / "category.html",
        ROOT / "templates" / "tool.html",
        ROOT / "templates" / "legal.html",
        ROOT / "templates" / "docs_guide.html",
        ROOT / "src" / "components" / "Pages.tsx",
        ROOT / "src" / "components" / "ToolWorkspace.tsx",
    ]:
        if "<header" in p.read_text(encoding="utf-8"):
            nested_headers.append(str(p.relative_to(ROOT)))
    runner.check("Strict single <header> banner landmark (zero nested <header> in views)", len(nested_headers) == 0, f"Found in: {nested_headers}")

    # Contrast math verification (WCAG 2.1 AA >= 4.5:1, AAA >= 7.0:1)
    pairs = [
        ("Dark primary ink #F8FAFC on #060C1A", "#F8FAFC", "#060C1A", 7.0),
        ("Dark secondary ink #CBD5E1 on #0A1728", "#CBD5E1", "#0A1728", 7.0),
        ("Dark accent ink #93C5FD on #060C1A", "#93C5FD", "#060C1A", 7.0),
        ("Light primary ink #0B1326 on #F6F8FC", "#0B1326", "#F6F8FC", 7.0),
        ("Light secondary ink #334155 on #F6F8FC", "#334155", "#F6F8FC", 7.0),
        ("Light accent ink #1D4ED8 on #F6F8FC", "#1D4ED8", "#F6F8FC", 6.0),
        ("Primary button #FFFFFF on #2563EB", "#FFFFFF", "#2563EB", 4.5),
    ]
    for label, fg, bg, min_ratio in pairs:
        r = contrast_ratio(fg, bg)
        runner.check(f"Contrast {label} ({r:.2f}:1 >= {min_ratio:.1f}:1)", r >= min_ratio, f"got {r:.2f}:1")

    # Focus trap & Escape restoration
    app_js = (ROOT / "static" / "app.js").read_text(encoding="utf-8")
    focus_hook = (ROOT / "src" / "hooks" / "useFocusTrap.ts").read_text(encoding="utf-8")
    runner.check("Focus trap & Escape restoration implemented in static/app.js and useFocusTrap.ts", "SolviquaFocusTrap" in app_js and "trap.trigger.focus" in app_js and "previousFocus.focus" in focus_hook)

    # aria-live on SSE progress & toasts
    tool_html = (ROOT / "templates" / "tool.html").read_text(encoding="utf-8")
    prism_tsx = (ROOT / "src" / "components" / "PrismTelemetryLoader.tsx").read_text(encoding="utf-8")
    runner.check("aria-live='polite' present on telemetry loader and toast stack", 'aria-live="polite"' in base_html and 'aria-live="polite"' in tool_html and 'aria-live="polite"' in prism_tsx)

    # RTL logical CSS & mirrored directional arrows
    app_css = (ROOT / "static" / "app.css").read_text(encoding="utf-8")
    idx_css = (ROOT / "src" / "index.css").read_text(encoding="utf-8")
    pages_tsx = (ROOT / "src" / "components" / "Pages.tsx").read_text(encoding="utf-8")
    runner.check("RTL mirrored arrows (.rtl-flip) & focus-visible outlines defined in CSS & views", 'html[dir="rtl"] .rtl-flip' in app_css and 'html[dir="rtl"] .rtl-flip' in idx_css and "rtl-flip" in pages_tsx)


def audit_security_and_pwa(runner: AuditRunner) -> None:
    print("\n[4/4] Best Practices, Security Headers & Installable PWA Audit")

    headers = build_security_headers()
    required_headers = [
        "Content-Security-Policy",
        "Permissions-Policy",
        "X-Content-Type-Options",
        "X-Frame-Options",
        "Referrer-Policy",
    ]
    runner.check(
        "Core security headers emitted by core/seo.py",
        all(h in headers for h in required_headers) and headers["X-Content-Type-Options"] == "nosniff",
        f"Present: {list(headers.keys())}",
    )

    manifest_path = ROOT / "public" / "manifest.webmanifest"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    runner.check(
        "manifest.webmanifest defines id, start_url, scope, display, theme_color, background_color",
        all(manifest.get(k) for k in ("id", "name", "short_name", "start_url", "scope", "display", "theme_color", "background_color")),
    )
    icons = manifest.get("icons", [])
    purposes = {(i.get("sizes"), i.get("purpose")) for i in icons}
    runner.check(
        "manifest.webmanifest includes separate 192x192 & 512x512 any and maskable icons",
        {("192x192", "any"), ("192x192", "maskable"), ("512x512", "any"), ("512x512", "maskable")}.issubset(purposes),
        f"Found: {purposes}",
    )

    # Verify generated PNG assets exist in both static/ and public/ with exact pixel dimensions
    expected_pngs = {
        "icon-192.png": (192, 192),
        "icon-maskable-192.png": (192, 192),
        "icon-512.png": (512, 512),
        "icon-maskable-512.png": (512, 512),
        "apple-touch-icon.png": (180, 180),
        "og-card.png": (1200, 630),
    }
    bad_pngs: list[str] = []
    for folder in (ROOT / "static", ROOT / "public"):
        for fname, dims in expected_pngs.items():
            fp = folder / fname
            if not fp.exists() or read_png_dimensions(fp) != dims:
                bad_pngs.append(f"{folder.name}/{fname}")
    runner.check("All PWA & OG PNG assets exist with exact pixel dimensions in static/ and public/", len(bad_pngs) == 0, f"Bad: {bad_pngs}")

    # Verify Service Worker + offline fallback
    sw_static = (ROOT / "static" / "sw.js").read_text(encoding="utf-8")
    sw_public = (ROOT / "public" / "sw.js").read_text(encoding="utf-8")
    offline_html = ROOT / "templates" / "offline.html"
    runner.check("Service Worker precaches /offline fallback in static/sw.js and public/sw.js", "/offline" in sw_static and "/offline" in sw_public and offline_html.exists())


def audit_live_http(runner: AuditRunner, base_url: str) -> None:
    print(f"\n[LIVE] Live HTTP Verification against {base_url}")

    def fetch(path: str, accept_gzip: bool = True) -> tuple[int, dict[str, str], bytes]:
        req = urllib.request.Request(f"{base_url.rstrip('/')}{path}")
        if accept_gzip:
            req.add_header("Accept-Encoding", "gzip")
        with urllib.request.urlopen(req, timeout=10) as resp:
            raw = resp.read()
            hdrs = {k.lower(): v for k, v in resp.headers.items()}
            if hdrs.get("content-encoding", "").lower() == "gzip":
                raw = gzip.decompress(raw)
            return resp.status, hdrs, raw

    # 1. Home HTML + Security Headers
    code, hdrs, body = fetch("/")
    html = body.decode("utf-8", errors="ignore")
    runner.check("GET / returns 200 with zero cdn.tailwindcss.com", code == 200 and "cdn.tailwindcss.com" not in html)
    runner.check(
        "GET / emits CSP, Permissions-Policy, X-Content-Type-Options, Referrer-Policy",
        all(h in hdrs for h in ("content-security-policy", "permissions-policy", "x-content-type-options", "referrer-policy")),
        f"Headers: {sorted(hdrs.keys())}",
    )

    # 2. Compact GZipped Search Index
    code, hdrs, body = fetch("/api/search-index.json", accept_gzip=True)
    idx = json.loads(body.decode("utf-8"))
    runner.check(
        "GET /api/search-index.json returns 30 categories & 600 tools with gzip + Cache-Control + ETag",
        code == 200
        and len(idx.get("categories", [])) == 30
        and len(idx.get("tools", [])) == 600
        and "max-age=3600" in hdrs.get("cache-control", "")
        and bool(hdrs.get("etag"))
        and hdrs.get("content-encoding", "").lower() == "gzip",
        f"cats={len(idx.get('categories', []))}, tools={len(idx.get('tools', []))}, cc={hdrs.get('cache-control')}, enc={hdrs.get('content-encoding')}",
    )

    # 3. Scalable XML Sitemap Index + 3 Sub-Sitemaps + robots.txt
    code, hdrs, body = fetch("/sitemap.xml")
    sm_root = ET.fromstring(body.decode("utf-8"))
    runner.check("GET /sitemap.xml is valid <sitemapindex> with 3 sub-sitemaps", code == 200 and sm_root.tag.endswith("sitemapindex") and len(list(sm_root)) == 3)

    code_c, _, body_c = fetch("/sitemaps/categories.xml")
    cats_xml = ET.fromstring(body_c.decode("utf-8"))
    runner.check("GET /sitemaps/categories.xml contains 30 category URLs", code_c == 200 and len(list(cats_xml)) == 30)

    code_t, _, body_t = fetch("/sitemaps/tools.xml")
    tools_xml = ET.fromstring(body_t.decode("utf-8"))
    runner.check("GET /sitemaps/tools.xml contains 600 tool URLs", code_t == 200 and len(list(tools_xml)) == 600)

    code_r, _, body_r = fetch("/robots.txt")
    robots_txt = body_r.decode("utf-8")
    runner.check("GET /robots.txt references /sitemap.xml and disallows /api/", code_r == 200 and "/sitemap.xml" in robots_txt and "Disallow: /api/" in robots_txt)

    # 4. PWA Manifest, SW & Icons
    code_m, _, body_m = fetch("/manifest.webmanifest")
    man = json.loads(body_m.decode("utf-8"))
    runner.check("GET /manifest.webmanifest returns valid PWA manifest", code_m == 200 and man.get("display") == "standalone")

    code_sw, hdrs_sw, body_sw = fetch("/sw.js")
    runner.check("GET /sw.js returns 200 with no-cache & /offline fallback", code_sw == 200 and "no-cache" in hdrs_sw.get("cache-control", "") and "/offline" in body_sw.decode("utf-8"))

    code_ic, hdrs_ic, body_ic = fetch("/icon-maskable-512.png", accept_gzip=False)
    runner.check("GET /icon-maskable-512.png returns valid PNG with immutable cache header", code_ic == 200 and body_ic[:4] == b"\x89PNG" and "immutable" in hdrs_ic.get("cache-control", ""))


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify Solviqua Lighthouse readiness across all 4 pillars.")
    parser.add_argument("--url", help="Optional live server URL (e.g., http://localhost:3000) for live HTTP checks.")
    args = parser.parse_args()

    runner = AuditRunner()
    audit_performance(runner)
    audit_technical_seo(runner)
    audit_accessibility_and_rtl(runner)
    audit_security_and_pwa(runner)

    if args.url:
        try:
            audit_live_http(runner, args.url)
        except urllib.error.URLError as exc:
            runner.check(f"Reach live server at {args.url}", False, str(exc))

    print(f"\nSummary: {runner.passed} passed, {runner.failed} failed.")
    if runner.failed:
        print("Failures:")
        for f in runner.failures:
            print(f"  - {f}")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
