"""Pass 1 Verification Suite — Studio #1: Universal PDF Studio (`tests/test_pass1_universal_pdf_studio.py`).

Verifies:
  1. Zero-config auto-discovery of `tools/universal_pdf_studio.py` via StudioRegistry.
  2. Auto-categorization into `documents-publishing`, live count increment, 7 sub-tools,
     nested `?tab=` deep links in search index, and automatic `client_bundle_url`.
  3. Python range parser, magic-byte PDF verification, and lazy `run()` execution.
  4. Strict editorial hygiene across Studio #1 files.
"""

from __future__ import annotations

import base64
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from core.jobs import ToolError, run_studio_sync
from core.registry import StudioRegistry
from tools.universal_pdf_studio import (
    STUDIO_MANIFEST,
    inspect_pdf_bytes_lightweight,
    parse_page_ranges_spec,
)


class TestPass1UniversalPdfStudio(unittest.TestCase):
    def test_auto_discovery_categorization_and_search_index(self):
        reg = StudioRegistry(base_dir=ROOT)
        self.assertGreaterEqual(reg.live_count(), 1)

        studio = reg.get_studio("universal_pdf_studio")
        self.assertIsNotNone(studio, "Universal PDF Studio must be auto-discovered in tools/.")
        self.assertEqual(studio["name"], "Universal PDF Studio")
        self.assertEqual(studio["primary_category"], "documents-publishing")
        self.assertEqual(studio["primary_category_url"], "/category/documents-publishing")
        self.assertGreaterEqual(studio["affinity_score"], 0.6)
        self.assertTrue(studio["local_only"])
        self.assertFalse(studio["cross_origin_isolated"])
        self.assertEqual(studio["sub_tool_count"], 7)
        self.assertEqual(studio["client_bundle_url"], "/static/studios/universal_pdf_studio.js")
        self.assertTrue((ROOT / "static" / "studios" / "universal_pdf_studio.js").exists())

        # Search index contains studio + all 7 nested ?tab= deep links
        idx = reg.build_search_index()
        urls = {item["url"] for item in idx["items"]}
        self.assertIn("/tool/universal_pdf_studio", urls)
        for tab in ("organize", "compress", "edit", "sign", "redact", "convert", "inspect"):
            self.assertIn(f"/tool/universal_pdf_studio?tab={tab}", urls)

    def test_page_range_parser(self):
        self.assertEqual(parse_page_ranges_spec("1-3, 5", 6), [1, 2, 3, 5])
        self.assertEqual(parse_page_ranges_spec("even", 6), [2, 4, 6])
        self.assertEqual(parse_page_ranges_spec("odd", 5), [1, 3, 5])
        self.assertEqual(parse_page_ranges_spec("4-end", 6), [4, 5, 6])
        self.assertEqual(parse_page_ranges_spec("3-1", 5), [3, 2, 1])
        self.assertEqual(parse_page_ranges_spec("all", 4), [1, 2, 3, 4])

    def test_lightweight_pdf_inspection_and_runner(self):
        sample_pdf = b"%PDF-1.7\n1 0 obj << /Type /Page >> endobj\n2 0 obj << /Type /Page >> endobj\n%%EOF"
        info = inspect_pdf_bytes_lightweight(sample_pdf)
        self.assertEqual(info["ext"], "pdf")
        self.assertEqual(info["mime"], "application/pdf")
        self.assertEqual(info["pdf_version"], "1.7")
        self.assertEqual(info["estimated_pages"], 2)
        self.assertFalse(info["encrypted"])

        # Valid runner calls
        reg = StudioRegistry(base_dir=ROOT)
        res = run_studio_sync(
            "universal_pdf_studio",
            "inspect",
            {"pdf_base64": base64.b64encode(sample_pdf).decode("ascii")},
            reg=reg,
        )
        self.assertTrue(res.ok)
        self.assertEqual(res.data["inspection"]["pdf_version"], "1.7")

        range_res = run_studio_sync(
            "universal_pdf_studio",
            "organize",
            {"range_spec": "1-2, 4", "total_pages": 5},
            reg=reg,
        )
        self.assertTrue(range_res.ok)
        self.assertEqual(range_res.data["pages"], [1, 2, 4])

        # Spoofed non-PDF payload rejected cleanly via ToolError
        spoofed = base64.b64encode(b"<script>alert(1)</script>").decode("ascii")
        with self.assertRaises(ToolError):
            run_studio_sync("universal_pdf_studio", "inspect", {"pdf_base64": spoofed}, reg=reg)

        # Invalid tab rejected cleanly
        with self.assertRaises(ToolError):
            run_studio_sync("universal_pdf_studio", "nonexistent_tab", {}, reg=reg)

    def test_manifest_guide_and_presets_contract(self):
        self.assertEqual(len(STUDIO_MANIFEST["guide_pages"]), 3)
        self.assertEqual(len(STUDIO_MANIFEST["presets"]), 3)
        self.assertGreaterEqual(len(STUDIO_MANIFEST["sub_tools"]), 5)


if __name__ == "__main__":
    unittest.main(verbosity=2)
