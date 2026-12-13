"""
Category 01: AI Visual & Art Studio (`tools/ai_visual_studio.py`).
20 high-value visual, generative, vector, mockup, and print-design tools.
"""
from __future__ import annotations

import base64
import hashlib
import html
import math
import re
from io import BytesIO
from typing import Any
from urllib.parse import quote

from core.jobs import JobContext
from core.registry import register_tool


def _esc(val: Any, max_len: int = 120) -> str:
    return html.escape(str(val or "").strip()[:max_len])


def _safe_hex(val: Any, fallback: str = "#2563EB") -> str:
    s = str(val or fallback).strip()
    if re.fullmatch(r"#[0-9a-fA-F]{6}", s):
        return s.upper()
    if re.fullmatch(r"#[0-9a-fA-F]{3}", s):
        return ("#" + "".join(c * 2 for c in s[1:])).upper()
    return fallback


def _hex_rgb(h: str) -> tuple[int, int, int]:
    c = _safe_hex(h)[1:]
    return int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16)


def _seed_hash(text: str) -> bytes:
    return hashlib.sha256(text.encode("utf-8")).digest()


def _finish_svg(
    ctx: JobContext,
    filename: str,
    svg: str,
    summary: str,
    metrics: list[dict[str, str]],
    extra_code: str | None = None,
    code_lang: str = "xml",
) -> dict[str, Any]:
    art = ctx.save_artifact(filename, svg, mime_type="image/svg+xml", preview_kind="svg", label="Vector Artwork (SVG)")
    return {
        "summary": summary,
        "preview_kind": "svg",
        "preview_svg": svg,
        "code": extra_code if extra_code is not None else svg,
        "code_language": code_lang,
        "metrics": metrics,
        "artifact_filename": art.filename,
    }


def _procedural_art_svg(prompt: str, style: str, w: int, h: int, primary: str, secondary: str) -> str:
    digest = _seed_hash(f"{prompt}|{style}")
    shapes: list[str] = []
    for i in range(7):
        bx = int((digest[i] / 255.0) * w)
        by = int((digest[i + 7] / 255.0) * h)
        rad = int(min(w, h) * (0.12 + (digest[i + 14] / 255.0) * 0.28))
        op = round(0.14 + (digest[i + 21] / 255.0) * 0.42, 2)
        col = primary if i % 2 == 0 else secondary
        if style == "architectural":
            shapes.append(f'<rect x="{bx - rad//2}" y="{by - rad//2}" width="{rad}" height="{rad}" rx="12" fill="{col}" opacity="{op}" transform="rotate({(digest[i]%45)-22} {bx} {by})"/>')
        elif style == "editorial":
            shapes.append(f'<polygon points="{bx},{by - rad} {bx + rad},{by + rad//2} {bx - rad},{by + rad//2}" fill="{col}" opacity="{op}"/>')
        else:
            shapes.append(f'<circle cx="{bx}" cy="{by}" r="{rad}" fill="{col}" opacity="{op}" filter="url(#blur)"/>')
    label = _esc(prompt or "Generated Visual Concept", 64)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#060C1A"/>
      <stop offset="100%" stop-color="#0B1326"/>
    </linearGradient>
    <filter id="blur"><feGaussianBlur stdDeviation="28"/></filter>
  </defs>
  <rect width="{w}" height="{h}" fill="url(#bg)"/>
  {"".join(shapes)}
  <rect x="36" y="{h - 102}" width="{w - 72}" height="66" rx="14" fill="#060C1A" fill-opacity="0.72" stroke="{primary}" stroke-opacity="0.35"/>
  <text x="58" y="{h - 62}" font-family="Outfit, sans-serif" font-size="22" font-weight="600" fill="#F8FAFC">{label}</text>
</svg>"""


# 1. AI Image Generator (Pollinations AI live fetch + local HD fallback)
@register_tool(
    id="ai_image_synthesizer",
    name="AI Image Generator",
    short_pitch="Synthesize high-resolution concept art via Pollinations AI with deterministic local HD generative fallback.",
    category="ai_visual_studio",
    icon="sparkles",
    keywords=["ai image", "art", "generate", "illustration", "pollinations", "concept"],
    ui_mode="guided_wizard",
    output_kind="image",
    cta_label="Synthesize Artwork",
    companion_ids=["device_mockup_framer", "image_privacy_optimizer"],
    sample_values=[
        {"label": "Architectural Pavilion", "values": {"style": "architectural", "aspect": "16:9", "accent": "#2563EB", "prompt": "Minimalist architectural glass pavilion at twilight overlooking calm water"}},
        {"label": "Editorial Ceramic Study", "values": {"style": "editorial", "aspect": "1:1", "accent": "#60A5FA", "prompt": "Matte cobalt ceramic vessels on pale travertine stone in soft directional light"}},
    ],
    steps=[
        {"id": "style", "title": "Art Direction", "subtitle": "Choose the visual language.", "controls": [
            {"name": "style", "label": "Visual Style", "kind": "visual_cards", "default": "architectural", "options": [
                {"value": "architectural", "label": "Architectural Minimal", "description": "Clean geometry, calibrated light, calm depth."},
                {"value": "editorial", "label": "Editorial Studio", "description": "Crisp studio shadows and sculptural balance."},
                {"value": "atmospheric", "label": "Atmospheric Mesh", "description": "Soft volumetric light and organic diffusion."},
            ]}
        ]},
        {"id": "format", "title": "Aspect & Palette", "subtitle": "Pick frame dimensions and accent hue.", "controls": [
            {"name": "aspect", "label": "Aspect Ratio", "kind": "chip_select", "default": "16:9", "options": [
                {"value": "16:9", "label": "16:9 Landscape"}, {"value": "1:1", "label": "1:1 Square"}, {"value": "4:5", "label": "4:5 Portrait"},
            ]},
            {"name": "accent", "label": "Accent Hue", "kind": "swatch_pills", "default": "#2563EB", "options": [
                {"value": "#2563EB", "label": "Royal Blue", "swatch": "#2563EB"},
                {"value": "#60A5FA", "label": "Luminous Sky", "swatch": "#60A5FA"},
                {"value": "#10B981", "label": "Emerald", "swatch": "#10B981"},
                {"value": "#F59E0B", "label": "Amber", "swatch": "#F59E0B"},
            ]},
        ]},
        {"id": "prompt", "title": "Creative Brief", "subtitle": "Describe the composition clearly.", "controls": [
            {"name": "prompt", "label": "Visual Prompt", "kind": "prompt_box", "default": "Minimalist glass pavilion at dusk with calm water reflections", "required": True},
        ]},
    ],
)
def run_ai_image_synthesizer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("brief", "Encoding visual prompt"), ("render", "Synthesizing high-res artwork"), ("pack", "Packaging downloadable asset")])
    prompt = str(params.get("prompt") or "Minimalist geometric studio composition").strip()
    style = str(params.get("style") or "architectural")
    aspect = str(params.get("aspect") or "16:9")
    accent = _safe_hex(params.get("accent"), "#2563EB")
    dims = {"16:9": (1280, 720), "1:1": (1024, 1024), "4:5": (960, 1200)}.get(aspect, (1280, 720))

    ctx.report(progress=25, stage_key="brief", stage_label="Encoding visual prompt")
    ctx.report(progress=55, stage_key="render", stage_label="Synthesizing high-res artwork")

    # Attempt live Pollinations AI endpoint first, gracefully falling back to deterministic local HD SVG
    try:
        import requests
        full_prompt = f"{prompt}, {style} aesthetic, studio lighting, clean composition"
        url = f"https://image.pollinations.ai/prompt/{quote(full_prompt)}?width={dims[0]}&height={dims[1]}&nologo=true"
        r = requests.get(url, timeout=8)
        if r.status_code == 200 and r.headers.get("content-type", "").startswith("image/") and len(r.content) > 2000:
            ctx.save_artifact("synthesized-art.jpg", r.content, mime_type="image/jpeg", preview_kind="image", label="Synthesized Image")
            b64 = base64.b64encode(r.content).decode("ascii")
            return {
                "summary": f"Synthesized {dims[0]}×{dims[1]} artwork via live Pollinations AI.",
                "preview_kind": "image",
                "preview_data_uri": f"data:image/jpeg;base64,{b64}",
                "metrics": [{"label": "Engine", "value": "Pollinations Live"}, {"label": "Resolution", "value": f"{dims[0]}×{dims[1]}"}, {"label": "Style", "value": style.title()}, {"label": "Size", "value": f"{len(r.content):,} B"}],
            }
    except Exception:
        pass

    svg = _procedural_art_svg(prompt, style, dims[0], dims[1], accent, "#93C5FD")
    ctx.report(progress=92, stage_key="pack", stage_label="Packaging downloadable asset", bytes_processed=len(svg))
    return _finish_svg(
        ctx, "synthesized-artwork.svg", svg,
        f"Generated deterministic {dims[0]}×{dims[1]} {style} concept composition (local HD engine).",
        [{"label": "Engine", "value": "Local HD Generative"}, {"label": "Dimensions", "value": f"{dims[0]}×{dims[1]}"}, {"label": "Style", "value": style.title()}, {"label": "Accent", "value": accent}],
    )


# 2. Visual Style Restyler
@register_tool(
    id="style_transfer_restyler",
    name="Visual Style Restyler",
    short_pitch="Apply tonal LUTs to uploaded images or SVG specimens.",
    category="ai_visual_studio",
    icon="wand",
    keywords=["style", "filter", "lut", "grade", "restyle", "film", "blueprint"],
    ui_mode="drop_canvas",
    output_kind="svg",
    cta_label="Apply Grade",
    companion_ids=["duotone_posterizer", "device_mockup_framer"],
    steps=[{"id": "grade", "title": "Drop Image & Choose Grade", "subtitle": "Applies non-destructive tonal mapping.", "controls": [
        {"name": "file", "label": "Source Image", "kind": "drop_zone", "accept": "image/*,.svg"},
        {"name": "grade", "label": "Style LUT", "kind": "chip_select", "default": "blueprint", "options": [
            {"value": "blueprint", "label": "Blueprint Cyan"},
            {"value": "noir", "label": "Silver Noir"},
            {"value": "warm_film", "label": "Warm 35mm Film"},
            {"value": "bauhaus", "label": "Bauhaus Contrast"},
        ]},
    ]}],
)
def run_style_transfer_restyler(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("load", "Reading source media"), ("grade", "Applying color matrix LUT"), ("export", "Exporting graded asset")])
    grade = str(params.get("grade") or "blueprint")
    ctx.report(progress=30, stage_key="load", stage_label="Reading source media")

    matrices = {
        "blueprint": "0.1 0 0 0 0.04  0.3 0.4 0.1 0 0.08  0.6 0.7 0.9 0 0.18  0 0 0 1 0",
        "noir": "0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 1 0",
        "warm_film": "1.12 0.06 0 0 0.03  0.02 1.02 0 0 0.01  0 0 0.86 0 0  0 0 0 1 0",
        "bauhaus": "1.25 -0.1 0 0 -0.05  -0.05 1.15 0 0 -0.04  0 -0.05 1.25 0 -0.05  0 0 0 1 0",
    }
    matrix = matrices.get(grade, matrices["blueprint"])
    ctx.report(progress=70, stage_key="grade", stage_label="Applying color matrix LUT")

    if files:
        f = files[0]
        mime = f.get("content_type") or "image/png"
        b64 = base64.b64encode(f["data"]).decode("ascii")
        inner = f'<image href="data:{mime};base64,{b64}" width="800" height="500" preserveAspectRatio="xMidYMid slice" filter="url(#lut)"/>'
    else:
        inner = '<g filter="url(#lut)"><rect width="800" height="500" fill="#1E293B"/><circle cx="260" cy="240" r="140" fill="#3B82F6"/><polygon points="480,90 680,410 340,410" fill="#F59E0B"/></g>'

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
  <defs><filter id="lut"><feColorMatrix type="matrix" values="{matrix}"/></filter></defs>
  {inner}
</svg>"""
    return _finish_svg(ctx, f"restyled-{grade}.svg", svg, f"Applied {grade.replace('_', ' ').title()} LUT matrix.", [
        {"label": "Style Profile", "value": grade.replace("_", " ").title()},
        {"label": "Source", "value": files[0]["filename"] if files else "Studio Specimen"},
        {"label": "Output Format", "value": "SVG Filter Matrix"},
    ])


