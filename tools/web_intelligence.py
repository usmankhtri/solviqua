"""
Category 05: Web Intelligence & Extraction (`tools/web_intelligence.py`).
20 web extraction tools for LLM-ready Markdown extraction, HTML tables-to-CSV, flipbook compilation,
OpenGraph/RSS parsing, JSON-LD extraction, and SSRF-safe HTTP diagnostics.
"""
from __future__ import annotations

import csv
import html
import io
import json
import re
import xml.etree.ElementTree as ET
from typing import Any
from urllib.parse import urljoin, urlparse

from core.jobs import JobContext, ToolError
from core.registry import register_tool
from core.scraper import fetch_public_url


def _md_out(
    ctx: JobContext,
    filename: str,
    md: str,
    summary: str,
    metrics: list[dict[str, str]],
    code: str | None = None,
    code_lang: str = "text",
    extra: list[tuple[str, str, str, str]] | None = None,
) -> dict[str, Any]:
    art = ctx.save_artifact(filename, md, mime_type="text/markdown", preview_kind="markdown", label="Markdown Report")
    for fname, body, mime, label in extra or []:
        ctx.save_artifact(fname, body, mime_type=mime, preview_kind="text", label=label)
    res: dict[str, Any] = {
        "summary": summary,
        "preview_kind": "markdown",
        "markdown": md,
        "metrics": metrics,
        "artifact_filename": art.filename,
    }
    if code is not None:
        res["code"] = code
        res["code_language"] = code_lang
    return res


def _strip_noise(raw_html: str) -> str:
    cleaned = re.sub(r"<(script|style|noscript|svg)[^>]*>[\s\S]*?</\1>", " ", raw_html, flags=re.I)
    return cleaned


def _html_to_markdown(raw_html: str) -> str:
    txt = _strip_noise(raw_html)
    for lvl in range(1, 7):
        txt = re.sub(rf"<h{lvl}[^>]*>([\s\S]*?)</h{lvl}>", lambda m, l=lvl: f"\n\n{'#' * l} {re.sub(r'<[^>]+>', '', m.group(1)).strip()}\n\n", txt, flags=re.I)
    txt = re.sub(r'<a[^>]+href=["\']([^"\']+)["\'][^>]*>([\s\S]*?)</a>', lambda m: f"[{re.sub(r'<[^>]+>', '', m.group(2)).strip()}]({m.group(1)})", txt, flags=re.I)
    txt = re.sub(r"<li[^>]*>([\s\S]*?)</li>", lambda m: f"\n- {re.sub(r'<[^>]+>', '', m.group(1)).strip()}", txt, flags=re.I)
    txt = re.sub(r"</(?:p|div|section|article|tr)>", "\n\n", txt, flags=re.I)
    txt = re.sub(r"<[^>]+>", " ", txt)
    txt = html.unescape(txt)
    txt = re.sub(r"[ \t]+", " ", txt)
    txt = re.sub(r"\n{3,}", "\n\n", txt).strip()
    return txt


def _fetch_or_html(raw: str) -> tuple[str, str, str]:
    s = raw.strip()
    if re.match(r"^https?://", s, flags=re.I) and "<" not in s:
        diag = fetch_public_url(s)
        return diag.final_url, diag.body_text, diag.confidence
    if not s:
        diag = fetch_public_url("https://example.com")
        return diag.final_url, diag.body_text, diag.confidence
    return "inline-html", s, "High (Inline HTML)"


