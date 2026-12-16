"""Solviqua Giant Studio #4 — Audio & Podcast Mastering DAW.

Zero-config single-file drop-in module adhering strictly to the Solviqua
STUDIO_MANIFEST contract. Waveform trimming, voice denoise & 3-band EQ,
broadcast LUFS loudness mastering & true-peak limiting, pitch/speed/reverb,
mid-side stem splitting, metadata & WAV conversion, and FFT spectrum cover art
run locally in browser memory via `/static/studios/audio_podcast_daw.js`.
"""

from __future__ import annotations

import struct
from pathlib import Path
from typing import Any, Callable

STUDIO_MANIFEST: dict[str, Any] = {
    "id": "audio-podcast-daw",
    "slug": "audio_podcast_daw",
    "name": "Audio & Podcast Mastering DAW",
    "tagline": "Trim waveforms, denoise voices with 3-band EQ, master to podcast or streaming LUFS, adjust pitch and reverb, split vocal stems, tag WAV files, and render spectrum cover art privately on your device.",
    "icon": "music",
    "execution_tier": "browser",
    "local_only": True,
    "cross_origin_isolated": False,
    "supports_batch": True,
    "sample_label": "Load Sample Podcast & Music Mix",
    "client_bundle": "audio_podcast_daw.js",
    "localized_aliases": [
        "استوديو الصوت والبودكاست",
        "تعديل الصوت وتنظيف الضوضاء",
        "آڈیو اور پوڈ کاسٹ اسٹوڈیو",
        "Estudio de Audio y Podcast",
        "normalizar audio lufs y quitar ruido",
        "Studio Audio et Podcast",
        "nettoyer voix et convertir wav",
    ],
    "categorizer_signals": {
        "file_types": ["wav", "mp3", "flac", "ogg", "m4a", "aac"],
        "mime_types": ["audio/wav", "audio/mpeg", "audio/flac", "audio/ogg"],
        "domain_terms": [
            "audio",
            "sound",
            "voice",
            "podcast",
            "music",
            "waveform",
            "loudness",
            "lufs",
            "denoise",
            "normalize",
            "stem",
            "vocal",
            "eq",
            "spectrum",
            "pitch",
            "tempo",
            "trim",
            "fade",
            "master",
            "reverb",
        ],
        "action_verbs": ["normalize", "denoise", "master", "trim", "pitch", "analyze", "mix"],
        "audience": ["podcasters", "musicians", "creators", "audio", "educators", "everyone"],
        "hint_category": "audio-music-voice",
    },
    "sub_tools": [
        {
            "id": "waveform_trim",
            "title": "Waveform Trim, Fade & Splice",
            "summary": "Trim In/Out regions visually, strip leading or trailing silence, apply smooth fades, reverse audio, and export lossless WAV.",
            "intent_phrases": [
                "trim audio file online",
                "cut mp3 wav silence",
                "add fade in fade out audio",
                "reverse audio clip",
                "edit podcast waveform",
            ],
            "aliases": [
                "قص الصوت",
                "حذف الصمت من التسجيل",
                "آڈیو کاٹیں",
                "recortar audio wav mp3",
                "couper fichier audio",
            ],
        },
        {
            "id": "voice_denoise_eq",
            "title": "Voice Denoise & 3-Band EQ",
            "summary": "Remove 80 Hz room rumble, tame background hiss with an adaptive noise gate, and sculpt bass, vocal clarity, and air.",
            "intent_phrases": [
                "remove background noise from voice",
                "clean podcast audio online",
                "audio equalizer bass mid treble",
                "high pass filter rumble cut",
                "enhance voice clarity",
            ],
            "aliases": [
                "إزالة الضوضاء من الصوت",
                "تحسين صوت البودكاست",
                "آواز سے شور ہٹائیں",
                "quitar ruido de fondo audio",
                "réduire bruit fond voix",
            ],
        },
        {
            "id": "loudness_master",
            "title": "Broadcast Loudness & Limiter",
            "summary": "Measure integrated LUFS, True Peak, and ACX compliance, then master cleanly to -16 LUFS podcast or -14 LUFS streaming targets.",
            "intent_phrases": [
                "normalize podcast to -16 lufs",
                "check audio loudness lufs true peak",
                "acx audiobook compliance check",
                "master audio volume limiter",
                "make quiet recording louder",
            ],
            "aliases": [
                "توحيد مستوى الصوت lufs",
                "ماسترنج بودكاست",
                "آڈیو لاؤڈنس نارملائز",
                "normalizar volumen lufs podcast",
                "normaliser volume lufs",
            ],
        },
        {
            "id": "pitch_speed_reverb",
            "title": "Pitch, Speed & Room Reverb",
            "summary": "Shift tempo or musical pitch in semitones and blend natural studio room reverb with wet/dry control.",
            "intent_phrases": [
                "change audio speed tempo",
                "shift song pitch semitones",
                "add studio reverb to voice",
                "slowed and reverb audio maker",
            ],
            "aliases": [
                "تغيير سرعة وطبقة الصوت",
                "إضافة صدى احترافي للصوت",
                "آواز کی رفتار اور پچ بدلیں",
                "cambiar tono y velocidad audio",
                "changer vitesse hauteur audio",
            ],
        },
        {
            "id": "stem_split",
            "title": "Vocal / Instrumental Stem Split",
            "summary": "Separate stereo center vocals from wide stereo instrumentals using phase-aware mid-side extraction and band isolation.",
            "intent_phrases": [
                "remove vocals from song karaoke",
                "isolate voice from music",
                "split stereo audio stems",
                "extract instrumental backing track",
            ],
            "aliases": [
                "فصل الصوت عن الموسيقى",
                "عزل الغناء كاريوكي",
                "گانے سے آواز الگ کریں",
                "quitar voz de una canción",
                "séparer voix et instrumental",
            ],
        },
        {
            "id": "convert_tags",
            "title": "Audio Format, Bitrate & Metadata",
            "summary": "Inspect WAV/MP3/FLAC/OGG headers, resample to 44.1/48 kHz, mix stereo to mono, and embed RIFF metadata tags.",
            "intent_phrases": [
                "convert audio to wav mono stereo",
                "change audio sample rate 48khz",
                "edit audio metadata tags",
                "inspect wav mp3 flac header",
            ],
            "aliases": [
                "تحويل صيغة الصوت إلى wav",
                "تعديل بيانات ملف الصوت",
                "آڈیو فارمیٹ تبدیل کریں",
                "convertir audio a wav 48khz",
                "convertir audio en wav",
            ],
        },
        {
            "id": "waveform_cover",
            "title": "Waveform Cover Art & Spectrum",
            "summary": "Inspect real FFT frequency spectrum balance and export crisp 1200×1200 podcast cover art with your live audio waveform.",
            "intent_phrases": [
                "create podcast waveform cover art",
                "audio frequency spectrum analyzer",
                "generate audiogram image png",
                "visualize audio waveform square cover",
            ],
            "aliases": [
                "تصميم غلاف بودكاست بموجة صوتية",
                "تحليل ترددات الصوت",
                "پوڈ کاسٹ کور آرٹ بنائیں",
                "portada de podcast con onda de audio",
                "pochette podcast onde sonore",
            ],
        },
    ],
    "presets": [
        {
            "id": "podcast_voice",
            "label": "Podcast Broadcast (-16 LUFS)",
            "description": "80 Hz rumble cut, gentle noise gate, vocal clarity EQ, and -16 LUFS master",
        },
        {
            "id": "streaming_music",
            "label": "Streaming Master (-14 LUFS)",
            "description": "Warm stereo balance, -1 dBTP ceiling, and 44.1 kHz studio export",
        },
        {
            "id": "audiobook_acx",
            "label": "Audiobook ACX (-20 LUFS)",
            "description": "Mono 44.1 kHz clean speech profile tuned for ACX loudness & -3 dB peak",
        },
    ],
    "workflow_links": [
        {
            "label": "Pair Audio With Video Reels",
            "url": "/tool/video_subtitle_studio?tab=audio_extract",
            "description": "Open Browser Video & Subtitle Studio to inspect clips or sync captions.",
        },
        {
            "label": "Retouch Podcast Cover Art",
            "url": "/tool/photo_image_studio?tab=crop_resize",
            "description": "Refine exported 1200×1200 waveform cover art in All-in-One Photo & AI Image Studio.",
        },
    ],
    "guide_pages": [
        {
            "title": "What This Studio Does",
            "summary": "Audio & Podcast Mastering DAW combines waveform trimming, voice denoise and 3-band EQ, broadcast LUFS loudness mastering, pitch/speed/reverb effects, mid-side vocal stem splitting, sample-rate conversion with metadata tags, and FFT spectrum cover art inside one browser workspace.",
            "bullets": [
                "Drop a WAV, MP3, OGG, or FLAC track once — every tab shares the same in-memory stereo audio buffer.",
                "Click Load Sample Podcast & Music Mix to hear instant stereo voice-and-chime audio across every mastering tab.",
                "Zero upload queues, zero paywalls, and zero watermarks on exported audio or artwork.",
            ],
        },
        {
            "title": "Steps & Presets",
            "summary": "Load your track (or sample mix), pick a workflow tab on the left rail, apply a preset or fine-tune controls, and export lossless WAV audio or PNG cover art.",
            "bullets": [
                "Use Podcast Broadcast (-16 LUFS) for spoken-word clarity, Streaming Master (-14 LUFS) for music, or Audiobook ACX (-20 LUFS) for narration.",
                "Press ⌘Enter (Ctrl+Enter on Windows/Linux) to run the active mastering tab and listen directly in the Output Preview player.",
            ],
        },
        {
            "title": "How It Works & Privacy",
            "summary": "All waveform editing, biquad filtering, loudness metering, mid-side phase cancellation, Radix-2 FFT spectrum analysis, and PCM WAV encoding execute directly in browser memory.",
            "bullets": [
                "Unreleased podcasts, voice memos, and studio demos never leave your computer.",
                "Binary header inspection checks RIFF/WAV, ID3/MP3, FLAC, and OGG signatures locally.",
            ],
        },
    ],
}


