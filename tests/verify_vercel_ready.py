#!/usr/bin/env python3
"""
Solviqua Vercel Serverless Readiness Verification Suite (`tests/verify_vercel_ready.py`).

Simulates a Vercel Python Serverless cold start (`VERCEL=1`, optional heavy binaries absent)
and verifies:
1. Deployment artifacts (`vercel.json`, `api/index.py`, `.vercelignore`, `requirements.txt`, `requirements-full.txt`, `Dockerfile`, `.env.example`)
2. Writable `/tmp/solviqua` storage routing (`JOBS_DIR`, `CACHE_DIR`, `BIN_DIR`)
3. Lean import safety across all 30 tool modules (600 unique tools discovered with Playwright / yt-dlp / imageio-ffmpeg / pytesseract blocked)
4. Canonical HTTPS URL resolution via `X-Forwarded-Proto`, `X-Forwarded-Host`, and `SOLVIQUA_BASE_URL`
5. Zero leaked milestone/edition branding strings (`v4`, `v4.0`, `Solviqua Pro`, `Ultimate`)
6. Stateless synchronous tool execution (`JOB_MANAGER.run_sync(...)`) returning inline `data_uri` artifacts
7. Full FastAPI route smoke test via Starlette `TestClient` when `fastapi` + `httpx` are installed
"""
from __future__ import annotations

import asyncio
import json
import os
import re
import sys
from importlib.abc import MetaPathFinder
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# Simulate Vercel serverless environment BEFORE importing core/main
os.environ["VERCEL"] = "1"
os.environ["VERCEL_ENV"] = "production"
os.environ["SOLVIQUA_BASE_URL"] = "https://solviqua.vercel.app"

BLOCKED_HEAVY_MODULES = frozenset(
    {
        "playwright",
        "yt_dlp",
        "imageio_ffmpeg",
        "pytesseract",
        "fitz",
        "pikepdf",
        "pymupdf4llm",
        "onnxruntime",
        "numpy",
    }
)


class _BlockHeavyImports(MetaPathFinder):
    """Force ModuleNotFoundError for optional heavy libraries to prove Vercel lean cold-start safety."""

    def find_spec(self, fullname: str, path=None, target=None):
        top = fullname.split(".", 1)[0]
        if top in BLOCKED_HEAVY_MODULES:
            raise ModuleNotFoundError(f"Simulated Vercel lean environment: '{fullname}' is not installed")
        return None


sys.meta_path.insert(0, _BlockHeavyImports())

results: list[tuple[bool, str]] = []


def check(cond: bool, label: str, detail: str = "") -> None:
    results.append((bool(cond), f"{label}{f' ({detail})' if detail else ''}"))
    status = "PASS" if cond else "FAIL"
    print(f"[{status}] {label}{f' — {detail}' if detail else ''}")