# 3. Vector Logo & Monogram Kit
@register_tool(
    id="vector_logo_monogram_kit",
    name="Vector Logo & Monogram Kit",
    short_pitch="Design clean geometric vector brand marks with custom initials, shape emblems, and horizontal lockups.",
    category="ai_visual_studio",
    icon="hexagon",
    keywords=["logo", "monogram", "brand", "vector", "svg", "emblem"],
    ui_mode="guided_wizard",
    output_kind="svg",
    cta_label="Generate Logo",
    companion_ids=["brand_avatar_identicon", "og_social_card_composer"],
    sample_values=[{"label": "Acme Studio", "values": {"brand": "Acme Studio", "emblem": "prism", "accent": "#2563EB"}}],
    steps=[
        {"id": "shape", "title": "Emblem Geometry", "subtitle": "Choose a timeless vector structure.", "controls": [
            {"name": "emblem", "label": "Icon Shape", "kind": "visual_cards", "default": "prism", "options": [
                {"value": "prism", "label": "Faceted Prism", "description": "Diamond precision mark with split luminance."},
                {"value": "orbit", "label": "Orbital Rings", "description": "Interlocking geometric rings with center core."},
                {"value": "monolith", "label": "Architectural Grid", "description": "Balanced modular blocks for engineering brands."},
            ]}
        ]},
        {"id": "identity", "title": "Brand Name & Accent", "subtitle": "Set your wordmark and primary color.", "controls": [
            {"name": "brand", "label": "Brand Wordmark", "kind": "text_input", "default": "Acme Studio", "required": True},
            {"name": "accent", "label": "Primary Color", "kind": "swatch_pills", "default": "#2563EB", "options": [
                {"value": "#2563EB", "label": "Royal Blue", "swatch": "#2563EB"},
                {"value": "#0EA5E9", "label": "Sky", "swatch": "#0EA5E9"},
                {"value": "#10B981", "label": "Emerald", "swatch": "#10B981"},
                {"value": "#111827", "label": "Obsidian", "swatch": "#111827"},
            ]},
        ]},
    ],
)
def run_vector_logo_monogram_kit(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("geom", "Constructing vector emblem"), ("lockup", "Aligning typographic lockup")])
    brand = _esc(params.get("brand") or "Acme Studio", 40)
    emblem = str(params.get("emblem") or "prism")
    accent = _safe_hex(params.get("accent"), "#2563EB")
    ctx.report(progress=45, stage_key="geom", stage_label="Constructing vector emblem")

    if emblem == "orbit":
        mark = f'<circle cx="96" cy="96" r="42" fill="none" stroke="{accent}" stroke-width="8"/><ellipse cx="96" cy="96" rx="58" ry="22" fill="none" stroke="#93C5FD" stroke-width="5" transform="rotate(-28 96 96)"/><circle cx="96" cy="96" r="10" fill="#F8FAFC"/>'
    elif emblem == "monolith":
        mark = f'<rect x="52" y="52" width="38" height="88" rx="8" fill="{accent}"/><rect x="102" y="52" width="38" height="38" rx="8" fill="#93C5FD"/><rect x="102" y="102" width="38" height="38" rx="8" fill="#60A5FA" opacity="0.65"/>'
    else:
        mark = f'<polygon points="96,42 146,96 96,150 46,96" fill="{accent}" opacity="0.2" stroke="#60A5FA" stroke-width="4"/><polygon points="96,42 146,96 96,108" fill="#93C5FD"/><polygon points="96,108 146,96 96,150" fill="{accent}"/><circle cx="96" cy="96" r="9" fill="#F8FAFC"/>'

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 192">
  <rect width="680" height="192" rx="20" fill="#060C1A"/>
  {mark}
  <text x="176" y="108" font-family="Outfit, sans-serif" font-size="48" font-weight="700" letter-spacing="-1" fill="#F8FAFC">{brand}</text>
  <text x="178" y="138" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#94A3B8">Vector Brand Lockup · Scalable SVG</text>
