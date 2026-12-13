"""
Solviqua Technical SEO, Structured Data (JSON-LD), Scalable Sitemap Index & Security Headers (`core/seo.py`).

Pure Python stdlib module so it is both imported by `main.py` at runtime and directly testable
by `tests/verify_lighthouse_ready.py` without external framework dependencies.
"""
from __future__ import annotations

import datetime
import json
import os
import re
from typing import Any
from urllib.parse import urlparse
from xml.sax.saxutils import escape as xml_escape

HOST_RE = re.compile(r"^[a-zA-Z0-9.\-:]{1,253}$")


def sanitize_origin(scheme: str | None, host: str | None) -> str:
    """Return a clean, injection-safe origin URL."""
    safe_scheme = "https" if (scheme or "").lower() == "https" else "http"
    raw_host = (host or "localhost:8000").strip().splitlines()[0]
    safe_host = raw_host if HOST_RE.match(raw_host) else "localhost:8000"
    return f"{safe_scheme}://{safe_host}"


PRODUCTION_ORIGIN = "https://solviqua.vercel.app"


def resolve_origin_from_headers(
    scheme: str | None,
    host: str | None,
    *,
    forwarded_proto: str | None = None,
    forwarded_host: str | None = None,
    base_url_env: str | None = None,
) -> str:
    """
    Resolve canonical HTTPS production origin from SOLVIQUA_BASE_URL or reverse-proxy
    headers (`X-Forwarded-Proto`, `X-Forwarded-Host`) safely without header injection.
    In Vercel production without a custom domain override, defaults strictly to
    `https://solviqua.vercel.app`; in dev/preview mode, stays dynamic using the current host.
    """
    configured = (base_url_env if base_url_env is not None else os.environ.get("SOLVIQUA_BASE_URL", "")).strip()
    if configured:
        parsed = urlparse(configured)
        if parsed.scheme in ("http", "https") and parsed.netloc and HOST_RE.match(parsed.netloc):
            return f"{parsed.scheme}://{parsed.netloc}"

    vercel_env = (os.environ.get("VERCEL_ENV") or "").strip().lower()
    is_vercel = bool(os.environ.get("VERCEL") or vercel_env)
    proto_raw = (forwarded_proto or "").split(",")[0].strip().lower()
    if not proto_raw:
        proto_raw = "https" if is_vercel else (scheme or "http").lower()
    host_raw = (forwarded_host or "").split(",")[0].strip() or (host or "")

    if vercel_env == "production":
        low_host = host_raw.lower()
        if not low_host or low_host.endswith(".vercel.app") or low_host.startswith(("localhost", "127.0.0.1")):
            return PRODUCTION_ORIGIN

    return sanitize_origin(proto_raw, host_raw)


def fit_title(primary: str, *, suffix: str = " — Solviqua", max_len: int = 60) -> str:
    """Ensure every page <title> is unique, branded, and cleanly within 30–60 chars."""
    clean = " ".join((primary or "Solviqua").split())
    if clean.lower().endswith("solviqua"):
        candidate = clean
    else:
        candidate = f"{clean}{suffix}"
    if len(candidate) <= max_len:
        if len(candidate) < 30:
            padded = f"{clean} Interactive Utility{suffix}"
            return padded[:max_len].rstrip(" -·|")
        return candidate
    budget = max(16, max_len - len(suffix))
    trimmed = clean[:budget].rsplit(" ", 1)[0].rstrip(" -·|,:")
    if len(trimmed) < 12:
        trimmed = clean[:budget].rstrip(" -·|,:")
    return f"{trimmed}{suffix}"


