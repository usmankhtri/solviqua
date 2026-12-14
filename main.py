"""
Solviqua FastAPI Application Entrypoint (`main.py`).

Serves:
- Multi-page Jinja2 HTML5 routes (`/`, `/categories`, `/category/{slug}`, `/tool/{id}`, `/docs-guide`, `/legal/{page}`)
- Async Tool Execution & SSE Telemetry APIs (`/api/tool/{id}/run`, `/api/job/{id}/stream`, `/api/job/{id}`,
  `/api/job/{id}/cancel`, `/api/job/{id}/handoff`, `/api/job/{id}/download/{filename}`)
- Multilingual Solviqua Assist (`POST /api/assist`) & Live Engine Diagnostics (`GET /api/system-status`)
- Installable PWA endpoints (`/manifest.webmanifest`, `/sw.js`) and SEO routes (`/sitemap.xml`, `/robots.txt`)
"""
from __future__ import annotations

import base64
import hashlib
import importlib
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import APIRouter, FastAPI, HTTPException, Request
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, PlainTextResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field
from starlette.middleware.base import BaseHTTPMiddleware

from core.assistant import assist_query
from core.jobs import (
    IS_VERCEL,
    JOB_MANAGER,
    STORAGE_ROOT,
    ToolError,
    infer_expected_file_kind,
    validate_file_signature,
)
from core.registry import CATEGORY_META, REGISTRY, ProductHubSpec
from core.scraper import inspect_system_engines, validate_public_url
from core.seo import (
    build_category_json_ld,
    build_landing_json_ld,
    build_search_index_payload,
    build_security_headers,
    build_sitemap_index_xml,
    build_tool_json_ld,
    build_urlset_xml,
    fit_description,
    fit_title,
    resolve_origin_from_headers,
    safe_json_ld,
)
from tools import discover_tools, load_all_tool_modules

RUNTIME_MODE = "serverless" if IS_VERCEL else "container"
MAX_UPLOAD_MB = 4.2 if IS_VERCEL else 500.0
MAX_UPLOAD_BYTES = int(MAX_UPLOAD_MB * 1024 * 1024)
HEAVY_PROXY_TOOLS = frozenset(
    {
        "universal_public_video_downloader",
        "audio_track_extractor",
        "pdf_ocr_text_extractor",
        "scan_5engine_pdf_compressor",
        "searchable_ocr_text_layer",
        "true_keyword_pii_redactor",
        "document_metadata_scrubber",
        "invoice_ocr_line_extractor",
        "ken_burns_reel_studio",
        "vertical_shorts_reframer",
    }
)

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
TEMPLATES_DIR = BASE_DIR / "templates"


def _compute_asset_version() -> str:
    h = hashlib.sha256()
    for rel in ("solviqua.min.css", "app.js", "logo.svg"):
        p = STATIC_DIR / rel
        if p.is_file():
            h.update(p.read_bytes())
    return h.hexdigest()[:10] or "v1"


ASSET_VERSION = _compute_asset_version()
SECURITY_HEADERS = build_security_headers(allow_iframe_preview=False)


class SecurityAndCacheMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        for header_name, header_val in SECURITY_HEADERS.items():
            response.headers.setdefault(header_name, header_val)

        path = request.url.path
        if path.startswith("/static/"):
            if request.query_params.get("v"):
                response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
            else:
                response.headers.setdefault("Cache-Control", "public, max-age=86400")
        elif path == "/sw.js":
            response.headers["Cache-Control"] = "no-cache, must-revalidate"
        elif path == "/manifest.webmanifest":
            response.headers["Cache-Control"] = "public, max-age=3600"
        return response


MOUNTED_HUB_ROUTERS: set[str] = set()


def mount_product_hub(router: APIRouter, hub: ProductHubSpec) -> None:
    """Mount an isolated top-level product hub router without altering existing tool routes."""
    if hub.slug in MOUNTED_HUB_ROUTERS:
        return
    REGISTRY.register_hub(hub)
    app.include_router(router)
    MOUNTED_HUB_ROUTERS.add(hub.slug)


def _load_optional_hubs() -> None:
    """Auto-discover optional top-level product hubs if a `hubs` package is present."""
    hubs_dir = BASE_DIR / "hubs"
    if not (hubs_dir.is_dir() and (hubs_dir / "__init__.py").is_file()):
        return
    mod = importlib.import_module("hubs")
    register_fn = getattr(mod, "register_hubs", None)
    if callable(register_fn):
        register_fn(app, mount_product_hub)