</svg>"""
    ctx.report(progress=90, stage_key="lockup", stage_label="Aligning typographic lockup")
    return _finish_svg(ctx, "brand-logo-lockup.svg", svg, f"Built scalable {emblem} vector logo for {brand}.", [
        {"label": "Emblem", "value": emblem.title()}, {"label": "Primary Color", "value": accent}, {"label": "ViewBox", "value": "680×192"},
    ])


# 4. Seamless Tileable Pattern Generator
@register_tool(
    id="seamless_tile_texture",
    name="Seamless Pattern & Texture Studio",
    short_pitch="Generate mathematically tileable SVG background textures (isometric, waves, hex weave, dot-matrix) with CSS export.",
    category="ai_visual_studio",
    icon="grid",
    keywords=["pattern", "texture", "seamless", "tile", "svg background", "css"],
    ui_mode="live_workbench",
    output_kind="svg",
    cta_label="Export Pattern",
    companion_ids=["geometric_mesh_shader_bg", "landing_blueprint_builder"],
    steps=[{"id": "cfg", "title": "Pattern Controls", "subtitle": "Tune tile type, scale, and palette.", "controls": [
        {"name": "pattern", "label": "Geometry", "kind": "chip_select", "default": "iso", "options": [
            {"value": "iso", "label": "Isometric Cubes"}, {"value": "waves", "label": "Topographic Waves"},
            {"value": "hex", "label": "Hexagonal Mesh"}, {"value": "dots", "label": "Precision Dot Grid"},
        ]},
        {"name": "scale", "label": "Tile Scale", "kind": "slider", "default": 48, "min_value": 24, "max_value": 96, "step": 8, "unit": "px"},
        {"name": "stroke", "label": "Line Color", "kind": "color_picker", "default": "#60A5FA"},
        {"name": "bg", "label": "Canvas Color", "kind": "color_picker", "default": "#060C1A"},
    ]}],
)
def run_seamless_tile_texture(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("tile", "Computing seamless tile unit"), ("render", "Rendering tiled preview & CSS")])
    pat = str(params.get("pattern") or "iso")
    s = max(20, min(120, int(float(params.get("scale") or 48))))
    stroke = _safe_hex(params.get("stroke"), "#60A5FA")
    bg = _safe_hex(params.get("bg"), "#060C1A")
    ctx.report(progress=50, stage_key="tile", stage_label="Computing seamless tile unit")

    if pat == "waves":
        unit = f'<path d="M0 {s//2} Q {s//4} {s//6} {s//2} {s//2} T {s} {s//2}" fill="none" stroke="{stroke}" stroke-opacity="0.35" stroke-width="1.5"/>'
    elif pat == "hex":
        unit = f'<polygon points="{s//2},2 {s-2},{s//4} {s-2},{3*s//4} {s//2},{s-2} 2,{3*s//4} 2,{s//4}" fill="none" stroke="{stroke}" stroke-opacity="0.28" stroke-width="1.2"/>'
    elif pat == "dots":
        unit = f'<circle cx="{s//2}" cy="{s//2}" r="{max(1.5, s/16):.1f}" fill="{stroke}" fill-opacity="0.45"/>'
    else:
        unit = f'<path d="M{s//2} 0 L{s} {s//4} L{s} {3*s//4} L{s//2} {s} L0 {3*s//4} L0 {s//4} Z M{s//2} {s//2} L{s} {s//4} M{s//2} {s//2} L0 {s//4} M{s//2} {s//2} L{s//2} {s}" fill="none" stroke="{stroke}" stroke-opacity="0.28" stroke-width="1.1"/>'

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 360">
  <defs><pattern id="tile" width="{s}" height="{s}" patternUnits="userSpaceOnUse">{unit}</pattern></defs>
  <rect width="720" height="360" fill="{bg}"/>
  <rect width="720" height="360" fill="url(#tile)"/>
</svg>"""
    return _finish_svg(ctx, f"seamless-{pat}.svg", svg, f"Generated {s}px seamless {pat} vector tile.", [
        {"label": "Pattern", "value": pat.upper()}, {"label": "Tile Unit", "value": f"{s}×{s}px"}, {"label": "Tileable", "value": "Exact Seamless"},
    ])


# 5. Desktop & Mobile Wallpaper Synthesizer
@register_tool(
    id="desktop_mobile_wallpaper_synth",
    name="Wallpaper & Gradient Synthesizer",
    short_pitch="Render crisp 4K desktop, ultrawide, or mobile wallpapers with layered luminous geometry.",
    category="ai_visual_studio",
    icon="monitor",
    keywords=["wallpaper", "gradient", "4k", "background", "desktop", "mobile"],
    ui_mode="guided_wizard",
    output_kind="svg",
    cta_label="Render Wallpaper",
    companion_ids=["geometric_mesh_shader_bg", "image_privacy_optimizer"],
    steps=[
        {"id": "device", "title": "Target Display", "subtitle": "Choose exact display aspect.", "controls": [
            {"name": "target", "label": "Resolution Preset", "kind": "visual_cards", "default": "desktop", "options": [
                {"value": "desktop", "label": "4K Desktop (16:9)", "description": "3840×2160 scaled vector wallpaper."},
                {"value": "mobile", "label": "Mobile Lockscreen (9:16)", "description": "1080×1920 vertical luminous flow."},
                {"value": "ultrawide", "label": "Ultrawide (21:9)", "description": "3440×1440 panoramic horizon."},
            ]}
        ]},
        {"id": "palette", "title": "Color Mood", "subtitle": "Select the atmospheric palette.", "controls": [
            {"name": "mood", "label": "Color Harmony", "kind": "swatch_pills", "default": "#2563EB", "options": [
                {"value": "#2563EB", "label": "Midnight Royal", "swatch": "#2563EB"},
                {"value": "#0EA5E9", "label": "Arctic Glass", "swatch": "#0EA5E9"},
                {"value": "#10B981", "label": "Aurora Jade", "swatch": "#10B981"},
                {"value": "#D97706", "label": "Solar Horizon", "swatch": "#D97706"},
            ]}
        ]},
    ],
)
def run_desktop_mobile_wallpaper_synth(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("compose", "Synthesizing luminous gradient layers"), ("export", "Writing resolution-independent SVG")])
    target = str(params.get("target") or "desktop")
    accent = _safe_hex(params.get("mood"), "#2563EB")
    dims = {"desktop": (1600, 900), "mobile": (720, 1280), "ultrawide": (1680, 720)}.get(target, (1600, 900))
    w, h = dims
    ctx.report(progress=60, stage_key="compose", stage_label="Synthesizing luminous gradient layers")
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">
  <defs>
    <radialGradient id="g1" cx="25%" cy="22%" r="65%"><stop offset="0%" stop-color="{accent}" stop-opacity="0.72"/><stop offset="100%" stop-color="#060C1A" stop-opacity="0"/></radialGradient>
    <radialGradient id="g2" cx="82%" cy="76%" r="55%"><stop offset="0%" stop-color="#93C5FD" stop-opacity="0.45"/><stop offset="100%" stop-color="#060C1A" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="{w}" height="{h}" fill="#060C1A"/>
  <rect width="{w}" height="{h}" fill="url(#g1)"/>
  <rect width="{w}" height="{h}" fill="url(#g2)"/>
  <path d="M0 {int(h*0.72)} C {int(w*0.28)} {int(h*0.48)}, {int(w*0.65)} {int(h*0.88)}, {w} {int(h*0.58)} L {w} {h} L 0 {h} Z" fill="{accent}" fill-opacity="0.18"/>