def verify_deployment_files() -> None:
    # 1. vercel.json
    vj_path = ROOT / "vercel.json"
    check(vj_path.is_file(), "vercel.json exists")
    if vj_path.is_file():
        vj = json.loads(vj_path.read_text(encoding="utf-8"))
        fn_cfg = (vj.get("functions") or {}).get("api/index.py") or {}
        check(fn_cfg.get("maxDuration") == 60, "vercel.json sets api/index.py maxDuration=60")
        check(fn_cfg.get("memory") == 1024, "vercel.json sets api/index.py memory=1024")
        rewrites = vj.get("rewrites") or []
        check(
            any(r.get("destination") in ("/api/index", "/api/index.py") for r in rewrites),
            "vercel.json rewrites traffic to /api/index",
        )
        headers = vj.get("headers") or []
        check(any(h.get("source") == "/sw.js" for h in headers), "vercel.json configures /sw.js Service-Worker-Allowed headers")

    # 2. api/index.py & main.py Python syntax check
    import py_compile

    api_entry = ROOT / "api" / "index.py"
    check(api_entry.is_file(), "api/index.py exists")
    if api_entry.is_file():
        src = api_entry.read_text(encoding="utf-8")
        check("from main import app" in src and "discover_tools" in src, "api/index.py exports FastAPI app and discovers tools")
        try:
            py_compile.compile(str(api_entry), doraise=True)
            py_compile.compile(str(ROOT / "main.py"), doraise=True)
            check(True, "main.py & api/index.py pass Python bytecode compilation")
        except Exception as exc:
            check(False, "main.py & api/index.py pass Python bytecode compilation", str(exc))

    # 3. .vercelignore
    vi = ROOT / ".vercelignore"
    check(vi.is_file(), ".vercelignore exists")
    if vi.is_file():
        txt = vi.read_text(encoding="utf-8")
        for pat in (".venv/", "storage/", "tests/", "Dockerfile", "node_modules/"):
            check(pat in txt, f".vercelignore excludes {pat}")

    # 4. requirements.txt (lean < 300 MB) vs requirements-full.txt & .python-version
    pyver = ROOT / ".python-version"
    check(pyver.is_file() and pyver.read_text(encoding="utf-8").strip() == "3.12", ".python-version pins Python 3.12")

    req_lean = ROOT / "requirements.txt"
    req_full = ROOT / "requirements-full.txt"
    check(req_lean.is_file() and req_full.is_file(), "requirements.txt & requirements-full.txt exist")
    if req_lean.is_file():
        lean_txt = req_lean.read_text(encoding="utf-8").lower()
        for heavy in (
            "playwright",
            "yt-dlp",
            "imageio-ffmpeg",
            "pytesseract",
            "pymupdf",
            "pymupdf4llm",
            "pymupdf-layout",
            "onnxruntime",
            "numpy",
            "networkx",
            "pikepdf",
            "protobuf",
            "flatbuffers",
        ):
            check(heavy not in lean_txt, f"requirements.txt omits heavy dep '{heavy}'")
        for core_dep in ("fastapi", "uvicorn", "jinja2", "pydantic", "pillow", "pypdf", "python-dotenv", "pyyaml"):
            check(core_dep in lean_txt, f"requirements.txt includes lean dep '{core_dep}'")
    if req_full.is_file():
        full_txt = req_full.read_text(encoding="utf-8").lower()
        for heavy in ("pymupdf", "pymupdf4llm", "pikepdf", "onnxruntime", "playwright", "yt-dlp", "imageio-ffmpeg", "pytesseract"):
            check(heavy in full_txt, f"requirements-full.txt includes heavy worker dep '{heavy}'")

    # 5. Dockerfile & .env.example
    df = ROOT / "Dockerfile"
    check(df.is_file(), "Dockerfile exists")
    if df.is_file():
        df_txt = df.read_text(encoding="utf-8")
        check("ffmpeg" in df_txt and "tesseract-ocr" in df_txt and "playwright install chromium" in df_txt, "Dockerfile provisions FFmpeg, Tesseract, and Playwright Chromium")
        check("HEALTHCHECK" in df_txt and "USER solviqua" in df_txt, "Dockerfile runs non-root user with /health HEALTHCHECK")

    env_ex = ROOT / ".env.example"
    check(env_ex.is_file(), ".env.example exists")
    if env_ex.is_file():
        env_txt = env_ex.read_text(encoding="utf-8")
        for var in ("POLLINATIONS_API_KEY", "HEAVY_WORKER_URL", "SOLVIQUA_BASE_URL", "SOLVIQUA_CACHE_TTL"):
            check(var in env_txt, f".env.example documents {var}")


def verify_branding_hygiene() -> None:
    forbidden = re.compile(r"\b(Solviqua\s+Pro|Solviqua\s+v\d|v4\.0|v4\s+Ultimate|Pro\s+v4)\b", re.IGNORECASE)
    scan_dirs = [ROOT / "templates", ROOT / "static", ROOT / "core", ROOT / "tools", ROOT / "api"]
    scan_files = [ROOT / "main.py", ROOT / "vercel.json", ROOT / "Dockerfile"]
    for d in scan_dirs:
        if d.is_dir():
            for p in d.rglob("*"):
                if p.is_file() and p.suffix in {".html", ".js", ".css", ".py", ".json", ".webmanifest"} and p.name != "solviqua.min.css":
                    scan_files.append(p)
    leaks: list[str] = []
    for p in scan_files:
        if not p.is_file():
            continue
        txt = p.read_text(encoding="utf-8", errors="ignore")
        m = forbidden.search(txt)
        if m:
            leaks.append(f"{p.relative_to(ROOT)}:{m.group(0)}")
    check(not leaks, "Zero milestone/edition branding leaks in production files", ", ".join(leaks[:5]))