def inspect_audio_bytes_lightweight(raw: bytes, filename: str = "track.wav") -> dict[str, Any]:
    """Pure-Python lightweight WAV / MP3 / FLAC / OGG binary header inspector."""
    if not raw or len(raw) < 12:
        raise ValueError("Uploaded file is empty or too short to be a valid audio file.")

    fmt = "unknown"
    channels = 0
    sample_rate = 0
    bits_per_sample = 0
    duration_sec = 0.0
    tags: dict[str, str] = {}

    if raw[:4] == b"RIFF" and raw[8:12] == b"WAVE":
        fmt = "wav"
        pos = 12
        data_bytes = 0
        limit = len(raw)
        while pos + 8 <= limit:
            chunk_id = raw[pos : pos + 4]
            chunk_size = struct.unpack("<I", raw[pos + 4 : pos + 8])[0]
            payload_start = pos + 8
            payload_end = min(limit, payload_start + chunk_size)
            if chunk_id == b"fmt " and chunk_size >= 16 and payload_end >= payload_start + 16:
                _audio_fmt, channels, sample_rate, _byte_rate, _block_align, bits_per_sample = struct.unpack(
                    "<HHIIHH", raw[payload_start : payload_start + 16]
                )
            elif chunk_id == b"data":
                data_bytes = chunk_size
            elif chunk_id == b"LIST" and raw[payload_start : payload_start + 4] == b"INFO":
                sub = payload_start + 4
                while sub + 8 <= payload_end:
                    tag_id = raw[sub : sub + 4].decode("ascii", errors="replace")
                    tag_len = struct.unpack("<I", raw[sub + 4 : sub + 8])[0]
                    val = raw[sub + 8 : min(payload_end, sub + 8 + tag_len)].rstrip(b"\x00").decode(
                        "utf-8", errors="replace"
                    )
                    if tag_id.strip():
                        tags[tag_id] = val
                    sub += 8 + tag_len + (tag_len % 2)
            pos = payload_start + chunk_size + (chunk_size % 2)
            if chunk_size == 0 and pos == payload_start:
                break
        if sample_rate > 0 and channels > 0 and bits_per_sample > 0:
            bytes_per_sec = sample_rate * channels * (bits_per_sample / 8.0)
            if bytes_per_sec > 0:
                duration_sec = round(data_bytes / bytes_per_sec, 2)
    elif raw[:3] == b"ID3" or (len(raw) >= 2 and raw[0] == 0xFF and (raw[1] & 0xE0) == 0xE0):
        fmt = "mp3"
        if raw[:3] == b"ID3" and len(raw) >= 10:
            tags["ID3_version"] = f"2.{raw[3]}.{raw[4]}"
    elif raw[:4] == b"fLaC":
        fmt = "flac"
        if len(raw) >= 26 and (raw[4] & 0x7F) == 0:
            # STREAMINFO block bytes 18..20 hold 20-bit sample rate, 3-bit channels-1, 5-bit bps-1
            packed = (raw[18] << 16) | (raw[19] << 8) | raw[20]
            sample_rate = (packed >> 4) & 0xFFFFF
            channels = ((packed >> 1) & 0x07) + 1
            bits_per_sample = (((packed & 0x01) << 4) | ((raw[21] >> 4) & 0x0F)) + 1
    elif raw[:4] == b"OggS":
        fmt = "ogg"
    else:
        raise ValueError("Unsupported audio container. Please provide a WAV, MP3, FLAC, or OGG file.")

    return {
        "filename": filename,
        "format": fmt,
        "size_bytes": len(raw),
        "channels": channels,
        "sample_rate": sample_rate,
        "bits_per_sample": bits_per_sample,
        "duration_sec": duration_sec,
        "tags": tags,
    }