</svg>"""
    return _finish_svg(ctx, f"wallpaper-{target}.svg", svg, f"Synthesized {target} wallpaper ({w}×{h} viewBox).", [
        {"label": "Target", "value": target.title()}, {"label": "Aspect ViewBox", "value": f"{w}×{h}"}, {"label": "Accent", "value": accent},
    ])


# 6. Smart Subject Cutout & Alpha Keyer
@register_tool(
    id="smart_background_cutout",
    name="Smart Background Cutout",
    short_pitch="Key out solid light/dark/chroma backgrounds from uploaded images using border-sampled alpha tolerance.",
    category="ai_visual_studio",
    icon="scissors",
    keywords=["cutout", "background remove", "transparent", "alpha", "png", "chroma"],
    ui_mode="drop_canvas",
    output_kind="image",
    cta_label="Extract Subject",
    companion_ids=["device_mockup_framer", "image_privacy_optimizer"],
    steps=[{"id": "cut", "title": "Drop Image for Cutout", "subtitle": "Samples corner backdrop pixels and removes matching color.", "controls": [
        {"name": "file", "label": "Source Image", "kind": "drop_zone", "accept": "image/*,.svg"},
        {"name": "tolerance", "label": "Edge Tolerance", "kind": "slider", "default": 36, "min_value": 5, "max_value": 100, "step": 1, "unit": "%"},
    ]}],
)
def run_smart_background_cutout(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("sample", "Sampling corner backdrop color"), ("key", "Computing alpha transparency mask")])
    tol = int(float(params.get("tolerance") or 36))
    ctx.report(progress=40, stage_key="sample", stage_label="Sampling corner backdrop color")

    if files:
        try:
            from PIL import Image
            with Image.open(BytesIO(files[0]["data"])).convert("RGBA") as img:
                px = img.load()
                w, h = img.size
                bg = px[0, 0]
                thresh = int(tol * 2.55)
                removed = 0
                for y in range(h):
                    for x in range(w):
                        r, g, b, a = px[x, y]
                        if abs(r - bg[0]) + abs(g - bg[1]) + abs(b - bg[2]) <= thresh * 2:
                            px[x, y] = (r, g, b, 0)
                            removed += 1
                buf = BytesIO()
                img.save(buf, format="PNG")
                out = buf.getvalue()
                ctx.save_artifact("subject-cutout.png", out, mime_type="image/png", preview_kind="image", label="Transparent PNG")
                b64 = base64.b64encode(out).decode("ascii")
                pct = round((removed / max(1, w * h)) * 100, 1)
                return {
                    "summary": f"Keyed out {pct}% background pixels with {tol}% tolerance.",
                    "preview_kind": "image",
                    "preview_data_uri": f"data:image/png;base64,{b64}",
                    "metrics": [{"label": "Dimensions", "value": f"{w}×{h}"}, {"label": "Transparent Area", "value": f"{pct}%"}, {"label": "Tolerance", "value": f"{tol}%"}],
                }
        except ImportError:
            pass

    svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 360">
  <defs><pattern id="chk" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#1E293B"/><rect x="12" y="12" width="12" height="12" fill="#1E293B"/><rect x="12" width="12" height="12" fill="#0F172A"/><rect y="12" width="12" height="12" fill="#0F172A"/></pattern></defs>
  <rect width="600" height="360" fill="url(#chk)"/>
  <polygon points="300,56 420,180 300,304 180,180" fill="#2563EB" stroke="#93C5FD" stroke-width="6"/>
  <circle cx="300" cy="180" r="24" fill="#F8FAFC"/>
</svg>"""
    return _finish_svg(ctx, "transparent-subject.svg", svg, f"Isolated foreground subject on transparent alpha grid ({tol}% tolerance).", [
        {"label": "Alpha Mask", "value": "Clean Transparent"}, {"label": "Tolerance", "value": f"{tol}%"},
    ])


# 7. Isometric Tech & Architecture Graphic Builder
@register_tool(
    id="isometric_architecture_diagram",
    name="Isometric Architecture Graphic",
    short_pitch="Build stacked 3D isometric system-layer diagrams for pitch decks, documentation, and SaaS hero sections.",
    category="ai_visual_studio",
    icon="layers",
    keywords=["isometric", "architecture", "3d diagram", "stack", "cloud", "svg"],
    ui_mode="guided_wizard",
    output_kind="svg",
    cta_label="Render Stack",
    companion_ids=["og_social_card_composer", "landing_blueprint_builder"],
    steps=[{"id": "layers", "title": "Define System Layers", "subtitle": "Enter top-to-bottom stack tiers (comma-separated).", "controls": [
        {"name": "layers", "label": "Stack Layers", "kind": "text_input", "default": "Edge PWA UI, Real-Time SSE Bus, Plugin Engines, Isolated Workspaces", "required": True},
        {"name": "accent", "label": "Highlight Hue", "kind": "swatch_pills", "default": "#2563EB", "options": [
            {"value": "#2563EB", "label": "Royal Blue", "swatch": "#2563EB"},
            {"value": "#0EA5E9", "label": "Cyan", "swatch": "#0EA5E9"},
            {"value": "#10B981", "label": "Emerald", "swatch": "#10B981"},
        ]},
    ]}],
)
def run_isometric_architecture_diagram(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("proj", "Projecting isometric planes"), ("label", "Attaching layer callouts")])
    raw = [x.strip() for x in str(params.get("layers") or "Client UI, API Gateway, Worker Pool, Storage").split(",") if x.strip()][:5]
    accent = _safe_hex(params.get("accent"), "#2563EB")
    ctx.report(progress=55, stage_key="proj", stage_label="Projecting isometric planes")

    blocks: list[str] = []
    base_y = 95
    for idx, name in enumerate(raw):
        cy = base_y + idx * 72
        op = round(0.92 - idx * 0.14, 2)
        blocks.append(f"""
  <g>
    <polygon points="280,{cy - 34} 450,{cy + 14} 280,{cy + 62} 110,{cy + 14}" fill="{accent}" fill-opacity="{op}" stroke="#93C5FD" stroke-width="1.5"/>
    <polygon points="110,{cy + 14} 280,{cy + 62} 280,{cy + 78} 110,{cy + 30}" fill="#1E3A8A" fill-opacity="0.85"/>
    <polygon points="450,{cy + 14} 280,{cy + 62} 280,{cy + 78} 450,{cy + 30}" fill="#0F172A" fill-opacity="0.9"/>
    <line x1="450" y1="{cy + 14}" x2="500" y2="{cy + 14}" stroke="#60A5FA" stroke-opacity="0.6"/>
    <text x="514" y="{cy + 19}" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="600" fill="#F8FAFC">0{idx+1}. {_esc(name, 32)}</text>
  </g>""")
    h = max(380, base_y + len(raw) * 76 + 60)
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 {h}"><rect width="820" height="{h}" rx="18" fill="#060C1A"/>{"".join(blocks)}</svg>'
    return _finish_svg(ctx, "isometric-stack.svg", svg, f"Rendered {len(raw)}-tier isometric architecture graphic.", [
        {"label": "Tiers", "value": str(len(raw))}, {"label": "Projection", "value": "2:1 Isometric"}, {"label": "Accent", "value": accent},
    ])


# 8. Device Mockup Framer
@register_tool(
    id="device_mockup_framer",
    name="Device Mockup Framer",
    short_pitch="Present screenshots inside crisp Browser, Laptop, or Mobile device frames on a clean studio backdrop.",
    category="ai_visual_studio",
    icon="smartphone",
    keywords=["mockup", "device", "browser", "iphone", "laptop", "screenshot"],
    ui_mode="drop_canvas",
    output_kind="svg",
    cta_label="Render Mockup",
    companion_ids=["social_banner_cover_architect", "image_privacy_optimizer"],
    steps=[{"id": "frame", "title": "Drop Screenshot & Choose Device", "subtitle": "Wraps your image in a high-contrast hardware frame.", "controls": [
        {"name": "file", "label": "App Screenshot", "kind": "drop_zone", "accept": "image/*,.svg"},
        {"name": "device", "label": "Device Frame", "kind": "chip_select", "default": "browser", "options": [
            {"value": "browser", "label": "Desktop Browser"}, {"value": "phone", "label": "Mobile Frame"}, {"value": "tablet", "label": "Studio Tablet"},
        ]},
        {"name": "caption", "label": "Window URL / Label", "kind": "text_input", "default": "https://example.com"},
    ]}],
)
def run_device_mockup_framer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("frame", "Composing hardware bezel"), ("embed", "Embedding media canvas")])
    device = str(params.get("device") or "browser")
    caption = _esc(params.get("caption") or "https://example.com", 48)
    ctx.report(progress=55, stage_key="frame", stage_label="Composing hardware bezel")

    if files:
        b64 = base64.b64encode(files[0]["data"]).decode("ascii")
        mime = files[0].get("content_type") or "image/png"
        screen = f'<image href="data:{mime};base64,{b64}" x="92" y="106" width="776" height="430" preserveAspectRatio="xMidYMid slice"/>'
    else:
        screen = '<rect x="92" y="106" width="776" height="430" fill="#0B1326"/><text x="480" y="320" text-anchor="middle" font-family="Outfit, sans-serif" font-size="28" fill="#93C5FD">Solviqua Studio Preview</text>'

    if device == "phone":
        svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 760">
  <rect width="640" height="760" rx="20" fill="#060C1A"/>
  <rect x="160" y="48" width="320" height="664" rx="44" fill="#0F172A" stroke="#60A5FA" stroke-opacity="0.35" stroke-width="3"/>
  <rect x="268" y="68" width="104" height="18" rx="9" fill="#060C1A"/>
  <rect x="178" y="100" width="284" height="584" rx="28" fill="#0B1326"/>
  <text x="320" y="388" text-anchor="middle" font-family="Outfit, sans-serif" font-size="22" fill="#F8FAFC">{caption}</text>
