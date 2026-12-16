"""Solviqua FastAPI Application (`main.py`).

Dual-runtime production entrypoint (Vercel Serverless + Google Cloud Run):
  - Single Starlette 1.x-safe ``render_page`` helper for every HTML template,
    including legal pages and custom 404 / 500 error views.
  - Zero static category dictionaries or hardcoded studio counts.
  - Zero separate Assist route or button (Search + Smart Assist is unified).
  - Automatic 301 redirect middleware backed by ``core/categorizer.py``.
  - Selective COOP/COEP headers applied ONLY on multi-threaded WASM studio
    routes (never globally).
"""

from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, PlainTextResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from starlette.exceptions import HTTPException as StarletteHTTPException

from core.jobs import (
    ToolError,
    get_heavy_worker_url,
    get_max_upload_mb,
    get_runtime_root,
    run_studio_sync,
)
from core.registry import registry
from core.seo import (
    DEFAULT_DESCRIPTION,
    SITE_NAME,
    base_url_from_request,
    build_jsonld_category,
    build_jsonld_studio,
    build_jsonld_website,
    build_robots_txt,
    build_sitemap_xml,
    build_urlset_xml,
)

BASE_DIR = Path(__file__).resolve().parent
TEMPLATES_DIR = BASE_DIR / "templates"
STATIC_DIR = BASE_DIR / "static"

# Ensure writable runtime root (/tmp/solviqua on Vercel, /app/storage on container)
RUNTIME_ROOT = get_runtime_root()

app = FastAPI(
    title=SITE_NAME,
    description=DEFAULT_DESCRIPTION,
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)

templates = Jinja2Templates(directory=str(TEMPLATES_DIR))

if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


def render_page(request: Request, template_name: str, context: dict[str, Any], status_code: int = 200):
    """Single Starlette 1.x-safe Jinja2 template renderer."""
    return templates.TemplateResponse(
        request=request,
        name=template_name,
        context={"request": request, **context},
        status_code=status_code,
    )


def _common_context(
    request: Request,
    *,
    title: str,
    description: str = DEFAULT_DESCRIPTION,
    canonical_path: str | None = None,
) -> dict[str, Any]:
    origin = base_url_from_request(request)
    studios = registry.list_studios()
    categories = registry.active_categories()
    live_count = len(studios)
    sub_count = registry.sub_tool_count()
    canonical = f"{origin}{canonical_path or request.url.path}"
    return {
        "site_name": SITE_NAME,
        "page_title": title,
        "page_description": description,
        "canonical_url": canonical,
        "origin": origin,
        "live_count": live_count,
        "sub_tool_count": sub_count,
        "active_categories": categories,
        "popular_studios": studios[:6],
        "has_min_css": (STATIC_DIR / "solviqua.min.css").exists(),
        "jsonld_website": build_jsonld_website(origin, live_count),
        "current_path": request.url.path,
    }


def _dynamic_sw_cache_name() -> str:
    studios = registry.list_studios()
    digest_payload = json.dumps(
        [(s["slug"], s["sub_tool_count"], s["primary_category"]) for s in studios],
        separators=(",", ":"),
    ).encode("utf-8")
    short_hash = hashlib.sha256(digest_payload).hexdigest()[:8]
    return f"solviqua-cache-{len(studios)}-{short_hash}"


@app.middleware("http")
async def platform_middleware(request: Request, call_next):
    # 1. Persistent 301 redirect map (emergent category migrations & legacy paths)
    target = registry.resolve_redirect(request.url.path)
    if target and target != request.url.path:
        return RedirectResponse(url=target, status_code=301)

    response: Response = await call_next(request)

    # 2. Baseline security headers
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")

    # 3. Selective COOP/COEP strictly on multi-threaded WASM studio routes (never globally)
    path = request.url.path
    if path.startswith("/tool/"):
        slug = path[len("/tool/"):].strip("/").split("/")[0]
        if slug and registry.requires_cross_origin_isolation(slug):
            response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
            response.headers["Cross-Origin-Embedder-Policy"] = "require-corp"

    return response


# ---------------------------------------------------------------------------
# Styled 404 & 500 Exception Handlers (Starlette 1.x render_page)
# ---------------------------------------------------------------------------

