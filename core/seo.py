"""SEO, Structured Data, Sitemaps & Security Headers (`core/seo.py`).

All counts, canonicals, structured data, and sitemaps are derived dynamically from
``StudioRegistry``—zero hardcoded studio counts, zero empty categories, zero raw
crawlable query strings, and strict HTTPS public origin normalization.
"""

from __future__ import annotations

import html
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse
from xml.sax.saxutils import escape as xml_escape


SITE_NAME = "Solviqua"
DEFAULT_PUBLIC_BASE_URL = "https://solviqua.vercel.app"
DEFAULT_DESCRIPTION = (
    "All-in-one private workspace uniting multi-tab document, media, data, "
    "developer, and everyday studios right in your browser."
)

_LOCAL_HOSTS = {"localhost", "127.0.0.1", "0.0.0.0", "::1", "[::1]", "testserver"}
_TAG_RE = re.compile(r"<[^>]+>")


def get_public_base_url() -> str:
    """Resolve canonical HTTPS public origin from env, defaulting to solviqua.vercel.app."""
    raw = (os.environ.get("PUBLIC_BASE_URL") or os.environ.get("SOLVIQUA_BASE_URL") or "").strip()
    if not raw:
        return DEFAULT_PUBLIC_BASE_URL

    candidate = raw.rstrip("/")
    if not candidate.startswith(("http://", "https://")):
        candidate = f"https://{candidate}"
    elif candidate.startswith("http://"):
        candidate = "https://" + candidate[len("http://"):]

    parsed = urlparse(candidate)
    host = (parsed.hostname or "").lower()
    if not host or host in _LOCAL_HOSTS:
        return DEFAULT_PUBLIC_BASE_URL
    return f"https://{parsed.netloc}".rstrip("/")


def base_url_from_request(_request: Any = None) -> str:
    """Return canonical HTTPS public base URL (never http:// or localhost)."""
    return get_public_base_url()


def _clean_ld_text(value: Any) -> str:
    text = str(value or "")
    try:
        import nh3

        text = nh3.clean(text, tags=set())
    except ImportError:
        text = _TAG_RE.sub("", text)
    text = html.unescape(text)
    return " ".join(text.split())


def _dump_jsonld(payload: Any) -> str:
    return json.dumps(payload, ensure_ascii=False).replace("</", "<\\/")


def build_jsonld_website(origin: str, live_count: int) -> str:
    label = f"{live_count} live all-in-one studios" if live_count > 0 else "all-in-one private studios"
    payload = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Organization",
                "@id": f"{origin}/#organization",
                "name": SITE_NAME,
                "url": f"{origin}/",
                "logo": f"{origin}/static/icon-512.png",
                "description": _clean_ld_text(DEFAULT_DESCRIPTION),
            },
            {
                "@type": "WebSite",
                "@id": f"{origin}/#website",
                "name": SITE_NAME,
                "url": f"{origin}/",
                "publisher": {"@id": f"{origin}/#organization"},
                "description": _clean_ld_text(f"Solviqua brings {label} into one calm, private workspace."),
                "potentialAction": {
                    "@type": "SearchAction",
                    "target": f"{origin}/?q={{search_term_string}}",
                    "query-input": "required name=search_term_string",
                },
            },
        ],
    }
    return _dump_jsonld(payload)


def build_jsonld_category(origin: str, category: dict[str, Any], studios: list[dict[str, Any]]) -> str:
    cat_url = f"{origin}/category/{category['slug']}"
    payload = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "CollectionPage",
                "@id": f"{cat_url}#collection",
                "name": _clean_ld_text(category["name"]),
                "description": _clean_ld_text(category["description"]),
                "url": cat_url,
                "numberOfItems": len(studios),
                "mainEntity": {
                    "@type": "ItemList",
                    "numberOfItems": len(studios),
                    "itemListElement": [
                        {
                            "@type": "ListItem",
                            "position": idx + 1,
                            "name": _clean_ld_text(s["name"]),
                            "url": f"{origin}{s['url']}",
                        }
                        for idx, s in enumerate(studios)
                    ],
                },
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{origin}/"},
                    {"@type": "ListItem", "position": 2, "name": "Explore", "item": f"{origin}/categories"},
                    {"@type": "ListItem", "position": 3, "name": _clean_ld_text(category["name"]), "item": cat_url},
                ],
            },
        ],
    }
    return _dump_jsonld(payload)


def build_jsonld_studio(origin: str, studio: dict[str, Any]) -> str:
    studio_url = f"{origin}{studio['url']}"
    cat_url = f"{origin}{studio.get('primary_category_url') or '/categories'}"
    cat_name = _clean_ld_text(studio.get("primary_category_name") or "Explore")
    features = [_clean_ld_text(sub.get("title")) for sub in (studio.get("sub_tools") or []) if sub.get("title")]

    payload = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebApplication",
                "@id": f"{studio_url}#app",
                "name": _clean_ld_text(studio["name"]),
                "applicationCategory": "UtilitiesApplication",
                "operatingSystem": "Any",
                "browserRequirements": "Requires JavaScript. Works offline in modern browsers.",
                "url": studio_url,
                "description": _clean_ld_text(studio["tagline"]),
                "featureList": features,
                "offers": {
                    "@type": "Offer",
                    "price": "0",
                    "priceCurrency": "USD",
                },
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{origin}/"},
                    {"@type": "ListItem", "position": 2, "name": cat_name, "item": cat_url},
                    {"@type": "ListItem", "position": 3, "name": _clean_ld_text(studio["name"]), "item": studio_url},
                ],
            },
        ],
    }
    return _dump_jsonld(payload)


