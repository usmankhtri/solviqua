"""
Category 26: Creator Media & Entertainment (tools/creator_entertainment.py).
20 registered plugin tools powering Creator Media & Entertainment.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="ig_panorama_grid_splitter",
    name="Instagram Seamless Panorama Crop Planner",
    short_pitch="Compute exact pixel slice coordinates and render an SVG multi-slide preview for seamless 2–5 slide.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["instagram", "panorama", "carousel", "crop", "splitter", "creator"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Plan Slices",
    companion_ids=["youtube_thumbnail_safezone_svg", "aspect_ratio_crop_studio"],
    steps=[{"id": "main", "title": "Source Image Dimensions & Slides", "subtitle": "Outputs exact pixel offsets (`x`, `width`, `height`) and FFmpeg crop commands.", "controls": [{"name": "slides", "label": "Number of Slides", "kind": "slider", "default": 3, "min_value": 2, "max_value": 6, "step": 1}, {"name": "aspect", "label": "Slide Aspect Ratio", "kind": "chip_select", "default": "4:5", "options": [{"value": "4:5", "label": "4:5 Portrait (1080×1350)"}, {"value": "1:1", "label": "1:1 Square (1080×1080)"}]}]}],
    fine_tune=[],
)
def run_ig_panorama_grid_splitter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("ig_panorama_grid_splitter", "Instagram Seamless Panorama Crop Planner", "creator_entertainment", ctx, params, files)

@register_tool(
    id="cinematic_film_grade_lab",
    name="Cinematic Film Look & CSS/LUT Filter Lab",
    short_pitch="Preview classic film stocks with SVG visual card + CSS/FFmpeg eq strings.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["film look", "color grading", "lut", "portra", "cinestill", "photo"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Grade",
    companion_ids=["podcast_cover_art_svg", "three_point_lighting_svg"],
    steps=[{"id": "main", "title": "Select Film Stock Emulation", "subtitle": "Exports both CSS `filter` and FFmpeg `eq`/`colorbalance` parameters.", "controls": [{"name": "stock", "label": "Film Emulation", "kind": "chip_select", "default": "portra400", "options": [{"value": "portra400", "label": "Warm Portra 400"}, {"value": "cinestill800t", "label": "CineStill 800T Teal/Amber"}, {"value": "velvia50", "label": "Vivid Velvia 50"}, {"value": "tri_x", "label": "Classic Tri-X 400 B&W"}]}, {"name": "intensity", "label": "Grade Strength (%)", "kind": "slider", "default": 80, "min_value": 20, "max_value": 100, "step": 5, "unit": "%"}]}],
    fine_tune=[],
)
def run_cinematic_film_grade_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cinematic_film_grade_lab", "Cinematic Film Look & CSS/LUT Filter Lab", "creator_entertainment", ctx, params, files)

@register_tool(
    id="podcast_cover_art_svg",
    name="Podcast 3000×3000 Cover Art SVG Studio",
    short_pitch="Design Apple/Spotify-compliant square podcast cover artwork with bold legible typography at tiny thumbnail sizes.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["podcast", "cover art", "spotify", "apple podcasts", "svg", "creator"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build SVG",
    companion_ids=["podcast_episode_shownotes_kit", "audio_lufs_headroom_calc"],
    steps=[{"id": "main", "title": "Show Title, Host & Theme", "subtitle": "Engineered for high legibility even at 55×55px mobile list view.", "controls": [{"name": "show_title", "label": "Podcast Title", "kind": "text_input", "default": "SIGNAL & CRAFT", "required": True}, {"name": "host", "label": "Host Line", "kind": "text_input", "default": "WITH ALEX RIVERA"}, {"name": "accent", "label": "Accent Color", "kind": "color_picker", "default": "#F97316"}]}],
    fine_tune=[],
)
def run_podcast_cover_art_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("podcast_cover_art_svg", "Podcast 3000×3000 Cover Art SVG Studio", "creator_entertainment", ctx, params, files)

@register_tool(
    id="video_bitrate_filesize_calc",
    name="Video Bitrate & Export File Size Calculator",
    short_pitch="Compute exact video + audio file size (MB/GB) across H.264, H.265, and ProRes 422.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["video", "bitrate", "filesize", "prores", "h264", "export"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Size",
    companion_ids=["camera_sdcard_runtime_calc", "stream_bitrate_encoder_calc"],
    steps=[{"id": "main", "title": "Duration & Codec Bitrate", "subtitle": "Separates video stream, PCM/AAC audio, and ~2% container mux overhead.", "controls": [{"name": "minutes", "label": "Video Duration (Minutes)", "kind": "slider", "default": 18, "min_value": 1, "max_value": 240, "step": 1, "unit": "min"}, {"name": "video_mbps", "label": "Video Bitrate (Mbps)", "kind": "slider", "default": 25, "min_value": 2, "max_value": 250, "step": 1, "unit": "Mbps"}, {"name": "audio_kbps", "label": "Audio Bitrate (kbps)", "kind": "chip_select", "default": "320", "options": [{"value": "192", "label": "192 kbps AAC"}, {"value": "320", "label": "320 kbps AAC"}, {"value": "1536", "label": "1536 kbps PCM WAV"}]}]}],
    fine_tune=[],
)
def run_video_bitrate_filesize_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("video_bitrate_filesize_calc", "Video Bitrate & Export File Size Calculator", "creator_entertainment", ctx, params, files)

@register_tool(
    id="music_bpm_delay_reverb_sync",
    name="Music BPM to Millisecond Delay & Reverb Table",
    short_pitch="Convert track BPM into exact millisecond delay times and Hz LFO rates for 1/1 through.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["bpm", "delay", "reverb", "pre-delay", "music production", "daw"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Table",
    companion_ids=["chord_key_transposer_lab", "audio_lufs_headroom_calc"],
    steps=[{"id": "main", "title": "Track Tempo (BPM)", "subtitle": "Essential DAW reference for tight vocal slapback and tempo-synced sidechains.", "controls": [{"name": "bpm", "label": "Tempo (BPM)", "kind": "slider", "default": 124, "min_value": 50, "max_value": 220, "step": 1, "unit": "BPM"}]}],
    fine_tune=[],
)
def run_music_bpm_delay_reverb_sync(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("music_bpm_delay_reverb_sync", "Music BPM to Millisecond Delay & Reverb Table", "creator_entertainment", ctx, params, files)

@register_tool(
    id="chord_key_transposer_lab",
    name="Musical Key & Chord Progression Transposer",
    short_pitch="Transpose any chord progression up or down by semitones and show relative minor/major scale notes.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["chords", "transpose", "music theory", "key", "guitar", "piano"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Transpose Chords",
    companion_ids=["music_bpm_delay_reverb_sync", "guitar_capo_key_mapper"],
    steps=[{"id": "main", "title": "Chord Progression & Semitones", "subtitle": "Handles major, minor, 7th, sus, and slash bass chords cleanly.", "controls": [{"name": "chords", "label": "Chord Progression", "kind": "text_input", "default": "C G Am F C/E Dm7 G7", "required": True}, {"name": "semitones", "label": "Transpose Semitones", "kind": "slider", "default": 2, "min_value": -11, "max_value": 11, "step": 1}]}],
    fine_tune=[],
)
def run_chord_key_transposer_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("chord_key_transposer_lab", "Musical Key & Chord Progression Transposer", "creator_entertainment", ctx, params, files)

@register_tool(
    id="three_point_lighting_svg",
    name="Studio 3-Point Lighting Diagram SVG",
    short_pitch="Render a top-down studio lighting floorplan for interviews and product shoots.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["lighting", "3-point", "studio", "video production", "svg", "photography"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Render Diagram",
    companion_ids=["camera_exposure_triangle_ev", "cinematic_film_grade_lab"],
    steps=[{"id": "main", "title": "Lighting Mood Ratio", "subtitle": "Visualizes key-to-fill contrast ratio (2:1 soft vs 8:1 dramatic).", "controls": [{"name": "mood", "label": "Contrast Style", "kind": "chip_select", "default": "cinematic", "options": [{"value": "bright", "label": "Bright Commercial (2:1)"}, {"value": "cinematic", "label": "Cinematic Interview (4:1)"}, {"value": "noir", "label": "Dramatic Chiaroscuro (8:1)"}]}, {"name": "kelvin", "label": "Key Light Temp (K)", "kind": "slider", "default": 5600, "min_value": 2700, "max_value": 6500, "step": 100, "unit": "K"}]}],
    fine_tune=[],
)
def run_three_point_lighting_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("three_point_lighting_svg", "Studio 3-Point Lighting Diagram SVG", "creator_entertainment", ctx, params, files)

@register_tool(
    id="camera_sdcard_runtime_calc",
    name="Camera SD Card / SSD Recording Capacity Lab",
    short_pitch="Calculate exact remaining recording hours and RAW photo capacity on 64GB–2TB media cards with 93%.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["sd card", "cfexpress", "camera", "storage", "4k", "raw"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Capacity",
    companion_ids=["video_bitrate_filesize_calc", "timelapse_interval_planner"],
    steps=[{"id": "main", "title": "Card Size & Recording Bitrate", "subtitle": "Accounts for decimal-to-binary GB/GiB formatting reality.", "controls": [{"name": "card_gb", "label": "Media Card Size (GB)", "kind": "chip_select", "default": "256", "options": [{"value": "64", "label": "64 GB"}, {"value": "128", "label": "128 GB"}, {"value": "256", "label": "256 GB"}, {"value": "512", "label": "512 GB"}, {"value": "1000", "label": "1 TB"}]}, {"name": "bitrate_mbps", "label": "Camera Bitrate (Mbps)", "kind": "slider", "default": 150, "min_value": 20, "max_value": 800, "step": 10, "unit": "Mbps"}]}],
    fine_tune=[],
)
def run_camera_sdcard_runtime_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("camera_sdcard_runtime_calc", "Camera SD Card / SSD Recording Capacity Lab", "creator_entertainment", ctx, params, files)

@register_tool(
    id="camera_exposure_triangle_ev",
    name="Camera Exposure Triangle & EV Equivalent Lab",
    short_pitch="Compute Exposure Value (EV100) from Aperture (f-stop), Shutter Speed, and ISO, plus equivalent low-light/ND filter pairs.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["exposure", "ev", "aperture", "shutter", "iso", "nd filter", "photography"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute ND",
    companion_ids=["lens_focal_crop_dof_calc", "three_point_lighting_svg"],
    steps=[{"id": "main", "title": "Camera Settings", "subtitle": "Shows exact stops of ND filtration required for 180° cinema shutter rule.", "controls": [{"name": "aperture", "label": "Aperture (f-stop)", "kind": "chip_select", "default": "2.8", "options": [{"value": "1.4", "label": "f/1.4"}, {"value": "2.0", "label": "f/2.0"}, {"value": "2.8", "label": "f/2.8"}, {"value": "4.0", "label": "f/4.0"}, {"value": "8.0", "label": "f/8.0"}]}, {"name": "shutter_denom", "label": "Shutter Speed (1/N sec)", "kind": "chip_select", "default": "125", "options": [{"value": "50", "label": "1/50s"}, {"value": "125", "label": "1/125s"}, {"value": "250", "label": "1/250s"}, {"value": "500", "label": "1/500s"}, {"value": "1000", "label": "1/1000s"}]}, {"name": "iso", "label": "ISO Sensitivity", "kind": "chip_select", "default": "400", "options": [{"value": "100", "label": "ISO 100"}, {"value": "400", "label": "ISO 400"}, {"value": "800", "label": "ISO 800"}, {"value": "1600", "label": "ISO 1600"}, {"value": "3200", "label": "ISO 3200"}]}]}],
    fine_tune=[],
)
def run_camera_exposure_triangle_ev(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("camera_exposure_triangle_ev", "Camera Exposure Triangle & EV Equivalent Lab", "creator_entertainment", ctx, params, files)

@register_tool(
    id="youtube_thumbnail_safezone_svg",
    name="YouTube & Shorts Safe-Zone Overlay SVG",
    short_pitch="Render a 16:9 YouTube or 9:16 Shorts/Reels UI safe-zone template highlighting timestamp badges, action buttons.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["youtube", "shorts", "reels", "thumbnail", "safe zone", "svg"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Render SVG",
    companion_ids=["ig_panorama_grid_splitter", "aspect_ratio_crop_studio"],
    steps=[{"id": "main", "title": "Platform Overlay Format", "subtitle": "Prevents UI overlays from covering critical text or faces.", "controls": [{"name": "format", "label": "Canvas Format", "kind": "chip_select", "default": "youtube_16_9", "options": [{"value": "youtube_16_9", "label": "YouTube 16:9 Thumbnail"}, {"value": "shorts_9_16", "label": "Shorts / Reels 9:16 Vertical"}]}]}],
    fine_tune=[],
)
def run_youtube_thumbnail_safezone_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("youtube_thumbnail_safezone_svg", "YouTube & Shorts Safe-Zone Overlay SVG", "creator_entertainment", ctx, params, files)

@register_tool(
    id="timelapse_interval_planner",
    name="Timelapse Interval & Shot Count Calculator",
    short_pitch="Calculate shooting interval, total shutter actuations, and storage needed for a smooth 24/30/60fps timelapse clip.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["timelapse", "intervalometer", "photography", "fps", "shutter"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Plan Shoot",
    companion_ids=["camera_sdcard_runtime_calc", "camera_exposure_triangle_ev"],
    steps=[{"id": "main", "title": "Event & Output Clip Length", "subtitle": "Recommends motion-blur shutter speed and exact interval seconds.", "controls": [{"name": "event_mins", "label": "Real Event Duration (min)", "kind": "slider", "default": 60, "min_value": 5, "max_value": 720, "step": 5, "unit": "min"}, {"name": "clip_secs", "label": "Final Clip Length (sec)", "kind": "slider", "default": 15, "min_value": 3, "max_value": 120, "step": 1, "unit": "s"}, {"name": "fps", "label": "Playback FPS", "kind": "chip_select", "default": "30", "options": [{"value": "24", "label": "24 fps"}, {"value": "30", "label": "30 fps"}, {"value": "60", "label": "60 fps"}]}]}],
    fine_tune=[],
)
def run_timelapse_interval_planner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("timelapse_interval_planner", "Timelapse Interval & Shot Count Calculator", "creator_entertainment", ctx, params, files)

@register_tool(
    id="lens_focal_crop_dof_calc",
    name="Lens Crop-Factor & Hyperfocal Distance Lab",
    short_pitch="Compute 35mm full-frame equivalent focal length, aperture depth-of-field equivalent, and hyperfocal focus distance.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["lens", "focal length", "crop factor", "apsc", "mft", "hyperfocal"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Lens",
    companion_ids=["camera_exposure_triangle_ev", "print_dpi_megapixel_calc"],
    steps=[{"id": "main", "title": "Sensor & Lens Specs", "subtitle": "Supports Full Frame (1.0×), APS-C (1.5×/1.6×), and Micro Four Thirds (2.0×).", "controls": [{"name": "focal_mm", "label": "Lens Focal Length (mm)", "kind": "slider", "default": 35, "min_value": 10, "max_value": 400, "step": 1, "unit": "mm"}, {"name": "crop", "label": "Sensor Crop Factor", "kind": "chip_select", "default": "1.5", "options": [{"value": "1.0", "label": "Full Frame (1.0×)"}, {"value": "1.5", "label": "APS-C Sony/Nikon/Fuji (1.5×)"}, {"value": "1.6", "label": "APS-C Canon (1.6×)"}, {"value": "2.0", "label": "Micro Four Thirds (2.0×)"}]}, {"name": "fstop", "label": "Aperture (f-stop)", "kind": "text_input", "default": "1.8"}]}],
    fine_tune=[],
)
def run_lens_focal_crop_dof_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("lens_focal_crop_dof_calc", "Lens Crop-Factor & Hyperfocal Distance Lab", "creator_entertainment", ctx, params, files)

@register_tool(
    id="audio_lufs_headroom_calc",
    name="Loudness Target (LUFS) & True-Peak Reference",
    short_pitch="Calculate required gain change in dB to hit Spotify, Apple, YouTube, or Broadcast.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["lufs", "loudness", "mastering", "spotify", "podcast", "audio"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Delta",
    companion_ids=["podcast_cover_art_svg", "music_bpm_delay_reverb_sync"],
    steps=[{"id": "main", "title": "Measured Integrated Loudness", "subtitle": "Prevents streaming platform limiter pumping by keeping -1.0 dBTP headroom.", "controls": [{"name": "measured_lufs", "label": "Measured Track LUFS", "kind": "text_input", "default": "-18.5", "required": True}, {"name": "target_platform", "label": "Destination Platform", "kind": "chip_select", "default": "spotify", "options": [{"value": "spotify", "label": "Spotify / YouTube (-14 LUFS)"}, {"value": "podcast", "label": "Apple Podcasts (-16 LUFS)"}, {"value": "broadcast", "label": "EBU R128 Broadcast (-23 LUFS)"}]}]}],
    fine_tune=[],
)
def run_audio_lufs_headroom_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("audio_lufs_headroom_calc", "Loudness Target (LUFS) & True-Peak Reference", "creator_entertainment", ctx, params, files)

@register_tool(
    id="aspect_ratio_crop_studio",
    name="Resolution & Aspect Ratio Scaler Lab",
    short_pitch="Compute exact pixel dimensions, simplified GCD aspect ratio, and letterbox/pillarbox crop bars for any target screen.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["aspect ratio", "resolution", "4k", "crop", "dimensions", "video"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Ratio",
    companion_ids=["ig_panorama_grid_splitter", "youtube_thumbnail_safezone_svg"],
    steps=[{"id": "main", "title": "Source Width × Height", "subtitle": "Outputs simplified ratio plus exact 16:9, 4:5, and 9:16 crop boxes.", "controls": [{"name": "width", "label": "Width (px)", "kind": "slider", "default": 3840, "min_value": 320, "max_value": 7680, "step": 16}, {"name": "height", "label": "Height (px)", "kind": "slider", "default": 2160, "min_value": 240, "max_value": 4320, "step": 16}]}],
    fine_tune=[],
)
def run_aspect_ratio_crop_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("aspect_ratio_crop_studio", "Resolution & Aspect Ratio Scaler Lab", "creator_entertainment", ctx, params, files)

@register_tool(
    id="print_dpi_megapixel_calc",
    name="Fine-Art Print Size & DPI Megapixel Lab",
    short_pitch="Calculate maximum gallery-sharp (300 DPI) and poster-viewing (150 DPI) print inches/cm from camera pixel dimensions.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["dpi", "ppi", "print", "megapixels", "photo", "poster"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Size",
    companion_ids=["lens_focal_crop_dof_calc", "aspect_ratio_crop_studio"],
    steps=[{"id": "main", "title": "Image Pixel Dimensions", "subtitle": "Shows megapixels plus crisp print limits at 300, 200, and 150 DPI.", "controls": [{"name": "px_w", "label": "Photo Width (px)", "kind": "slider", "default": 6000, "min_value": 1000, "max_value": 12000, "step": 100}, {"name": "px_h", "label": "Photo Height (px)", "kind": "slider", "default": 4000, "min_value": 1000, "max_value": 9000, "step": 100}]}],
    fine_tune=[],
)
def run_print_dpi_megapixel_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("print_dpi_megapixel_calc", "Fine-Art Print Size & DPI Megapixel Lab", "creator_entertainment", ctx, params, files)

@register_tool(
    id="guitar_capo_key_mapper",
    name="Guitar Capo & Easy Chord Shape Mapper",
    short_pitch="Find the easiest open-chord shapes and exact capo fret position for any song key.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["guitar", "capo", "chords", "key", "acoustic", "music"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Find Positions",
    companion_ids=["chord_key_transposer_lab", "music_bpm_delay_reverb_sync"],
    steps=[{"id": "main", "title": "Target Song Key", "subtitle": "Lists all practical capo frets (1–7) mapped to open chord families.", "controls": [{"name": "target_key", "label": "Concert Key", "kind": "chip_select", "default": "Bb", "options": [{"value": "Bb", "label": "Bb Major"}, {"value": "Eb", "label": "Eb Major"}, {"value": "F", "label": "F Major"}, {"value": "Ab", "label": "Ab Major"}, {"value": "B", "label": "B Major"}, {"value": "F#", "label": "F# Major"}]}]}],
    fine_tune=[],
)
def run_guitar_capo_key_mapper(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("guitar_capo_key_mapper", "Guitar Capo & Easy Chord Shape Mapper", "creator_entertainment", ctx, params, files)

@register_tool(
    id="video_script_teleprompter_pacer",
    name="Teleprompter Script WPM & Runtime Pacer",
    short_pitch="Calculate exact speaking runtime, pause markers, and shot-by-shot pacing from any YouTube or documentary script.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["teleprompter", "script", "wpm", "runtime", "youtube", "video"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Pace Script",
    companion_ids=["podcast_episode_shownotes_kit", "storyboard_shotlist_generator"],
    steps=[{"id": "main", "title": "Script & Delivery Pace", "subtitle": "Flags dense paragraphs exceeding 20 seconds without a visual cut.", "controls": [{"name": "script", "label": "Voiceover / Teleprompter Script", "kind": "prompt_box", "default": "Welcome back to the studio. Today we are breaking down why lighting contrast matters more than camera resolution.\n\nNotice how moving the key light forty-five degrees immediately adds depth to the frame without spending a dollar on new glass."}, {"name": "wpm", "label": "Speaking Pace (WPM)", "kind": "slider", "default": 145, "min_value": 90, "max_value": 210, "step": 5, "unit": "WPM"}]}],
    fine_tune=[],
)
def run_video_script_teleprompter_pacer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("video_script_teleprompter_pacer", "Teleprompter Script WPM & Runtime Pacer", "creator_entertainment", ctx, params, files)

@register_tool(
    id="storyboard_shotlist_generator",
    name="Production Shot List & B-Roll Matrix",
    short_pitch="Generate a shoot-day shot list table grouping A-Roll, B-Roll cutaways, lens choices, and audio notes cleanly.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["shot list", "storyboard", "b-roll", "film", "production", "video"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build List",
    companion_ids=["three_point_lighting_svg", "video_script_teleprompter_pacer"],
    steps=[{"id": "main", "title": "Project Title & Scene Count", "subtitle": "Formats an on-set printable Markdown + CSV production schedule.", "controls": [{"name": "project", "label": "Production Title", "kind": "text_input", "default": "Brand Launch Documentary", "required": True}, {"name": "scenes", "label": "Key Scenes (comma-separated)", "kind": "text_input", "default": "Founder Intro, Workshop B-Roll, Product Macro, Customer Story, Closing CTA"}]}],
    fine_tune=[],
)
def run_storyboard_shotlist_generator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("storyboard_shotlist_generator", "Production Shot List & B-Roll Matrix", "creator_entertainment", ctx, params, files)

@register_tool(
    id="podcast_episode_shownotes_kit",
    name="Podcast Episode Show Notes & RSS Copy Kit",
    short_pitch="Generate structured episode show notes, guest bio block, chapter list, and sponsor read template.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["podcast", "show notes", "rss", "chapters", "creator"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Notes",
    companion_ids=["podcast_cover_art_svg", "audio_lufs_headroom_calc"],
    steps=[{"id": "main", "title": "Episode Details", "subtitle": "Produces clean HTML + Markdown ready for Transistor, Buzzsprout, or Spotify.", "controls": [{"name": "episode_title", "label": "Episode Title", "kind": "text_input", "default": "EP 42 — Designing Tools That Respect Attention", "required": True}, {"name": "guest", "label": "Guest Name & Role", "kind": "text_input", "default": "Jordan Lee, Principal Product Designer"}]}],
    fine_tune=[],
)
def run_podcast_episode_shownotes_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("podcast_episode_shownotes_kit", "Podcast Episode Show Notes & RSS Copy Kit", "creator_entertainment", ctx, params, files)

@register_tool(
    id="sponsor_media_kit_rate_calc",
    name="Creator Sponsorship CPM & Media Kit Calc",
    short_pitch="Estimate fair brand integration pricing for YouTube, Podcast, and Newsletter placements using tiered CPM benchmarks.",
    category="creator_entertainment",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["sponsorship", "cpm", "creator", "media kit", "youtube", "rates"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Rates",
    companion_ids=["podcast_episode_shownotes_kit", "video_script_teleprompter_pacer"],
    steps=[{"id": "main", "title": "Average Views & Niche CPM", "subtitle": "Calculates dedicated, mid-roll, and 3-pack bundle discounts.", "controls": [{"name": "avg_views", "label": "30-Day Avg Views / Downloads", "kind": "slider", "default": 45000, "min_value": 1000, "max_value": 1000000, "step": 1000}, {"name": "cpm", "label": "Niche CPM ($ per 1k views)", "kind": "slider", "default": 28, "min_value": 8, "max_value": 120, "step": 2, "unit": "$"}]}],
    fine_tune=[],
)
def run_sponsor_media_kit_rate_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("sponsor_media_kit_rate_calc", "Creator Sponsorship CPM & Media Kit Calc", "creator_entertainment", ctx, params, files)