@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    if request.url.path.startswith("/api/"):
        return JSONResponse({"ok": False, "error": str(exc.detail or "Request error")}, status_code=exc.status_code)
    status = exc.status_code
    title = "Page Not Found" if status == 404 else "Unable to Complete Request"
    message = (
        "The page or studio you requested could not be found. Try searching from the bar above or exploring active domains."
        if status == 404
        else str(exc.detail or "Something went wrong while loading this page.")
    )
    ctx = _common_context(request, title=f"{title} — Solviqua", canonical_path=request.url.path)
    ctx.update({"error_code": status, "error_title": title, "error_message": message})
    return render_page(request, "error.html", ctx, status_code=status)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, _exc: Exception):
    if request.url.path.startswith("/api/"):
        return JSONResponse({"ok": False, "error": "An unexpected error occurred."}, status_code=500)
    ctx = _common_context(request, title="Something Went Wrong — Solviqua", canonical_path=request.url.path)
    ctx.update({
        "error_code": 500,
        "error_title": "Something went wrong on our side",
        "error_message": "Please refresh the page or return to the home workspace. Your local browser files remain untouched.",
    })
    return render_page(request, "error.html", ctx, status_code=500)


# ---------------------------------------------------------------------------
# Core HTML Pages
# ---------------------------------------------------------------------------

@app.get("/")
async def home_page(request: Request):
    studios = registry.list_studios()
    ctx = _common_context(
        request,
        title="Solviqua — Every Studio You Need, in One Calm Workspace",
        description=DEFAULT_DESCRIPTION,
        canonical_path="/",
    )
    ctx["studios"] = studios
    return render_page(request, "index.html", ctx)


@app.get("/categories")
async def categories_page(request: Request):
    ctx = _common_context(
        request,
        title="Explore Studios — Solviqua",
        description="Browse active Solviqua studios organized cleanly by real-world workflow.",
        canonical_path="/categories",
    )
    ctx["studios"] = registry.list_studios()
    return render_page(request, "categories.html", ctx)


@app.get("/category/{slug}")
async def category_page(request: Request, slug: str):
    category = registry.get_category(slug)
    if not category:
        raise HTTPException(status_code=404, detail="Category not found.")
    studios = registry.studios_in_category(slug)
    ctx = _common_context(
        request,
        title=f"{category['name']} — Solviqua",
        description=category["description"],
        canonical_path=f"/category/{category['slug']}",
    )
    ctx["category"] = category
    ctx["studios"] = studios
    ctx["jsonld_category"] = build_jsonld_category(ctx["origin"], category, studios)
    return render_page(request, "category.html", ctx)


@app.get("/tool/{slug}")
async def studio_page(request: Request, slug: str):
    studio = registry.get_studio(slug)
    if not studio:
        raise HTTPException(status_code=404, detail="Studio not found.")
    requested_tab = (request.query_params.get("tab") or "").strip().lower()
    sub_tools = studio.get("sub_tools") or []
    active_tab = next((s["id"] for s in sub_tools if s["id"] == requested_tab), sub_tools[0]["id"] if sub_tools else "")
    ctx = _common_context(
        request,
        title=f"{studio['name']} — Solviqua",
        description=studio["tagline"],
        canonical_path=f"/tool/{studio['slug']}",
    )
    ctx["studio"] = studio
    ctx["active_tab"] = active_tab
    ctx["jsonld_studio"] = build_jsonld_studio(ctx["origin"], studio)
    return render_page(request, "tool.html", ctx)


@app.get("/docs")
async def docs_page(request: Request):
    ctx = _common_context(
        request,
        title="Help & Guides — Solviqua",
        description="Quick start guide, smart search tips, file privacy guarantees, keyboard shortcuts, offline install steps, and live studio directory.",
        canonical_path="/docs",
    )
    ctx["studios"] = registry.list_studios()
    return render_page(request, "docs.html", ctx)


