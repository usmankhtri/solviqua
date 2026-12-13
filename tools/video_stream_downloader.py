"""
Category 04: Video, Reels & Stream Downloader (`tools/video_stream_downloader.py`).
20 media tools for public video inspection, unencrypted HLS/DASH manifest parsing,
transcript conversion, metadata extraction, and strict DRM refusal.
"""
from __future__ import annotations

import json
import re
import xml.etree.ElementTree as ET
from typing import Any
from urllib.parse import urljoin

from core.jobs import JobContext, ToolError
from core.registry import register_tool
from core.scraper import (
    detect_drm_content,
    detect_js_runtime,
    fetch_public_url,
    resolve_ffmpeg_binary,
    validate_public_url,
)


def _md_result(
    ctx: JobContext,
    filename: str,
    md: str,
    summary: str,
    metrics: list[dict[str, str]],
    code: str | None = None,
    code_lang: str = "text",
    extra_artifacts: list[tuple[str, str, str, str]] | None = None,
) -> dict[str, Any]:
    art = ctx.save_artifact(filename, md, mime_type="text/markdown", preview_kind="markdown", label="Markdown Report")
    for fname, body, mime, label in extra_artifacts or []:
        ctx.save_artifact(fname, body, mime_type=mime, preview_kind="text", label=label)
    res: dict[str, Any] = {
        "summary": summary,
        "preview_kind": "markdown",
        "markdown": md,
        "metrics": metrics,
        "artifact_filename": art.filename,
    }
    if code is not None:
        res["code"] = code
        res["code_language"] = code_lang
    return res


def _extract_yt_id(url: str) -> str | None:
    patterns = [
        r"(?:v=|/shorts/|/embed/|youtu\.be/)([A-Za-z0-9_-]{11})",
    ]
    for pat in patterns:
        m = re.search(pat, url)
        if m:
            return m.group(1)
    return None


def _ensure_not_drm(payload: str) -> None:
    is_drm, msg = detect_drm_content(payload)
    if is_drm:
        raise ToolError(
            msg,
            code="DRM_PROTECTED",
            hint="Only unencrypted public MP4, WebM, and open HLS/DASH URLs are supported.",
        )


def _sample_hls_manifest() -> str:
    return (
        "#EXTM3U\n"
        "#EXT-X-VERSION:3\n"
        '#EXT-X-STREAM-INF:BANDWIDTH=4800000,RESOLUTION=1920x1080,CODECS="avc1.640028,mp4a.40.2"\n'
        "1080p/index.m3u8\n"
        '#EXT-X-STREAM-INF:BANDWIDTH=2400000,RESOLUTION=1280x720,CODECS="avc1.4d401f,mp4a.40.2"\n'
        "720p/index.m3u8\n"
        '#EXT-X-STREAM-INF:BANDWIDTH=950000,RESOLUTION=640x360,CODECS="avc1.42c01e,mp4a.40.2"\n'
        "360p/index.m3u8\n"
    )