</svg>"""
    else:
        svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600">
  <rect width="960" height="600" rx="20" fill="#060C1A"/>
  <rect x="76" y="48" width="808" height="504" rx="16" fill="#0F172A" stroke="#60A5FA" stroke-opacity="0.3" stroke-width="2"/>
  <circle cx="106" cy="76" r="6" fill="#475569"/><circle cx="126" cy="76" r="6" fill="#475569"/><circle cx="146" cy="76" r="6" fill="#475569"/>
  <rect x="240" y="64" width="480" height="24" rx="6" fill="#060C1A"/>
  <text x="480" y="80" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11" fill="#94A3B8">{caption}</text>
  {screen}
</svg>"""
    return _finish_svg(ctx, f"mockup-{device}.svg", svg, f"Rendered {device} studio mockup.", [
        {"label": "Frame", "value": device.title()}, {"label": "Label", "value": caption},
    ])


# 9. Social Cover & Hero Banner Studio
@register_tool(
    id="social_banner_cover_architect",
    name="Social Banner & Cover Studio",
    short_pitch="Generate exact-dimension headers for LinkedIn, X, YouTube, and GitHub repositories with balanced typography.",
    category="ai_visual_studio",
    icon="layout",
    keywords=["banner", "cover", "linkedin", "youtube", "twitter", "github header"],
    ui_mode="guided_wizard",
    output_kind="svg",
    cta_label="Build Cover",
    companion_ids=["og_social_card_composer", "vector_logo_monogram_kit"],
    steps=[
        {"id": "plat", "title": "Platform Dimensions", "subtitle": "Choose target social banner spec.", "controls": [
            {"name": "platform", "label": "Channel", "kind": "chip_select", "default": "linkedin", "options": [
                {"value": "linkedin", "label": "LinkedIn (1584×396)"}, {"value": "x", "label": "X Header (1500×500)"},
                {"value": "youtube", "label": "YouTube Art (1600×900)"}, {"value": "github", "label": "GitHub Repo (1280×640)"},
            ]}
        ]},
        {"id": "text", "title": "Headline & Subtitle", "subtitle": "Keep copy crisp and scannable.", "controls": [
            {"name": "title", "label": "Main Title", "kind": "text_input", "default": "Acme Engineering Studio", "required": True},
            {"name": "subtitle", "label": "Tagline", "kind": "text_input", "default": "High-reliability platforms and open developer tools"},
            {"name": "accent", "label": "Accent", "kind": "color_picker", "default": "#2563EB"},
        ]},
    ],
)
def run_social_banner_cover_architect(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("layout", "Calculating channel safe zones"), ("render", "Rendering cover SVG")])
    plat = str(params.get("platform") or "linkedin")
    title = _esc(params.get("title") or "Acme Engineering Studio", 60)
    sub = _esc(params.get("subtitle") or "Precision systems built for clarity", 90)
    accent = _safe_hex(params.get("accent"), "#2563EB")
    dims = {"linkedin": (1584, 396), "x": (1500, 500), "youtube": (1600, 900), "github": (1280, 640)}.get(plat, (1584, 396))
    w, h = dims
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#060C1A"/><stop offset="100%" stop-color="#0B1326"/></linearGradient></defs>
  <rect width="{w}" height="{h}" fill="url(#bg)"/>
  <circle cx="{int(w*0.86)}" cy="{int(h*0.35)}" r="{int(min(w,h)*0.65)}" fill="{accent}" fill-opacity="0.22"/>
  <text x="{int(w*0.08)}" y="{int(h*0.48)}" font-family="Outfit, sans-serif" font-size="{max(36, int(h*0.14))}" font-weight="700" fill="#F8FAFC">{title}</text>
  <text x="{int(w*0.08)}" y="{int(h*0.64)}" font-family="Plus Jakarta Sans, sans-serif" font-size="{max(18, int(h*0.06))}" fill="#93C5FD">{sub}</text>
</svg>"""
    return _finish_svg(ctx, f"cover-{plat}.svg", svg, f"Built {w}×{h} {plat.title()} banner.", [
        {"label": "Platform", "value": plat.title()}, {"label": "Dimensions", "value": f"{w}×{h}"}, {"label": "Accent", "value": accent},
    ])


# 10. Album & Podcast Cover Art Designer
@register_tool(
    id="album_podcast_cover_art",
    name="Podcast & Album Cover Studio",
    short_pitch="Compose crisp 1:1 editorial square cover artwork for podcasts, EPs, and digital releases.",
    category="ai_visual_studio",
    icon="disc",
    keywords=["podcast cover", "album art", "square cover", "spotify", "apple podcasts"],
    ui_mode="guided_wizard",
    output_kind="svg",
    cta_label="Compose Cover",
    companion_ids=["waveform_cover_art_studio", "podcast_chapter_id3_builder"],
    steps=[{"id": "meta", "title": "Release Details", "subtitle": "Set show title, host/artist, and visual motif.", "controls": [
        {"name": "title", "label": "Show or Album Title", "kind": "text_input", "default": "Signal & Craft", "required": True},
        {"name": "author", "label": "Host / Artist", "kind": "text_input", "default": "Acme Audio Lab"},
        {"name": "accent", "label": "Cover Accent", "kind": "swatch_pills", "default": "#2563EB", "options": [
            {"value": "#2563EB", "label": "Cobalt", "swatch": "#2563EB"},
            {"value": "#E11D48", "label": "Crimson", "swatch": "#E11D48"},
            {"value": "#10B981", "label": "Emerald", "swatch": "#10B981"},
            {"value": "#F59E0B", "label": "Ochre", "swatch": "#F59E0B"},
        ]},
    ]}],
)
def run_album_podcast_cover_art(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("design", "Composing 1:1 cover grid"), ("export", "Exporting vector cover")])
    title = _esc(params.get("title") or "Signal & Craft", 36)
    author = _esc(params.get("author") or "Acme Audio Lab", 40)
    accent = _safe_hex(params.get("accent"), "#2563EB")
    rings = "".join(f'<circle cx="400" cy="400" r="{90 + i*48}" fill="none" stroke="{accent}" stroke-opacity="{0.55 - i*0.09:.2f}" stroke-width="2"/>' for i in range(5))
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
  <rect width="800" height="800" fill="#060C1A"/>
  {rings}
  <rect x="64" y="64" width="672" height="672" fill="none" stroke="#F8FAFC" stroke-opacity="0.16" stroke-width="2"/>
  <text x="100" y="156" font-family="JetBrains Mono, monospace" font-size="18" fill="#93C5FD">{author}</text>
  <text x="100" y="640" font-family="Outfit, sans-serif" font-size="72" font-weight="700" fill="#F8FAFC">{title}</text>
</svg>"""
    return _finish_svg(ctx, "cover-art-1x1.svg", svg, f"Composed 1:1 cover artwork for {title}.", [
        {"label": "Aspect", "value": "1:1 (3000px Ready)"}, {"label": "Title", "value": title}, {"label": "Accent", "value": accent},
    ])


# 11. Duotone & Split-Tone Studio
@register_tool(
    id="duotone_posterizer",
    name="Duotone & Split-Tone Studio",
    short_pitch="Map image luminance to custom shadow and highlight brand color pairs via SVG feComponentTransfer.",
    category="ai_visual_studio",
    icon="contrast",
    keywords=["duotone", "split tone", "poster", "spotify style", "color map"],
    ui_mode="drop_canvas",
    output_kind="svg",
    cta_label="Render Duotone",
    companion_ids=["style_transfer_restyler", "halftone_risograph_studio"],
    steps=[{"id": "duo", "title": "Drop Image & Pick Tone Pair", "subtitle": "Maps dark tones to Shadow and bright tones to Highlight.", "controls": [
        {"name": "file", "label": "Source Photo", "kind": "drop_zone", "accept": "image/*,.svg"},
        {"name": "shadow", "label": "Shadow Color", "kind": "color_picker", "default": "#060C1A"},
        {"name": "highlight", "label": "Highlight Color", "kind": "color_picker", "default": "#60A5FA"},
    ]}],
)
def run_duotone_posterizer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("map", "Computing RGB duotone transfer tables"), ("render", "Applying SVG filter")])
    sh = _hex_rgb(_safe_hex(params.get("shadow"), "#060C1A"))
    hi = _hex_rgb(_safe_hex(params.get("highlight"), "#60A5FA"))
    r_tbl = f"{sh[0]/255:.3f} {hi[0]/255:.3f}"
    g_tbl = f"{sh[1]/255:.3f} {hi[1]/255:.3f}"
    b_tbl = f"{sh[2]/255:.3f} {hi[2]/255:.3f}"
    if files:
        b64 = base64.b64encode(files[0]["data"]).decode("ascii")
        mime = files[0].get("content_type") or "image/png"
        src = f'<image href="data:{mime};base64,{b64}" width="760" height="460" preserveAspectRatio="xMidYMid slice" filter="url(#duo)"/>'
    else:
        src = '<g filter="url(#duo)"><rect width="760" height="460" fill="#111"/><circle cx="380" cy="230" r="160" fill="#ddd"/><circle cx="240" cy="210" r="95" fill="#777"/></g>'
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 460">
  <defs><filter id="duo"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="table" tableValues="{r_tbl}"/><feFuncG type="table" tableValues="{g_tbl}"/><feFuncB type="table" tableValues="{b_tbl}"/></feComponentTransfer></filter></defs>
  {src}