LEGAL_PAGES: dict[str, dict[str, Any]] = {
    "privacy": {
        "title": "Privacy Policy",
        "subtitle": "Built for on-device privacy with zero user accounts, paywalls, or tracking.",
        "sections": [
            ("Private On-Device Processing", "Studios labeled 'Private · On your device' run entirely inside your browser memory. Files you open never leave your device or touch our servers."),
            ("Temporary Cloud-Assisted Processing", "When a heavy task requires temporary cloud assistance, files are encrypted in transit, handled inside an isolated temporary folder, and deleted automatically once your download finishes."),
            ("Zero Ad Trackers", "Solviqua never sells data or embeds advertising trackers. Only your theme, language, pinned studios, and recent items are stored locally in your browser."),
        ],
    },
    "terms": {
        "title": "Terms of Use",
        "subtitle": "Clear, plain-language terms for everyday use of Solviqua.",
        "sections": [
            ("Personal & Commercial Use", "You may use Solviqua for personal, school, and commercial work without accounts, subscriptions, or watermarks."),
            ("Your Files Stay Yours", "You keep 100% ownership of every file you open and every export you download."),
            ("Responsible Verification", "Studios are provided as-is. Always review critical legal, financial, or medical outputs before final submission."),
        ],
    },
    "cookies": {
        "title": "Cookie Notice",
        "subtitle": "No advertising cookies — only essential local workspace preferences.",
        "sections": [
            ("Local Browser Storage Only", "Solviqua stores your preferred theme (Dark or Light), language direction, pinned studios, and recent downloads strictly inside your own browser."),
            ("Resetting Preferences", "You can clear saved preferences anytime through your browser site settings with zero impact on studio access."),
        ],
    },
    "dmca": {
        "title": "DMCA & Copyright",
        "subtitle": "Respecting creators and user ownership.",
        "sections": [
            ("No Public File Hosting", "Solviqua does not host user files publicly. Processing happens directly on your device or inside a short-lived private session."),
            ("Copyright Inquiries", "If you believe any site material infringes your copyright, send a clear notice with the specific page path and proof of ownership to the site maintainer."),
        ],
    },
    "accessibility": {
        "title": "Accessibility",
        "subtitle": "Crafted for high contrast, full keyboard navigation, and comfortable reading.",
        "sections": [
            ("Inclusive Design", "Solviqua targets WCAG 2.2 AA contrast in both Dark and Light themes, semantic headings, clear focus rings, and right-to-left layout parity for Arabic and Urdu."),
            ("Keyboard Navigation", "Press Command+K or Control+K to open Search, Question Mark inside any studio to open the three-page Guide, Command+Enter to run, and Escape to close overlays."),
        ],
    },
}


def _render_legal(request: Request, page: str):
    key = (page or "").strip().lower()
    doc = LEGAL_PAGES.get(key)
    if not doc:
        raise HTTPException(status_code=404, detail="Legal page not found.")
    ctx = _common_context(
        request,
        title=f"{doc['title']} — Solviqua",
        description=doc["subtitle"],
        canonical_path=f"/{key}",
    )
    ctx["legal_slug"] = key
    ctx["legal_doc"] = doc
    ctx["legal_nav"] = [(k, v["title"]) for k, v in LEGAL_PAGES.items()]
    return render_page(request, "legal.html", ctx)


@app.get("/privacy")
async def privacy_page(request: Request):
    return _render_legal(request, "privacy")


@app.get("/terms")
async def terms_page(request: Request):
    return _render_legal(request, "terms")


@app.get("/cookies")
async def cookies_page(request: Request):
    return _render_legal(request, "cookies")


@app.get("/dmca")
async def dmca_page(request: Request):
    return _render_legal(request, "dmca")


@app.get("/accessibility")
async def accessibility_page(request: Request):
    return _render_legal(request, "accessibility")


@app.get("/legal/{page}")
async def legal_alias_page(request: Request, page: str):
    return _render_legal(request, page)


@app.get("/offline")
async def offline_page(request: Request):
    ctx = _common_context(
        request,
        title="Offline — Solviqua",
        description="You are currently offline. Installed on-device studios continue working without an internet connection.",
        canonical_path="/offline",
    )
    return render_page(request, "offline.html", ctx)


# ---------------------------------------------------------------------------
# Dynamic APIs, Health, PWA & Sitemaps
# ---------------------------------------------------------------------------

@app.get("/health")
async def health_check():
    runtime_root = str(get_runtime_root())
    is_serverless = bool(os.environ.get("VERCEL"))
    studios_live = registry.live_count()
    categories_active = len(registry.active_categories())
    return JSONResponse({
        "status": "ok",
        "app": SITE_NAME,
        "brand": SITE_NAME,
        "runtime_mode": "serverless" if is_serverless else "container",
        "runtime": "vercel" if is_serverless else "standard",
        "max_upload_mb": get_max_upload_mb(),
        "heavy_worker_configured": bool(get_heavy_worker_url()),
        "storage_root": runtime_root,
        "runtime_root": runtime_root,
        "categories_active": categories_active,
        "active_categories": categories_active,
        "studios_live": studios_live,
        "live_count": studios_live,
        "sub_tool_count": registry.sub_tool_count(),
    })


