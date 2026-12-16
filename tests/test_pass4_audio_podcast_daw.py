"""Pass 4 verification tests for Studio #4: Audio & Podcast Mastering DAW."""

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
from tools.audio_podcast_daw import STUDIO_MANIFEST, inspect_audio_bytes_lightweight


def _make_minimal_wav(sample_rate: int = 44100, channels: int = 2, frames: int = 4410, title: str = "Episode 1") -> bytes:
    bits = 16
    block_align = channels * (bits // 8)
    byte_rate = sample_rate * block_align
    data_payload = b"\x00\x10" * (frames * channels)
    fmt_chunk = b"fmt " + struct.pack("<IHHIIHH", 16, 1, channels, sample_rate, byte_rate, block_align, bits)
    data_chunk = b"data" + struct.pack("<I", len(data_payload)) + data_payload

    val = title.encode("utf-8") + b"\x00"
    padded = val + (b"\x00" if len(val) % 2 else b"")
    inam = b"INAM" + struct.pack("<I", len(val)) + padded
    list_body = b"INFO" + inam
    list_chunk = b"LIST" + struct.pack("<I", len(list_body)) + list_body

    riff_body = b"WAVE" + fmt_chunk + data_chunk + list_chunk
    return b"RIFF" + struct.pack("<I", len(riff_body)) + riff_body


def _make_minimal_mp3_id3() -> bytes:
    return b"ID3\x04\x00\x00\x00\x00\x00\x04TEST" + b"\xff\xfb\x90\x00" + (b"\x00" * 32)


def _make_minimal_ogg() -> bytes:
    return b"OggS\x00\x02" + (b"\x00" * 24)


class TestPass4AudioPodcastDaw(unittest.TestCase):
    def test_auto_discovery_categorization_and_search_index(self):
        reg = StudioRegistry(base_dir=ROOT)
        self.assertGreaterEqual(reg.live_count(), 4)

        studio = reg.get_studio("audio_podcast_daw")
        self.assertIsNotNone(studio, "Audio & Podcast Mastering DAW must be auto-discovered in tools/.")
        self.assertEqual(studio["name"], "Audio & Podcast Mastering DAW")
        self.assertEqual(studio["primary_category"], "audio-music-voice")
        self.assertEqual(studio["primary_category_url"], "/category/audio-music-voice")
        self.assertGreaterEqual(studio["affinity_score"], 0.6)
        self.assertEqual(studio["execution_tier"], "browser")
        self.assertTrue(studio["local_only"])
        self.assertFalse(studio["cross_origin_isolated"])
        self.assertEqual(studio["sub_tool_count"], 7)
        self.assertEqual(studio["client_bundle_url"], "/static/studios/audio_podcast_daw.js")
        self.assertTrue((ROOT / "static" / "studios" / "audio_podcast_daw.js").exists())

        idx = reg.build_search_index()
        urls = {item["url"] for item in idx["items"]}
        self.assertIn("/tool/audio_podcast_daw", urls)
        for tab in (
            "waveform_trim",
            "voice_denoise_eq",
            "loudness_master",
            "pitch_speed_reverb",
            "stem_split",
            "convert_tags",
            "waveform_cover",
        ):
            self.assertIn(f"/tool/audio_podcast_daw?tab={tab}", urls)

    def test_manifest_guide_and_presets_contract(self):
        self.assertEqual(len(STUDIO_MANIFEST["guide_pages"]), 3)
        self.assertEqual(len(STUDIO_MANIFEST["presets"]), 3)
        for sub in STUDIO_MANIFEST["sub_tools"]:
            self.assertTrue(sub.get("intent_phrases"), f"Sub-tool {sub['id']} missing intent_phrases")
            self.assertTrue(sub.get("aliases"), f"Sub-tool {sub['id']} missing multilingual aliases")

    def test_audio_header_inspection_and_runner(self):
        wav_bytes = _make_minimal_wav(44100, 2, 44100, "Solviqua Ep 1")
        wav_info = inspect_audio_bytes_lightweight(wav_bytes, "episode.wav")
        self.assertEqual(wav_info["format"], "wav")
        self.assertEqual(wav_info["sample_rate"], 44100)
        self.assertEqual(wav_info["channels"], 2)
        self.assertEqual(wav_info["bits_per_sample"], 16)
        self.assertEqual(wav_info["duration_sec"], 1.0)
        self.assertEqual(wav_info["tags"].get("INAM"), "Solviqua Ep 1")

        mp3_info = inspect_audio_bytes_lightweight(_make_minimal_mp3_id3(), "demo.mp3")
        self.assertEqual(mp3_info["format"], "mp3")
        self.assertEqual(mp3_info["tags"].get("ID3_version"), "2.4.0")

        ogg_info = inspect_audio_bytes_lightweight(_make_minimal_ogg(), "voice.ogg")
        self.assertEqual(ogg_info["format"], "ogg")

        reg = StudioRegistry(base_dir=ROOT)
        res = run_studio_sync(
            "audio_podcast_daw",
            "convert_tags",
            {"audio_base64": base64.b64encode(wav_bytes).decode("ascii"), "filename": "episode.wav"},
            reg=reg,
        )
        self.assertTrue(res.ok)
        self.assertEqual(res.data["inspection"]["sample_rate"], 44100)
        self.assertEqual(res.data["inspection"]["tags"]["INAM"], "Solviqua Ep 1")

        res_local = run_studio_sync("audio_podcast_daw", "loudness_master", {}, reg=reg)
        self.assertTrue(res_local.ok)
        self.assertTrue(res_local.data["local_only"])

        spoofed = base64.b64encode(b"<script>alert(1)</script>").decode("ascii")
        with self.assertRaises(ToolError):
            run_studio_sync("audio_podcast_daw", "convert_tags", {"audio_base64": spoofed}, reg=reg)

        with self.assertRaises(ToolError):
            run_studio_sync("audio_podcast_daw", "nonexistent_tab", {}, reg=reg)


if __name__ == "__main__":
    unittest.main(verbosity=2)