def _iso_lastmod(paths: list[Path]) -> str:
    mtimes: list[float] = []
    for p in paths:
        try:
            if p.exists():
                mtimes.append(p.stat().st_mtime)
        except OSError:
            continue
    ts = max(mtimes) if mtimes else datetime.now(timezone.utc).timestamp()
    return datetime.fromtimestamp(ts, tz=timezone.utc).date().isoformat()


def build_sitemap_xml(
    origin: str,
    studios: list[dict[str, Any]],
    categories: list[dict[str, Any]],
    *,
    base_dir: Path | None = None,
) -> str:
    """Build unified direct `<urlset>` XML with real file mtime `<lastmod>` values."""
    root = Path(base_dir).resolve() if base_dir else Path(__file__).resolve().parent.parent
    templates_dir = root / "templates"
    tools_dir = root / "tools"

    tool_paths = [tools_dir / s["source_file"] for s in studios if s.get("source_file")]
    rows: list[tuple[str, str, str, str]] = [
        ("/", _iso_lastmod([templates_dir / "index.html", root / "main.py", *tool_paths]), "daily", "1.0"),
        ("/categories", _iso_lastmod([templates_dir / "categories.html", *tool_paths]), "daily", "0.9"),
        ("/docs", _iso_lastmod([templates_dir / "docs.html"]), "weekly", "0.8"),
        ("/privacy", _iso_lastmod([templates_dir / "legal.html", root / "main.py"]), "monthly", "0.4"),
        ("/terms", _iso_lastmod([templates_dir / "legal.html", root / "main.py"]), "monthly", "0.4"),
        ("/cookies", _iso_lastmod([templates_dir / "legal.html", root / "main.py"]), "monthly", "0.3"),
        ("/dmca", _iso_lastmod([templates_dir / "legal.html", root / "main.py"]), "monthly", "0.3"),
        ("/accessibility", _iso_lastmod([templates_dir / "legal.html", root / "main.py"]), "monthly", "0.4"),
    ]

    for cat in categories:
        if int(cat.get("studio_count") or 0) < 1:
            continue
        cat_slug = cat["slug"]
        cat_tools = [
            tools_dir / s["source_file"]
            for s in studios
            if s.get("source_file") and (s.get("primary_category") == cat_slug or cat_slug in (s.get("secondary_categories") or []))
        ]
        rows.append((
            f"/category/{cat_slug}",
            _iso_lastmod([templates_dir / "category.html", *cat_tools]),
            "daily",
            "0.8",
        ))

    for studio in studios:
        src_path = tools_dir / studio["source_file"] if studio.get("source_file") else templates_dir / "tool.html"
        rows.append((
            studio["url"],
            _iso_lastmod([src_path]),
            "weekly",
            "0.9",
        ))

    entries = "\n".join(
        "  <url>\n"
        f"    <loc>{xml_escape(f'{origin}{rel_path}')}</loc>\n"
        f"    <lastmod>{lastmod}</lastmod>\n"
        f"    <changefreq>{changefreq}</changefreq>\n"
        f"    <priority>{priority}</priority>\n"
        "  </url>"
        for rel_path, lastmod, changefreq, priority in rows
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{entries}\n"
        "</urlset>\n"
    )


def build_sitemap_index_xml(origin: str) -> str:
    today = datetime.now(timezone.utc).date().isoformat()
    parts = ("core", "categories", "studios")
    entries = "\n".join(
        f"  <sitemap>\n    <loc>{xml_escape(origin)}/sitemaps/{part}.xml</loc>\n    <lastmod>{today}</lastmod>\n  </sitemap>"
        for part in parts
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{entries}\n"
        "</sitemapindex>\n"
    )


def build_urlset_xml(origin: str, paths: list[tuple[str, str, str]]) -> str:
    today = datetime.now(timezone.utc).date().isoformat()
    rows = []
    for rel_path, changefreq, priority in paths:
        loc = f"{origin}{rel_path}"
        rows.append(
            "  <url>\n"
            f"    <loc>{xml_escape(loc)}</loc>\n"
            f"    <lastmod>{today}</lastmod>\n"
            f"    <changefreq>{changefreq}</changefreq>\n"
            f"    <priority>{priority}</priority>\n"
            "  </url>"
        )
    body = "\n".join(rows)
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{body}\n"
        "</urlset>\n"
    )


def build_robots_txt(origin: str) -> str:
    return (
        "User-agent: *\n"
        "Allow: /\n"
        "Allow: /static/\n"
        "Disallow: /api/run/\n"
        "Disallow: /_generated/\n"
        f"Sitemap: {origin}/sitemap.xml\n"
    )