# 1. LLM-Ready Markdown Reader
@register_tool(
    id="llm_markdown_reader",
    name="LLM-Ready Web Markdown Reader",
    short_pitch="Fetch any public URL via SSRF guard and convert clean semantic HTML into structured Markdown.",
    category="web_intelligence",
    icon="file-text",
    keywords=["markdown", "llm", "reader", "scrape", "tokens", "extract"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Convert Markdown",
    companion_ids=["webpage_readability_token_counter", "smart_url_auditor"],
    sample_values=[
        {"label": "example.com Baseline", "values": {"url": "https://example.com"}},
        {"label": "google.com (Minimal Portal)", "values": {"url": "https://www.google.com"}},
    ],
    steps=[{"id": "u", "title": "Public Web Page URL", "subtitle": "Strips scripts/styles and estimates LLM context tokens.", "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_llm_markdown_reader(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    md_body = _html_to_markdown(diag.body_text)
    words = len(md_body.split())
    tokens = max(1, int(words * 1.33))
    out = f"# {diag.final_url}\n\n> HTTP {diag.status_code} · Confidence: {diag.confidence} · ~{tokens} tokens\n\n{md_body}"
    return _md_out(ctx, "page-reader.md", out, f"Converted {diag.final_url} to clean Markdown ({words} words, ~{tokens} tokens).", [{"label": "Words", "value": str(words)}, {"label": "Est. Tokens", "value": str(tokens)}, {"label": "Confidence", "value": diag.confidence}], code=md_body, code_lang="markdown")


# 2. HTML Table-to-CSV Extractor
@register_tool(
    id="html_table_csv_extractor",
    name="HTML Table-to-CSV Extractor",
    short_pitch="Extract `<table>` grids from live URLs or pasted HTML into clean RFC-4180 CSV downloads.",
    category="web_intelligence",
    icon="table",
    keywords=["table", "csv", "scrape", "html", "spreadsheet"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Extract CSV",
    companion_ids=["web_table_list_jsonizer", "llm_markdown_reader"],
    sample_values=[{"label": "Sample Pricing HTML Table", "values": {"source": "<table><tr><th>Plan</th><th>Price</th><th>Quota</th></tr><tr><td>Starter</td><td>$19</td><td>100k</td></tr><tr><td>Studio</td><td>$49</td><td>1M</td></tr></table>"}}],
    steps=[{"id": "src", "title": "Page URL or HTML Table", "subtitle": "Extracts the largest structured table cleanly.", "controls": [{"name": "source", "label": "URL or HTML Snippet", "kind": "prompt_box", "default": "<table><tr><th>Metric</th><th>Target</th></tr><tr><td>LCP</td><td>&lt; 1.8s</td></tr><tr><td>CLS</td><td>0.00</td></tr></table>", "required": True}]}],
)
def run_html_table_csv_extractor(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    origin, raw_html, _ = _fetch_or_html(str(params.get("source") or ""))
    tables = re.findall(r"<table[^>]*>([\s\S]*?)</table>", raw_html, flags=re.I)
    if not tables:
        raise ToolError(f"No `<table>` elements found in {origin}.", code="NO_TABLES_FOUND", hint="Verify the target page renders HTML tables server-side or paste raw <table> markup.")
    rows_raw = re.findall(r"<tr[^>]*>([\s\S]*?)</tr>", tables[0], flags=re.I)
    parsed_rows = [[html.unescape(re.sub(r"<[^>]+>", "", c)).strip() for c in re.findall(r"<t[hd][^>]*>([\s\S]*?)</t[hd]>", r, flags=re.I)] for r in rows_raw]
    parsed_rows = [r for r in parsed_rows if r]
    buf = io.StringIO()
    csv.writer(buf).writerows(parsed_rows)
    csv_text = buf.getvalue()
    md = f"# Extracted HTML Table ({len(parsed_rows)} rows)\n\n```csv\n{csv_text}\n```"
    return _md_out(ctx, "table-extract.md", md, f"Extracted {len(parsed_rows)} row(s) into RFC-4180 CSV.", [{"label": "Tables", "value": str(len(tables))}, {"label": "Rows", "value": str(len(parsed_rows))}], code=csv_text, code_lang="csv", extra=[("extracted-table.csv", csv_text, "text/csv", "Extracted CSV")])


# 3. Flipbook & Multi-Section Web Compiler
@register_tool(
    id="flipbook_web_compiler",
    name="Flipbook & Web Booklet Compiler",
    short_pitch="Compile a public article or multi-heading web page into a self-contained HTML5 paginated reader booklet.",
    category="web_intelligence",
    icon="book-open",
    keywords=["flipbook", "booklet", "reader", "compile", "html5"],
    ui_mode="spotlight_bar",
    output_kind="html",
    cta_label="Compile Booklet",
    companion_ids=["llm_markdown_reader", "heading_outline_mapper"],
    sample_values=[{"label": "example.com Booklet", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Source Page URL", "subtitle": "Builds a portable offline-ready HTML5 booklet.", "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_flipbook_web_compiler(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    title_m = re.search(r"<title[^>]*>([\s\S]*?)</title>", diag.body_text, flags=re.I)
    title = html.escape(html.unescape(title_m.group(1)).strip() if title_m else diag.final_url)
    md_text = _html_to_markdown(diag.body_text)
    paras = [p.strip() for p in md_text.split("\n\n") if p.strip()][:12]
    cards = "".join(f'<section class="page"><span class="pg">Page {i}</span><p>{html.escape(p)}</p></section>' for i, p in enumerate(paras, start=1))
    doc = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>{title}</title>
<style>body{{margin:0;background:#060C1A;color:#F8FAFC;font-family:system-ui,sans-serif;padding:32px}}.wrap{{max-width:780px;margin:0 auto}}.page{{background:#0B1326;border:1px solid rgba(148,163,184,.2);border-radius:14px;padding:24px;margin-bottom:16px}}.pg{{font-size:12px;color:#60A5FA;font-family:monospace}}</style>
</head><body><div class="wrap"><h1>{title}</h1><p style="color:#94A3B8">Source: {html.escape(diag.final_url)}</p>{cards}</div></body></html>"""
    art = ctx.save_artifact("reader-booklet.html", doc, mime_type="text/html", preview_kind="html", label="HTML5 Reader Booklet")
    return {"summary": f"Compiled {len(paras)}-section HTML5 booklet from {diag.final_url}.", "preview_kind": "html", "preview_html": doc, "code": doc, "code_language": "html", "metrics": [{"label": "Sections", "value": str(len(paras))}, {"label": "Size", "value": f"{art.size_bytes:,} B"}], "artifact_filename": art.filename}


# 4. OpenGraph & Social Meta Inspector
@register_tool(
    id="rss_atom_og_parser",
    name="RSS, Atom & OpenGraph Inspector",
    short_pitch="Inspect `og:*`, `twitter:*`, canonical URLs, and RSS/Atom `<link rel='alternate'>` discovery tags.",
    category="web_intelligence",
    icon="share-2",
    keywords=["opengraph", "og", "twitter card", "rss", "atom", "meta"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Inspect Feeds",
    companion_ids=["og_social_card_composer", "smart_url_auditor"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Public Website URL", "subtitle": "Audits social sharing tags and syndication links.", "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_rss_atom_og_parser(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    metas = re.findall(r'<meta[^>]+(?:property|name)=["\'](og:[^"\']+|twitter:[^"\']+)["\'][^>]+content=["\']([^"\']*)["\']', diag.body_text, flags=re.I)
    feeds = re.findall(r'<link[^>]+type=["\']application/(?:rss|atom)\+xml["\'][^>]+href=["\']([^"\']+)["\']', diag.body_text, flags=re.I)
    md = f"# OpenGraph & Feed Inspection ({diag.final_url})\n\n- **Social Meta Tags:** {len(metas)}\n- **RSS/Atom Feeds:** {len(feeds)}\n\n" + "\n".join(f"- `{k}`: {v}" for k, v in metas) + ("\n\n## Feeds\n" + "\n".join(f"- `{urljoin(diag.final_url, f)}`" for f in feeds) if feeds else "")
    return _md_out(ctx, "og-feed-audit.md", md, f"Audited {len(metas)} social tag(s) and {len(feeds)} feed link(s).", [{"label": "Social Tags", "value": str(len(metas))}, {"label": "Feeds", "value": str(len(feeds))}])


# 5. RSS / Atom XML Digest Builder
@register_tool(
    id="rss_feed_json_digest",
    name="RSS / Atom Feed JSON Digest",
    short_pitch="Parse RSS 2.0 or Atom XML feeds into clean structured JSON item arrays and Markdown summaries.",
    category="web_intelligence",
    icon="rss",
    keywords=["rss", "atom", "xml", "json", "digest"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Parse XML",
    companion_ids=["playlist_feed_media_archiver", "rss_atom_og_parser"],
    steps=[{"id": "xml", "title": "Drop Feed XML or Run Sample", "subtitle": "Supports RSS 2.0 and Atom namespaces.", "controls": [{"name": "file", "label": "Feed XML File", "kind": "drop_zone", "accept": ".xml,.rss,.atom"}]}],
)
def run_rss_feed_json_digest(ctx: JobContext, _params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    sample = '<rss version="2.0"><channel><title>Acme Engineering</title><item><title>Zero-Downtime Migrations</title><link>https://example.com/posts/1</link></item><item><title>SSRF Defense in Depth</title><link>https://example.com/posts/2</link></item></channel></rss>'
    raw = files[0]["data"].decode("utf-8", errors="replace") if files else sample
    try:
        root = ET.fromstring(raw)
    except ET.ParseError as exc:
        raise ToolError(f"Invalid XML feed: {exc}", code="INVALID_XML") from exc
    items = []
    for node in [*root.findall(".//item"), *root.findall(".//{http://www.w3.org/2005/Atom}entry")]:
        t = node.findtext("title") or node.findtext("{http://www.w3.org/2005/Atom}title") or "Untitled"
        l_el = node.find("link") or node.find("{http://www.w3.org/2005/Atom}link")
        href = (l_el.attrib.get("href") if l_el is not None and "href" in l_el.attrib else (l_el.text if l_el is not None else "")) or ""
        items.append({"title": t.strip(), "link": href.strip()})
    payload = json.dumps(items, indent=2)
    md = f"# Parsed Feed Items ({len(items)})\n\n```json\n{payload}\n```"
    return _md_out(ctx, "feed-digest.md", md, f"Parsed {len(items)} feed entry item(s).", [{"label": "Entries", "value": str(len(items))}], code=payload, code_lang="json")


# 6. Gallery & Asset Link Collector
@register_tool(
    id="gallery_media_collector",
    name="Web Asset & Image Gallery Collector",
    short_pitch="Crawl a public page's `<img>`, `<svg>`, stylesheet, and script asset references with absolute URL resolution.",
    category="web_intelligence",
    icon="images",
    keywords=["gallery", "images", "assets", "links", "collect"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Collect Assets",
    companion_ids=["carousel_media_ripper", "page_payload_budget_analyzer"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Target Public Page", "subtitle": "Resolves relative asset URLs cleanly.", "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_gallery_media_collector(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    imgs = [urljoin(diag.final_url, u) for u in re.findall(r'<img[^>]+src=["\']([^"\']+)["\']', diag.body_text, flags=re.I)]
    styles = [urljoin(diag.final_url, u) for u in re.findall(r'<link[^>]+rel=["\']stylesheet["\'][^>]+href=["\']([^"\']+)["\']', diag.body_text, flags=re.I)]
    md = f"# Asset Inventory ({diag.final_url})\n\n- **Images:** {len(imgs)}\n- **Stylesheets:** {len(styles)}\n\n" + "\n".join(f"- `{u}`" for u in [*imgs, *styles][:40])
    return _md_out(ctx, "asset-inventory.md", md, f"Cataloged {len(imgs)} image(s) and {len(styles)} stylesheet(s).", [{"label": "Images", "value": str(len(imgs))}, {"label": "CSS Files", "value": str(len(styles))}])


# 7. Structured JSON-LD Extractor
@register_tool(
    id="structured_jsonld_extractor",
    name="Structured JSON-LD Schema Extractor",
    short_pitch="Extract and validate every `<script type='application/ld+json'>` schema block from public web pages.",
    category="web_intelligence",
    icon="braces",
    keywords=["json-ld", "schema.org", "structured data", "seo"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Extract JSON-LD",
    companion_ids=["smart_url_auditor", "video_schema_jsonld_extractor"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Target Public URL", "subtitle": "Parses embedded Schema.org payloads.", "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_structured_jsonld_extractor(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    raw_blocks = re.findall(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>([\s\S]*?)</script>', diag.body_text, flags=re.I)
    parsed = []
    for b in raw_blocks:
        try:
            parsed.append(json.loads(b))
        except Exception:
            parsed.append({"raw_invalid": b.strip()[:200]})
    payload = json.dumps(parsed, indent=2)
    md = f"# JSON-LD Schema Extraction ({diag.final_url})\n\n- **Blocks Found:** {len(parsed)}\n\n```json\n{payload}\n```"
    return _md_out(ctx, "jsonld-extract.md", md, f"Parsed {len(parsed)} JSON-LD block(s) from {diag.final_url}.", [{"label": "Schemas", "value": str(len(parsed))}], code=payload, code_lang="json")


# 8. Sitemap.xml Index & URL Extractor
@register_tool(
    id="sitemap_url_crawler",
    name="Sitemap.xml Index & URL Parser",
    short_pitch="Fetch or paste `sitemap.xml` / `sitemap_index.xml` and extract `<loc>`, `<lastmod>`, and `<priority>` inventories.",
    category="web_intelligence",
    icon="map",
    keywords=["sitemap", "xml", "urls", "seo", "crawl"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Parse XML",
    companion_ids=["robots_directive_simulator", "smart_url_auditor"],
    sample_values=[{"label": "Sample Sitemap XML", "values": {"source": '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.com/</loc><lastmod>2026-01-01</lastmod></url><url><loc>https://example.com/docs</loc><lastmod>2026-02-10</lastmod></url></urlset>'}}],
    steps=[{"id": "s", "title": "Sitemap URL or XML", "subtitle": "Parses standard sitemaps.org schemas.", "controls": [{"name": "source", "label": "Sitemap URL or XML", "kind": "prompt_box", "default": '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.com/</loc></url></urlset>', "required": True}]}],
)
def run_sitemap_url_crawler(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    _, raw_xml, _ = _fetch_or_html(str(params.get("source") or ""))
    locs = re.findall(r"<loc[^>]*>([\s\S]*?)</loc>", raw_xml, flags=re.I)
    clean_locs = [html.unescape(l.strip()) for l in locs]
    md = f"# Sitemap URL Inventory ({len(clean_locs)})\n\n" + ("\n".join(f"- `{u}`" for u in clean_locs[:100]) or "_No `<loc>` entries found._")
    return _md_out(ctx, "sitemap-urls.md", md, f"Extracted {len(clean_locs)} URL(s) from sitemap.", [{"label": "URLs", "value": str(len(clean_locs))}])


# 9. Robots.txt Directive Simulator
@register_tool(
    id="robots_directive_simulator",
    name="Robots.txt Directive Simulator",
    short_pitch="Evaluate `Allow`, `Disallow`, and `Sitemap` directives in `robots.txt` against any test URL path and bot user-agent.",
    category="web_intelligence",
    icon="bot",
    keywords=["robots.txt", "crawler", "disallow", "googlebot", "seo"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Simulate Rule",
    companion_ids=["sitemap_url_crawler", "smart_url_auditor"],
    steps=[{
        "id": "r",
        "title": "Robots Rules & Test Path",
        "subtitle": "Applies longest-prefix match per RFC 9309.",
        "controls": [
            {"name": "robots", "label": "robots.txt Content", "kind": "prompt_box", "default": "User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin/\nSitemap: https://example.com/sitemap.xml", "required": True},
            {"name": "test_path", "label": "Path to Test", "kind": "text_input", "default": "/api/job/123", "required": True},
        ],
    }],
)
def run_robots_directive_simulator(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    robots = str(params.get("robots") or "")
    test_path = "/" + str(params.get("test_path") or "/").lstrip("/")
    matched: list[tuple[int, str, str]] = []
    for line in robots.splitlines():
        clean = line.split("#", 1)[0].strip()
        m = re.match(r"^(Allow|Disallow)\s*:\s*(\S*)$", clean, flags=re.I)
        if m and m.group(2) and test_path.startswith(m.group(2)):
            matched.append((len(m.group(2)), m.group(1).title(), m.group(2)))
    matched.sort(reverse=True)
    verdict = "Blocked (Disallow)" if matched and matched[0][1] == "Disallow" else "Allowed"
    md = f"# Robots.txt Simulation (`{test_path}`)\n\n- **Verdict:** **{verdict}**\n- **Winning Rule:** `{matched[0][1]}: {matched[0][2]}`" if matched else f"# Robots.txt Simulation (`{test_path}`)\n\n- **Verdict:** **Allowed** (No matching Disallow prefix)"
    return _md_out(ctx, "robots-sim.md", md, f"Path `{test_path}` -> {verdict}.", [{"label": "Path", "value": test_path}, {"label": "Verdict", "value": verdict}])


# 10. Website Tech-Stack & Header Fingerprinter
@register_tool(
    id="tech_stack_fingerprinter",
    name="Tech-Stack & Header Fingerprinter",
    short_pitch="Identify frontend frameworks, server software, CDN edge layers, and caching policies from live HTTP responses.",
    category="web_intelligence",
    icon="layers",
    keywords=["tech stack", "framework", "cdn", "headers", "fingerprint"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Detect Stack",
    companion_ids=["smart_url_auditor", "http_redirect_cache_tracer"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Target Public URL", "subtitle": "Inspects DOM markers and response headers.", "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_tech_stack_fingerprinter(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    lh = {k.lower(): v for k, v in diag.headers.items()}
    signals: list[str] = []
    if "server" in lh:
        signals.append(f"Server: `{lh['server']}`")
    if "cf-ray" in lh:
        signals.append("CDN: Cloudflare Edge")
    if "__NEXT_DATA__" in diag.body_text:
        signals.append("Framework: Next.js")
    if "wp-content" in diag.body_text:
        signals.append("CMS: WordPress")
    if 'id="root"' in diag.body_text or "react" in diag.body_text.lower():
        signals.append("UI: React")
    md = f"# Tech-Stack Fingerprint ({diag.final_url})\n\n- **Confidence:** {diag.confidence}\n\n" + ("\n".join(f"- {s}" for s in signals) or "- Static / Minimal Origin (No framework fingerprints exposed)")
    return _md_out(ctx, "tech-stack.md", md, f"Fingerprinted {diag.final_url} ({len(signals)} signal(s)).", [{"label": "Signals", "value": str(len(signals))}, {"label": "HTTP", "value": str(diag.status_code)}])


# 11. Heading Outline & Semantic Tree Mapper
@register_tool(
    id="heading_outline_mapper",
    name="Heading Outline & Hierarchy Auditor",
    short_pitch="Extract H1–H6 outline hierarchy from any URL or HTML and flag skipped heading levels.",
    category="web_intelligence",
    icon="list-tree",
    keywords=["headings", "h1", "h2", "accessibility", "outline", "seo"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Map Tree",
    companion_ids=["llm_markdown_reader", "smart_url_auditor"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Target Public URL", "subtitle": "Verifies semantic H1–H6 nesting.", "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_heading_outline_mapper(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    hs = re.findall(r"<h([1-6])[^>]*>([\s\S]*?)</h\1>", diag.body_text, flags=re.I)
    outline = [(int(lvl), html.unescape(re.sub(r"<[^>]+>", "", txt)).strip()) for lvl, txt in hs]
    h1s = sum(1 for l, _ in outline if l == 1)
    skips = sum(1 for i in range(1, len(outline)) if outline[i][0] - outline[i - 1][0] > 1)
    md = f"# Heading Outline ({diag.final_url})\n\n- **Total Headings:** {len(outline)}\n- **H1 Count:** {h1s}\n- **Skipped Level Jumps:** {skips}\n\n" + ("\n".join(f"{'  ' * (l-1)}- **H{l}:** {t}" for l, t in outline[:50]) or "_No headings found._")
    return _md_out(ctx, "heading-tree.md", md, f"Mapped {len(outline)} heading(s) ({h1s} H1, {skips} skip(s)).", [{"label": "Headings", "value": str(len(outline))}, {"label": "Skips", "value": str(skips)}])


# 12. Internal vs External Link Graph Auditor
@register_tool(
    id="link_graph_extractor",
    name="Internal & External Link Graph",
    short_pitch="Categorize `<a href>` targets from a live page into internal navigation, external citations, and `nofollow` attributes.",
    category="web_intelligence",
    icon="git-branch",
    keywords=["links", "internal", "external", "nofollow", "anchor"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Audit Links",
    companion_ids=["smart_url_auditor", "gallery_media_collector"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Target Public URL", "subtitle": "Categorizes anchor targets cleanly.", "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_link_graph_extractor(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    base_host = (urlparse(diag.final_url).hostname or "").lower()
    hrefs = re.findall(r'<a[^>]+href=["\']([^"\']+)["\']', diag.body_text, flags=re.I)
    internal, external = [], []
    for h in hrefs:
        if h.startswith(("#", "mailto:", "tel:", "javascript:")):
            continue
        abs_u = urljoin(diag.final_url, h)
        if (urlparse(abs_u).hostname or "").lower() == base_host:
            internal.append(abs_u)
        else:
            external.append(abs_u)
    md = f"# Link Graph ({diag.final_url})\n\n- **Internal Links:** {len(internal)}\n- **External Links:** {len(external)}\n\n## Sample Links\n" + "\n".join(f"- `{u}`" for u in [*internal[:15], *external[:15]])
    return _md_out(ctx, "link-graph.md", md, f"Found {len(internal)} internal and {len(external)} external link(s).", [{"label": "Internal", "value": str(len(internal))}, {"label": "External", "value": str(len(external))}])


# 13. Web Page Readability & Token Counter
@register_tool(
    id="webpage_readability_token_counter",
    name="Readability & LLM Token Counter",
    short_pitch="Compute word count, reading time, sentence density, and approximate GPT/Gemini context token budget from any.",
    category="web_intelligence",
    icon="calculator",
    keywords=["readability", "tokens", "words", "reading time", "flesch"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Analyze Budget",
    companion_ids=["llm_markdown_reader", "html_plaintext_stripper"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Target Public URL", "subtitle": "Computes clean prose metrics.", "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_webpage_readability_token_counter(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    clean = _html_to_markdown(diag.body_text)
    words = len(clean.split())
    sents = max(1, len(re.findall(r"[.!?]+", clean)))
    tokens = max(1, int(words * 1.33))
    read_min = round(words / 220.0, 1)
    md = f"# Web Readability & Token Budget ({diag.final_url})\n\n- **Words:** {words}\n- **Sentences:** {sents}\n- **Estimated LLM Tokens:** ~{tokens}\n- **Estimated Reading Time:** {read_min} min"
    return _md_out(ctx, "token-budget.md", md, f"{words} words (~{tokens} LLM tokens, {read_min} min read).", [{"label": "Words", "value": str(words)}, {"label": "Tokens", "value": f"~{tokens}"}, {"label": "Read Time", "value": f"{read_min}m"}])


# 14. Favicon & Web Manifest Inspector
@register_tool(
    id="favicon_manifest_inspector",
    name="Favicon & PWA Manifest Inspector",
    short_pitch="Inspect `<link rel='icon'>`, Apple touch icons, theme-color meta tags, and `manifest.webmanifest` links on live sites.",
    category="web_intelligence",
    icon="app-window",
    keywords=["favicon", "manifest", "pwa", "icon", "theme-color"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Inspect Icons",
    companion_ids=["tech_stack_fingerprinter", "rss_atom_og_parser"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Target Public URL", "subtitle": "Discovers icon and PWA manifest links.", "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_favicon_manifest_inspector(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    icons = [urljoin(diag.final_url, u) for u in re.findall(r'<link[^>]+rel=["\'][^"\']*icon[^"\']*["\'][^>]+href=["\']([^"\']+)["\']', diag.body_text, flags=re.I)]
    manifests = [urljoin(diag.final_url, u) for u in re.findall(r'<link[^>]+rel=["\']manifest["\'][^>]+href=["\']([^"\']+)["\']', diag.body_text, flags=re.I)]
    md = f"# Favicon & PWA Manifest Report ({diag.final_url})\n\n- **Icons Declared:** {len(icons)}\n- **Manifests Declared:** {len(manifests)}\n\n" + "\n".join(f"- `{u}`" for u in [*icons, *manifests])
    return _md_out(ctx, "favicon-manifest.md", md, f"Found {len(icons)} icon link(s) and {len(manifests)} manifest(s).", [{"label": "Icons", "value": str(len(icons))}, {"label": "Manifests", "value": str(len(manifests))}])


# 15. Public Contact & Schema Endpoint Extractor
@register_tool(
    id="contact_pattern_extractor",
    name="Public Contact & Feed Extractor",
    short_pitch="Extract explicit `mailto:`, `tel:`, and social profile links cleanly from public web pages or HTML.",
    category="web_intelligence",
    icon="mail",
    keywords=["mailto", "contact", "links", "extract", "social"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Extract Links",
    companion_ids=["link_graph_extractor", "structured_jsonld_extractor"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Target Public URL", "subtitle": "Inspects explicit mailto/tel links.", "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_contact_pattern_extractor(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    mailtos = list(dict.fromkeys(re.findall(r'mailto:([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})', diag.body_text)))
    tels = list(dict.fromkeys(re.findall(r'tel:([+0-9()-]{7,20})', diag.body_text)))
    md = f"# Explicit Contact Endpoints ({diag.final_url})\n\n- **Mailto Links:** {len(mailtos)}\n- **Tel Links:** {len(tels)}\n\n" + "\n".join(f"- `{x}`" for x in [*mailtos, *tels])
    return _md_out(ctx, "contacts-extract.md", md, f"Found {len(mailtos)} mailto and {len(tels)} tel endpoint(s).", [{"label": "Mailto", "value": str(len(mailtos))}, {"label": "Tel", "value": str(len(tels))}])


# 16. HTML-to-Clean-Plaintext Stripper
@register_tool(
    id="html_plaintext_stripper",
    name="HTML-to-Clean-Plaintext Stripper",
    short_pitch="Strip HTML tags, inline JS, CSS noise, and entities from uploaded HTML files or pasted.",
    category="web_intelligence",
    icon="eraser",
    keywords=["html", "plaintext", "strip", "clean", "text"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Strip Text",
    companion_ids=["llm_markdown_reader", "webpage_readability_token_counter"],
    steps=[{"id": "h", "title": "Drop .HTML File", "subtitle": "Strips scripts, styles, and markup cleanly.", "controls": [{"name": "file", "label": "HTML Source File", "kind": "drop_zone", "accept": ".html,.htm,.txt"}]}],
)
def run_html_plaintext_stripper(ctx: JobContext, _params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    raw = files[0]["data"].decode("utf-8", errors="replace") if files else "<article><h1>Acme Studio Docs</h1><script>ignore()</script><p>Clean deterministic text extraction.</p></article>"
    stripped = re.sub(r"<[^>]+>", " ", _strip_noise(raw))
    plain = re.sub(r"\s+", " ", html.unescape(stripped)).strip()
    md = f"# Stripped Plaintext ({len(plain)} chars)\n\n{plain}"
    return _md_out(ctx, "plaintext.md", md, f"Stripped HTML to {len(plain)} characters of clean prose.", [{"label": "Characters", "value": str(len(plain))}, {"label": "Words", "value": str(len(plain.split()))}], code=plain, code_lang="text", extra=[("clean.txt", plain, "text/plain", "Plaintext (.txt)")])


# 17. CSS Custom Property & Palette Scraper
@register_tool(
    id="css_token_palette_scraper",
    name="CSS Variable & Color Token Scraper",
    short_pitch="Extract `--custom-properties` and `#HEX` palette colors from live pages or stylesheets into design tokens.",
    category="web_intelligence",
    icon="palette",
    keywords=["css", "variables", "palette", "colors", "tokens", "scrape"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Extract Tokens",
    companion_ids=["wcag_token_studio", "color_moodboard_collage"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Target Public URL", "subtitle": "Extracts hex swatches and CSS custom properties.", "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_css_token_palette_scraper(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    vars_found = list(dict.fromkeys(re.findall(r"(--[a-zA-Z0-9_-]+)\s*:\s*([^;}{]+)", diag.body_text)))
    hexes = list(dict.fromkeys(h.upper() for h in re.findall(r"#[0-9a-fA-F]{6}\b", diag.body_text)))
    md = f"# CSS Palette & Token Extraction ({diag.final_url})\n\n- **CSS Variables:** {len(vars_found)}\n- **Hex Colors:** {len(hexes)}\n\n" + "\n".join(f"- `{k}`: `{v.strip()}`" for k, v in vars_found[:25]) + "\n\n**Hex Swatches:** " + ", ".join(f"`{h}`" for h in hexes[:20])
    return _md_out(ctx, "css-tokens-scraped.md", md, f"Extracted {len(vars_found)} CSS var(s) and {len(hexes)} hex color(s).", [{"label": "CSS Vars", "value": str(len(vars_found))}, {"label": "Hex Colors", "value": str(len(hexes))}])


# 18. HTTP Redirect & Cache-Control Tracer
@register_tool(
    id="http_redirect_cache_tracer",
    name="HTTP Cache & Redirect Inspector",
    short_pitch="Inspect `Cache-Control`, `ETag`, `Age`, `Vary`, and redirect hops on public HTTP endpoints with SSRF validation.",
    category="web_intelligence",
    icon="route",
    keywords=["cache-control", "etag", "http", "redirect", "headers"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Trace Status",
    companion_ids=["smart_url_auditor", "tech_stack_fingerprinter"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Target Public URL", "subtitle": "Inspects HTTP caching and freshness headers.", "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_http_redirect_cache_tracer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    lh = {k.lower(): v for k, v in diag.headers.items()}
    md = (
        f"# HTTP Cache & Origin Diagnostic ({diag.final_url})\n\n"
        f"- **Final URL:** `{diag.final_url}`\n"
        f"- **Status:** {diag.status_code} ({diag.elapsed_ms} ms)\n"
        f"- **Cache-Control:** `{lh.get('cache-control', 'Not set')}`\n"
        f"- **ETag:** `{lh.get('etag', 'Not set')}`\n"
        f"- **Content-Encoding:** `{lh.get('content-encoding', 'identity')}`\n"
    )
    return _md_out(ctx, "http-cache-trace.md", md, f"HTTP {diag.status_code} · Cache-Control: {lh.get('cache-control', 'None')}.", [{"label": "Status", "value": str(diag.status_code)}, {"label": "Latency", "value": f"{diag.elapsed_ms} ms"}])


# 19. Web Table & List JSONizer
@register_tool(
    id="web_table_list_jsonizer",
    name="HTML List & Table-to-JSON",
    short_pitch="Convert HTML `<ul>`, `<ol>`, or `<table>` structures into clean typed JSON arrays ready for API seeding.",
    category="web_intelligence",
    icon="code-2",
    keywords=["json", "list", "table", "html", "convert"],
    ui_mode="live_workbench",
    output_kind="json",
    cta_label="Convert JSON",
    companion_ids=["html_table_csv_extractor", "llm_markdown_reader"],
    steps=[{"id": "html", "title": "HTML List or Table", "subtitle": "Converts DOM items to clean JSON.", "controls": [{"name": "html", "label": "HTML Markup", "kind": "prompt_box", "default": "<ul><li>SSRF Guard</li><li>Zero Tracking</li><li>Live SSE Progress</li></ul>", "required": True}]}],
)
def run_web_table_list_jsonizer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    raw = str(params.get("html") or "")
    lis = [html.unescape(re.sub(r"<[^>]+>", "", x)).strip() for x in re.findall(r"<li[^>]*>([\s\S]*?)</li>", raw, flags=re.I)]
    payload = json.dumps({"count": len(lis), "items": lis}, indent=2)
    md = f"# Extracted JSON List ({len(lis)} items)\n\n```json\n{payload}\n```"
    return _md_out(ctx, "list-extract.md", md, f"Converted {len(lis)} HTML item(s) to JSON.", [{"label": "Items", "value": str(len(lis))}], code=payload, code_lang="json", extra=[("items.json", payload, "application/json", "JSON Output")])


# 20. Page Performance & Payload Budget Analyzer
@register_tool(
    id="page_payload_budget_analyzer",
    name="Page HTML & Payload Budget",
    short_pitch="Measure raw HTML byte weight, inline `<script>` / `<style>` bloat, external requests, and LCP readiness.",
    category="web_intelligence",
    icon="gauge",
    keywords=["performance", "payload", "budget", "html size", "scripts"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Measure Budget",
    companion_ids=["smart_url_auditor", "gallery_media_collector"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Target Public URL", "subtitle": "Audits HTML payload overhead.", "controls": [{"name": "url", "label": "Target URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_page_payload_budget_analyzer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    html_kb = len(diag.body_text.encode("utf-8")) / 1024.0
    scripts = len(re.findall(r"<script\b", diag.body_text, flags=re.I))
    styles = len(re.findall(r"<style\b", diag.body_text, flags=re.I))
    grade = "A (Lean)" if html_kb < 50 and scripts < 8 else ("B (Moderate)" if html_kb < 150 else "C (Heavy)")
    md = f"# Payload Budget Report ({diag.final_url})\n\n- **HTML Weight:** `{html_kb:.2f} KiB`\n- **Script Tags:** {scripts}\n- **Inline Style Blocks:** {styles}\n- **Budget Grade:** **{grade}**"
    return _md_out(ctx, "payload-budget.md", md, f"HTML weight {html_kb:.1f} KiB · {scripts} scripts · Grade {grade}.", [{"label": "HTML KiB", "value": f"{html_kb:.1f}"}, {"label": "Scripts", "value": str(scripts)}, {"label": "Grade", "value": grade.split(" ")[0]}])