def fit_description(primary: str, *, fallback_tail: str = "", min_len: int = 120, max_len: int = 155) -> str:
    """Ensure every <meta name='description'> stays strictly inside the optimal 120–155 char window."""
    text = " ".join((primary or "").split()).strip()
    if len(text) < min_len:
        tail = " ".join(
            (
                fallback_tail
                or "Run locally on Solviqua with live SSE telemetry, zero tracking, and 60-minute auto-cleanup."
            ).split()
        )
        if text and not text.endswith((".", "!", "?")):
            text += "."
        text = f"{text} {tail}".strip()
    if len(text) < min_len:
        extra = " Self-hosted, installable PWA across 30 categories and 600 interactive tools."
        text = (text + extra).strip()
    if len(text) > max_len:
        cut = text[: max_len - 1].rsplit(" ", 1)[0].rstrip(" ,;:-")
        text = f"{cut}…"
    return text


def safe_json_ld(obj: dict[str, Any] | list[Any]) -> str:
    """Serialize JSON-LD safely for embedding inside <script type='application/ld+json'>."""
    raw = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    return raw.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")


def build_landing_json_ld(origin: str, total_tools: int, total_categories: int) -> list[dict[str, Any]]:
    """Structured data for `/` -> WebApplication + WebSite with SearchAction."""
    return [
        {
            "@context": "https://schema.org",
            "@type": "WebApplication",
            "name": "Solviqua",
            "url": f"{origin}/",
            "applicationCategory": "UtilitiesApplication",
            "operatingSystem": "All",
            "browserRequirements": "Requires JavaScript. Works offline as an installable PWA.",
            "description": (
                f"Self-hosted, installable PWA platform housing {total_tools} interactive utility tools "
                f"across {total_categories} categories with real-time SSE telemetry and zero tracking."
            ),
            "image": f"{origin}/static/og-card.png",
            "offers": {
                "@type": "Offer",
                "price": "0",
                "priceCurrency": "USD",
            },
        },
        {
            "@context": "https://schema.org",
            "@type": "WebSite",
            "name": "Solviqua",
            "url": f"{origin}/",
            "potentialAction": {
                "@type": "SearchAction",
                "target": {
                    "@type": "EntryPoint",
                    "urlTemplate": f"{origin}/?q={{search_term_string}}",
                },
                "query-input": "required name=search_term_string",
            },
        },
    ]


