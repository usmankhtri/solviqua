"""Launch-Readiness, Deployment Hardening, Incremental SEO & PWA Suite (`tests/test_launch_readiness.py`)."""

from __future__ import annotations

import ast
import json
import os
import re
import struct
import sys
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path
from unittest.mock import MagicMock, patch

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from core.jobs import (
    ToolError,
    get_max_upload_mb,
    get_runtime_root,
    proxy_to_heavy_worker,
    run_studio_sync,
    should_delegate_to_heavy_worker,
)
from core.registry import StudioRegistry
from core.seo import (
    DEFAULT_PUBLIC_BASE_URL,
    base_url_from_request,
    build_jsonld_category,
    build_jsonld_studio,
    build_jsonld_website,
    build_robots_txt,
    build_sitemap_xml,
    get_public_base_url,
)


HEAVY_TOP_LEVEL_MODULES = {
    "fitz",
    "pymupdf",
    "pikepdf",
    "pytesseract",
    "playwright",
    "imageio_ffmpeg",
    "yt_dlp",
    "onnxruntime",
    "numpy",
}


class TestLaunchReadiness(unittest.TestCase):
    def test_vercel_and_cloud_run_hardening(self):
        # 1. Lean root requirements & pinned Python 3.12
        self.assertEqual((ROOT / ".python-version").read_text(encoding="utf-8").strip(), "3.12")
        req_text = (ROOT / "requirements.txt").read_text(encoding="utf-8").lower()
        for dep in ("fastapi", "uvicorn", "jinja2", "requests", "nh3", "defusedxml", "filetype", "regex"):
            self.assertIn(dep, req_text)
        for heavy in ("pymupdf", "pikepdf", "playwright", "imageio-ffmpeg", "yt-dlp", "pytesseract", "onnxruntime", "numpy"):
            self.assertNotIn(heavy, req_text)

        # 2. Cloud Run worker manifest & Dockerfile intact
        self.assertTrue((ROOT / "Dockerfile").exists())
        full_req = (ROOT / "requirements-full.txt").read_text(encoding="utf-8").lower()
        for heavy in ("pymupdf", "pikepdf", "playwright", "imageio-ffmpeg", "yt-dlp", "pytesseract", "onnxruntime", "numpy"):
            self.assertIn(heavy, full_req)

        # 3. Vercel routing routes everything to /api/index & zero static index.html shadows /
        vercel_cfg = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))
        rewrites = vercel_cfg.get("rewrites") or []
        self.assertTrue(any(r.get("source") == "/" and r.get("destination") == "/api/index" for r in rewrites))
        self.assertTrue(any(r.get("source") == "/(.*)" and r.get("destination") == "/api/index" for r in rewrites))
        self.assertFalse((ROOT / "public" / "index.html").exists(), "public/index.html must never shadow FastAPI /.")

        # 4. Zero top-level heavy imports in main.py, core/*.py, or tools/*.py
        py_files = [ROOT / "main.py", *(ROOT / "core").glob("*.py"), *(ROOT / "tools").glob("*.py")]
        for py_file in py_files:
            tree = ast.parse(py_file.read_text(encoding="utf-8"), filename=str(py_file))
            for node in tree.body:
                if isinstance(node, ast.Import):
                    for alias in node.names:
                        top = alias.name.split(".")[0].lower()
                        self.assertNotIn(top, HEAVY_TOP_LEVEL_MODULES, f"Top-level heavy import {top} in {py_file}")
                elif isinstance(node, ast.ImportFrom) and node.module:
                    top = node.module.split(".")[0].lower()
                    self.assertNotIn(top, HEAVY_TOP_LEVEL_MODULES, f"Top-level heavy import {top} in {py_file}")

        # 5. VERCEL=1 runtime storage root, max upload MB, and Cloud Run delegation bridge
        prev_vercel = os.environ.get("VERCEL")
        prev_worker = os.environ.get("HEAVY_WORKER_URL")
        try:
            os.environ["VERCEL"] = "1"
            os.environ["HEAVY_WORKER_URL"] = "https://worker.solviqua.example/"
            self.assertEqual(str(get_runtime_root()), "/tmp/solviqua")
            self.assertEqual(get_max_upload_mb(), 4)
            self.assertTrue(should_delegate_to_heavy_worker("universal_pdf_studio", "compress", {}))
            self.assertFalse(should_delegate_to_heavy_worker("universal_pdf_studio", "organize", {}))
            self.assertFalse(should_delegate_to_heavy_worker("universal_pdf_studio", "compress", {"force_local": True}))

            mock_resp = MagicMock()
            mock_resp.status_code = 200
            mock_resp.json.return_value = {"ok": True, "summary": "Compressed via Cloud Run worker", "data": {"ratio": 0.42}}
            fake_requests = MagicMock()
            fake_requests.Timeout = TimeoutError
            fake_requests.RequestException = OSError
            fake_requests.post.return_value = mock_resp
            with patch.dict(sys.modules, {"requests": fake_requests}):
                res = run_studio_sync("universal_pdf_studio", "compress", {"quality": "compact"})
                self.assertTrue(res.ok)
                self.assertEqual(res.tier, "worker")
                self.assertEqual(res.data["ratio"], 0.42)
                fake_requests.post.assert_called_once()

            # Cold-start 503 recovery message in plain English
            cold_resp = MagicMock()
            cold_resp.status_code = 503
            fake_requests_cold = MagicMock()
            fake_requests_cold.Timeout = TimeoutError
            fake_requests_cold.RequestException = OSError
            fake_requests_cold.post.return_value = cold_resp
            with patch.dict(sys.modules, {"requests": fake_requests_cold}):
                with self.assertRaises(ToolError) as ctx:
                    proxy_to_heavy_worker("universal_pdf_studio", "compress", {})
                self.assertEqual(ctx.exception.status_code, 503)
                self.assertIn("warming up", ctx.exception.message.lower())
        finally:
            if prev_vercel is None:
                os.environ.pop("VERCEL", None)
            else:
                os.environ["VERCEL"] = prev_vercel
            if prev_worker is None:
                os.environ.pop("HEAVY_WORKER_URL", None)
            else:
                os.environ["HEAVY_WORKER_URL"] = prev_worker

        # 6. /health endpoint source defines all required launch keys
        main_src = (ROOT / "main.py").read_text(encoding="utf-8")
        for key in (
            '"status"',
            '"app"',
            '"runtime_mode"',
            '"max_upload_mb"',
            '"heavy_worker_configured"',
            '"storage_root"',
            '"categories_active"',
            '"studios_live"',
        ):
            self.assertIn(key, main_src, f"/health missing required key {key}")

    def test_seo_canonicals_sitemap_robots_jsonld(self):
        # 1. PUBLIC_BASE_URL enforcement (never http:// or localhost)
        prev_pub = os.environ.get("PUBLIC_BASE_URL")
        try:
            os.environ.pop("PUBLIC_BASE_URL", None)
            self.assertEqual(get_public_base_url(), DEFAULT_PUBLIC_BASE_URL)
            self.assertEqual(base_url_from_request(), "https://solviqua.vercel.app")

            os.environ["PUBLIC_BASE_URL"] = "http://localhost:3000"
            self.assertEqual(get_public_base_url(), DEFAULT_PUBLIC_BASE_URL)

            os.environ["PUBLIC_BASE_URL"] = "http://solviqua.vercel.app/"
            self.assertEqual(get_public_base_url(), "https://solviqua.vercel.app")
        finally:
            if prev_pub is None:
                os.environ.pop("PUBLIC_BASE_URL", None)
            else:
                os.environ["PUBLIC_BASE_URL"] = prev_pub

        # 2. Direct /sitemap.xml <urlset> with all 4 studios & active categories only
        reg = StudioRegistry(base_dir=ROOT)
        studios = reg.list_studios()
        categories = reg.active_categories()
        self.assertEqual(len(studios), 4)
        self.assertEqual(len(categories), 4)

        xml_str = build_sitemap_xml("https://solviqua.vercel.app", studios, categories, base_dir=ROOT)
        root_el = ET.fromstring(xml_str)
        self.assertTrue(root_el.tag.endswith("urlset"))
        ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        locs = [el.text for el in root_el.findall("sm:url/sm:loc", ns)]
        lastmods = [el.text for el in root_el.findall("sm:url/sm:lastmod", ns)]
        self.assertTrue(all(loc and loc.startswith("https://solviqua.vercel.app") for loc in locs))
        self.assertTrue(all(lm and re.match(r"^\d{4}-\d{2}-\d{2}$", lm) for lm in lastmods))

        for expected in (
            "https://solviqua.vercel.app/",
            "https://solviqua.vercel.app/categories",
            "https://solviqua.vercel.app/docs",
            "https://solviqua.vercel.app/privacy",
            "https://solviqua.vercel.app/terms",
            "https://solviqua.vercel.app/cookies",
            "https://solviqua.vercel.app/dmca",
            "https://solviqua.vercel.app/accessibility",
        ):
            self.assertIn(expected, locs)
        for cat in categories:
            self.assertIn(f"https://solviqua.vercel.app/category/{cat['slug']}", locs)
        for studio in studios:
            self.assertIn(f"https://solviqua.vercel.app{studio['url']}", locs)

        # 3. Clean robots.txt
        robots = build_robots_txt("https://solviqua.vercel.app")
        self.assertIn("Allow: /", robots)
        self.assertIn("Allow: /static/", robots)
        self.assertIn("Disallow: /api/run/", robots)
        self.assertIn("Sitemap: https://solviqua.vercel.app/sitemap.xml", robots)

        # 4. Rich JSON-LD schemas (WebSite+Organization, CollectionPage+BreadcrumbList, WebApplication+featureList+BreadcrumbList)
        ws_graph = json.loads(build_jsonld_website("https://solviqua.vercel.app", len(studios)))["@graph"]
        ws_types = {node["@type"] for node in ws_graph}
        self.assertEqual(ws_types, {"Organization", "WebSite"})

        cat_graph = json.loads(build_jsonld_category("https://solviqua.vercel.app", categories[0], [studios[0]]))["@graph"]
        cat_types = {node["@type"] for node in cat_graph}
        self.assertEqual(cat_types, {"CollectionPage", "BreadcrumbList"})

        studio_ld_raw = build_jsonld_studio("https://solviqua.vercel.app", studios[0])
        self.assertNotIn("</", studio_ld_raw)
        studio_graph = json.loads(studio_ld_raw)["@graph"]
        studio_types = {node["@type"] for node in studio_graph}
        self.assertEqual(studio_types, {"WebApplication", "BreadcrumbList"})
        webapp = next(n for n in studio_graph if n["@type"] == "WebApplication")
        self.assertEqual(len(webapp["featureList"]), studios[0]["sub_tool_count"])

        # 5. Canonical ?tab= strip in main.py + branded 1200x630 OG PNG
        main_src = (ROOT / "main.py").read_text(encoding="utf-8")
        self.assertIn("canonical_path=f\"/tool/{studio['slug']}\"", main_src)
        base_html = (ROOT / "templates" / "base.html").read_text(encoding="utf-8")
        self.assertIn("/static/og-solviqua.png", base_html)
        self.assertIn('name="twitter:image"', base_html)

        for og_path in (ROOT / "static" / "og-solviqua.png", ROOT / "public" / "og-solviqua.png"):
            self.assertTrue(og_path.exists(), f"Missing OG image: {og_path}")
            raw_png = og_path.read_bytes()
            w, h = struct.unpack(">II", raw_png[16:24])
            self.assertEqual((w, h), (1200, 630))

    def test_pwa_and_live_4_studio_catalog(self):
        # 1. All 4 studios & 28 sub-tools indexed
        reg = StudioRegistry(base_dir=ROOT)
        self.assertEqual(reg.live_count(), 4)
        self.assertEqual(reg.sub_tool_count(), 28)
        idx = reg.build_search_index()
        titles = " | ".join(item["title"] + " " + " ".join(item.get("intent_phrases") or []) for item in idx["items"]).lower()
        for phrase in ("compress a large pdf", "remove image background", "trim", "lufs"):
            self.assertIn(phrase, titles)

        # 2. SW strategy: Network-First for HTML & /api/search-index.json + Stale-While-Revalidate for /static/
        sw_src = (ROOT / "static" / "sw.js").read_text(encoding="utf-8")
        self.assertIn("networkFirst", sw_src)
        self.assertIn("staleWhileRevalidate", sw_src)
        self.assertIn("/api/search-index.json", sw_src)
        self.assertIn("/offline", sw_src)
        self.assertIn("/static/", sw_src)

        # 3. Smoke execution on all 4 live studios
        for slug, tab in (
            ("universal_pdf_studio", "organize"),
            ("photo_image_studio", "cutout"),
            ("video_subtitle_studio", "subtitles"),
            ("audio_podcast_daw", "loudness_master"),
        ):
            res = run_studio_sync(slug, tab, {}, reg=reg)
            self.assertTrue(res.ok, f"Smoke run failed for {slug}:{tab}")

    def test_launch_editorial_hygiene(self):
        scan_files: list[Path] = [
            ROOT / "main.py",
            ROOT / "index.html",
            ROOT / "metadata.json",
            ROOT / "server.ts",
            ROOT / "static" / "solviqua.css",
            ROOT / "static" / "sw.js",
        ]
        for folder in ("templates", "core", "tools", "src"):
            p = ROOT / folder
            if p.exists():
                for child in p.rglob("*"):
                    if child.is_file() and child.suffix in {".py", ".html", ".ts", ".tsx", ".css", ".js"}:
                        if ".test." in child.name:
                            continue
                        scan_files.append(child)

        patterns = [
            ("prohibited word 'engine'", re.compile(r"engine", re.IGNORECASE)),
            ("static count '600/600'", re.compile(r"600/600")),
            ("static count '4/600'", re.compile(r"4/600")),
            ("static count '60/600'", re.compile(r"60/600")),
            ("version tag 'v4'", re.compile(r"\bv4\b", re.IGNORECASE)),
            ("version tag 'v5'", re.compile(r"\bv5\b", re.IGNORECASE)),
            ("banned tier 'Pro'", re.compile(r"\bPro\b")),
            ("banned tier 'Ultimate'", re.compile(r"\bUltimate\b", re.IGNORECASE)),
            ("legacy separate assist route", re.compile(r"/api/assist")),
        ]

        violations: list[str] = []
        for fpath in scan_files:
            if not fpath.exists():
                continue
            text = fpath.read_text(encoding="utf-8", errors="ignore")
            for label, rx in patterns:
                match = rx.search(text)
                if match:
                    line_no = text[: match.start()].count("\n") + 1
                    violations.append(f"{fpath.relative_to(ROOT)}:{line_no} matched {label}: {match.group(0)!r}")

        self.assertEqual(violations, [], "Editorial policy violations detected:\n" + "\n".join(violations))


if __name__ == "__main__":
    unittest.main(verbosity=2)