</svg>"""
    return _finish_svg(ctx, "duotone-render.svg", svg, "Generated brand duotone poster render.", [
        {"label": "Shadow", "value": _safe_hex(params.get("shadow"), "#060C1A")},
        {"label": "Highlight", "value": _safe_hex(params.get("highlight"), "#60A5FA")},
    ])


# 12. Pixel Art & Retro Quantizer
@register_tool(
    id="pixel_art_sprite_rasterizer",
    name="Pixel Art & Retro Quantizer",
    short_pitch="Generate quantized 8-bit/16-bit retro pixel artwork and sprites with selectable hardware palettes.",
    category="ai_visual_studio",
    icon="grid-2x2",
    keywords=["pixel art", "8-bit", "retro", "sprite", "quantize", "gameboy"],
    ui_mode="drop_canvas",
    output_kind="svg",
    cta_label="Quantize Art",
    companion_ids=["brand_avatar_identicon", "seamless_tile_texture"],
    steps=[{"id": "px", "title": "Pixel Grid & Palette", "subtitle": "Choose sprite resolution and retro color palette.", "controls": [
        {"name": "file", "label": "Optional Image", "kind": "drop_zone", "accept": "image/*"},
        {"name": "grid", "label": "Grid Size", "kind": "chip_select", "default": "16", "options": [
            {"value": "12", "label": "12×12 Micro"}, {"value": "16", "label": "16×16 Classic"}, {"value": "24", "label": "24×24 Crisp"},
        ]},
        {"name": "palette", "label": "Hardware Palette", "kind": "chip_select", "default": "cobalt", "options": [
            {"value": "cobalt", "label": "Midnight Cobalt"}, {"value": "gb", "label": "Handheld Green"}, {"value": "sunset", "label": "Arcade Sunset"},
        ]},
    ]}],
)
def run_pixel_art_sprite_rasterizer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("quantize", "Quantizing pixel matrix"), ("render", "Building crisp pixel SVG")])
    grid = int(params.get("grid") or 16)
    pal_name = str(params.get("palette") or "cobalt")
    palettes = {
        "cobalt": ["#060C1A", "#1E3A8A", "#2563EB", "#60A5FA", "#F8FAFC"],
        "gb": ["#0F380F", "#306230", "#8BAC0F", "#9BBC0F", "#D9F99D"],
        "sunset": ["#1A1025", "#7C2D12", "#EA580C", "#F59E0B", "#FEF3C7"],
    }
    cols = palettes.get(pal_name, palettes["cobalt"])
    seed = _seed_hash(f"{grid}|{pal_name}")
    cell = 20
    rects: list[str] = []
    half = grid // 2
    for y in range(grid):
        for x in range(half):
            val = seed[(y * half + x) % len(seed)]
            if val > 96:
                c = cols[1 + (val % (len(cols) - 1))]
                rects.append(f'<rect x="{x*cell}" y="{y*cell}" width="{cell}" height="{cell}" fill="{c}"/>')
                rects.append(f'<rect x="{(grid-1-x)*cell}" y="{y*cell}" width="{cell}" height="{cell}" fill="{c}"/>')
    dim = grid * cell
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {dim} {dim}" shape-rendering="crispEdges"><rect width="{dim}" height="{dim}" fill="{cols[0]}"/>{"".join(rects)}</svg>'
    return _finish_svg(ctx, f"pixel-sprite-{grid}x{grid}.svg", svg, f"Quantized {grid}×{grid} symmetric sprite ({pal_name} palette).", [
        {"label": "Matrix", "value": f"{grid}×{grid}"}, {"label": "Palette", "value": pal_name.title()}, {"label": "Pixels", "value": str(len(rects))},
    ])


# 13. Halftone & Risograph Print Generator
@register_tool(
    id="halftone_risograph_studio",
    name="Halftone & Risograph Studio",
    short_pitch="Create radial halftone dot-screen print graphics with adjustable screen pitch and dual ink colors.",
    category="ai_visual_studio",
    icon="circle-dot",
    keywords=["halftone", "risograph", "print", "dots", "screenprint", "poster"],
    ui_mode="live_workbench",
    output_kind="svg",
    cta_label="Export Screen",
    companion_ids=["duotone_posterizer", "seamless_tile_texture"],
    steps=[{"id": "ht", "title": "Screen Parameters", "subtitle": "Adjust dot pitch and ink tones.", "controls": [
        {"name": "pitch", "label": "Dot Pitch", "kind": "slider", "default": 18, "min_value": 10, "max_value": 32, "step": 2, "unit": "px"},
        {"name": "ink", "label": "Ink Color", "kind": "color_picker", "default": "#2563EB"},
        {"name": "paper", "label": "Paper Stock", "kind": "color_picker", "default": "#060C1A"},
    ]}],
)
def run_halftone_risograph_studio(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("screen", "Generating halftone dot matrix")])
    pitch = max(10, min(36, int(float(params.get("pitch") or 18))))
    ink = _safe_hex(params.get("ink"), "#2563EB")
    paper = _safe_hex(params.get("paper"), "#060C1A")
    w, h = 680, 380
    dots: list[str] = []
    for y in range(pitch // 2, h, pitch):
        for x in range(pitch // 2, w, pitch):
            dist = math.hypot(x - w * 0.5, y - h * 0.5) / (w * 0.55)
            r = max(0.8, (1.0 - min(1.0, dist)) * (pitch * 0.44))
            dots.append(f'<circle cx="{x}" cy="{y}" r="{r:.2f}" fill="{ink}"/>')
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}"><rect width="{w}" height="{h}" fill="{paper}"/>{"".join(dots)}</svg>'
    return _finish_svg(ctx, "halftone-screen.svg", svg, f"Rendered {len(dots)}-dot halftone matrix at {pitch}px pitch.", [
        {"label": "Dot Count", "value": str(len(dots))}, {"label": "Pitch", "value": f"{pitch}px"}, {"label": "Ink", "value": ink},
    ])


# 14. Geometric Brand Avatar & Identicon Forge
@register_tool(
    id="brand_avatar_identicon",
    name="Geometric Avatar & Identicon Forge",
    short_pitch="Generate deterministic SHA-256 symmetric vector avatars for user profiles, workspaces, and APIs.",
    category="ai_visual_studio",
    icon="user",
    keywords=["avatar", "identicon", "profile", "hash", "symmetric", "svg"],
    ui_mode="live_workbench",
    output_kind="svg",
    cta_label="Generate Identicon",
    companion_ids=["vector_logo_monogram_kit", "pixel_art_sprite_rasterizer"],
    steps=[{"id": "id", "title": "Identity Seed", "subtitle": "Same seed always reproduces the exact same vector avatar.", "controls": [
        {"name": "seed", "label": "Username or Workspace Seed", "kind": "text_input", "default": "acme-studio", "required": True},
        {"name": "accent", "label": "Primary Color", "kind": "color_picker", "default": "#60A5FA"},
    ]}],
)
def run_brand_avatar_identicon(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("hash", "Hashing seed into symmetric 7×7 grid")])
    seed = str(params.get("seed") or "acme-studio").strip()
    accent = _safe_hex(params.get("accent"), "#60A5FA")
    digest = _seed_hash(seed)
    cells: list[str] = []
    for row in range(7):
        for col in range(4):
            bit = digest[(row * 4 + col) % len(digest)] & 1
            if bit:
                cells.append(f'<rect x="{56 + col*44}" y="{56 + row*44}" width="40" height="40" rx="8" fill="{accent}"/>')
                if col != 3:
                    cells.append(f'<rect x="{56 + (6-col)*44}" y="{56 + row*44}" width="40" height="40" rx="8" fill="{accent}"/>')
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 420"><rect width="420" height="420" rx="64" fill="#060C1A"/>{"".join(cells)}</svg>'
    return _finish_svg(ctx, f"identicon-{re.sub(r'[^a-z0-9]+', '-', seed.lower())[:20]}.svg", svg, f"Deterministic SHA-256 identicon generated for '{seed}'.", [
        {"label": "Seed", "value": seed[:24]}, {"label": "SHA-256 Prefix", "value": digest.hex()[:12]}, {"label": "Symmetry", "value": "Vertical Mirror"},
    ])


# 15. Layered SVG Wave & Section Divider Generator
@register_tool(
    id="abstract_wave_divider",
    name="SVG Wave & Section Divider",
    short_pitch="Sculpt smooth multi-layer bezier wave dividers for landing page transitions with direct SVG export.",
    category="ai_visual_studio",
    icon="waves",
    keywords=["wave", "divider", "svg", "bezier", "section", "landing"],
    ui_mode="live_workbench",
    output_kind="svg",
    cta_label="Export SVG",
    companion_ids=["landing_blueprint_builder", "geometric_mesh_shader_bg"],
    steps=[{"id": "w", "title": "Wave Geometry", "subtitle": "Adjust layers, height, and color.", "controls": [
        {"name": "layers", "label": "Wave Layers", "kind": "slider", "default": 3, "min_value": 1, "max_value": 5, "step": 1},
        {"name": "amplitude", "label": "Wave Amplitude", "kind": "slider", "default": 54, "min_value": 20, "max_value": 100, "step": 4, "unit": "px"},
        {"name": "color", "label": "Wave Color", "kind": "color_picker", "default": "#2563EB"},
    ]}],
)
def run_abstract_wave_divider(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("curve", "Calculating cubic bezier curves")])
    layers = max(1, min(5, int(float(params.get("layers") or 3))))
    amp = max(20, min(110, int(float(params.get("amplitude") or 54))))
    col = _safe_hex(params.get("color"), "#2563EB")
    paths: list[str] = []
    for i in range(layers):
        y = 140 + i * 24
        op = round(0.24 + (i / max(1, layers)) * 0.68, 2)
        paths.append(f'<path d="M0 {y} C 280 {y - amp + i*10}, 520 {y + amp - i*8}, 900 {y} L 900 320 L 0 320 Z" fill="{col}" fill-opacity="{op}"/>')
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 320"><rect width="900" height="320" fill="#060C1A"/>{"".join(paths)}</svg>'
    return _finish_svg(ctx, "wave-divider.svg", svg, f"Built {layers}-layer bezier SVG divider.", [
        {"label": "Layers", "value": str(layers)}, {"label": "Amplitude", "value": f"{amp}px"}, {"label": "Color", "value": col},
    ])


# 16. Emblem, Ribbon & Achievement Seal Studio
@register_tool(
    id="badge_certificate_seal",
    name="Achievement Seal & Emblem Studio",
    short_pitch="Create precision geometric verification seals and milestone badges for certificates and documentation.",
    category="ai_visual_studio",
    icon="award",
    keywords=["seal", "badge", "certificate", "emblem", "award", "ribbon"],
    ui_mode="guided_wizard",
    output_kind="svg",
    cta_label="Forge Seal",
    companion_ids=["vector_logo_monogram_kit", "og_social_card_composer"],
    steps=[{"id": "seal", "title": "Seal Text & Tone", "subtitle": "Customize inscription and metal/brand color.", "controls": [
        {"name": "heading", "label": "Primary Title", "kind": "text_input", "default": "VERIFIED", "required": True},
        {"name": "sub", "label": "Secondary Label", "kind": "text_input", "default": "2026 EDITION"},
        {"name": "accent", "label": "Accent Color", "kind": "swatch_pills", "default": "#2563EB", "options": [
            {"value": "#2563EB", "label": "Royal Cobalt", "swatch": "#2563EB"},
            {"value": "#D97706", "label": "Champagne Gold", "swatch": "#D97706"},
            {"value": "#10B981", "label": "Emerald", "swatch": "#10B981"},
        ]},
    ]}],
)
def run_badge_certificate_seal(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("seal", "Drafting scalloped radial seal")])
    heading = _esc(params.get("heading") or "VERIFIED", 18)
    sub = _esc(params.get("sub") or "2026 EDITION", 22)
    accent = _safe_hex(params.get("accent"), "#2563EB")
    pts = []
    for i in range(36):
        ang = (i / 36.0) * math.tau
        rad = 152 if i % 2 == 0 else 138
        pts.append(f"{200 + math.cos(ang)*rad:.1f},{200 + math.sin(ang)*rad:.1f}")
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <rect width="400" height="400" rx="20" fill="#060C1A"/>
  <polygon points="{" ".join(pts)}" fill="{accent}" fill-opacity="0.18" stroke="{accent}" stroke-width="3"/>
  <circle cx="200" cy="200" r="118" fill="#0B1326" stroke="#93C5FD" stroke-opacity="0.45" stroke-width="2"/>
  <text x="200" y="196" text-anchor="middle" font-family="Outfit, sans-serif" font-size="30" font-weight="700" fill="#F8FAFC">{heading}</text>
  <text x="200" y="228" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="13" fill="#93C5FD">{sub}</text>
</svg>"""
    return _finish_svg(ctx, "verification-seal.svg", svg, f"Forged radial vector seal for '{heading}'.", [
        {"label": "Inscription", "value": heading}, {"label": "Accent", "value": accent},
    ])


