"""Phase 0 Dynamic Platform Foundation Verification Suite (`tests/test_phase0_foundation.py`).

Verifies every Phase 0 acceptance gate:
  1. Single-file drop-in discovery in `tools/`, auto-categorization, live dynamic
     count increment (+1), nested `?tab=` search index entries, and clean removal.
  2. Emergent category auto-spawn (>= 3 unmapped studios < 0.35 affinity) and
     persistent 301 redirect logging.
  3. Strict editorial & negative-constraint audit: zero occurrences of "engine",
     "600/600", "60/600", "v4", "v5", "Pro", or "Ultimate" across templates,
     core modules, static assets, docs, and React UI.
  4. Dual-runtime preservation (lean `requirements.txt`, `.python-version`,
     `requirements-full.txt`, `Dockerfile`, `vercel.json`, Starlette 1.x
     `render_page`, simulated `VERCEL=1` `/tmp/solviqua`, selective COOP/COEP).
  5. Centralized security layer (`core/security.py`) blocking SSRF, XXE, ReDoS,
     XSS HTML injection, spoofed magic bytes, Zip-Slip, and Zip-Bomb payloads.
"""

from __future__ import annotations

import ast
import io
import os
import re
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from core.categorizer import categorize_studios, load_redirect_map
from core.jobs import get_runtime_root, run_studio_sync
from core.registry import StudioRegistry
from core.security import (
    SecurityError,
    extract_zip_safe,
    inspect_zip_safe,
    is_blocked_ip,
    parse_xml_safe,
    safe_regex_search,
    sanitize_html,
    validate_public_url,
    validate_upload_magic,
)


DROPIN_STUDIO_CODE = '''"""Temporary Phase 0 drop-in verification studio."""

STUDIO_MANIFEST = {
    "id": "temp-pdf-dropin-check",
    "slug": "temp_pdf_dropin_check",
    "name": "Temp PDF Studio",
    "tagline": "Combine, split, compress, sign, and inspect PDF documents locally.",
    "execution_tier": "browser",
    "cross_origin_isolated": True,
    "supports_batch": True,
    "categorizer_signals": {
        "file_types": ["pdf", "application/pdf"],
        "domain_terms": ["pdf", "document", "pages", "merge", "split", "compress", "watermark"],
        "action_verbs": ["merge", "split", "compress", "sign", "redact"],
        "audience": ["office", "legal", "students", "everyone"],
    },
    "sub_tools": [
        {
            "id": "merge",
            "title": "Merge PDFs",
            "summary": "Join multiple PDF documents in order.",
            "intent_phrases": ["combine pdf files", "merge two pdfs"],
            "supports_batch": True,
        },
        {
            "id": "split",
            "title": "Split Pages",
            "summary": "Extract page ranges into individual PDFs.",
            "intent_phrases": ["split pdf pages", "extract pages from pdf"],
            "supports_batch": True,
        },
        {
            "id": "compress",
            "title": "Compress PDF",
            "summary": "Shrink PDF file size for sharing.",
            "intent_phrases": ["reduce pdf size", "compress pdf under 2mb"],
            "supports_batch": True,
        },
        {
            "id": "sign",
            "title": "Sign Document",
            "summary": "Place a signature cleanly on any page.",
            "intent_phrases": ["sign pdf online"],
        },
        {
            "id": "inspect",
            "title": "Inspect Metadata",
            "summary": "Read page dimensions and document metadata.",
            "intent_phrases": ["check pdf info"],
        },
    ],
    "workflow_links": [],
    "guide_pages": [
        {"title": "Overview", "summary": "Manage PDFs in one tab.", "bullets": ["Files stay in memory."]},
        {"title": "Steps & Presets", "summary": "Drop files and pick a preset.", "bullets": ["Use Load Sample to test."]},
        {"title": "How It Works & Privacy", "summary": "Runs locally in your browser.", "bullets": ["Zero server upload."]},
    ],
}


def run(tab, params, workdir, progress):
    progress(100, "done")
    return {"summary": f"Ran {tab} cleanly", "data": {"tab": tab, "echo": params}}
'''