def _get_validated_heavy_worker_url() -> str | None:
    """Validate optional HEAVY_WORKER_URL from server environment (never user input)."""
    raw = (os.environ.get("HEAVY_WORKER_URL") or "").strip().rstrip("/")
    if not raw:
        return None
    parsed = urllib.parse.urlparse(raw)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return None
    return f"{parsed.scheme}://{parsed.netloc}{parsed.path}".rstrip("/")


def _ensure_tools_loaded() -> None:
    """Guarantee all 600 tools are registered even on cold serverless invocations."""
    if not REGISTRY.list_all():
        discover_tools("tools")
        _load_optional_hubs()


def _request_origin(request: Request) -> str:
    return resolve_origin_from_headers(
        request.url.scheme,
        request.headers.get("host"),
        forwarded_proto=request.headers.get("x-forwarded-proto"),
        forwarded_host=request.headers.get("x-forwarded-host"),
    )


def _proxy_to_heavy_worker(
    worker_base: str,
    tool_id: str,
    params: dict[str, Any],
    uploaded_files: list[dict[str, Any]],
) -> dict[str, Any]:
    """Forward a registered heavy-binary tool run to an operator-configured Docker worker."""
    if not REGISTRY.get(tool_id):
        raise ToolError(f"Unknown tool '{tool_id}'.", code="UNKNOWN_TOOL", retryable=False)

    safe_tool_id = urllib.parse.quote(tool_id, safe="")
    target_url = f"{worker_base}/api/tool/{safe_tool_id}/run"
    forward_params = dict(params)
    if uploaded_files and not forward_params.get("file_base64"):
        first = uploaded_files[0]
        raw = first.get("data") or b""
        forward_params["file_name"] = str(first.get("filename") or "upload.bin")
        forward_params["file_mime"] = str(first.get("content_type") or "application/octet-stream")
        forward_params["file_base64"] = base64.b64encode(raw).decode("ascii")

    req = urllib.request.Request(
        target_url,
        data=json.dumps(forward_params).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "Solviqua-Serverless-Proxy/1.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        try:
            err_body = json.loads(exc.read().decode("utf-8"))
            if isinstance(err_body, dict) and err_body.get("error"):
                return {
                    "id": "proxy-error",
                    "tool_id": tool_id,
                    "status": "failed",
                    "runtime_mode": RUNTIME_MODE,
                    "error": err_body["error"],
                }
        except Exception:
            pass
        raise ToolError(
            f"Heavy worker rejected the request (HTTP {exc.code}).",
            code="HEAVY_WORKER_ERROR",
            hint="Verify your HEAVY_WORKER_URL container is healthy and reachable.",
            retryable=True,
        ) from exc
    except Exception as exc:
        raise ToolError(
            "Unable to reach the configured heavy worker service.",
            code="HEAVY_WORKER_UNREACHABLE",
            hint="Check HEAVY_WORKER_URL in your deployment environment variables or run locally via Docker.",
            retryable=True,
        ) from exc

    # If the worker already returned a completed stateless snapshot, pass it straight back.
    if body.get("status") in ("completed", "failed", "cancelled") and ("result" in body or "error" in body):
        return body

    # Otherwise poll the worker briefly (bounded to 45s to stay inside Vercel's 60s budget).
    poll_path = str(body.get("poll_url") or "")
    if not poll_path.startswith("/api/job/"):
        return body
    poll_url = f"{worker_base}{poll_path}"
    deadline = time.monotonic() + 45.0
    while time.monotonic() < deadline:
        time.sleep(0.35)
        poll_req = urllib.request.Request(
            poll_url,
            headers={"Accept": "application/json", "User-Agent": "Solviqua-Serverless-Proxy/1.0"},
            method="GET",
        )
        with urllib.request.urlopen(poll_req, timeout=10) as poll_resp:
            snap = json.loads(poll_resp.read().decode("utf-8"))
        if snap.get("status") in ("completed", "failed", "cancelled"):
            return snap
    raise ToolError(
        "Heavy worker job exceeded serverless proxy wait window.",
        code="HEAVY_WORKER_TIMEOUT",
        hint="Try a smaller input file or run directly against your Docker worker URL.",
        retryable=True,
    )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    load_all_tool_modules()
    _load_optional_hubs()
    if not IS_VERCEL:
        JOB_MANAGER.start_cleanup_loop()
    try:
        yield
    finally:
        if not IS_VERCEL:
            await JOB_MANAGER.stop_cleanup_loop()


app = FastAPI(
    title="Solviqua",
    description="Self-hosted, installable PWA platform housing 600 interactive utility tools across 30 categories.",
    version="1.0.0",  # Frozen internal OpenAPI version; never tied to dev milestones or displayed in UI.
    lifespan=lifespan,
)
app.add_middleware(SecurityAndCacheMiddleware)
app.add_middleware(GZipMiddleware, minimum_size=500)

if STATIC_DIR.is_dir():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

templates = Jinja2Templates(directory=str(TEMPLATES_DIR))

LEGAL_PAGES: dict[str, dict[str, Any]] = {
    "privacy": {
        "slug": "privacy",
        "title": "Privacy Policy",
        "updated": "Current Policy",
        "summary": "Solviqua operates with zero third-party analytics, zero behavioral tracking, and ephemeral 60-minute workspace auto-deletion.",
        "sections": [
            ("Local-First Processing", "All files, URLs, and inputs processed on this self-hosted instance remain within your host server's isolated workspace directory and are purged automatically after 60 minutes."),
            ("Zero Behavioral Telemetry", "Solviqua does not embed advertising pixels, cross-site trackers, or external analytics SDKs. Language and theme preferences are stored strictly in your browser's local storage."),
            ("Outbound Public Fetches", "Web inspection tools fetch only user-requested public HTTP(S) destinations after passing private-IP SSRF validation."),
        ],
    },
    "terms": {
        "slug": "terms",
        "title": "Terms of Service",
        "updated": "Current Policy",
        "summary": "Responsible usage guidelines for operating and interacting with self-hosted Solviqua utilities.",
        "sections": [
            ("Permitted Use", "Use Solviqua only on content, websites, media, and documents you own or have lawful authorization to inspect or transform."),
            ("Strict DRM & Security Refusal", "Solviqua refuses DRM-encrypted streams and blocks private-network SSRF targets by design."),
            ("No Warranty", "Results and diagnostic scores are provided as-is; always verify critical security, legal, and financial outputs before production reliance."),
        ],
    },
    "cookies": {
        "slug": "cookies",
        "title": "Cookie & Storage Notice",
        "updated": "Current Policy",
        "summary": "Zero tracking cookies. Only essential local preferences for theme, language, and consent dismissal.",
        "sections": [
            ("Essential Storage Only", "Solviqua stores only `solviqua_theme`, `solviqua_lang`, and `solviqua_cookie_ack` locally in your browser so your dark/light mode and RTL/LTR language persist across visits."),
            ("No Advertising Cookies", "Zero third-party cookies are set or transmitted."),
        ],
    },
    "dmca": {
        "slug": "dmca",
        "title": "DMCA & Copyright Policy",
        "updated": "Current Policy",
        "summary": "Solviqua does not host copyrighted media libraries and enforces strict DRM refusal.",
        "sections": [
            ("Self-Hosted Ephemeral Nature", "This instance processes transient user jobs inside temporary workspaces with an automatic 60-minute TTL and maintains no persistent media index."),
            ("Operator Contact", "For notices regarding a deployed instance, contact the host operator listed at this domain."),
        ],
    },
}


def _base_context(
    request: Request,
    *,
    page_title: str,
    page_desc: str = "",
    canonical_path: str | None = None,
    robots_meta: str = "index, follow",
    json_ld: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    _ensure_tools_loaded()
    origin = _request_origin(request)
    host_label = origin.split("://", 1)[-1]
    canon_path = canonical_path if canonical_path is not None else request.url.path
    canonical_url = f"{origin}{canon_path}"
    fitted_title = fit_title(page_title)
    fitted_desc = fit_description(
        page_desc
        or "Self-hosted, installable PWA housing 600 interactive utility tools across 30 categories with live SSE telemetry."
    )
    return {
        "request": request,
        "page_title": fitted_title,
        "page_desc": fitted_desc,
        "canonical_url": canonical_url,
        "og_image": f"{origin}/static/og-card.png",
        "robots_meta": robots_meta,
        "json_ld_scripts": [safe_json_ld(block) for block in (json_ld or [])],
        "asset_version": ASSET_VERSION,
        "origin_url": origin,
        "host_label": host_label,
        "runtime_mode": RUNTIME_MODE,
        "max_upload_mb": MAX_UPLOAD_MB,
        "heavy_worker_configured": bool(_get_validated_heavy_worker_url()),
        "category_count": len(CATEGORY_META),
        "live_tool_count": len(REGISTRY.list_all()),
        "planned_tool_count": sum(c.planned_count for c in CATEGORY_META.values()),
        "nav_hubs": [h.model_dump() for h in REGISTRY.list_hubs(nav_only=True)],
    }


# ---------------------------------------------------------------------------
# Multi-Page HTML5 Routes
# ---------------------------------------------------------------------------

@app.get("/", response_class=HTMLResponse)
async def page_landing(request: Request, q: str | None = None):
    _ensure_tools_loaded()
    counts = REGISTRY.count_by_category()
    categories = [c.model_dump() | {"live_count": counts.get(c.slug, 0)} for c in CATEGORY_META.values()]
    featured_tools = [t.model_dump() for t in REGISTRY.list_all()[:8]]
    origin = _request_origin(request)
    json_ld = build_landing_json_ld(origin, len(REGISTRY.list_all()), len(CATEGORY_META))
    return templates.TemplateResponse(
        "landing.html",
        {
            **_base_context(
                request,
                page_title="Solviqua — 600 Interactive Utility Tools Across 30 Suites",
                page_desc="Self-hosted, installable PWA platform with 600 interactive utility tools across 30 categories, live SSE telemetry, and zero tracking.",
                canonical_path="/",
                json_ld=json_ld,
            ),
            "categories": categories,
            "featured_tools": featured_tools,
            "initial_query": (q or "").strip(),
        },
    )


@app.get("/categories", response_class=HTMLResponse)
async def page_categories(request: Request):
    _ensure_tools_loaded()
    counts = REGISTRY.count_by_category()
    categories = [c.model_dump() | {"live_count": counts.get(c.slug, 0)} for c in CATEGORY_META.values()]
    domain_groups = list(dict.fromkeys(c["domain_group"] for c in categories))
    return templates.TemplateResponse(
        "categories.html",
        {
            **_base_context(
                request,
                page_title="All 30 Tool Categories & 600 Workspaces",
                page_desc="Browse all 30 Solviqua categories covering AI visuals, PDF tools, technical SEO, audio, security, and developer studios.",
                canonical_path="/categories",
            ),
            "categories": categories,
            "domain_groups": domain_groups,
        },
    )


@app.get("/category/{slug}", response_class=HTMLResponse)
async def page_category(request: Request, slug: str):
    _ensure_tools_loaded()
    cat = CATEGORY_META.get(slug)
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    tools = [t.model_dump() for t in REGISTRY.list_by_category(slug)]
    cat_dict = cat.model_dump()
    origin = _request_origin(request)
    json_ld = build_category_json_ld(origin, cat_dict, tools)
    return templates.TemplateResponse(
        "category.html",
        {
            **_base_context(
                request,
                page_title=f"{cat.name} Tools",
                page_desc=cat.description,
                canonical_path=f"/category/{slug}",
                json_ld=json_ld,
            ),
            "category": cat_dict,
            "tools": tools,
        },
    )


@app.get("/tool/{tool_id}", response_class=HTMLResponse)
async def page_tool(request: Request, tool_id: str, handoff: str | None = None):
    _ensure_tools_loaded()
    reg = REGISTRY.get(tool_id)
    if not reg:
        raise HTTPException(status_code=404, detail="Tool not found")
    cat = CATEGORY_META[reg.spec.category]
    companions = [c.model_dump() for c in REGISTRY.companions_for(tool_id)][:5]
    handoff_data = JOB_MANAGER.resolve_handoff(handoff) if handoff else None
    tool_dict = reg.spec.model_dump()
    cat_dict = cat.model_dump()
    origin = _request_origin(request)
    json_ld = build_tool_json_ld(origin, tool_dict, cat_dict)
    return templates.TemplateResponse(
        "tool.html",
        {
            **_base_context(
                request,
                page_title=reg.spec.name,
                page_desc=reg.spec.short_pitch,
                canonical_path=f"/tool/{tool_id}",
                json_ld=json_ld,
            ),
            "tool": tool_dict,
            "tool_json": safe_json_ld(tool_dict),
            "category": cat_dict,
            "companions": companions,
            "handoff": handoff_data,
        },
    )


@app.get("/docs-guide", response_class=HTMLResponse)
async def page_docs(request: Request):
    return templates.TemplateResponse(
        "docs_guide.html",
        {
            **_base_context(
                request,
                page_title="Architecture, Modes & Engine Guide",
                page_desc="Learn how Solviqua's four workspace modes, live SSE progress, companion handoffs, and local engines work.",
                canonical_path="/docs-guide",
            ),
            "engines": inspect_system_engines(),
        },
    )


@app.get("/legal/{page}", response_class=HTMLResponse)
async def page_legal(request: Request, page: str):
    doc = LEGAL_PAGES.get(page)
    if not doc:
        raise HTTPException(status_code=404, detail="Legal document not found")
    return templates.TemplateResponse(
        "legal.html",
        {
            **_base_context(
                request,
                page_title=doc["title"],
                page_desc=doc["summary"],
                canonical_path=f"/legal/{page}",
            ),
            "doc": doc,
            "legal_pages": list(LEGAL_PAGES.values()),
        },
    )


@app.get("/offline", response_class=HTMLResponse)
async def page_offline(request: Request):
    return templates.TemplateResponse(
        "offline.html",
        {
            **_base_context(
                request,
                page_title="Offline Mode",
                page_desc="Solviqua PWA offline shell is active. Reconnect to your self-hosted instance to execute live local tool engines.",
                canonical_path="/offline",
                robots_meta="noindex, follow",
            ),
        },
    )


# ---------------------------------------------------------------------------
# Async Job, SSE Streaming, Cancellation, Handoff & Assist APIs
# ---------------------------------------------------------------------------

class AssistRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    lang: str | None = None
    error_code: str | None = None


class HandoffRequest(BaseModel):
    target_tool_id: str
    artifact_name: str | None = None


@app.post("/api/run/{tool_id}")
@app.post("/api/tool/{tool_id}/run")
async def api_run_tool(request: Request, tool_id: str):
    _ensure_tools_loaded()
    reg = REGISTRY.get(tool_id)
    if not reg:
        raise HTTPException(status_code=404, detail=f"Unknown tool '{tool_id}'")

    content_type = (request.headers.get("content-type") or "").lower()
    params: dict[str, Any] = {}
    uploaded_files: list[dict[str, Any]] = []

    if "multipart/form-data" in content_type:
        form = await request.form()
        for key, value in form.multi_items():
            if hasattr(value, "read"):
                data = await value.read()
                uploaded_files.append(
                    {
                        "field": key,
                        "filename": getattr(value, "filename", "upload.bin"),
                        "content_type": getattr(value, "content_type", "application/octet-stream"),
                        "data": data,
                    }
                )
            else:
                params[key] = value
    else:
        try:
            body = await request.json()
            if isinstance(body, dict):
                params = body
        except Exception:
            params = {}

    # Zero-reupload handoff resolution: pull staged artifact bytes/text straight from disk
    handoff_id = str(params.get("handoff_id") or "").strip()
    if handoff_id and not uploaded_files:
        staged_files = JOB_MANAGER.resolve_handoff_files(handoff_id)
        if staged_files:
            uploaded_files.extend(staged_files)
        handoff_meta = JOB_MANAGER.resolve_handoff(handoff_id)
        if handoff_meta and handoff_meta.get("text_payload"):
            for st in reg.spec.steps:
                for ctrl in st.controls:
                    if ctrl.kind in ("prompt_box", "text", "textarea") and not params.get(ctrl.name):
                        params[ctrl.name] = handoff_meta["text_payload"]
                        break

    # Decode base64 JSON file upload if sent by SPA client
    if not uploaded_files and isinstance(params.get("file_base64"), str) and params["file_base64"]:
        try:
            raw_bytes = base64.b64decode(params["file_base64"], validate=False)
        except Exception:
            return JSONResponse(
                {
                    "error": ToolError(
                        "Uploaded base64 payload could not be decoded.",
                        code="INVALID_FILE_ENCODING",
                        hint="Re-select the file and try uploading again.",
                        field="file_base64",
                        retryable=True,
                    ).to_dict()
                },
                status_code=400,
            )
        uploaded_files.append(
            {
                "field": "file",
                "filename": str(params.get("file_name") or "upload.bin"),
                "content_type": str(params.get("file_mime") or "application/octet-stream"),
                "data": raw_bytes,
            }
        )

    worker_base = _get_validated_heavy_worker_url()

    # Serverless 4.2 MB upload payload guard (prevents hard Vercel 413 crashes)
    total_upload_bytes = sum(len(f.get("data") or b"") for f in uploaded_files)
    if IS_VERCEL and total_upload_bytes > MAX_UPLOAD_BYTES and not worker_base:
        size_mb = round(total_upload_bytes / (1024 * 1024), 2)
        return JSONResponse(
            {
                "error": ToolError(
                    f"Uploaded file ({size_mb} MB) exceeds the {MAX_UPLOAD_MB} MB serverless payload limit.",
                    code="PAYLOAD_TOO_LARGE",
                    hint="Use a smaller file, process images directly in the browser Canvas engine, or deploy Solviqua with Docker / HEAVY_WORKER_URL for files up to 500 MB.",
                    field="file",
                    retryable=True,
                ).to_dict()
            },
            status_code=413,
        )

    # Fast <50ms magic-byte signature validation before queuing heavy work
    for fobj in uploaded_files:
        expected_kind = infer_expected_file_kind(tool_id, reg.spec.category, str(fobj.get("filename") or ""))
        try:
            validate_file_signature(
                str(fobj.get("filename") or "upload.bin"),
                fobj.get("data") or b"",
                expected_kind,
                field_name=str(fobj.get("field") or "file"),
            )
        except ToolError as exc:
            return JSONResponse({"error": exc.to_dict()}, status_code=400)

    # Synchronous pre-flight validation (SSRF URL guard & required fields)
    for st in reg.spec.steps:
        for ctrl in st.controls:
            if ctrl.kind == "drop_zone":
                continue
            val = params.get(ctrl.name)
            sval = str(val).strip() if val is not None else ""
            if ctrl.required and not sval and not uploaded_files:
                return JSONResponse(
                    {
                        "error": ToolError(
                            f"Field '{ctrl.label}' is required and cannot be blank.",
                            code="VALIDATION_REQUIRED",
                            hint=f"Provide a valid value for '{ctrl.label}' before running {reg.spec.name}.",
                            field=ctrl.name,
                            retryable=True,
                        ).to_dict()
                    },
                    status_code=400,
                )
            if (ctrl.kind == "spotlight_input" or ctrl.name in ("url", "target_url", "page_url", "site_url")) and sval and tool_id != "ssrf_url_guard_tester":
                looks_like_url = "://" in sval or sval.lower().startswith(("file:", "javascript:", "data:", "localhost", "127.", "10.", "169.254.", "192.168."))
                if ctrl.name in ("url", "target_url", "page_url", "site_url") or looks_like_url:
                    try:
                        validate_public_url(sval, resolve_dns=False)
                    except ToolError as exc:
                        exc.field = ctrl.name
                        return JSONResponse({"error": exc.to_dict()}, status_code=400)

    # Optional Heavy Worker proxy on Vercel when operator configures HEAVY_WORKER_URL
    if IS_VERCEL and worker_base and tool_id in HEAVY_PROXY_TOOLS:
        try:
            proxied = _proxy_to_heavy_worker(worker_base, tool_id, params, uploaded_files)
            status_code = 200 if proxied.get("status") == "completed" else 422
            return JSONResponse(proxied, status_code=status_code)
        except ToolError as exc:
            return JSONResponse(
                {
                    "id": "proxy-error",
                    "tool_id": tool_id,
                    "status": "failed",
                    "runtime_mode": RUNTIME_MODE,
                    "error": exc.to_dict(),
                },
                status_code=422,
            )

    fresh_run = str(params.get("fresh_run", "")).lower() in ("true", "1", "yes")

    # Dual-Mode Execution:
    # - Vercel Serverless: synchronous stateless execution returning HTTP 200 + inline data_uri artifacts (zero 404 cross-instance errors)
    # - Local / Docker Container: async background job returning HTTP 202 + SSE telemetry stream
    if IS_VERCEL:
        snapshot = await JOB_MANAGER.run_sync(
            tool_id=tool_id,
            handler=reg.handler,
            params=params,
            files=uploaded_files,
            timeout_seconds=min(float(reg.spec.timeout_seconds), 52.0),
            cacheable=bool(reg.spec.cacheable),
            fresh_run=fresh_run,
        )
        status_code = 200 if snapshot.get("status") == "completed" else 422
        return JSONResponse(snapshot, status_code=status_code)

    record = JOB_MANAGER.submit(
        tool_id=tool_id,
        handler=reg.handler,
        params=params,
        files=uploaded_files,
        timeout_seconds=float(reg.spec.timeout_seconds),
        cacheable=bool(reg.spec.cacheable),
        fresh_run=fresh_run,
    )
    return JSONResponse(
        {
            "job_id": record.id,
            "status": record.status,
            "runtime_mode": RUNTIME_MODE,
            "cache_hit": record.cache_hit,
            "stream_url": f"/api/job/{record.id}/stream",
            "poll_url": f"/api/job/{record.id}",
        },
        status_code=202,
    )


@app.get("/api/job/{job_id}/stream")
async def api_job_stream(job_id: str):
    if not JOB_MANAGER.get_job(job_id):
        raise HTTPException(status_code=404, detail="Job not found")
    return StreamingResponse(
        JOB_MANAGER.subscribe_sse(job_id),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/job/{job_id}")
async def api_job_poll(job_id: str):
    rec = JOB_MANAGER.get_job(job_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Job not found")
    return JSONResponse(rec.snapshot())


@app.post("/api/job/{job_id}/cancel")
async def api_job_cancel(job_id: str):
    ok = JOB_MANAGER.cancel_job(job_id)
    if not ok:
        rec = JOB_MANAGER.get_job(job_id)
        if not rec:
            raise HTTPException(status_code=404, detail="Job not found")
    return JSONResponse({"job_id": job_id, "cancelled": ok})


@app.post("/api/job/{job_id}/handoff")
async def api_job_handoff(job_id: str, payload: HandoffRequest):
    if not REGISTRY.get(payload.target_tool_id):
        raise HTTPException(status_code=404, detail="Target companion tool not found")
    handoff = JOB_MANAGER.create_handoff(job_id, payload.target_tool_id, payload.artifact_name)
    if not handoff:
        raise HTTPException(status_code=400, detail="Completed job required for handoff")
    return JSONResponse(
        {
            **handoff,
            "redirect_url": f"/tool/{payload.target_tool_id}?handoff={handoff['handoff_id']}",
        }
    )


@app.get("/api/handoff/{handoff_id}")
async def api_get_handoff(handoff_id: str):
    data = JOB_MANAGER.resolve_handoff(handoff_id)
    if not data:
        raise HTTPException(status_code=404, detail="Handoff expired or not found")
    safe_copy = {k: v for k, v in data.items() if k != "staged_path"}
    return JSONResponse(safe_copy)


@app.get("/api/job/{job_id}/download/{filename}")
async def api_job_download(job_id: str, filename: str):
    path = JOB_MANAGER.resolve_artifact_path(job_id, filename)
    if not path:
        raise HTTPException(status_code=404, detail="Artifact not found or expired")
    return FileResponse(path=str(path), filename=path.name)


@app.post("/api/assist")
async def api_assist(payload: AssistRequest):
    return JSONResponse(assist_query(payload.message, lang=payload.lang, error_code=payload.error_code))


@app.get("/api/tools")
async def api_tools():
    _ensure_tools_loaded()
    return JSONResponse({"tools": [t.model_dump() for t in REGISTRY.list_all()], "total": len(REGISTRY.list_all())})


@app.get("/api/search-index.json")
async def api_search_index(request: Request):
    _ensure_tools_loaded()
    payload = build_search_index_payload(
        [c.model_dump() for c in CATEGORY_META.values()],
        [t.model_dump() for t in REGISTRY.list_all()],
        version=ASSET_VERSION,
    )
    body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    etag = f'"{hashlib.sha256(body).hexdigest()[:16]}"'
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers={"ETag": etag, "Cache-Control": "public, max-age=3600"})
    return Response(
        content=body,
        media_type="application/json",
        headers={
            "Cache-Control": "public, max-age=3600",
            "ETag": etag,
        },
    )


@app.get("/health")
async def api_health():
    _ensure_tools_loaded()
    return JSONResponse(
        {
            "status": "ok",
            "app": "Solviqua",
            "runtime_mode": RUNTIME_MODE,
            "max_upload_mb": MAX_UPLOAD_MB,
            "heavy_worker_configured": bool(_get_validated_heavy_worker_url()),
            "storage_root": str(STORAGE_ROOT),
            "categories_total": len(CATEGORY_META),
            "tools_live": len(REGISTRY.list_all()),
        }
    )


@app.get("/api/system-status")
async def api_system_status():
    _ensure_tools_loaded()
    return JSONResponse(
        {
            "app": "Solviqua",
            "runtime_mode": RUNTIME_MODE,
            "max_upload_mb": MAX_UPLOAD_MB,
            "heavy_worker_configured": bool(_get_validated_heavy_worker_url()),
            "categories_total": len(CATEGORY_META),
            "tools_live": len(REGISTRY.list_all()),
            "tools_planned": sum(c.planned_count for c in CATEGORY_META.values()),
            "workspace_ttl_minutes": JOB_MANAGER.ttl_seconds // 60,
            "runtime": inspect_system_engines(),
        }
    )


# ---------------------------------------------------------------------------
# Installable PWA & Scalable SEO Sitemap Index Routes
# ---------------------------------------------------------------------------

@app.get("/manifest.webmanifest")
async def pwa_manifest():
    return JSONResponse(
        {
            "id": "/",
            "name": "Solviqua",
            "short_name": "Solviqua",
            "description": "Self-hosted interactive utility platform spanning 30 categories and 600 tools.",
            "start_url": "/",
            "scope": "/",
            "display": "standalone",
            "background_color": "#060C1A",
            "theme_color": "#060C1A",
            "icons": [
                {"src": "/static/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
                {"src": "/static/icon-maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable"},
                {"src": "/static/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
                {"src": "/static/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
            ],
        },
        media_type="application/manifest+json",
    )


@app.get("/sw.js")
async def pwa_sw():
    sw_path = STATIC_DIR / "sw.js"
    if not sw_path.is_file():
        raise HTTPException(status_code=404, detail="Service worker missing")
    return FileResponse(
        path=str(sw_path),
        media_type="application/javascript",
        headers={"Service-Worker-Allowed": "/", "Cache-Control": "no-cache, must-revalidate"},
    )


@app.get("/sitemap.xml")
async def seo_sitemap_index(request: Request):
    _ensure_tools_loaded()
    origin = _request_origin(request)
    return PlainTextResponse(
        build_sitemap_index_xml(origin),
        media_type="application/xml",
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.get("/sitemaps/core.xml")
async def seo_sitemap_core(request: Request):
    _ensure_tools_loaded()
    origin = _request_origin(request)
    core_paths = ["/", "/categories", "/docs-guide", "/legal/privacy", "/legal/terms", "/legal/cookies", "/legal/dmca"]
    for hub in REGISTRY.list_hubs():
        if hub.href not in core_paths:
            core_paths.append(hub.href)
    return PlainTextResponse(
        build_urlset_xml(origin, core_paths, changefreq="daily", priority="1.0"),
        media_type="application/xml",
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.get("/sitemaps/categories.xml")
async def seo_sitemap_categories(request: Request):
    _ensure_tools_loaded()
    origin = _request_origin(request)
    cat_paths = [f"/category/{slug}" for slug in CATEGORY_META]
    return PlainTextResponse(
        build_urlset_xml(origin, cat_paths, changefreq="weekly", priority="0.9"),
        media_type="application/xml",
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.get("/sitemaps/tools.xml")
async def seo_sitemap_tools(request: Request):
    _ensure_tools_loaded()
    origin = _request_origin(request)
    tool_paths = [f"/tool/{t.id}" for t in REGISTRY.list_all()]
    return PlainTextResponse(
        build_urlset_xml(origin, tool_paths, changefreq="weekly", priority="0.8"),
        media_type="application/xml",
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.get("/robots.txt")
async def seo_robots(request: Request):
    origin = _request_origin(request)
    return PlainTextResponse(
        f"User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /offline\nSitemap: {origin}/sitemap.xml\n",
        headers={"Cache-Control": "public, max-age=3600"},
    )