@app.get("/api/search-index.json")
async def search_index_endpoint():
    return JSONResponse(
        registry.build_search_index(),
        headers={"Cache-Control": "no-cache, must-revalidate"},
    )


@app.get("/api/catalog")
async def catalog_endpoint():
    return JSONResponse(
        {
            "live_count": registry.live_count(),
            "sub_tool_count": registry.sub_tool_count(),
            "categories": registry.active_categories(),
            "studios": registry.list_studios(),
        },
        headers={"Cache-Control": "no-cache, must-revalidate"},
    )


@app.post("/api/run/{slug}")
async def run_studio_endpoint(slug: str, request: Request):
    body = await request.json() if request.headers.get("content-type", "").startswith("application/json") else {}
    tab = str(body.get("tab") or "")
    params = dict(body.get("params") or {})
    try:
        result = run_studio_sync(slug, tab, params)
    except ToolError as exc:
        return JSONResponse(
            {"ok": False, "error": exc.message, "suggestion": exc.suggestion},
            status_code=exc.status_code,
        )
    return JSONResponse({
        "ok": result.ok,
        "summary": result.summary,
        "data": result.data,
        "files": result.files,
        "tier": result.tier,
    })


@app.get("/sitemap.xml")
async def sitemap_xml(request: Request):
    origin = base_url_from_request(request)
    studios = registry.list_studios()
    categories = registry.active_categories()
    xml_body = build_sitemap_xml(origin, studios, categories, base_dir=BASE_DIR)
    return Response(content=xml_body, media_type="application/xml; charset=utf-8")


@app.get("/sitemaps/{part}.xml")
async def sitemap_part(request: Request, part: str):
    origin = base_url_from_request(request)
    if part == "core":
        paths = [
            ("/", "daily", "1.0"),
            ("/categories", "daily", "0.9"),
            ("/docs", "weekly", "0.8"),
            ("/privacy", "monthly", "0.4"),
            ("/terms", "monthly", "0.4"),
            ("/cookies", "monthly", "0.3"),
            ("/dmca", "monthly", "0.3"),
            ("/accessibility", "monthly", "0.4"),
        ]
    elif part == "categories":
        paths = [(f"/category/{c['slug']}", "daily", "0.8") for c in registry.active_categories()]
    elif part == "studios":
        paths = [(s["url"], "weekly", "0.9") for s in registry.list_studios()]
    else:
        raise HTTPException(status_code=404, detail="Sitemap section not found.")
    return Response(content=build_urlset_xml(origin, paths), media_type="application/xml; charset=utf-8")


@app.get("/robots.txt")
async def robots_txt(request: Request):
    return PlainTextResponse(build_robots_txt(base_url_from_request(request)))


@app.get("/manifest.webmanifest")
async def webmanifest():
    return JSONResponse(
        {
            "name": SITE_NAME,
            "short_name": SITE_NAME,
            "description": DEFAULT_DESCRIPTION,
            "start_url": "/",
            "scope": "/",
            "display": "standalone",
            "background_color": "#060C1A",
            "theme_color": "#2563EB",
            "icons": [
                {"src": "/static/icon-192.png", "sizes": "192x192", "type": "image/png"},
                {"src": "/static/icon-512.png", "sizes": "512x512", "type": "image/png"},
                {"src": "/static/icon-maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable"},
                {"src": "/static/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
            ],
        },
        media_type="application/manifest+json; charset=utf-8",
    )


@app.get("/sw.js")
async def service_worker():
    sw_path = STATIC_DIR / "sw.js"
    if not sw_path.exists():
        raise HTTPException(status_code=404, detail="Service worker missing.")
    script = sw_path.read_text(encoding="utf-8").replace("__SOLVIQUA_CACHE_NAME__", _dynamic_sw_cache_name())
    return Response(
        content=script,
        media_type="application/javascript; charset=utf-8",
        headers={"Service-Worker-Allowed": "/", "Cache-Control": "no-cache, must-revalidate"},
    )
