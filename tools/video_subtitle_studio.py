"""Solviqua Giant Studio #3 — Browser Video Timeline & Subtitle Studio.

Zero-config single-file drop-in module adhering strictly to the Solviqua
STUDIO_MANIFEST contract. Video trimming, 9:16 vertical reframing, SRT/WebVTT
subtitle editing & burn-in, target-MB bitrate compression, pure-browser animated
GIF + storyboard export, WAV audio extraction, and container inspection run
locally in browser memory via `/static/studios/video_subtitle_studio.js`.
"""

from __future__ import annotations

import re
import struct
from pathlib import Path
from typing import Any, Callable

STUDIO_MANIFEST: dict[str, Any] = {
    "id": "video-subtitle-studio",
    "slug": "video_subtitle_studio",
    "name": "Browser Video & Subtitle Studio",
    "tagline": "Trim clips, reframe to 9:16 reels, edit and burn SRT/VTT subtitles, compress to target MB, export animated GIFs, extract WAV audio, and inspect video containers privately on your device.",
    "icon": "film",
    "execution_tier": "browser",
    "local_only": True,
    "cross_origin_isolated": False,
    "supports_batch": True,
    "sample_label": "Load Sample Clip & Subtitles",
    "client_bundle": "video_subtitle_studio.js",
    "localized_aliases": [
        "استوديو الفيديو والترجمة",
        "قص الفيديو وإضافة الترجمة",
        "ویڈیو اور سب ٹائٹل اسٹوڈیو",
        "Estudio de Video y Subtítulos",
        "recortar video y editar srt",
        "Studio Vidéo et Sous-titres",
        "couper vidéo et créer gif",
    ],
    "categorizer_signals": {
        "file_types": ["mp4", "webm", "mov", "mkv", "srt", "vtt", "ass", "gif"],
        "mime_types": ["video/mp4", "video/webm", "video/quicktime", "text/vtt"],
        "domain_terms": [
            "video",
            "clip",
            "reel",
            "subtitle",
            "subtitles",
            "caption",
            "captions",
            "srt",
            "vtt",
            "trim",
            "cut",
            "transcode",
            "gif",
            "bitrate",
            "framerate",
            "fps",
            "storyboard",
            "frame",
            "vertical",
            "aspect",
            "broadcast",
        ],
        "action_verbs": ["trim", "transcode", "caption", "extract", "compress", "clip"],
        "audience": ["creators", "editors", "educators", "marketers", "broadcasters", "everyone"],
        "hint_category": "video-motion-broadcast",
    },
    "sub_tools": [
        {
            "id": "timeline_trim",
            "title": "Timeline Trim, Split & Speed",
            "summary": "Set frame-accurate In/Out trim points, adjust playback speed, mute audio, and export clean WebM clips.",
            "intent_phrases": [
                "trim video clip online",
                "cut mp4 start and end",
                "change video playback speed",
                "mute audio in video",
                "split video segment",
            ],
            "aliases": [
                "قص الفيديو",
                "تقطيع مقطع فيديو",
                "ویڈیو کاٹیں",
                "recortar video",
                "couper une vidéo",
            ],
        },
        {
            "id": "reframe_reel",
            "title": "Vertical 9:16 Reframe & Social Crop",
            "summary": "Reframe horizontal videos into 9:16 Reels, Shorts, TikTok, 1:1 Square, or 4:5 Portrait with smart pan or ambient blur.",
            "intent_phrases": [
                "convert horizontal video to vertical 9:16",
                "reframe video for reels tiktok shorts",
                "crop video to square 1:1",
                "blur video pillarbox background",
                "resize video aspect ratio",
            ],
            "aliases": [
                "تحويل الفيديو إلى عمودي ريلز",
                "قص الفيديو لإنستغرام",
                "ورٹیکل ویڈیو بنائیں",
                "video vertical 9:16 reels",
                "recadrer vidéo verticale",
            ],
        },
        {
            "id": "subtitles",
            "title": "SRT / WebVTT Subtitle Editor & Burn-In",
            "summary": "Edit, shift timing, audit reading speed (CPS), convert between SRT/VTT/TXT, and preview or burn captions into video.",
            "intent_phrases": [
                "edit srt subtitles online",
                "convert srt to vtt",
                "shift subtitle timing resync",
                "burn subtitles into video",
                "check subtitle reading speed overlap",
            ],
            "aliases": [
                "تعديل ملف الترجمة srt",
                "تحويل srt إلى vtt",
                "سب ٹائٹل ایڈٹ کریں",
                "editor de subtítulos srt vtt",
                "éditeur sous-titres srt vtt",
            ],
        },
        {
            "id": "compress_bitrate",
            "title": "Target-MB Compress & Bitrate Planner",
            "summary": "Calculate exact video/audio bitrates to fit a target MB budget and re-encode smaller WebM clips locally.",
            "intent_phrases": [
                "compress video under 25mb",
                "reduce video file size for discord email",
                "video bitrate calculator target mb",
                "shrink mp4 webm size",
                "downscale video to 720p",
            ],
            "aliases": [
                "ضغط حجم الفيديو",
                "تقليل مساحة الفيديو",
                "ویڈیو کا سائز کم کریں",
                "comprimir video tamaño mb",
                "compresser vidéo taille mb",
            ],
        },
        {
            "id": "gif_frames",
            "title": "Animated GIF & Frame Capture",
            "summary": "Turn any video clip into a smooth looping GIF, grab crisp PNG thumbnails, or build a 3×2 storyboard sheet.",
            "intent_phrases": [
                "convert video to animated gif",
                "extract frame from video png",
                "video thumbnail grabber",
                "create video storyboard contact sheet",
                "mp4 webm to looping gif",
            ],
            "aliases": [
                "تحويل الفيديو إلى gif",
                "استخراج صورة من الفيديو",
                "ویڈیو سے gif بنائیں",
                "convertir video a gif",
                "convertir vidéo en gif",
            ],
        },
        {
            "id": "audio_extract",
            "title": "Audio Track Extract & WAV Export",
            "summary": "Extract clean 16-bit WAV audio from video clips, inspect waveform peaks, and apply gentle fade-in or fade-out.",
            "intent_phrases": [
                "extract audio from video wav",
                "strip sound from mp4 webm",
                "video to wav audio converter",
                "inspect video audio waveform",
            ],
            "aliases": [
                "استخراج الصوت من الفيديو",
                "تحويل الفيديو إلى صوت",
                "ویڈیو سے آڈیو نکالیں",
                "extraer audio de video",
                "extraire audio vidéo",
            ],
        },
        {
            "id": "inspect_kenburns",
            "title": "Inspect Container & Ken Burns Reel",
            "summary": "Audit MP4/WebM container boxes and fast-start readiness, or animate still photos into a smooth Ken Burns motion reel.",
            "intent_phrases": [
                "inspect mp4 moov fast start metadata",
                "check video container codecs",
                "ken burns photo slideshow video",
                "animate images into video reel",
            ],
            "aliases": [
                "فحص ملف الفيديو",
                "إنشاء فيديو من الصور",
                "ویڈیو میٹا ڈیٹا چیک کریں",
                "inspeccionar contenedor mp4",
                "inspecter métadonnées vidéo",
            ],
        },
    ],
    "presets": [
        {
            "id": "balanced",
            "label": "Balanced HD",
            "description": "Clean 720p/1080p quality with smooth 30 fps pacing",
        },
        {
            "id": "compact",
            "label": "Compact Share",
            "description": "Tighter bitrate and smaller dimensions for chat or email",
        },
        {
            "id": "archival",
            "label": "Broadcast Clarity",
            "description": "High-bitrate export preserving sharp motion and captions",
        },
    ],
    "workflow_links": [
        {
            "label": "Retouch Captured Video Frames",
            "url": "/tool/photo_image_studio?tab=color_filters",
            "description": "Open grabbed PNG thumbnails in All-in-One Photo & AI Image Studio.",
        }
    ],
    "guide_pages": [
        {
            "title": "What This Studio Does",
            "summary": "Browser Video & Subtitle Studio unifies trimming, 9:16 vertical reframing, SRT/WebVTT subtitle editing and burn-in, target-MB bitrate compression, animated GIF & storyboard capture, WAV audio extraction, and container inspection inside one private workspace.",
            "bullets": [
                "Load a video clip and subtitle file once — both stay in memory as you move across every tab.",
                "Click Load Sample Clip & Subtitles to test trimming, caption burn-in, and animated GIF export immediately.",
                "Zero watermarks, zero upload queues, and zero account walls.",
            ],
        },
        {
            "title": "Steps & Presets",
            "summary": "Drop an MP4, WebM, or MOV video (and optional .srt/.vtt subtitles), pick any tab on the left rail, fine-tune controls or choose a preset, and export.",
            "bullets": [
                "Use Balanced HD for crisp everyday clips, Compact Share for chat/email size limits, or Broadcast Clarity for high-bitrate exports.",
                "In the Subtitles tab, you can shift all cue timestamps in milliseconds and audit reading speed (CPS) before exporting .srt or .vtt.",
            ],
        },
        {
            "title": "How It Works & Privacy",
            "summary": "Video playback, Canvas frame compositing, subtitle parsing, animated GIF encoding, WAV synthesis, and container inspection all execute directly inside your browser.",
            "bullets": [
                "Your private recordings, screen captures, and unreleased drafts never leave your device.",
                "Container inspection reads MP4/WebM header boxes locally without uploading gigabytes to a remote server.",
            ],
        },
    ],
}