def verify_core_and_tools_serverless() -> None:
    from core.jobs import BIN_DIR, CACHE_DIR, IS_VERCEL, JOB_MANAGER, JOBS_DIR, STORAGE_ROOT
    from core.registry import CATEGORY_META, REGISTRY
    from core.scraper import inspect_system_engines, run_ffmpeg_safe, run_playwright_isolated
    from core.seo import resolve_origin_from_headers
    from tools import discover_tools

    check(IS_VERCEL is True, "core.jobs detects VERCEL=1 automatically")
    expected_tmp = Path("/tmp/solviqua").resolve()
    check(STORAGE_ROOT == expected_tmp, "STORAGE_ROOT routes to /tmp/solviqua on Vercel", str(STORAGE_ROOT))
    check(str(JOBS_DIR).startswith(str(expected_tmp)), "JOBS_DIR resides under /tmp/solviqua")
    check(str(CACHE_DIR).startswith(str(expected_tmp)), "CACHE_DIR resides under /tmp/solviqua")
    check(str(BIN_DIR).startswith(str(expected_tmp)), "BIN_DIR resides under /tmp/solviqua")

    # Canonical forwarded-header origin checks
    origin_env = resolve_origin_from_headers("http", "internal-host", forwarded_proto="http", forwarded_host="ignored.example")
    check(origin_env == "https://solviqua.vercel.app", "SOLVIQUA_BASE_URL overrides forwarded origin", origin_env)
    origin_fwd = resolve_origin_from_headers("http", "127.0.0.1:8000", forwarded_proto="https, http", forwarded_host="app.solviqua.com", base_url_env="")
    check(origin_fwd == "https://app.solviqua.com", "X-Forwarded-Proto & X-Forwarded-Host resolve canonical HTTPS origin", origin_fwd)

    # Tool discovery with all optional heavy libraries blocked
    loaded = discover_tools("tools")
    check(len(loaded) == 30, "discover_tools loads all 30 tool modules without heavy binary imports", f"{len(loaded)} modules")
    all_tools = REGISTRY.list_all()
    check(len(CATEGORY_META) == 30, "Registry exposes 30 categories", f"{len(CATEGORY_META)}")
    check(len(all_tools) == 600, "Registry exposes 600 unique tools", f"{len(all_tools)}")

    # Graceful error behavior when heavy binaries absent on Vercel
    try:
        run_playwright_isolated(lambda: None)
        check(False, "run_playwright_isolated should raise structured ToolError when Playwright absent")
    except Exception as exc:
        check(getattr(exc, "code", "") == "PLAYWRIGHT_MISSING", "run_playwright_isolated raises clean PLAYWRIGHT_MISSING ToolError")

    try:
        run_ffmpeg_safe(["-version"])
        # If system ffmpeg happens to exist in sandbox, that's fine too
        check(True, "run_ffmpeg_safe succeeded via system FFmpeg")
    except Exception as exc:
        check(getattr(exc, "code", "") == "FFMPEG_MISSING", "run_ffmpeg_safe raises clean FFMPEG_MISSING ToolError when absent")

    engines = inspect_system_engines()
    check(engines.get("runtime_mode") == "serverless", "inspect_system_engines reports serverless mode")
    check(engines.get("max_upload_mb") == 4.2, "inspect_system_engines reports 4.2 MB serverless upload cap")

    # Synchronous stateless tool execution via JOB_MANAGER.run_sync(...)
    async def _run_samples() -> None:
        reg_lp = REGISTRY.get("landing_blueprint_builder")
        snap_lp = await JOB_MANAGER.run_sync(
            tool_id="landing_blueprint_builder",
            handler=reg_lp.handler,
            params={"brand_name": "Solviqua Cloud", "blueprint": "saas", "direction": "ltr", "accent": "#2563EB"},
            files=[],
            timeout_seconds=15.0,
        )
        check(snap_lp.get("status") == "completed", "Sync serverless run: landing_blueprint_builder completed")
        check(snap_lp.get("runtime_mode") == "serverless", "Sync snapshot tags runtime_mode=serverless")
        arts_lp = snap_lp.get("artifacts") or []
        check(bool(arts_lp and str(arts_lp[0].get("data_uri") or "").startswith("data:")), "Sync snapshot embeds inline data_uri artifact")

        reg_wcag = REGISTRY.get("wcag_token_studio")
        snap_wcag = await JOB_MANAGER.run_sync(
            tool_id="wcag_token_studio",
            handler=reg_wcag.handler,
            params={"foreground": "#93C5FD", "background": "#060C1A", "accent": "#2563EB", "target_level": "AA"},
            files=[],
            timeout_seconds=15.0,
        )
        check(snap_wcag.get("status") == "completed", "Sync serverless run: wcag_token_studio completed")

        reg_img = REGISTRY.get("image_privacy_optimizer")
        snap_img = await JOB_MANAGER.run_sync(
            tool_id="image_privacy_optimizer",
            handler=reg_img.handler,
            params={"preset": "balanced"},
            files=[],
            timeout_seconds=15.0,
        )
        check(snap_img.get("status") == "completed", "Sync serverless run: image_privacy_optimizer completed")

    asyncio.run(_run_samples())