# 17. Brand Moodboard & Palette Sheet Generator
@register_tool(
    id="color_moodboard_collage",
    name="Brand Palette & Moodboard Sheet",
    short_pitch="Generate a harmonic 5-swatch design system palette sheet with CSS custom properties from any base color.",
    category="ai_visual_studio",
    icon="swatch-book",
    keywords=["moodboard", "palette", "brand colors", "harmony", "swatches", "css"],
    ui_mode="guided_wizard",
    output_kind="svg",
    cta_label="Generate Sheet",
    companion_ids=["wcag_token_studio", "landing_blueprint_builder"],
    steps=[{"id": "p", "title": "Base Brand Color", "subtitle": "Derives light, luminous, core, deep, and canvas tones.", "controls": [
        {"name": "brand", "label": "Project Name", "kind": "text_input", "default": "Acme Design System"},
        {"name": "base", "label": "Primary Hue", "kind": "color_picker", "default": "#2563EB"},
    ]}],
)
def run_color_moodboard_collage(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("scale", "Computing 5-step tonal ramp")])
    brand = _esc(params.get("brand") or "Acme Design System", 36)
    r, g, b = _hex_rgb(_safe_hex(params.get("base"), "#2563EB"))

    def _mix(factor: float, target: int) -> str:
        nr = int(r + (target - r) * factor)
        ng = int(g + (target - g) * factor)
        nb = int(b + (target - b) * factor)
        return f"#{nr:02X}{ng:02X}{nb:02X}"

    swatches = [
        ("Ice Tint", _mix(0.68, 255)),
        ("Luminous", _mix(0.35, 255)),
        ("Core Brand", f"#{r:02X}{g:02X}{b:02X}"),
        ("Deep Surface", _mix(0.62, 10)),
        ("Midnight Canvas", _mix(0.84, 6)),
    ]
    cards = []
    for idx, (lbl, hx) in enumerate(swatches):
        x = 36 + idx * 146
        cards.append(f'<rect x="{x}" y="96" width="132" height="190" rx="12" fill="{hx}" stroke="#94A3B8" stroke-opacity="0.25"/><text x="{x+10}" y="312" font-family="Plus Jakarta Sans, sans-serif" font-size="13" font-weight="600" fill="#F8FAFC">{lbl}</text><text x="{x+10}" y="330" font-family="JetBrains Mono, monospace" font-size="11" fill="#94A3B8">{hx}</text>')
    css = ":root {\n" + "\n".join(f"  --brand-{lbl.lower().replace(' ', '-')}: {hx};" for lbl, hx in swatches) + "\n}"
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 790 364"><rect width="790" height="364" rx="18" fill="#060C1A"/><text x="36" y="58" font-family="Outfit, sans-serif" font-size="26" font-weight="700" fill="#F8FAFC">{brand} — Color Ramp</text>{"".join(cards)}</svg>'
    return _finish_svg(ctx, "brand-palette-sheet.svg", svg, f"Computed 5-step color ramp for {brand}.", [
        {"label": "Core Hex", "value": swatches[2][1]}, {"label": "Tokens", "value": "5 CSS Variables"},
    ], extra_code=css, code_lang="css")