class TestPhase0Foundation(unittest.TestCase):
    def test_single_file_drop_in_discovery_and_cleanup(self):
        reg = StudioRegistry(base_dir=ROOT)
        before_count = reg.live_count()
        before_sub_count = reg.sub_tool_count()
        before_cats = {c["slug"]: c["studio_count"] for c in reg.active_categories()}
        for cat in reg.active_categories():
            self.assertGreaterEqual(cat["studio_count"], 1, "Zero empty categories may be exposed.")

        drop_path = ROOT / "tools" / "temp_pdf_dropin_check.py"
        try:
            drop_path.write_text(DROPIN_STUDIO_CODE, encoding="utf-8")

            # Live count increments automatically by +1
            self.assertEqual(reg.live_count(), before_count + 1)
            self.assertEqual(reg.sub_tool_count(), before_sub_count + 5)

            studio = reg.get_studio("temp_pdf_dropin_check")
            self.assertIsNotNone(studio)
            self.assertEqual(studio["primary_category"], "documents-publishing")
            self.assertEqual(studio["primary_category_url"], "/category/documents-publishing")
            self.assertGreaterEqual(studio["affinity_score"], 0.35)
            self.assertTrue(reg.requires_cross_origin_isolation("temp_pdf_dropin_check"))

            # Active categories contains strictly non-empty categories and increments documents-publishing by +1
            cats = {c["slug"]: c["studio_count"] for c in reg.active_categories()}
            self.assertEqual(cats.get("documents-publishing"), before_cats.get("documents-publishing", 0) + 1)

            # Search index contains studio + all 5 nested ?tab= deep links
            idx = reg.build_search_index()
            self.assertEqual(idx["live_count"], before_count + 1)
            urls = {item["url"] for item in idx["items"]}
            self.assertIn("/tool/temp_pdf_dropin_check", urls)
            for tab in ("merge", "split", "compress", "sign", "inspect"):
                self.assertIn(f"/tool/temp_pdf_dropin_check?tab={tab}", urls)

            # Lazy runner executes cleanly
            result = run_studio_sync("temp_pdf_dropin_check", "merge", {"order": [1, 2]}, reg=reg)
            self.assertTrue(result.ok)
            self.assertEqual(result.data["tab"], "merge")
        finally:
            if drop_path.exists():
                drop_path.unlink()
            reg.refresh(force=True)

        self.assertEqual(reg.live_count(), before_count)
        self.assertEqual(reg.sub_tool_count(), before_sub_count)

    def test_emergent_category_auto_spawn_and_301_redirect(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            manifests = [
                {
                    "slug": f"holo_lab_{i}",
                    "name": f"Holography Fringe Lab {i}",
                    "tagline": "Analyze optical interferometry holography fringe patterns.",
                    "categorizer_signals": {
                        "file_types": ["hlg"],
                        "domain_terms": ["holography", "interferometry", "photonics", "fringe"],
                        "action_verbs": ["reconstruct"],
                        "audience": ["opticians"],
                    },
                    "sub_tools": [
                        {
                            "id": "phase",
                            "title": "Unwrap Holography Fringe",
                            "summary": "Optical interferometry photonics fringe phase recovery.",
                            "intent_phrases": ["holography fringe phase unwrap"],
                        }
                    ],
                }
                for i in range(1, 4)
            ]

            prior = {"holo_lab_1": "science-math-computing"}
            assignments, categories, redirects = categorize_studios(
                manifests,
                base_dir=tmp_dir,
                previous_assignments=prior,
            )

            emergent_cats = [c for c in categories if c.get("emergent")]
            self.assertEqual(len(emergent_cats), 1, "Three unmapped peer studios should auto-spawn 1 emergent category.")
            emergent_slug = emergent_cats[0]["slug"]
            self.assertEqual(emergent_cats[0]["studio_count"], 3)
            for i in range(1, 4):
                self.assertEqual(assignments[f"holo_lab_{i}"]["primary_category"], emergent_slug)

            # Verify 301 redirect persisted for moved studio & legacy docs-guide
            loaded_redirects = load_redirect_map(tmp_dir)
            self.assertEqual(loaded_redirects.get("/docs-guide"), "/docs")
            self.assertEqual(loaded_redirects.get("/category/science-math-computing/holo_lab_1"), "/tool/holo_lab_1")
            self.assertEqual(redirects.get("/category/science-math-computing"), f"/category/{emergent_slug}")

    def test_negative_constraint_editorial_hygiene(self):
        # Zero exceptions across all production templates, core code, static assets, docs, and React UI
        scan_files: list[Path] = [
            ROOT / "main.py",
            ROOT / "index.html",
            ROOT / "metadata.json",
            ROOT / "server.ts",
            ROOT / "static" / "solviqua.css",
            ROOT / "static" / "sw.js",
        ]
        for folder in ("templates", "core", "src"):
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

    def test_dual_runtime_and_starlette_1x_safety(self):
        # .python-version pinned to 3.12
        py_ver = (ROOT / ".python-version").read_text(encoding="utf-8").strip()
        self.assertEqual(py_ver, "3.12")

        # Lean requirements.txt includes security deps and excludes heavy Cloud Run deps
        req_text = (ROOT / "requirements.txt").read_text(encoding="utf-8").lower()
        for required in ("fastapi", "jinja2", "nh3", "defusedxml", "filetype", "regex"):
            self.assertIn(required, req_text)
        for forbidden_on_vercel in ("pymupdf", "playwright", "onnxruntime", "yt-dlp", "pytesseract"):
            self.assertNotIn(forbidden_on_vercel, req_text)

        # Heavy worker files remain intact
        self.assertTrue((ROOT / "requirements-full.txt").exists())
        self.assertTrue((ROOT / "Dockerfile").exists())
        self.assertTrue((ROOT / "vercel.json").exists())

        # Starlette 1.x render_page check via AST + source inspection
        main_src = (ROOT / "main.py").read_text(encoding="utf-8")
        ast.parse(main_src, filename="main.py")
        self.assertIn("def render_page(request: Request, template_name: str, context: dict[str, Any], status_code: int = 200):", main_src)
        self.assertIn("templates.TemplateResponse(", main_src)
        self.assertIn("request=request,", main_src)
        self.assertIn("requires_cross_origin_isolation", main_src)

        # Verify top-level legal routes & styled 404/500 handlers via render_page
        for legal_route in ('"/privacy"', '"/terms"', '"/cookies"', '"/dmca"', '"/accessibility"'):
            self.assertIn(legal_route, main_src)
        self.assertIn("app.exception_handler(StarletteHTTPException)", main_src)
        self.assertIn("app.exception_handler(Exception)", main_src)
        self.assertIn('"index.html"', main_src)
        self.assertIn('"error.html"', main_src)

        # Simulated VERCEL=1 runtime root check (/tmp/solviqua)
        prev_vercel = os.environ.get("VERCEL")
        try:
            os.environ["VERCEL"] = "1"
            self.assertEqual(str(get_runtime_root()), "/tmp/solviqua")
            reg = StudioRegistry(base_dir=ROOT)
            self.assertTrue(str(reg.cache_path).startswith("/tmp/solviqua/"))
        finally:
            if prev_vercel is None:
                os.environ.pop("VERCEL", None)
            else:
                os.environ["VERCEL"] = prev_vercel

    def test_end_user_docs_and_clean_slate_audit(self):
        # Legacy files must remain permanently deleted
        for legacy_path in (
            ROOT / ".solviqua_workspaces",
            ROOT / "QA_REPORT.md",
            ROOT / "start_unix.sh",
            ROOT / "start_windows.bat",
            ROOT / "scripts" / "generate_icons.py",
            ROOT / "templates" / "landing.html",
            ROOT / "public" / "manifest.webmanifest",
            ROOT / "public" / "sw.js",
        ):
            self.assertFalse(legacy_path.exists(), f"Legacy path should be deleted: {legacy_path}")

        # Required Phase 0 templates exist
        for tmpl in ("base.html", "index.html", "categories.html", "category.html", "tool.html", "docs.html", "legal.html", "error.html", "offline.html"):
            self.assertTrue((ROOT / "templates" / tmpl).exists(), f"Missing template: {tmpl}")

        # /docs must be 100% end-user focused (zero developer or studio-upload instructions)
        docs_files = [ROOT / "templates" / "docs.html", ROOT / "src" / "components" / "DocsPortal.tsx"]
        required_anchors = ("quick-start", "smart-search", "privacy-safety", "guide-shortcuts", "install-offline", "directory-faq")
        forbidden_dev_terms = (
            "STUDIO_MANIFEST",
            "ast.literal_eval",
            "tools/<",
            "core.registry",
            "core.security",
            "cross_origin_isolated",
            "Add-a-Studio",
            "Drop-In Contributor",
        )
        for doc_path in docs_files:
            content = doc_path.read_text(encoding="utf-8")
            for anchor in required_anchors:
                self.assertIn(anchor, content, f"Missing user docs section {anchor} in {doc_path.name}")
            for dev_term in forbidden_dev_terms:
                self.assertNotIn(dev_term, content, f"Developer term {dev_term!r} leaked into end-user docs {doc_path.name}")

    def test_security_guardrails(self):
        # 1. SSRF private / loopback / metadata IP blocks
        for bad_url in (
            "http://127.0.0.1/secret",
            "http://169.254.169.254/latest/meta-data/",
            "http://10.0.0.1/internal",
            "http://192.168.1.1/",
            "http://[::1]/",
            "http://[::ffff:127.0.0.1]/",
            "http://metadata.google.internal/computeMetadata/v1/",
            "file:///etc/passwd",
            "https://user:pass@example.com/",
        ):
            with self.assertRaises(SecurityError, msg=f"SSRF check should block {bad_url}"):
                validate_public_url(bad_url)

        self.assertTrue(is_blocked_ip("127.0.0.1"))
        self.assertTrue(is_blocked_ip("169.254.169.254"))
        self.assertTrue(is_blocked_ip("::ffff:10.0.0.8"))
        self.assertFalse(is_blocked_ip("93.184.216.34"))

        # 2. ReDoS protection
        with self.assertRaises(SecurityError):
            safe_regex_search(r"(a+)+$", "a" * 50 + "!")
        self.assertIsNotNone(safe_regex_search(r"solviqua-\d+", "solviqua-42"))

        # 3. XXE & XML-bomb defense
        xxe_payload = b'<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><r>&xxe;</r>'
        with self.assertRaises(SecurityError):
            parse_xml_safe(xxe_payload)
        safe_xml = parse_xml_safe(b"<root><item>ok</item></root>")
        self.assertEqual(safe_xml.tag, "root")

        # 4. HTML sanitization
        dirty = '<p>Hello</p><script>alert(1)</script><a href="javascript:alert(2)" onclick="evil()">Click</a>'
        cleaned = sanitize_html(dirty)
        self.assertNotIn("<script", cleaned.lower())
        self.assertNotIn("javascript:", cleaned.lower())
        self.assertNotIn("onclick", cleaned.lower())
        self.assertIn("Hello", cleaned)

        # 5. Magic-byte upload validation
        with self.assertRaises(SecurityError):
            validate_upload_magic(b"<script>alert(1)</script>", {"png", "jpg"})
        ext, mime = validate_upload_magic(b"%PDF-1.7\n%clean", {"pdf"})
        self.assertEqual(ext, "pdf")
        self.assertEqual(mime, "application/pdf")

        # 6. Zip-Slip & Zip-Bomb archive guards
        slip_buf = io.BytesIO()
        with zipfile.ZipFile(slip_buf, "w") as zf:
            zf.writestr("../../etc/evil.txt", "nope")
        with self.assertRaises(SecurityError):
            inspect_zip_safe(slip_buf.getvalue())

        bomb_buf = io.BytesIO()
        with zipfile.ZipFile(bomb_buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.writestr("bomb.txt", b"0" * 500_000)
        with self.assertRaises(SecurityError):
            inspect_zip_safe(bomb_buf.getvalue(), max_ratio=50.0)

        clean_buf = io.BytesIO()
        with zipfile.ZipFile(clean_buf, "w") as zf:
            zf.writestr("notes/hello.txt", "hello solviqua")
        with tempfile.TemporaryDirectory() as dest:
            extracted = extract_zip_safe(clean_buf.getvalue(), dest)
            self.assertEqual(len(extracted), 1)
            self.assertEqual(extracted[0].read_text(encoding="utf-8"), "hello solviqua")


if __name__ == "__main__":
    unittest.main(verbosity=2)