_SRT_TIME_RE = re.compile(r"(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})")


def parse_srt_timestamp_ms(ts: str) -> int:
    """Parse HH:MM:SS,mmm or HH:MM:SS.mmm into integer milliseconds."""
    m = _SRT_TIME_RE.search((ts or "").strip())
    if not m:
        raise ValueError(f"Invalid subtitle timestamp: {ts!r}")
    hours, mins, secs, ms_raw = m.groups()
    ms = int(ms_raw.ljust(3, "0")[:3])
    return ((int(hours) * 3600) + (int(mins) * 60) + int(secs)) * 1000 + ms


def inspect_video_bytes_lightweight(raw: bytes, filename: str = "clip.mp4") -> dict[str, Any]:
    """Pure-Python lightweight MP4/WebM/MOV container box inspector."""
    if not raw or len(raw) < 12:
        raise ValueError("Uploaded file is empty or too short to be a valid video container.")

    container = "unknown"
    brand = ""
    has_moov = False
    has_mdat = False
    fast_start = False

    if len(raw) >= 12 and raw[4:8] == b"ftyp":
        container = "mp4/mov"
        brand = raw[8:12].decode("ascii", errors="replace").strip()
        pos = 0
        moov_pos = -1
        mdat_pos = -1
        limit = len(raw)
        while pos + 8 <= limit:
            box_size = struct.unpack(">I", raw[pos : pos + 4])[0]
            box_type = raw[pos + 4 : pos + 8]
            if box_type == b"moov":
                has_moov = True
                if moov_pos < 0:
                    moov_pos = pos
            elif box_type == b"mdat":
                has_mdat = True
                if mdat_pos < 0:
                    mdat_pos = pos
            if box_size == 0:
                break
            if box_size == 1 and pos + 16 <= limit:
                box_size = struct.unpack(">Q", raw[pos + 8 : pos + 16])[0]
            if box_size < 8:
                break
            pos += box_size
        fast_start = has_moov and (mdat_pos < 0 or moov_pos < mdat_pos)
    elif raw[:4] == b"\x1a\x45\xdf\xa3":
        container = "webm/mkv"
        brand = "webm" if b"webm" in raw[:128].lower() else "matroska"
        fast_start = True
    else:
        raise ValueError("Unsupported video container. Please provide an MP4, MOV, or WebM file.")

    return {
        "filename": filename,
        "container": container,
        "brand": brand,
        "size_bytes": len(raw),
        "has_moov": has_moov,
        "has_mdat": has_mdat,
        "fast_start": fast_start,
    }