def run(
    tab: str,
    params: dict[str, Any],
    workdir: Path,
    progress: Callable[[int, str], None] | None = None,
) -> dict[str, Any]:
    """Lightweight server helper for audio container/header inspection."""
    import base64
    from core.jobs import ToolError
    from core.security import SecurityError, validate_upload_magic

    active_tab = (tab or "waveform_trim").strip().lower()
    valid_tabs = {sub["id"] for sub in STUDIO_MANIFEST["sub_tools"]}
    if active_tab not in valid_tabs:
        raise ToolError(
            f"Unknown Audio & Podcast Mastering DAW tab '{active_tab}'.",
            status_code=400,
            suggestion="Choose one of: " + ", ".join(sorted(valid_tabs)),
        )

    if progress:
        progress(20, f"Validating {active_tab} request")

    if params.get("audio_base64"):
        try:
            raw = base64.b64decode(str(params["audio_base64"]), validate=True)
            ext, mime = validate_upload_magic(raw, {"wav", "mp3", "flac", "ogg"})
            info = inspect_audio_bytes_lightweight(raw, str(params.get("filename") or f"track.{ext}"))
            info["ext"] = ext
            info["mime"] = mime
        except (ValueError, SecurityError) as exc:
            raise ToolError(
                f"Could not inspect audio file: {exc}",
                status_code=400,
                suggestion="Provide a valid WAV, MP3, FLAC, or OGG audio file.",
            ) from exc
        if progress:
            progress(100, "Audio header inspection complete")
        return {
            "summary": f"Verified {info['format'].upper()} audio ({info['size_bytes']} bytes).",
            "data": {"tab": active_tab, "inspection": info, "workdir": str(workdir)},
        }

    if progress:
        progress(100, "Browser-local audio mastering workspace ready")
    return {
        "summary": "Audio & Podcast Mastering DAW runs directly in your browser with zero file uploads.",
        "data": {
            "tab": active_tab,
            "execution_tier": "browser",
            "local_only": True,
        },
    }
