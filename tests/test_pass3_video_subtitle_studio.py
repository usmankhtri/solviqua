"""Pass 3 verification tests for Studio #3: Browser Video & Subtitle Studio."""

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
from tools.video_subtitle_studio import (
    STUDIO_MANIFEST,
    inspect_video_bytes_lightweight,
    parse_srt_timestamp_ms,
)


def _mp4_box(box_type: bytes, payload: bytes) -> bytes:
    return struct.pack(">I", 8 + len(payload)) + box_type + payload


def _make_minimal_mp4(fast_start: bool = True) -> bytes:
    ftyp = _mp4_box(b"ftyp", b"isom\x00\x00\x02\x00isomiso2mp41")
    moov = _mp4_box(b"moov", b"\x00" * 16)
    mdat = _mp4_box(b"mdat", b"\x11\x22\x33\x44" * 8)
    return (ftyp + moov + mdat) if fast_start else (ftyp + mdat + moov)


def _make_minimal_webm() -> bytes:
    return b"\x1a\x45\xdf\xa3\x9f\x42\x86\x81\x01\x42\x82\x84webm\x42\x87\x81\x04\x18\x53\x80\x67"


class TestPass3VideoSubtitleStudio(unittest.TestCase):
    def test_auto_discovery_categorization_and_search_index(self):
        reg = StudioRegistry(base_dir=ROOT)
        self.assertGreaterEqual(reg.live_count(), 3)

        studio = reg.get_studio("video_subtitle_studio")
        self.assertIsNotNone(studio, "Browser Video & Subtitle Studio must be auto-discovered in tools/.")
        self.assertEqual(studio["name"], "Browser Video & Subtitle Studio")
        self.assertEqual(studio["primary_category"], "video-motion-broadcast")
        self.assertEqual(studio["primary_category_url"], "/category/video-motion-broadcast")
        self.assertGreaterEqual(studio["affinity_score"], 0.6)
        self.assertEqual(studio["execution_tier"], "browser")
        self.assertTrue(studio["local_only"])
        self.assertFalse(studio["cross_origin_isolated"])
        self.assertEqual(studio["sub_tool_count"], 7)
        self.assertEqual(studio["client_bundle_url"], "/static/studios/video_subtitle_studio.js")
        self.assertTrue((ROOT / "static" / "studios" / "video_subtitle_studio.js").exists())

        idx = reg.build_search_index()
        urls = {item["url"] for item in idx["items"]}
        self.assertIn("/tool/video_subtitle_studio", urls)
        for tab in (
            "timeline_trim",
            "reframe_reel",
            "subtitles",
            "compress_bitrate",
            "gif_frames",
            "audio_extract",
            "inspect_kenburns",
        ):
            self.assertIn(f"/tool/video_subtitle_studio?tab={tab}", urls)

    def test_manifest_guide_and_presets_contract(self):
        self.assertEqual(len(STUDIO_MANIFEST["guide_pages"]), 3)
        self.assertEqual(len(STUDIO_MANIFEST["presets"]), 3)
        for sub in STUDIO_MANIFEST["sub_tools"]:
            self.assertTrue(sub.get("intent_phrases"), f"Sub-tool {sub['id']} missing intent_phrases")
            self.assertTrue(sub.get("aliases"), f"Sub-tool {sub['id']} missing multilingual aliases")

    def test_timestamps_container_inspection_and_runner(self):
        self.assertEqual(parse_srt_timestamp_ms("00:01:02,345"), 62345)
        self.assertEqual(parse_srt_timestamp_ms("01:00:00.5"), 3600500)
        with self.assertRaises(ValueError):
            parse_srt_timestamp_ms("not-a-timestamp")

        fast_mp4 = _make_minimal_mp4(fast_start=True)
        fast_info = inspect_video_bytes_lightweight(fast_mp4, "reel.mp4")
        self.assertEqual(fast_info["container"], "mp4/mov")
        self.assertEqual(fast_info["brand"], "isom")
        self.assertTrue(fast_info["has_moov"])
        self.assertTrue(fast_info["has_mdat"])
        self.assertTrue(fast_info["fast_start"])

        slow_mp4 = _make_minimal_mp4(fast_start=False)
        slow_info = inspect_video_bytes_lightweight(slow_mp4, "unoptimized.mp4")
        self.assertTrue(slow_info["has_moov"])
        self.assertTrue(slow_info["has_mdat"])
        self.assertFalse(slow_info["fast_start"])

        webm_bytes = _make_minimal_webm()
        webm_info = inspect_video_bytes_lightweight(webm_bytes, "clip.webm")
        self.assertEqual(webm_info["container"], "webm/mkv")
        self.assertEqual(webm_info["brand"], "webm")
        self.assertTrue(webm_info["fast_start"])

        reg = StudioRegistry(base_dir=ROOT)
        res = run_studio_sync(
            "video_subtitle_studio",
            "inspect_kenburns",
            {"video_base64": base64.b64encode(fast_mp4).decode("ascii"), "filename": "reel.mp4"},
            reg=reg,
        )
        self.assertTrue(res.ok)
        self.assertEqual(res.data["inspection"]["brand"], "isom")
        self.assertTrue(res.data["inspection"]["fast_start"])

        sample_srt = "1\n00:00:00,200 --> 00:00:01,500\nHello Solviqua\n\n2\n00:00:01,600 --> 00:00:03,000\nSecond line\n"
        res_srt = run_studio_sync(
            "video_subtitle_studio",
            "subtitles",
            {"subtitle_text": sample_srt},
            reg=reg,
        )
        self.assertTrue(res_srt.ok)
        self.assertEqual(res_srt.data["cue_count"], 2)

        res_local = run_studio_sync("video_subtitle_studio", "gif_frames", {}, reg=reg)
        self.assertTrue(res_local.ok)
        self.assertTrue(res_local.data["local_only"])

        spoofed = base64.b64encode(b"<script>alert(1)</script>").decode("ascii")
        with self.assertRaises(ToolError):
            run_studio_sync("video_subtitle_studio", "inspect_kenburns", {"video_base64": spoofed}, reg=reg)

        with self.assertRaises(ToolError):
            run_studio_sync("video_subtitle_studio", "nonexistent_tab", {}, reg=reg)


if __name__ == "__main__":
    unittest.main(verbosity=2)