def run(
    tab: str,
    params: dict[str, Any],
    workdir: Path,
    progress: Callable[[int, str], None] | None = None,
) -> dict[str, Any]:
    """Lightweight server helper for subtitle timing checks & video container inspection."""
    import base64
    from core.jobs import ToolError
    from core.security import SecurityError, validate_upload_magic

    active_tab = (tab or "timeline_trim").strip().lower()
    valid_tabs = {sub["id"] for sub in STUDIO_MANIFEST["sub_tools"]}
    if active_tab not in valid_tabs:
        raise ToolError(
            f"Unknown Browser Video & Subtitle Studio tab '{active_tab}'.",
            status_code=400,
            suggestion="Choose one of: " + ", ".join(sorted(valid_tabs)),
        )

    if progress:
        progress(15, f"Validating {active_tab} request")

    if params.get("video_base64"):
        try:
            raw = base64.b64decode(str(params["video_base64"]), validate=True)
            ext, mime = validate_upload_magic(raw, {"mp4", "webm", "mov", "mkv"})
            info = inspect_video_bytes_lightweight(raw, str(params.get("filename") or f"clip.{ext}"))
            info["ext"] = ext
            info["mime"] = mime
        except (ValueError, SecurityError) as exc:
            raise ToolError(
                f"Could not inspect video container: {exc}",
                status_code=400,
                suggestion="Provide a valid MP4, MOV, or WebM video file.",
            ) from exc
        if progress:
            progress(100, "Container inspection complete")
        return {
            "summary": f"Verified {info['container'].upper()} video container ({info['size_bytes']} bytes).",
            "data": {"tab": active_tab, "inspection": info, "workdir": str(workdir)},
        }

    if params.get("subtitle_text"):
        lines = [ln.strip() for ln in str(params["subtitle_text"]).splitlines() if "-->" in ln]
        if progress:
            progress(100, "Subtitle timing validated")
        return {
            "summary": f"Found {len(lines)} subtitle timing cue(s).",
            "data": {"tab": active_tab, "cue_count": len(lines)},
        }

    if progress:
        progress(100, "Browser-local video studio ready")
    return {
        "summary": "Browser Video & Subtitle Studio runs directly in your browser with zero file uploads.",
        "data": {
            "tab": active_tab,
            "execution_tier": "browser",
            "local_only": True,
        },
    }