def build_category_json_ld(
    origin: str,
    category: dict[str, Any],
    tools: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Structured data for `/category/{slug}` -> CollectionPage + BreadcrumbList + ItemList."""
    cat_url = f"{origin}/category/{category['slug']}"
    return [
        {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "name": f"{category['name']} — Solviqua",
            "url": cat_url,
            "description": category.get("description") or category.get("tagline") or "",
            "isPartOf": {"@type": "WebSite", "name": "Solviqua", "url": f"{origin}/"},
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{origin}/"},
                {"@type": "ListItem", "position": 2, "name": "Categories", "item": f"{origin}/categories"},
                {"@type": "ListItem", "position": 3, "name": category["name"], "item": cat_url},
            ],
        },
        {
            "@context": "https://schema.org",
            "@type": "ItemList",
            "name": f"{category['name']} Tools",
            "numberOfItems": len(tools),
            "itemListElement": [
                {
                    "@type": "ListItem",
                    "position": idx + 1,
                    "name": t["name"],
                    "url": f"{origin}/tool/{t['id']}",
                }
                for idx, t in enumerate(tools)
            ],
        },
    ]


def build_tool_json_ld(
    origin: str,
    tool: dict[str, Any],
    category: dict[str, Any],
) -> list[dict[str, Any]]:
    """Structured data for `/tool/{id}` -> SoftwareApplication + BreadcrumbList + FAQPage."""
    tool_url = f"{origin}/tool/{tool['id']}"
    cat_url = f"{origin}/category/{category['slug']}"
    ui_mode_label = str(tool.get("ui_mode", "spotlight_bar")).replace("_", " ").title()
    step_count = len(tool.get("steps") or [])
    tool_name = tool["name"]
    pitch = tool.get("short_pitch") or f"Interactive {category['name']} utility."

    return [
        {
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            "name": tool_name,
            "url": tool_url,
            "applicationCategory": category["name"],
            "operatingSystem": "All",
            "description": pitch,
            "image": f"{origin}/static/og-card.png",
            "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{origin}/"},
                {"@type": "ListItem", "position": 2, "name": category["name"], "item": cat_url},
                {"@type": "ListItem", "position": 3, "name": tool_name, "item": tool_url},
            ],
        },
        {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": [
                {
                    "@type": "Question",
                    "name": f"What does {tool_name} do?",
                    "acceptedAnswer": {
                        "@type": "Answer",
                        "text": f"{pitch} It runs in {ui_mode_label} mode across {max(1, step_count)} guided step(s) with real-time Server-Sent Events progress.",
                    },
                },
                {
                    "@type": "Question",
                    "name": f"Is my data kept private when using {tool_name}?",
                    "acceptedAnswer": {
                        "@type": "Answer",
                        "text": "Yes. Solviqua runs self-hosted with zero third-party analytics or tracking cookies, and every temporary workspace is automatically deleted after 60 minutes.",
                    },
                },
                {
                    "@type": "Question",
                    "name": f"Can I chain {tool_name} output into another Solviqua tool?",
                    "acceptedAnswer": {
                        "@type": "Answer",
                        "text": "Yes. Completed outputs include one-click Companion Handoff actions that transfer generated artifacts straight into the next compatible workspace without manual re-uploading.",
                    },
                },
            ],
        },
    ]


def build_sitemap_index_xml(origin: str) -> str:
    """Generate scalable Sitemap Index referencing core, categories, and tools sitemaps."""
    today = datetime.date.today().isoformat()
    sub_sitemaps = [
        f"{origin}/sitemaps/core.xml",
        f"{origin}/sitemaps/categories.xml",
        f"{origin}/sitemaps/tools.xml",
    ]
    entries = "\n".join(
        f"  <sitemap>\n    <loc>{xml_escape(loc)}</loc>\n    <lastmod>{today}</lastmod>\n  </sitemap>"
        for loc in sub_sitemaps
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{entries}\n"
        "</sitemapindex>\n"
    )


def build_urlset_xml(
    origin: str,
    paths: list[str],
    *,
    changefreq: str = "weekly",
    priority: str = "0.8",
) -> str:
    """Generate a standards-compliant XML <urlset>."""
    today = datetime.date.today().isoformat()
    items = "\n".join(
        f"  <url>\n"
        f"    <loc>{xml_escape(origin + p)}</loc>\n"
        f"    <lastmod>{today}</lastmod>\n"
        f"    <changefreq>{changefreq}</changefreq>\n"
        f"    <priority>{priority}</priority>\n"
        f"  </url>"
        for p in paths
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{items}\n"
        "</urlset>\n"
    )


def build_search_index_payload(
    categories: list[dict[str, Any]],
    tools: list[dict[str, Any]],
    *,
    version: str = "1",
) -> dict[str, Any]:
    """Build lightweight compact search index for lazy Ctrl+K / Spotlight loading."""
    return {
        "version": version,
        "total": len(tools),
        "categories": [
            {
                "slug": c["slug"],
                "name": c["name"],
                "tagline": c.get("tagline", ""),
                "index": c.get("index", 0),
                "url": f"/category/{c['slug']}",
            }
            for c in categories
        ],
        "tools": [
            {
                "id": t["id"],
                "name": t["name"],
                "category": t["category"],
                "pitch": t.get("short_pitch", ""),
                "keywords": t.get("keywords", [])[:6],
                "url": f"/tool/{t['id']}",
            }
            for t in tools
        ],
    }


def build_security_headers(*, allow_iframe_preview: bool = False) -> dict[str, str]:
    """Return strict Best-Practices security headers preserving <iframe srcdoc> and PWA service workers."""
    csp_parts = [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https:",
        "media-src 'self' data: blob:",
        "connect-src 'self'",
        "frame-src 'self' data: blob:",
        "worker-src 'self' blob:",
        "manifest-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
    ]
    if not allow_iframe_preview:
        csp_parts.append("frame-ancestors 'self'")

    headers = {
        "Content-Security-Policy": "; ".join(csp_parts),
        "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
    }
    if not allow_iframe_preview:
        headers["X-Frame-Options"] = "SAMEORIGIN"
    return headers