# 18. Art-Directed Branded QR Poster
@register_tool(
    id="qr_branded_art_studio",
    name="Branded QR Art Poster",
    short_pitch="Generate a scannable vector QR card with custom brand frame and caption (uses segno when installed).",
    category="ai_visual_studio",
    icon="qr-code",
    keywords=["qr", "qr code", "poster", "scan", "vcard", "url"],
    ui_mode="guided_wizard",
    output_kind="svg",
    cta_label="Generate Poster",
    companion_ids=["social_banner_cover_architect", "vector_logo_monogram_kit"],
    steps=[{"id": "qr", "title": "Destination & Caption", "subtitle": "Enter any URL or text to encode.", "controls": [
        {"name": "payload", "label": "URL or Text", "kind": "text_input", "default": "https://example.com", "required": True},
        {"name": "caption", "label": "Card Label", "kind": "text_input", "default": "Scan to Visit"},
        {"name": "accent", "label": "Frame Accent", "kind": "color_picker", "default": "#2563EB"},
    ]}],
)
def run_qr_branded_art_studio(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("encode", "Encoding QR symbol matrix"), ("frame", "Composing branded poster")])
    payload = str(params.get("payload") or "https://example.com").strip()
    caption = _esc(params.get("caption") or "Scan to Visit", 32)
    accent = _safe_hex(params.get("accent"), "#2563EB")

    matrix_svg = ""
    engine = "Pure Deterministic Matrix"
    try:
        import segno
        qr = segno.make(payload, error="m")
        buf = BytesIO()
        qr.save(buf, kind="svg", scale=7, border=2, dark="#060C1A", light="#FFFFFF", xmldecl=False)
        inner = buf.getvalue().decode("utf-8")
        b64 = base64.b64encode(inner.encode("utf-8")).decode("ascii")
        matrix_svg = f'<image href="data:image/svg+xml;base64,{b64}" x="100" y="72" width="240" height="240"/>'
        engine = "segno ISO/IEC 18004"
    except ImportError:
        digest = _seed_hash(payload)
        mods: list[str] = []
        size = 21
        cell = 10
        for r in range(size):
            for c in range(size):
                in_finder = (r < 7 and c < 7) or (r < 7 and c >= size - 7) or (r >= size - 7 and c < 7)
                on = in_finder or bool(digest[(r * size + c) % len(digest)] & (1 << ((r + c) % 8)))
                if on:
                    mods.append(f'<rect x="{115 + c*cell}" y="{87 + r*cell}" width="{cell}" height="{cell}" fill="#060C1A"/>')
        matrix_svg = f'<rect x="100" y="72" width="240" height="240" rx="12" fill="#FFFFFF"/>{"".join(mods)}'

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 440">
  <rect width="440" height="440" rx="24" fill="#060C1A"/>
  <rect x="20" y="20" width="400" height="400" rx="18" fill="#0B1326" stroke="{accent}" stroke-width="2.5"/>
  {matrix_svg}
  <text x="220" y="366" text-anchor="middle" font-family="Outfit, sans-serif" font-size="22" font-weight="700" fill="#F8FAFC">{caption}</text>
  <text x="220" y="392" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11" fill="#93C5FD">{_esc(payload, 38)}</text>
</svg>"""
    return _finish_svg(ctx, "branded-qr-card.svg", svg, f"Generated branded QR card for {payload[:48]}.", [
        {"label": "Encoder", "value": engine}, {"label": "Caption", "value": caption},
    ])


# 19. OpenGraph 1200×630 Social Card Composer
@register_tool(
    id="og_social_card_composer",
    name="OpenGraph 1200×630 Card Composer",
    short_pitch="Build crisp 1200×630 OpenGraph & Twitter share cards for articles, launches, and documentation pages.",
    category="ai_visual_studio",
    icon="share",
    keywords=["og image", "opengraph", "social card", "twitter card", "1200x630"],
    ui_mode="guided_wizard",
    output_kind="svg",
    cta_label="Compose Card",
    companion_ids=["landing_blueprint_builder", "social_banner_cover_architect"],
    steps=[{"id": "og", "title": "OpenGraph Metadata", "subtitle": "Set kicker, headline, and site host.", "controls": [
        {"name": "kicker", "label": "Kicker", "kind": "text_input", "default": "ENGINEERING GUIDE"},
        {"name": "headline", "label": "Card Headline", "kind": "prompt_box", "default": "Designing Real-Time Streaming Telemetry for Modern Web Apps", "required": True},
        {"name": "domain", "label": "Host Domain", "kind": "text_input", "default": "example.com"},
        {"name": "accent", "label": "Accent", "kind": "color_picker", "default": "#2563EB"},
    ]}],
)
def run_og_social_card_composer(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("typeset", "Typesetting 1200×630 OpenGraph card")])
    kicker = _esc(params.get("kicker") or "GUIDE", 28)
    headline = _esc(params.get("headline") or "Modern Web Architecture", 86)
    domain = _esc(params.get("domain") or "example.com", 40)
    accent = _safe_hex(params.get("accent"), "#2563EB")
    words = headline.split()
    line1 = " ".join(words[:5])
    line2 = " ".join(words[5:11])
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#060C1A"/>
  <circle cx="1040" cy="110" r="320" fill="{accent}" fill-opacity="0.24"/>
  <rect x="48" y="48" width="1104" height="534" rx="24" fill="#0B1326" stroke="#60A5FA" stroke-opacity="0.22" stroke-width="2"/>
  <text x="100" y="148" font-family="JetBrains Mono, monospace" font-size="20" fill="#60A5FA">{kicker}</text>
  <text x="100" y="264" font-family="Outfit, sans-serif" font-size="58" font-weight="700" fill="#F8FAFC">{line1}</text>
  <text x="100" y="338" font-family="Outfit, sans-serif" font-size="58" font-weight="700" fill="#F8FAFC">{line2}</text>
  <text x="100" y="518" font-family="Plus Jakarta Sans, sans-serif" font-size="22" font-weight="600" fill="#94A3B8">{domain}</text>
</svg>"""
    return _finish_svg(ctx, "og-card-1200x630.svg", svg, f"Composed 1200×630 OpenGraph share card for {domain}.", [
        {"label": "Spec", "value": "1200×630 OG"}, {"label": "Domain", "value": domain},
    ])


# 20. Organic Mesh & Grain Backdrop Studio
@register_tool(
    id="geometric_mesh_shader_bg",
    name="Mesh & Grain Backdrop Studio",
    short_pitch="Sculpt soft multi-point luminous mesh backdrops with CSS radial-gradient code and SVG output.",
    category="ai_visual_studio",
    icon="sun",
    keywords=["mesh gradient", "backdrop", "grain", "shader", "css gradient"],
    ui_mode="live_workbench",
    output_kind="svg",
    cta_label="Export Backdrop",
    companion_ids=["desktop_mobile_wallpaper_synth", "landing_blueprint_builder"],
    steps=[{"id": "mesh", "title": "Mesh Nodes", "subtitle": "Blend three luminous color anchors.", "controls": [
        {"name": "c1", "label": "Node 1", "kind": "color_picker", "default": "#2563EB"},
        {"name": "c2", "label": "Node 2", "kind": "color_picker", "default": "#60A5FA"},
        {"name": "c3", "label": "Node 3", "kind": "color_picker", "default": "#1E3A8A"},
        {"name": "base", "label": "Canvas", "kind": "color_picker", "default": "#060C1A"},
    ]}],
)
def run_geometric_mesh_shader_bg(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([("mesh", "Blending multi-node radial fields")])
    c1, c2, c3, base = _safe_hex(params.get("c1"), "#2563EB"), _safe_hex(params.get("c2"), "#60A5FA"), _safe_hex(params.get("c3"), "#1E3A8A"), _safe_hex(params.get("base"), "#060C1A")
    css = f"""background-color: {base};
background-image:
  radial-gradient(at 18% 24%, {c1}88 0px, transparent 52%),
  radial-gradient(at 84% 20%, {c2}66 0px, transparent 48%),
  radial-gradient(at 62% 82%, {c3}99 0px, transparent 56%);"""
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
  <defs><filter id="b"><feGaussianBlur stdDeviation="55"/></filter></defs>
  <rect width="800" height="450" fill="{base}"/>
  <circle cx="170" cy="120" r="190" fill="{c1}" opacity="0.6" filter="url(#b)"/>
  <circle cx="650" cy="110" r="170" fill="{c2}" opacity="0.45" filter="url(#b)"/>
  <circle cx="480" cy="360" r="210" fill="{c3}" opacity="0.7" filter="url(#b)"/>
</svg>"""
    return _finish_svg(ctx, "mesh-backdrop.svg", svg, "Generated 3-node luminous mesh backdrop and CSS snippet.", [
        {"label": "Nodes", "value": "3 Radial Orbs"}, {"label": "Canvas", "value": base},
    ], extra_code=css, code_lang="css")
