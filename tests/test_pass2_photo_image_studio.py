"""Pass 2 verification tests for Studio #2: All-in-One Photo & AI Image Studio."""

from __future__ import annotations

import base64
import struct
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from core.jobs import ToolError, run_studio_sync
from core.registry import StudioRegistry
from tools.photo_image_studio import STUDIO_MANIFEST, inspect_image_bytes_lightweight


def _make_minimal_png(width: int = 32, height: int = 24, include_text: bool = False) -> bytes:
    ihdr_data = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    ihdr = struct.pack(">I", len(ihdr_data)) + b"IHDR" + ihdr_data + b"\x00\x00\x00\x00"
    extra = b""
    if include_text:
        payload = b"Author\x00SolviquaTest"
        extra = struct.pack(">I", len(payload)) + b"tEXt" + payload + b"\x00\x00\x00\x00"
    iend = struct.pack(">I", 0) + b"IEND" + b"\x00\x00\x00\x00"
    return b"\x89PNG\r\n\x1a\n" + ihdr + extra + iend


def _make_minimal_jpeg_with_exif(width: int = 640, height: int = 480) -> bytes:
    exif_body = b"Exif\x00\x00II*\x00GPS_TAG_DEMO"
    app1 = b"\xff\xe1" + struct.pack(">H", len(exif_body) + 2) + exif_body
    sof0_body = struct.pack(">BHHB", 8, height, width, 3) + b"\x01\x11\x00\x02\x11\x00\x03\x11\x00"
    sof0 = b"\xff\xc0" + struct.pack(">H", len(sof0_body) + 2) + sof0_body
    return b"\xff\xd8" + app1 + sof0 + b"\xff\xd9"


class TestPass2PhotoImageStudio(unittest.TestCase):
    def test_auto_discovery_categorization_and_search_index(self):
        reg = StudioRegistry(base_dir=ROOT)
        self.assertGreaterEqual(reg.live_count(), 2)

        studio = reg.get_studio("photo_image_studio")
        self.assertIsNotNone(studio, "All-in-One Photo & AI Image Studio must be auto-discovered in tools/.")
        self.assertEqual(studio["name"], "All-in-One Photo & AI Image Studio")
        self.assertEqual(studio["primary_category"], "imaging-visual-design")
        self.assertEqual(studio["primary_category_url"], "/category/imaging-visual-design")
        self.assertGreaterEqual(studio["affinity_score"], 0.6)
        self.assertEqual(studio["execution_tier"], "browser")
        self.assertTrue(studio["local_only"])
        self.assertFalse(studio["cross_origin_isolated"])
        self.assertEqual(studio["sub_tool_count"], 7)
        self.assertEqual(studio["client_bundle_url"], "/static/studios/photo_image_studio.js")
        self.assertTrue((ROOT / "static" / "studios" / "photo_image_studio.js").exists())

        idx = reg.build_search_index()
        urls = {item["url"] for item in idx["items"]}
        self.assertIn("/tool/photo_image_studio", urls)
        for tab in (
            "crop_resize",
            "cutout",
            "color_filters",
            "retouch_text",
            "compress_convert",
            "palette_mockup",
            "exif_inspect",
        ):
            self.assertIn(f"/tool/photo_image_studio?tab={tab}", urls)

    def test_manifest_guide_and_presets_contract(self):
        self.assertEqual(len(STUDIO_MANIFEST["guide_pages"]), 3)
        self.assertEqual(len(STUDIO_MANIFEST["presets"]), 3)
        for sub in STUDIO_MANIFEST["sub_tools"]:
            self.assertTrue(sub.get("intent_phrases"), f"Sub-tool {sub['id']} missing intent_phrases")
            self.assertTrue(sub.get("aliases"), f"Sub-tool {sub['id']} missing multilingual aliases")

    def test_lightweight_image_inspection_and_runner(self):
        png_bytes = _make_minimal_png(320, 240, include_text=True)
        png_info = inspect_image_bytes_lightweight(png_bytes, "product.png")
        self.assertEqual(png_info["format"], "png")
        self.assertEqual(png_info["width"], 320)
        self.assertEqual(png_info["height"], 240)
        self.assertTrue(png_info["has_text_chunks"])

        jpg_bytes = _make_minimal_jpeg_with_exif(1280, 720)
        jpg_info = inspect_image_bytes_lightweight(jpg_bytes, "camera.jpg")
        self.assertEqual(jpg_info["format"], "jpeg")
        self.assertEqual(jpg_info["width"], 1280)
        self.assertEqual(jpg_info["height"], 720)
        self.assertTrue(jpg_info["has_exif"])
        self.assertTrue(jpg_info["has_gps_hint"])

        reg = StudioRegistry(base_dir=ROOT)
        res = run_studio_sync(
            "photo_image_studio",
            "exif_inspect",
            {"image_base64": base64.b64encode(jpg_bytes).decode("ascii"), "filename": "camera.jpg"},
            reg=reg,
        )
        self.assertTrue(res.ok)
        self.assertEqual(res.data["inspection"]["width"], 1280)
        self.assertTrue(res.data["inspection"]["has_exif"])

        res_local = run_studio_sync("photo_image_studio", "cutout", {}, reg=reg)
        self.assertTrue(res_local.ok)
        self.assertTrue(res_local.data["local_only"])

        spoofed = base64.b64encode(b"<script>alert(1)</script>").decode("ascii")
        with self.assertRaises(ToolError):
            run_studio_sync("photo_image_studio", "exif_inspect", {"image_base64": spoofed}, reg=reg)

        with self.assertRaises(ToolError):
            run_studio_sync("photo_image_studio", "nonexistent_tab", {}, reg=reg)


if __name__ == "__main__":
    unittest.main(verbosity=2)