def verify_fastapi_routes_if_available() -> None:
    try:
        from fastapi.testclient import TestClient  # type: ignore
        import api.index as api_index  # noqa: E402
    except ModuleNotFoundError as exc:
        print(f"[SKIP] FastAPI TestClient route check skipped in sandbox Python ({exc})")
        return

    client = TestClient(api_index.app)
    headers = {"X-Forwarded-Proto": "https", "X-Forwarded-Host": "solviqua.vercel.app"}
    for path in (
        "/",
        "/categories",
        "/tool/landing_blueprint_builder",
        "/api/tools",
        "/api/search-index.json",
        "/sitemap.xml",
        "/robots.txt",
        "/manifest.webmanifest",
        "/sw.js",
        "/health",
        "/api/system-status",
    ):
        resp = client.get(path, headers=headers)
        check(resp.status_code == 200, f"GET {path} -> 200", f"status={resp.status_code}")

    health = client.get("/health", headers=headers).json()
    check(health.get("runtime_mode") == "serverless" and health.get("tools_live") == 600, "/health reports serverless mode & 600 live tools")

    sm = client.get("/sitemap.xml", headers=headers).text
    check("https://solviqua.vercel.app/sitemaps/tools.xml" in sm, "/sitemap.xml uses canonical HTTPS origin")

    run_resp = client.post(
        "/api/run/landing_blueprint_builder",
        json={"brand_name": "Solviqua", "blueprint": "saas", "direction": "ltr", "accent": "#2563EB"},
        headers=headers,
    )
    check(run_resp.status_code == 200, "POST /api/run/landing_blueprint_builder returns synchronous HTTP 200 on Vercel")
    run_body = run_resp.json()
    check(run_body.get("status") == "completed" and bool((run_body.get("artifacts") or [{}])[0].get("data_uri")), "POST /api/run/{id} returns completed snapshot with inline data_uri")


def main() -> int:
    print("=== Solviqua Vercel Serverless Readiness Verification ===")
    verify_deployment_files()
    verify_branding_hygiene()
    verify_core_and_tools_serverless()
    verify_fastapi_routes_if_available()

    passed = sum(1 for ok, _ in results if ok)
    total = len(results)
    print(f"\nSummary: {passed}/{total} checks passed.")
    return 0 if passed == total else 1


if __name__ == "__main__":
    raise SystemExit(main())