# 1. Universal Public Video Inspector & Downloader
@register_tool(
    id="universal_public_video_downloader",
    name="Universal Public Video Inspector",
    short_pitch="Inspect public video pages (yt-dlp/HTML5/OG), verify JS runtime, refuse DRM, and extract playable streams.",
    category="video_stream_downloader",
    icon="download",
    keywords=["video", "download", "yt-dlp", "shorts", "reels", "mp4", "stream"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Inspect Video",
    companion_ids=["subtitle_transcript_ripper", "ffmpeg_remux_command_builder"],
    sample_values=[
        {"label": "example.com (Public Page Check)", "values": {"url": "https://example.com", "mode": "inspect"}},
        {"label": "Sample Open MP4 Stream", "values": {"url": "https://cdn.example.com/open-demo-1080p.mp4", "mode": "command"}},
        {"label": "127.0.0.1 (SSRF Guard Test)", "values": {"url": "http://127.0.0.1/private.mp4", "mode": "inspect"}},
    ],
    steps=[
        {
            "id": "source",
            "title": "Public Video or Page URL",
            "subtitle": "Runs SSRF checks, DRM refusal, and Deno/Node JS runtime detection before extraction.",
            "controls": [
                {"name": "url", "label": "Video or Page URL", "kind": "spotlight_input", "default": "https://example.com", "placeholder": "https://example.com/video", "required": True},
                {
                    "name": "mode",
                    "label": "Inspection Mode",
                    "kind": "toggle_pills",
                    "default": "inspect",
                    "options": [
                        {"value": "inspect", "label": "Live Metadata & Streams"},
                        {"value": "command", "label": "yt-dlp CLI Recipe"},
                    ],
                },
            ],
        }
    ],
)
def run_universal_public_video_downloader(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([
        ("guard", "Running SSRF & DRM refusal checks"),
        ("probe", "Inspecting public video metadata & runtime"),
        ("package", "Formatting stream summary & CLI recipe"),
    ])
    ctx.report(progress=20, stage_key="guard", stage_label="Running SSRF & DRM refusal checks")
    raw_url = str(params.get("url") or "").strip()
    _ensure_not_drm(raw_url)
    mode = str(params.get("mode") or "inspect")
    js_rt = detect_js_runtime()
    has_ff = bool(resolve_ffmpeg_binary())

    if mode == "command":
        safe_url = validate_public_url(raw_url, resolve_dns=False)
        rt_flag = f"--js-runtimes {js_rt['preferred']}" if js_rt["preferred"] else ""
        cmd = f'yt-dlp {rt_flag} -f "bv*+ba/b" --merge-output-format mp4 "{safe_url}"'.replace("  ", " ")
        ctx.report(progress=92, stage_key="package", stage_label="Formatting stream summary & CLI recipe")
        md = (
            f"# Public Video Extraction Recipe\n\n"
            f"- **Target URL:** `{safe_url}`\n"
            f"- **JS Runtime:** `{js_rt['preferred'] or 'Not detected (install Deno or Node)'}`\n"
            f"- **FFmpeg Bridge:** `{'Ready' if has_ff else 'Not found'}`\n\n"
            f"```bash\n{cmd}\n```"
        )
        return _md_result(
            ctx,
            "video-download-recipe.md",
            md,
            f"Prepared SSRF-verified extraction recipe ({js_rt['preferred'] or 'no JS runtime'}).",
            [
                {"label": "JS Runtime", "value": str(js_rt["preferred"] or "None")},
                {"label": "FFmpeg", "value": "Ready" if has_ff else "Missing"},
                {"label": "DRM Guard", "value": "Verified Clear"},
            ],
            code=cmd,
            code_lang="bash",
        )

    safe_url = validate_public_url(raw_url, resolve_dns=True)
    ctx.report(progress=55, stage_key="probe", stage_label="Inspecting public video metadata & runtime")

    yt_info: dict[str, Any] | None = None
    try:
        import yt_dlp  # type: ignore[import-untyped]

        opts: dict[str, Any] = {"quiet": True, "no_warnings": True, "skip_download": True, "socket_timeout": 10}
        with yt_dlp.YoutubeDL(opts) as ydl:
            extracted = ydl.extract_info(safe_url, download=False)
            if isinstance(extracted, dict):
                yt_info = extracted
    except Exception:
        yt_info = None

    if yt_info:
        if yt_info.get("drm") or any(f.get("has_drm") for f in (yt_info.get("formats") or []) if isinstance(f, dict)):
            raise ToolError("Strict DRM refusal: extracted stream metadata indicates DRM encryption.", code="DRM_PROTECTED")
        title = str(yt_info.get("title") or "Untitled Public Media")
        formats = [f for f in (yt_info.get("formats") or []) if isinstance(f, dict)]
        lines = [
            f"# Public Video Inspection: {title}",
            "",
            f"- **Uploader:** {yt_info.get('uploader') or 'Unknown'}",
            f"- **Duration:** {yt_info.get('duration') or 'N/A'}s",
            f"- **Available Unencrypted Formats:** {len(formats)}",
            "",
            "| Format ID | Ext | Resolution | Bitrate |",
            "|---|---|---|---|",
        ]
        for f in formats[:12]:
            lines.append(f"| `{f.get('format_id', '-')}` | {f.get('ext', '-')} | {f.get('resolution') or 'audio-only'} | {f.get('tbr') or '-'} kbps |")
        md = "\n".join(lines)
        return _md_result(
            ctx,
            "video-metadata.md",
            md,
            f"Inspected '{title}' ({len(formats)} public formats).",
            [
                {"label": "Formats", "value": str(len(formats))},
                {"label": "Duration", "value": f"{yt_info.get('duration') or 0}s"},
                {"label": "DRM Check", "value": "Clear"},
            ],
        )

    diag = fetch_public_url(safe_url)
    _ensure_not_drm(diag.body_text)
    sources = re.findall(r'(?:src|content)=["\']([^"\']+\.(?:mp4|webm|m3u8)(?:\?[^"\']*)?)["\']', diag.body_text, flags=re.I)
    og_video = re.findall(r'<meta[^>]+property=["\']og:video[^"\']*["\'][^>]+content=["\']([^"\']+)["\']', diag.body_text, flags=re.I)
    found = list(dict.fromkeys([urljoin(diag.final_url, s) for s in [*og_video, *sources]]))
    md_lines = [
        f"# HTML5 Media & Stream Probe: {diag.final_url}",
        "",
        f"- **HTTP Status:** {diag.status_code} ({diag.elapsed_ms} ms)",
        f"- **Confidence:** {diag.confidence}",
        f"- **Discovered Direct Video / Manifest URLs:** {len(found)}",
        "",
    ]
    if found:
        md_lines.extend([f"- `{u}`" for u in found[:20]])
    else:
        md_lines.append("_No unencrypted `<video>`, `.mp4`, or `.m3u8` URLs exposed in initial HTML._")
    md = "\n".join(md_lines)
    return _md_result(
        ctx,
        "video-probe.md",
        md,
        f"Probed {diag.final_url} ({len(found)} direct media URLs discovered).",
        [
            {"label": "HTTP Status", "value": str(diag.status_code)},
            {"label": "Media URLs", "value": str(len(found))},
            {"label": "Confidence", "value": diag.confidence},
        ],
    )


# 2. Unencrypted HLS / DASH Stream Sniffer (Strict DRM Refusal)
@register_tool(
    id="hls_dash_stream_sniffer",
    name="Unencrypted HLS/DASH Sniffer",
    short_pitch="Inspect HLS (.m3u8) or DASH (.mpd) manifest text/URLs with instant Widevine, PlayReady, FairPlay, and SAMPLE-AES refusal.",
    category="video_stream_downloader",
    icon="radio",
    keywords=["hls", "dash", "m3u8", "mpd", "drm", "widevine", "sample-aes", "stream"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Analyze Manifest",
    companion_ids=["hls_variant_bitrate_table", "stream_segment_continuity_audit"],
    sample_values=[
        {"label": "Open HLS Master Sample", "values": {"manifest": _sample_hls_manifest()}},
        {"label": "DRM Encrypted Test (Should Refuse)", "values": {"manifest": '#EXTM3U\n#EXT-X-KEY:METHOD=SAMPLE-AES,KEYFORMAT="urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed"'}},
    ],
    steps=[
        {
            "id": "input",
            "title": "Manifest URL or Raw Playlist",
            "subtitle": "Fetches public manifest URLs or inspects pasted M3U8/MPD text directly.",
            "controls": [
                {"name": "manifest", "label": "Manifest URL or Raw M3U8/MPD", "kind": "prompt_box", "default": _sample_hls_manifest(), "required": True},
            ],
        }
    ],
)
def run_hls_dash_stream_sniffer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([
        ("drm", "Checking manifest for DRM encryption keys"),
        ("parse", "Parsing HLS/DASH tracks & codecs"),
    ])
    raw = str(params.get("manifest") or "").strip()
    if not raw:
        raise ToolError("Provide an HLS/DASH URL or manifest body.", code="EMPTY_MANIFEST")
    _ensure_not_drm(raw)
    ctx.report(progress=30, stage_key="drm", stage_label="Checking manifest for DRM encryption keys")

    content = raw
    source_label = "Inline Manifest"
    if re.match(r"^https?://", raw, flags=re.I) and "\n" not in raw:
        diag = fetch_public_url(raw)
        content = diag.body_text
        source_label = diag.final_url
        _ensure_not_drm(content)

    ctx.report(progress=72, stage_key="parse", stage_label="Parsing HLS/DASH tracks & codecs")
    is_hls = "#EXTM3U" in content
    variants = re.findall(r"#EXT-X-STREAM-INF:([^\n]+)\n([^\n#]+)", content)
    aes128_clear = len(re.findall(r"METHOD=AES-128", content, flags=re.I))
    md_lines = [
        f"# Stream Manifest Diagnostic ({source_label})",
        "",
        f"- **Format:** {'HLS (.m3u8)' if is_hls else ('MPEG-DASH (.mpd)' if '<MPD' in content else 'Generic Playlist')}",
        f"- **DRM Check:** Passed (Zero Widevine/PlayReady/FairPlay/SAMPLE-AES markers)",
        f"- **Standard AES-128 Key Tags:** {aes128_clear}",
        f"- **Video Variants Found:** {len(variants)}",
        "",
    ]
    for idx, (attrs, uri) in enumerate(variants, start=1):
        md_lines.append(f"{idx}. `{uri.strip()}` — {attrs.strip()}")
    md = "\n".join(md_lines)
    return _md_result(
        ctx,
        "manifest-audit.md",
        md,
        f"Manifest verified unencrypted ({len(variants)} stream variant(s) parsed).",
        [
            {"label": "DRM Guard", "value": "Clear"},
            {"label": "Variants", "value": str(len(variants))},
            {"label": "Format", "value": "HLS" if is_hls else "DASH/Text"},
        ],
    )


# 3. Subtitle & Transcript Extractor
@register_tool(
    id="subtitle_transcript_ripper",
    name="Subtitle & Transcript Extractor",
    short_pitch="Parse SRT or WebVTT caption tracks into clean timestamped or plain-text transcripts.",
    category="video_stream_downloader",
    icon="captions",
    keywords=["subtitle", "srt", "vtt", "transcript", "captions", "extract"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Extract Transcript",
    companion_ids=["webvtt_srt_converter", "video_chapter_cue_ripper"],
    steps=[
        {
            "id": "captions",
            "title": "Upload .SRT / .VTT or Paste Captions",
            "subtitle": "Strips cue indices, timing artifacts, and duplicate rolling lines.",
            "controls": [
                {"name": "file", "label": "Subtitle File (.srt or .vtt)", "kind": "drop_zone", "accept": ".srt,.vtt,.txt"},
                {
                    "name": "format",
                    "label": "Transcript Style",
                    "kind": "chip_select",
                    "default": "paragraphs",
                    "options": [
                        {"value": "paragraphs", "label": "Clean Prose Paragraphs"},
                        {"value": "timestamped", "label": "Timestamped Lines"},
                    ],
                },
            ],
        }
    ],
)
def run_subtitle_transcript_ripper(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("parse", "Decoding SRT/VTT cue blocks"), ("clean", "Deduplicating rolling caption text")])
    raw = (
        files[0]["data"].decode("utf-8", errors="replace")
        if files
        else "WEBVTT\n\n00:00:01.000 --> 00:00:04.200\nWelcome to Solviqua engineering briefings.\n\n00:00:04.500 --> 00:00:08.100\nToday we inspect deterministic stream pipelines and accessibility."
    )
    fmt = str(params.get("format") or "paragraphs")
    ctx.report(progress=40, stage_key="parse", stage_label="Decoding SRT/VTT cue blocks", bytes_processed=len(raw))

    cues: list[tuple[str, str]] = []
    cur_ts = "00:00"
    buf: list[str] = []
    for line in raw.splitlines():
        s = line.strip()
        if not s or s.upper() == "WEBVTT" or s.isdigit():
            if buf:
                text_line = re.sub(r"<[^>]+>", "", " ".join(buf)).strip()
                if text_line and (not cues or cues[-1][1] != text_line):
                    cues.append((cur_ts, text_line))
                buf = []
            continue
        ts_match = re.match(r"^(\d{2}:\d{2}(?::\d{2})?)[.,]\d+\s+-->", s)
        if ts_match:
            cur_ts = ts_match.group(1)
            continue
        buf.append(s)
    if buf:
        text_line = re.sub(r"<[^>]+>", "", " ".join(buf)).strip()
        if text_line:
            cues.append((cur_ts, text_line))

    if fmt == "timestamped":
        body = "\n".join(f"- `{ts}` {txt}" for ts, txt in cues)
    else:
        body = " ".join(txt for _, txt in cues)
    words = len(body.split())
    md = f"# Clean Video Transcript ({len(cues)} cues · {words} words)\n\n{body}"
    ctx.report(progress=92, stage_key="clean", stage_label="Deduplicating rolling caption text")
    return _md_result(
        ctx,
        "transcript.md",
        md,
        f"Extracted {len(cues)} deduplicated cues ({words} words).",
        [{"label": "Cues", "value": str(len(cues))}, {"label": "Words", "value": str(words)}, {"label": "Style", "value": fmt}],
        code=body,
        code_lang="markdown",
    )


# 4. YouTube & Video Thumbnail Studio
@register_tool(
    id="video_thumbnail_ripper",
    name="Video Thumbnail URL & Frame Kit",
    short_pitch="Resolve high-res video thumbnail endpoints from public YouTube/Shorts URLs and generate a resolution matrix.",
    category="video_stream_downloader",
    icon="image",
    keywords=["thumbnail", "youtube", "maxres", "cover", "shorts"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Resolve Thumbnails",
    companion_ids=["universal_public_video_downloader", "video_thumbnail_ab_studio"],
    sample_values=[{"label": "Sample Video URL", "values": {"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"}}],
    steps=[{
        "id": "url",
        "title": "Paste Public Video URL",
        "subtitle": "Extracts video ID safely and maps standard thumbnail resolutions.",
        "controls": [{"name": "url", "label": "Video URL", "kind": "spotlight_input", "default": "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "required": True}],
    }],
)
def run_video_thumbnail_ripper(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    raw_url = str(params.get("url") or "").strip()
    safe_url = validate_public_url(raw_url, resolve_dns=False)
    vid = _extract_yt_id(safe_url)
    if not vid:
        diag = fetch_public_url(safe_url)
        ogs = re.findall(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']', diag.body_text, flags=re.I)
        md = f"# Page Thumbnail Meta ({diag.final_url})\n\n" + ("\n".join(f"- `{urljoin(diag.final_url, o)}`" for o in ogs) or "_No og:image found._")
        return _md_result(ctx, "thumbnails.md", md, f"Scanned {diag.final_url} for og:image tags ({len(ogs)} found).", [{"label": "Images", "value": str(len(ogs))}])
    variants = [
        ("MaxRes (1280×720)", f"https://i.ytimg.com/vi/{vid}/maxresdefault.jpg"),
        ("SD (640×480)", f"https://i.ytimg.com/vi/{vid}/sddefault.jpg"),
        ("HQ (480×360)", f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"),
    ]
    md = f"# Thumbnail Resolution Endpoints (`{vid}`)\n\n" + "\n".join(f"- **{lbl}:** `{u}`" for lbl, u in variants)
    return _md_result(ctx, "thumbnails.md", md, f"Resolved 3 thumbnail resolutions for video ID {vid}.", [{"label": "Video ID", "value": vid}, {"label": "Resolutions", "value": "3"}])


# 5. Carousel & Page Media Asset Collector
@register_tool(
    id="carousel_media_ripper",
    name="Page Video & Carousel Collector",
    short_pitch="Extract embedded `<video>`, `<source>`, `<picture>`, and OpenGraph media URLs from any public page.",
    category="video_stream_downloader",
    icon="images",
    keywords=["carousel", "media", "video", "source", "extract", "page"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Collect URLs",
    companion_ids=["universal_public_video_downloader", "gallery_media_collector"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{
        "id": "target",
        "title": "Target Public Page",
        "subtitle": "Fetches HTML safely via SSRF guard and lists media assets.",
        "controls": [{"name": "url", "label": "Page URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_carousel_media_ripper(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    _ensure_not_drm(diag.body_text)
    media = re.findall(r'<(?:video|source|img)[^>]+src=["\']([^"\']+)["\']', diag.body_text, flags=re.I)
    resolved = list(dict.fromkeys(urljoin(diag.final_url, m) for m in media))
    md = f"# Collected Page Media ({diag.final_url})\n\n- **Total Unique Assets:** {len(resolved)}\n\n" + ("\n".join(f"- `{u}`" for u in resolved[:40]) or "_No media tags present._")
    return _md_result(ctx, "page-media.md", md, f"Extracted {len(resolved)} media asset URL(s) from {diag.final_url}.", [{"label": "Assets", "value": str(len(resolved))}, {"label": "HTTP", "value": str(diag.status_code)}])


# 6. Video Format & Codec Inspector
@register_tool(
    id="video_format_codec_inspector",
    name="Video Codec & Container Inspector",
    short_pitch="Inspect MP4/WebM/MKV headers or generate FFprobe diagnostic commands for bitrate, pixel format, and GOP inspection.",
    category="video_stream_downloader",
    icon="cpu",
    keywords=["codec", "ffprobe", "mp4", "h264", "hevc", "av1", "bitrate"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Inspect Specs",
    companion_ids=["ffmpeg_remux_command_builder", "media_bandwidth_calculator"],
    steps=[{
        "id": "codec",
        "title": "Target Container & Codec Profile",
        "subtitle": "Generates container compatibility matrix and ffprobe audit command.",
        "controls": [
            {"name": "container", "label": "Container", "kind": "chip_select", "default": "mp4", "options": [{"value": "mp4", "label": "MP4 (ISO BMFF)"}, {"value": "webm", "label": "WebM (Matroska)"}, {"value": "hls", "label": "HLS (TS / fMP4)"}]},
            {"name": "codec", "label": "Video Codec", "kind": "chip_select", "default": "h264", "options": [{"value": "h264", "label": "H.264 / AVC"}, {"value": "hevc", "label": "H.265 / HEVC"}, {"value": "av1", "label": "AV1"}]},
        ],
    }],
)
def run_video_format_codec_inspector(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    cont = str(params.get("container") or "mp4")
    codec = str(params.get("codec") or "h264")
    compat = "Universal (Safari/Chrome/iOS/Android)" if codec == "h264" and cont == "mp4" else ("Modern Browsers (Chrome/Firefox/Edge)" if codec == "av1" else "Hardware-Dependent")
    cmd = f'ffprobe -v quiet -print_format json -show_format -show_streams "input.{cont if cont != "hls" else "m3u8"}"'
    md = f"# Container & Codec Compatibility ({cont.upper()} · {codec.upper()})\n\n- **Playback Reach:** {compat}\n- **Recommended Pixel Format:** `yuv420p` (8-bit web safe)\n\n```bash\n{cmd}\n```"
    return _md_result(ctx, "codec-spec.md", md, f"Inspected {cont.upper()} + {codec.upper()} ({compat}).", [{"label": "Container", "value": cont.upper()}, {"label": "Codec", "value": codec.upper()}, {"label": "Reach", "value": compat.split(" ")[0]}], code=cmd, code_lang="bash")


# 7. Podcast / RSS Media Feed Archiver
@register_tool(
    id="playlist_feed_media_archiver",
    name="RSS & Media Enclosure Archiver",
    short_pitch="Parse RSS/Atom feeds or public playlist XML to extract direct `<enclosure>` video/audio URLs and download scripts.",
    category="video_stream_downloader",
    icon="rss",
    keywords=["rss", "feed", "enclosure", "playlist", "batch", "archive"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Extract Enclosures",
    companion_ids=["rss_atom_og_parser", "safe_public_media_verifier"],
    sample_values=[{"label": "Sample Podcast RSS", "values": {"feed": '<rss version="2.0"><channel><title>Engineering Brief</title><item><title>Ep 01</title><enclosure url="https://cdn.example.com/ep01.mp3" type="audio/mpeg"/></item></channel></rss>'}}],
    steps=[{
        "id": "feed",
        "title": "Feed URL or XML Content",
        "subtitle": "Extracts direct unencrypted enclosure URLs cleanly.",
        "controls": [{"name": "feed", "label": "RSS URL or XML", "kind": "prompt_box", "default": '<rss version="2.0"><channel><title>Engineering Brief</title><item><title>Ep 01</title><enclosure url="https://cdn.example.com/ep01.mp3" type="audio/mpeg"/></item></channel></rss>', "required": True}],
    }],
)
def run_playlist_feed_media_archiver(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    raw = str(params.get("feed") or "").strip()
    xml_body = fetch_public_url(raw).body_text if re.match(r"^https?://", raw, flags=re.I) and "<" not in raw else raw
    _ensure_not_drm(xml_body)
    urls = re.findall(r'<enclosure[^>]+url=["\']([^"\']+)["\']', xml_body, flags=re.I)
    md = f"# Feed Media Enclosures ({len(urls)})\n\n" + ("\n".join(f"- `{u}`" for u in urls) or "_No `<enclosure>` tags detected._")
    return _md_result(ctx, "feed-enclosures.md", md, f"Extracted {len(urls)} direct media enclosure URL(s).", [{"label": "Enclosures", "value": str(len(urls))}])


# 8. Audio-Only Demux Extractor
@register_tool(
    id="audio_only_stream_extractor",
    name="Audio-Only Stream Demuxer",
    short_pitch="Generate zero-reencode FFmpeg & yt-dlp audio extraction pipelines (MP3/M4A/WAV) from public video URLs.",
    category="video_stream_downloader",
    icon="music",
    keywords=["audio", "extract", "mp3", "m4a", "demux", "yt-dlp"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Build Kit",
    companion_ids=["ebu_r128_loudness_normalizer", "podcast_fft_denoise"],
    steps=[{
        "id": "cfg",
        "title": "Output Codec & Target",
        "subtitle": "Validates URL against SSRF/DRM and builds lossless audio demux flags.",
        "controls": [
            {"name": "url", "label": "Public Video URL", "kind": "text_input", "default": "https://example.com/talk.mp4", "required": True},
            {"name": "format", "label": "Audio Format", "kind": "chip_select", "default": "m4a", "options": [{"value": "m4a", "label": "M4A / AAC (Lossless Copy)"}, {"value": "mp3", "label": "MP3 (320 kbps)"}, {"value": "wav", "label": "WAV (Uncompressed PCM)"}]},
        ],
    }],
)
def run_audio_only_stream_extractor(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    url = validate_public_url(str(params.get("url") or "https://example.com/talk.mp4"), resolve_dns=False)
    _ensure_not_drm(url)
    fmt = str(params.get("format") or "m4a")
    ff_cmd = f'ffmpeg -nostdin -i "{url}" -vn -c:a copy output.m4a' if fmt == "m4a" else (f'ffmpeg -nostdin -i "{url}" -vn -b:a 320k output.mp3' if fmt == "mp3" else f'ffmpeg -nostdin -i "{url}" -vn -acodec pcm_s16le output.wav')
    yt_cmd = f'yt-dlp -x --audio-format {fmt} "{url}"'
    md = f"# Audio Extraction Pipeline ({fmt.upper()})\n\n```bash\n{yt_cmd}\n# Or directly via FFmpeg:\n{ff_cmd}\n```"
    return _md_result(ctx, "audio-extract.md", md, f"Generated {fmt.upper()} extraction pipeline for {url}.", [{"label": "Format", "value": fmt.upper()}, {"label": "DRM Check", "value": "Clear"}], code=f"{yt_cmd}\n{ff_cmd}", code_lang="bash")


# 9. HLS Master Variant Bitrate Table
@register_tool(
    id="hls_variant_bitrate_table",
    name="HLS Master Variant Table",
    short_pitch="Parse `#EXT-X-STREAM-INF` ABR ladder attributes into a sorted bitrate, resolution, and codec comparison table.",
    category="video_stream_downloader",
    icon="table",
    keywords=["hls", "abr", "bitrate", "resolution", "ladder", "m3u8"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Parse Ladder",
    companion_ids=["hls_dash_stream_sniffer", "media_bandwidth_calculator"],
    steps=[{"id": "in", "title": "Master M3U8 Playlist", "subtitle": "Drop an `.m3u8` file or run the sample 3-rung ABR ladder.", "controls": [{"name": "file", "label": "Upload .m3u8 Playlist", "kind": "drop_zone", "accept": ".m3u8,.txt"}]}],
)
def run_hls_variant_bitrate_table(ctx: JobContext, _params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    raw = files[0]["data"].decode("utf-8", errors="replace") if files else _sample_hls_manifest()
    _ensure_not_drm(raw)
    rows: list[tuple[int, str, str, str]] = []
    for attrs, uri in re.findall(r"#EXT-X-STREAM-INF:([^\n]+)\n([^\n#]+)", raw):
        bw_m = re.search(r"BANDWIDTH=(\d+)", attrs)
        res_m = re.search(r"RESOLUTION=([0-9x]+)", attrs)
        cod_m = re.search(r'CODECS="([^"]+)"', attrs)
        bw = int(bw_m.group(1)) if bw_m else 0
        rows.append((bw, res_m.group(1) if res_m else "-", cod_m.group(1) if cod_m else "-", uri.strip()))
    rows.sort(reverse=True)
    md = "# HLS Adaptive Bitrate Ladder\n\n| Bitrate | Resolution | Codecs | Variant URI |\n|---|---|---|---|\n" + ("\n".join(f"| {bw//1000} kbps | {res} | `{cod}` | `{uri}` |" for bw, res, cod, uri in rows) or "| - | - | - | No variants |")
    return _md_result(ctx, "hls-abr-ladder.md", md, f"Parsed {len(rows)} ABR bitrate rungs.", [{"label": "ABR Rungs", "value": str(len(rows))}, {"label": "Peak Mbps", "value": f"{(rows[0][0]/1e6):.2f}" if rows else "0"}])


# 10. DASH MPD Manifest Analyzer
@register_tool(
    id="dash_mpd_manifest_analyzer",
    name="MPEG-DASH MPD Inspector",
    short_pitch="Inspect MPEG-DASH XML `<AdaptationSet>` & `<Representation>` trees with strict ContentProtection DRM refusal.",
    category="video_stream_downloader",
    icon="file-code",
    keywords=["dash", "mpd", "mpeg-dash", "xml", "stream"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Inspect MPD",
    companion_ids=["hls_dash_stream_sniffer", "hls_variant_bitrate_table"],
    steps=[{"id": "mpd", "title": "Drop .MPD File", "subtitle": "Validates unencrypted representations.", "controls": [{"name": "file", "label": "Upload .mpd Manifest", "kind": "drop_zone", "accept": ".mpd,.xml"}]}],
)
def run_dash_mpd_manifest_analyzer(ctx: JobContext, _params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    sample = '<MPD type="static" mediaPresentationDuration="PT2M30S"><Period><AdaptationSet mimeType="video/mp4"><Representation id="v1" bandwidth="3200000" width="1920" height="1080"/><Representation id="v2" bandwidth="1200000" width="1280" height="720"/></AdaptationSet></Period></MPD>'
    raw = files[0]["data"].decode("utf-8", errors="replace") if files else sample
    _ensure_not_drm(raw)
    try:
        root = ET.fromstring(raw)
    except ET.ParseError as exc:
        raise ToolError(f"Malformed MPD XML: {exc}", code="INVALID_XML") from exc
    reps = [el.attrib for el in root.iter() if el.tag.endswith("Representation")]
    md = f"# MPEG-DASH MPD Report\n\n- **MPD Type:** `{root.attrib.get('type', 'static')}`\n- **Duration:** `{root.attrib.get('mediaPresentationDuration', 'N/A')}`\n- **Representations:** {len(reps)}\n\n" + "\n".join(f"- `{r.get('id', '?')}`: {r.get('width', '?')}×{r.get('height', '?')} @ {int(r.get('bandwidth', 0))//1000} kbps" for r in reps)
    return _md_result(ctx, "dash-mpd-report.md", md, f"Parsed {len(reps)} unencrypted DASH representations.", [{"label": "Tracks", "value": str(len(reps))}, {"label": "DRM Guard", "value": "Clear"}])


# 11. Stream Segment Continuity Auditor
@register_tool(
    id="stream_segment_continuity_audit",
    name="HLS Segment Continuity Auditor",
    short_pitch="Verify `#EXTINF` durations, `#EXT-X-TARGETDURATION` compliance, discontinuity tags, and total VOD length.",
    category="video_stream_downloader",
    icon="activity",
    keywords=["extinf", "segments", "hls", "continuity", "targetduration"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Audit Continuity",
    companion_ids=["hls_variant_bitrate_table", "live_stream_latency_estimator"],
    steps=[{"id": "seg", "title": "Drop Media Playlist (.m3u8)", "subtitle": "Audits segment cadence and target-duration violations.", "controls": [{"name": "file", "label": "Media Playlist", "kind": "drop_zone", "accept": ".m3u8,.txt"}]}],
)
def run_stream_segment_continuity_audit(ctx: JobContext, _params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    sample = "#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6.0,\nseg01.ts\n#EXTINF:5.98,\nseg02.ts\n#EXTINF:6.0,\nseg03.ts\n#EXT-X-ENDLIST"
    raw = files[0]["data"].decode("utf-8", errors="replace") if files else sample
    _ensure_not_drm(raw)
    td_m = re.search(r"#EXT-X-TARGETDURATION:(\d+)", raw)
    td = int(td_m.group(1)) if td_m else 0
    durs = [float(x) for x in re.findall(r"#EXTINF:([0-9.]+)", raw)]
    violations = [d for d in durs if td > 0 and round(d) > td]
    total = sum(durs)
    md = f"# HLS Segment Continuity Audit\n\n- **Segments:** {len(durs)}\n- **Total Duration:** {total:.2f}s\n- **Target Duration:** {td}s\n- **Endlist Present:** {'Yes (VOD)' if '#EXT-X-ENDLIST' in raw else 'No (Live Window)'}\n- **Violations:** {len(violations)}"
    return _md_result(ctx, "segment-audit.md", md, f"Audited {len(durs)} segments ({total:.1f}s total, {len(violations)} violation(s)).", [{"label": "Segments", "value": str(len(durs))}, {"label": "Duration", "value": f"{total:.1f}s"}, {"label": "Violations", "value": str(len(violations))}])


# 12. Public Embed & oEmbed Inspector
@register_tool(
    id="embed_player_extractor",
    name="Public Video Embed & oEmbed Finder",
    short_pitch="Discover public `<iframe>` embeds, `<link rel='alternate' type='application/json+oembed'>`, and player origins cleanly.",
    category="video_stream_downloader",
    icon="code",
    keywords=["oembed", "iframe", "embed", "player", "video"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Find Metadata",
    companion_ids=["universal_public_video_downloader", "video_schema_jsonld_extractor"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Target Public URL", "subtitle": "Inspects HTML for embed endpoints.", "controls": [{"name": "url", "label": "Page URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_embed_player_extractor(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    iframes = re.findall(r'<iframe[^>]+src=["\']([^"\']+)["\']', diag.body_text, flags=re.I)
    oembeds = re.findall(r'<link[^>]+oembed[^>]+href=["\']([^"\']+)["\']', diag.body_text, flags=re.I)
    md = f"# Embed & oEmbed Endpoints ({diag.final_url})\n\n- **iFrames:** {len(iframes)}\n- **oEmbed Links:** {len(oembeds)}\n\n" + "\n".join(f"- `{u}`" for u in [*oembeds, *iframes][:20])
    return _md_result(ctx, "embed-endpoints.md", md, f"Discovered {len(iframes)} iframe(s) and {len(oembeds)} oEmbed link(s).", [{"label": "iFrames", "value": str(len(iframes))}, {"label": "oEmbeds", "value": str(len(oembeds))}])


# 13. Shorts & Reels 9:16 Safe-Zone Inspector
@register_tool(
    id="shorts_reels_metadata_inspector",
    name="Shorts & Reels Safe-Zone Checker",
    short_pitch="Check vertical 9:16 video resolution, aspect ratio, and platform UI safe zones for Shorts/Reels archiving.",
    category="video_stream_downloader",
    icon="smartphone",
    keywords=["shorts", "reels", "9:16", "vertical", "safe zone"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Verify Framing",
    companion_ids=["vertical_shorts_reframer", "video_aspect_safezone_guide"],
    steps=[{
        "id": "dim",
        "title": "Stream Width & Height",
        "subtitle": "Evaluates 9:16 fidelity and bitrate adequacy.",
        "controls": [
            {"name": "width", "label": "Width (px)", "kind": "slider", "default": 1080, "min_value": 360, "max_value": 2160, "step": 60, "unit": "px"},
            {"name": "height", "label": "Height (px)", "kind": "slider", "default": 1920, "min_value": 640, "max_value": 3840, "step": 60, "unit": "px"},
        ],
    }],
)
def run_shorts_reels_metadata_inspector(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    w = int(float(params.get("width") or 1080))
    h = int(float(params.get("height") or 1920))
    ratio = w / max(1, h)
    is_9_16 = abs(ratio - (9 / 16)) < 0.03
    md = f"# Vertical 9:16 Inspection ({w}×{h})\n\n- **Exact 9:16 Match:** {'Pass' if is_9_16 else 'Cropped / Non-Standard'}\n- **Recommended Top Clearance:** `220 px`\n- **Recommended Bottom Clearance:** `340 px` (avoids captions & action buttons)"
    return _md_result(ctx, "shorts-framing.md", md, f"Inspected {w}×{h} ({'exact 9:16' if is_9_16 else 'custom aspect'}).", [{"label": "Dimensions", "value": f"{w}×{h}"}, {"label": "9:16", "value": "Pass" if is_9_16 else "Offset"}])


# 14. Video Chapter & Cue Point Ripper
@register_tool(
    id="video_chapter_cue_ripper",
    name="Video Chapter & Timestamp Extractor",
    short_pitch="Extract `MM:SS` / `HH:MM:SS` chapter markers from video descriptions into clean JSON and YouTube/Podcast chapters.",
    category="video_stream_downloader",
    icon="list-video",
    keywords=["chapters", "timestamps", "youtube", "extract", "cues"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Extract Chapters",
    companion_ids=["podcast_chapter_id3_builder", "subtitle_transcript_ripper"],
    steps=[{
        "id": "desc",
        "title": "Paste Video Description",
        "subtitle": "Extracts monotonic timestamp markers cleanly.",
        "controls": [{"name": "text", "label": "Description Text", "kind": "prompt_box", "default": "Check out the key sections:\n00:00 System Overview\n01:45 SSRF Validation Demo\n04:12 Live Benchmark Results", "required": True}],
    }],
)
def run_video_chapter_cue_ripper(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    text = str(params.get("text") or "")
    matches = re.findall(r"(?:^|\s)((?:\d{1,2}:)?\d{1,2}:\d{2})\s+([^\n]+)", text)
    if not matches:
        raise ToolError("No MM:SS or HH:MM:SS timestamps found in text.", code="NO_TIMESTAMPS", hint="Include lines like '00:00 Intro'.")
    payload = json.dumps([{"timestamp": ts, "title": title.strip()} for ts, title in matches], indent=2)
    md = f"# Extracted Video Chapters ({len(matches)})\n\n```json\n{payload}\n```"
    return _md_result(ctx, "video-chapters.md", md, f"Extracted {len(matches)} chapter timestamp(s).", [{"label": "Chapters", "value": str(len(matches))}], code=payload, code_lang="json", extra_artifacts=[("chapters.json", payload, "application/json", "Chapters JSON")])


# 15. Live Stream Latency & Buffer Estimator
@register_tool(
    id="live_stream_latency_estimator",
    name="HLS / LL-HLS Latency Estimator",
    short_pitch="Calculate end-to-end live stream glass-to-glass latency from segment duration, playlist window, and player buffer.",
    category="video_stream_downloader",
    icon="gauge",
    keywords=["latency", "hls", "ll-hls", "live stream", "buffer"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Latency",
    companion_ids=["stream_segment_continuity_audit", "media_bandwidth_calculator"],
    steps=[{
        "id": "lat",
        "title": "Segment & Window Parameters",
        "subtitle": "Computes minimum safe buffer delay.",
        "controls": [
            {"name": "seg_sec", "label": "Segment Duration (s)", "kind": "slider", "default": 4, "min_value": 1, "max_value": 10, "step": 1, "unit": "s"},
            {"name": "window_segs", "label": "Live Edge Buffer (segments)", "kind": "slider", "default": 3, "min_value": 1, "max_value": 6, "step": 1, "unit": " segs"},
        ],
    }],
)
def run_live_stream_latency_estimator(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    seg = int(float(params.get("seg_sec") or 4))
    win = int(float(params.get("window_segs") or 3))
    glass = seg * win + 1.5
    md = f"# Live Stream Latency Budget\n\n- **Playlist Buffer:** `{seg * win}s` ({win} × {seg}s segments)\n- **Estimated Glass-to-Glass Latency:** `{glass:.1f}s`\n- **Low-Latency Recommendation:** Use `2s` segments or LL-HLS partial parts (`0.5s`)."
    return _md_result(ctx, "stream-latency.md", md, f"Estimated glass-to-glass live latency: {glass:.1f}s.", [{"label": "Latency", "value": f"{glass:.1f}s"}, {"label": "Buffer", "value": f"{seg*win}s"}])


# 16. Media Bandwidth & File Size Estimator
@register_tool(
    id="media_bandwidth_calculator",
    name="Stream Bitrate & Size Calculator",
    short_pitch="Calculate exact downloaded MP4/TS file size and CDN egress bandwidth from video+audio bitrate and runtime.",
    category="video_stream_downloader",
    icon="hard-drive",
    keywords=["bitrate", "file size", "bandwidth", "calculator", "mb", "gb"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Size",
    companion_ids=["hls_variant_bitrate_table", "video_format_codec_inspector"],
    steps=[{
        "id": "bw",
        "title": "Bitrate & Duration",
        "subtitle": "Instant storage and egress planner.",
        "controls": [
            {"name": "kbps", "label": "Combined Bitrate", "kind": "slider", "default": 4500, "min_value": 250, "max_value": 25000, "step": 250, "unit": " kbps"},
            {"name": "minutes", "label": "Duration", "kind": "slider", "default": 30, "min_value": 1, "max_value": 240, "step": 1, "unit": " min"},
        ],
    }],
)
def run_media_bandwidth_calculator(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    kbps = int(float(params.get("kbps") or 4500))
    mins = int(float(params.get("minutes") or 30))
    mb = (kbps * 1000 / 8) * (mins * 60) / (1024 * 1024)
    md = f"# Stream Storage & Bandwidth Budget\n\n- **Combined Bitrate:** `{kbps} kbps`\n- **Runtime:** `{mins} minutes`\n- **Estimated File Size:** `{mb:.2f} MiB` (`{mb/1024:.3f} GiB`)"
    return _md_result(ctx, "bandwidth-budget.md", md, f"{mins} min @ {kbps} kbps = {mb:.1f} MiB.", [{"label": "Estimated Size", "value": f"{mb:.1f} MiB"}, {"label": "GiB", "value": f"{mb/1024:.2f} GiB"}])


# 17. Public Video JSON-LD Schema Extractor
@register_tool(
    id="video_schema_jsonld_extractor",
    name="VideoObject JSON-LD Extractor",
    short_pitch="Extract Schema.org `VideoObject` structured data, `contentUrl`, `embedUrl`, and upload dates from public URLs.",
    category="video_stream_downloader",
    icon="braces",
    keywords=["json-ld", "videoobject", "schema", "metadata"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Extract VideoObject",
    companion_ids=["structured_jsonld_extractor", "embed_player_extractor"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Public Page URL", "subtitle": "Parses embedded VideoObject JSON-LD.", "controls": [{"name": "url", "label": "Page URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_video_schema_jsonld_extractor(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    blocks = re.findall(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>([\s\S]*?)</script>', diag.body_text, flags=re.I)
    video_objs: list[Any] = []
    for blk in blocks:
        if "VideoObject" in blk:
            try:
                video_objs.append(json.loads(blk))
            except Exception:
                pass
    payload = json.dumps(video_objs, indent=2)
    md = f"# VideoObject JSON-LD Extraction ({diag.final_url})\n\n- **Matching Blocks:** {len(video_objs)}\n\n```json\n{payload}\n```"
    return _md_result(ctx, "video-jsonld.md", md, f"Found {len(video_objs)} VideoObject block(s).", [{"label": "VideoObjects", "value": str(len(video_objs))}], code=payload, code_lang="json")


# 18. FFmpeg Stream Remux & Copy Builder
@register_tool(
    id="ffmpeg_remux_command_builder",
    name="FFmpeg Stream Remux Architect",
    short_pitch="Build zero-quality-loss FFmpeg remux commands (TS/M3U8 to MP4 with `-c copy` and `aac_adtstoasc` bitstream filter).",
    category="video_stream_downloader",
    icon="terminal",
    keywords=["ffmpeg", "remux", "aac_adtstoasc", "copy", "mp4"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Build Command",
    companion_ids=["universal_public_video_downloader", "video_format_codec_inspector"],
    steps=[{
        "id": "remux",
        "title": "Source & Output Format",
        "subtitle": "Lossless container repackaging with `-nostdin`.",
        "controls": [
            {"name": "source_ext", "label": "Source Container", "kind": "chip_select", "default": "m3u8", "options": [{"value": "m3u8", "label": "HLS (.m3u8)"}, {"value": "ts", "label": "MPEG-TS (.ts)"}, {"value": "mkv", "label": "Matroska (.mkv)"}]},
            {"name": "target_ext", "label": "Output Container", "kind": "chip_select", "default": "mp4", "options": [{"value": "mp4", "label": "MP4 (FastStart)"}, {"value": "mkv", "label": "MKV"}]},
        ],
    }],
)
def run_ffmpeg_remux_command_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    src = str(params.get("source_ext") or "m3u8")
    dst = str(params.get("target_ext") or "mp4")
    bsf = "-bsf:a aac_adtstoasc " if src in ("m3u8", "ts") and dst == "mp4" else ""
    fast = "-movflags +faststart " if dst == "mp4" else ""
    cmd = f'ffmpeg -nostdin -i "input.{src}" -c copy {bsf}{fast}"output.{dst}"'.strip()
    md = f"# Lossless FFmpeg Remux Command\n\n```bash\n{cmd}\n```"
    return _md_result(ctx, "ffmpeg-remux.md", md, f"Generated lossless {src.upper()} -> {dst.upper()} remux command.", [{"label": "Transcode", "value": "None (-c copy)"}, {"label": "Output", "value": dst.upper()}], code=cmd, code_lang="bash")


# 19. WebVTT & SRT Converter
@register_tool(
    id="webvtt_srt_converter",
    name="WebVTT <-> SRT Subtitle Converter",
    short_pitch="Convert caption files losslessly between SubRip (.srt) comma timestamps and WebVTT (.vtt) dot timestamps.",
    category="video_stream_downloader",
    icon="repeat",
    keywords=["srt", "vtt", "webvtt", "convert", "subtitles"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Convert Track",
    companion_ids=["subtitle_transcript_ripper", "subtitle_burnin_styler"],
    steps=[{
        "id": "sub",
        "title": "Upload Caption File",
        "subtitle": "Auto-detects SRT vs VTT or force target format.",
        "controls": [
            {"name": "file", "label": "Upload .srt or .vtt", "kind": "drop_zone", "accept": ".srt,.vtt"},
            {"name": "target", "label": "Target Format", "kind": "chip_select", "default": "vtt", "options": [{"value": "vtt", "label": "Convert to WebVTT (.vtt)"}, {"value": "srt", "label": "Convert to SubRip (.srt)"}]},
        ],
    }],
)
def run_webvtt_srt_converter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    raw = files[0]["data"].decode("utf-8", errors="replace") if files else "1\n00:00:01,000 --> 00:00:03,500\nSolviqua precision subtitles.\n"
    target = str(params.get("target") or "vtt")
    if target == "vtt":
        body = re.sub(r"(\d{2}:\d{2}:\d{2}),(\d{3})", r"\1.\2", raw.lstrip("\ufeff"))
        if not body.lstrip().startswith("WEBVTT"):
            body = "WEBVTT\n\n" + body
        fname = "converted.vtt"
        mime = "text/vtt"
    else:
        body = re.sub(r"^WEBVTT\s*", "", raw.lstrip("\ufeff"), flags=re.I)
        body = re.sub(r"(\d{2}:\d{2}:\d{2})\.(\d{3})", r"\1,\2", body).strip()
        fname = "converted.srt"
        mime = "application/x-subrip"
    md = f"# Converted Subtitle ({target.upper()})\n\n```{target}\n{body}\n```"
    return _md_result(ctx, "subtitle-converted.md", md, f"Converted subtitle track to .{target} cleanly.", [{"label": "Target", "value": target.upper()}], code=body, code_lang=target, extra_artifacts=[(fname, body, mime, f"Subtitle (.{target})")])


# 20. Safe-Link Public Media Verifier
@register_tool(
    id="safe_public_media_verifier",
    name="Public Media Header & Range Probe",
    short_pitch="Inspect `Content-Type`, byte-range seek support (`Accept-Ranges`), file size, and DRM safety of public media URLs.",
    category="video_stream_downloader",
    icon="shield-check",
    keywords=["headers", "range", "mp4", "content-length", "verify"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Verify Headers",
    companion_ids=["universal_public_video_downloader", "hls_dash_stream_sniffer"],
    sample_values=[{"label": "example.com Baseline", "values": {"url": "https://example.com"}}],
    steps=[{"id": "u", "title": "Direct Media or Page URL", "subtitle": "Enforces SSRF guard before probing origin headers.", "controls": [{"name": "url", "label": "Public URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}]}],
)
def run_safe_public_media_verifier(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    diag = fetch_public_url(str(params.get("url") or "https://example.com"))
    _ensure_not_drm(diag.body_text)
    lower_h = {k.lower(): v for k, v in diag.headers.items()}
    ctype = lower_h.get("content-type", "Unknown")
    clen = lower_h.get("content-length", "Chunked / Unspecified")
    aranges = lower_h.get("accept-ranges", "none")
    md = f"# Media Header Probe ({diag.final_url})\n\n- **HTTP Status:** {diag.status_code}\n- **Content-Type:** `{ctype}`\n- **Content-Length:** `{clen}`\n- **Byte-Range Seek (`Accept-Ranges`):** `{aranges}`\n- **DRM Guard:** Clear"
    return _md_result(ctx, "media-headers.md", md, f"Probed {diag.final_url}: {ctype} (Accept-Ranges: {aranges}).", [{"label": "HTTP", "value": str(diag.status_code)}, {"label": "Seekable", "value": "Yes" if aranges == "bytes" else "No"}])
