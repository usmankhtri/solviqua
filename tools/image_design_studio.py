"""
Category 17: Image Studio & Design Assets (tools/image_design_studio.py).
19 registered plugin tools powering Image Studio & Design Assets.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="target_kb_image_budget_calc",
    name="Target-KB Image Compression Planner",
    short_pitch="Calculate exact resolution, WebP/AVIF quality tier, and bits-per-pixel budget to hit strict web transfer targets.",
    category="image_design_studio",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["image", "compress", "target kb", "webp", "avif", "budget"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Compute Plan",
    companion_ids=["image_privacy_optimizer", "responsive_srcset_picture_kit"],
    steps=[{"id": "main", "title": "Drop Image or Enter Dimensions", "subtitle": "Calculates exact target width and format settings for fast LCP.", "controls": [{"name": "file", "label": "Source Image (Optional)", "kind": "drop_zone", "accept": "image/*"}, {"name": "width", "label": "Source Width (px)", "kind": "slider", "default": 2400, "min_value": 200, "max_value": 6000, "step": 100, "unit": "px"}, {"name": "height", "label": "Source Height (px)", "kind": "slider", "default": 1600, "min_value": 200, "max_value": 4000, "step": 100, "unit": "px"}, {"name": "target_kb", "label": "Target File Size (KB)", "kind": "slider", "default": 120, "min_value": 15, "max_value": 1000, "step": 5, "unit": "KB"}]}],
    fine_tune=[],
)
def run_target_kb_image_budget_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("target_kb_image_budget_calc", "Target-KB Image Compression Planner", "image_design_studio", ctx, params, files)

@register_tool(
    id="favicon_pwa_icon_pack_svg",
    name="Favicon & PWA Vector Icon Pack Studio",
    short_pitch="Generate a crisp geometric SVG app mark, full `<link>` HTML head tags, and PWA `manifest.webmanifest`.",
    category="image_design_studio",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["favicon", "pwa", "icon", "svg", "manifest", "apple-touch-icon"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Pack",
    companion_ids=["social_og_banner_svg_studio", "brand_guidelines_sheet_html"],
    steps=[{"id": "main", "title": "Brand Monogram & Colors", "subtitle": "Outputs scalable favicon SVG plus drop-in HTML and manifest JSON.", "controls": [{"name": "monogram", "label": "1–2 Letter Monogram", "kind": "text_input", "default": "SQ", "required": True}, {"name": "bg_color", "label": "Icon Background", "kind": "color_picker", "default": "#060C1A"}, {"name": "accent_color", "label": "Accent Prism Color", "kind": "color_picker", "default": "#2563EB"}]}],
    fine_tune=[],
)
def run_favicon_pwa_icon_pack_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("favicon_pwa_icon_pack_svg", "Favicon & PWA Vector Icon Pack Studio", "image_design_studio", ctx, params, files)

@register_tool(
    id="brand_palette_swatch_extractor",
    name="Color Palette & Harmony SVG Card",
    short_pitch="Generate complementary, analogous, and triadic color harmonies from a base hex with RGB/HSL specs.",
    category="image_design_studio",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["palette", "color", "harmony", "hex", "hsl", "swatches"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Board",
    companion_ids=["wcag_token_studio", "brand_guidelines_sheet_html"],
    steps=[{"id": "main", "title": "Base Brand Color", "subtitle": "Computes mathematically balanced color harmonies in HSL space.", "controls": [{"name": "base_hex", "label": "Primary Brand Hex", "kind": "color_picker", "default": "#2563EB"}, {"name": "scheme", "label": "Harmony Rule", "kind": "chip_select", "default": "triadic", "options": [{"value": "complementary", "label": "Complementary"}, {"value": "analogous", "label": "Analogous"}, {"value": "triadic", "label": "Triadic"}]}]}],
    fine_tune=[],
)
def run_brand_palette_swatch_extractor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("brand_palette_swatch_extractor", "Color Palette & Harmony SVG Card", "image_design_studio", ctx, params, files)

@register_tool(
    id="responsive_srcset_picture_kit",
    name="Responsive <picture> & srcset Builder",
    short_pitch="Generate semantic HTML5 `<picture>` markup with AVIF/WebP fallbacks, `srcset` breakpoints, `sizes`, and CLS-safe `width`/`height`.",
    category="image_design_studio",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["srcset", "picture", "responsive images", "avif", "webp", "lcp"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Markup",
    companion_ids=["target_kb_image_budget_calc", "aspect_ratio_crop_calculator"],
    steps=[{"id": "main", "title": "Image Base Path & Intrinsic Ratio", "subtitle": "Prevents Cumulative Layout Shift (CLS) and optimizes mobile bandwidth.", "controls": [{"name": "base_path", "label": "Asset Base Path", "kind": "text_input", "default": "/assets/hero-studio", "required": True}, {"name": "alt_text", "label": "Descriptive Alt Text", "kind": "text_input", "default": "Interactive analytics workspace preview", "required": True}, {"name": "width", "label": "Intrinsic Width (px)", "kind": "slider", "default": 1600, "min_value": 400, "max_value": 3200, "step": 100, "unit": "px"}, {"name": "height", "label": "Intrinsic Height (px)", "kind": "slider", "default": 900, "min_value": 300, "max_value": 2400, "step": 50, "unit": "px"}]}],
    fine_tune=[],
)
def run_responsive_srcset_picture_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("responsive_srcset_picture_kit", "Responsive <picture> & srcset Builder", "image_design_studio", ctx, params, files)

@register_tool(
    id="social_og_banner_svg_studio",
    name="OpenGraph 1200×630 Banner SVG Studio",
    short_pitch="Render a sharp 1200×630 OpenGraph / Twitter social share banner SVG with balanced typography.",
    category="image_design_studio",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["og image", "opengraph", "social card", "banner", "svg", "1200x630"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Render SVG",
    companion_ids=["favicon_pwa_icon_pack_svg", "device_frame_browser_svg"],
    steps=[{"id": "main", "title": "Headline & Brand Domain", "subtitle": "Sized cleanly to the exact 1.91:1 OpenGraph standard.", "controls": [{"name": "headline", "label": "Card Title", "kind": "text_input", "default": "Fast, Privacy-First Engineering Tools", "required": True}, {"name": "subline", "label": "Supporting Subtitle", "kind": "text_input", "default": "600 interactive utilities running locally with zero tracking."}, {"name": "domain", "label": "Brand / Domain Label", "kind": "text_input", "default": "example.com"}, {"name": "accent", "label": "Accent Color", "kind": "color_picker", "default": "#2563EB"}]}],
    fine_tune=[],
)
def run_social_og_banner_svg_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("social_og_banner_svg_studio", "OpenGraph 1200×630 Banner SVG Studio", "image_design_studio", ctx, params, files)

@register_tool(
    id="aspect_ratio_crop_calculator",
    name="Aspect Ratio & Resolution Crop Lab",
    short_pitch="Simplify exact aspect ratios via GCD and compute pixel-perfect crop boxes for 16:9, 4:3, 1:1.",
    category="image_design_studio",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["aspect ratio", "crop", "resolution", "16:9", "9:16", "gcd"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate",
    companion_ids=["dpi_print_dimension_converter", "responsive_srcset_picture_kit"],
    steps=[{"id": "main", "title": "Source Resolution", "subtitle": "Computes exact center-crop pixel coordinates for every target ratio.", "controls": [{"name": "width", "label": "Width (px)", "kind": "slider", "default": 1920, "min_value": 200, "max_value": 7680, "step": 10, "unit": "px"}, {"name": "height", "label": "Height (px)", "kind": "slider", "default": 1080, "min_value": 200, "max_value": 4320, "step": 10, "unit": "px"}]}],
    fine_tune=[],
)
def run_aspect_ratio_crop_calculator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("aspect_ratio_crop_calculator", "Aspect Ratio & Resolution Crop Lab", "image_design_studio", ctx, params, files)

@register_tool(
    id="svg_sprite_sheet_compiler",
    name="Inline SVG Symbol Sprite Compiler",
    short_pitch="Combine multiple SVG icon snippets into a single deduplicated `<svg><symbol>` sprite sheet with copyable `<use.",
    category="image_design_studio",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["svg sprite", "symbol", "icons", "vector", "bundle"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Compile Sprite",
    companion_ids=["svg_path_minifier_optimizer", "image_privacy_optimizer"],
    steps=[{"id": "main", "title": "Drop SVG or Paste Icon Paths", "subtitle": "Packages named `<symbol>` entries with clean `viewBox` attributes.", "controls": [{"name": "file", "label": "SVG File (Optional)", "kind": "drop_zone", "accept": ".svg"}, {"name": "icons_spec", "label": "Icons (name | path-d per line)", "kind": "prompt_box", "default": "check | M5 13l4 4L19 7\narrow | M5 12h14m-6-6l6 6-6 6\nspark | M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"}]}],
    fine_tune=[],
)
def run_svg_sprite_sheet_compiler(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("svg_sprite_sheet_compiler", "Inline SVG Symbol Sprite Compiler", "image_design_studio", ctx, params, files)

@register_tool(
    id="css_clip_path_shape_studio",
    name="CSS clip-path Polygon & SVG Mask Lab",
    short_pitch="Preview geometric CSS `clip-path: polygon(...)` shapes with live SVG preview and CSS code.",
    category="image_design_studio",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["clip-path", "css", "polygon", "mask", "svg", "shapes"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate CSS",
    companion_ids=["grid_pattern_background_svg", "duotone_filter_svg_studio"],
    steps=[{"id": "main", "title": "Shape & Accent Color", "subtitle": "Exports exact percentage polygon coordinates.", "controls": [{"name": "shape", "label": "Geometric Shape", "kind": "chip_select", "default": "hexagon", "options": [{"value": "hexagon", "label": "Hexagon"}, {"value": "chamfer", "label": "Chamfered Card"}, {"value": "chevron", "label": "Arrow Chevron"}, {"value": "diagonal", "label": "Diagonal Split"}]}, {"name": "accent", "label": "Preview Fill", "kind": "color_picker", "default": "#2563EB"}]}],
    fine_tune=[],
)
def run_css_clip_path_shape_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("css_clip_path_shape_studio", "CSS clip-path Polygon & SVG Mask Lab", "image_design_studio", ctx, params, files)

@register_tool(
    id="placeholder_lqip_svg_builder",
    name="Ultra-Light LQIP Blur Placeholder SVG",
    short_pitch="Generate a <400-byte inline Base64 SVG Low-Quality Image Placeholder (LQIP) for instant zero-CLS image loading.",
    category="image_design_studio",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["lqip", "placeholder", "blur", "base64", "svg", "performance"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate URI",
    companion_ids=["responsive_srcset_picture_kit", "target_kb_image_budget_calc"],
    steps=[{"id": "main", "title": "Dominant Gradient Swatches", "subtitle": "Produces a tiny data:image/svg+xml URI safe for inline CSS backgrounds.", "controls": [{"name": "color_a", "label": "Top-Left Tone", "kind": "color_picker", "default": "#0F172A"}, {"name": "color_b", "label": "Center Glow", "kind": "color_picker", "default": "#2563EB"}, {"name": "color_c", "label": "Bottom-Right Tone", "kind": "color_picker", "default": "#0EA5E9"}]}],
    fine_tune=[],
)
def run_placeholder_lqip_svg_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("placeholder_lqip_svg_builder", "Ultra-Light LQIP Blur Placeholder SVG", "image_design_studio", ctx, params, files)

@register_tool(
    id="dpi_print_dimension_converter",
    name="Print DPI / CM / Inch Resolution Lab",
    short_pitch="Convert pixel dimensions to exact print inches and centimeters across 72, 150, 300, and 600.",
    category="image_design_studio",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["dpi", "ppi", "print", "inches", "cm", "resolution"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Convert Dimensions",
    companion_ids=["pdf_print_margin_bleed_calc", "aspect_ratio_crop_calculator"],
    steps=[{"id": "main", "title": "Pixel Dimensions & DPI", "subtitle": "Verifies whether an image has sufficient pixels for crisp physical printing.", "controls": [{"name": "width_px", "label": "Image Width (px)", "kind": "slider", "default": 3600, "min_value": 300, "max_value": 12000, "step": 100, "unit": "px"}, {"name": "height_px", "label": "Image Height (px)", "kind": "slider", "default": 2400, "min_value": 300, "max_value": 9000, "step": 100, "unit": "px"}, {"name": "dpi", "label": "Target DPI", "kind": "slider", "default": 300, "min_value": 72, "max_value": 600, "step": 1, "unit": "dpi"}]}],
    fine_tune=[],
)
def run_dpi_print_dimension_converter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("dpi_print_dimension_converter", "Print DPI / CM / Inch Resolution Lab", "image_design_studio", ctx, params, files)

@register_tool(
    id="color_blindness_palette_sim",
    name="Colorblind-Safe Palette Simulator SVG",
    short_pitch="Simulate protanopia, deuteranopia, and tritanopia RGB projections on your UI palette and render a visual.",
    category="image_design_studio",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["colorblind", "deuteranopia", "protanopia", "accessibility", "palette"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Simulate",
    companion_ids=["wcag_token_studio", "brand_palette_swatch_extractor"],
    steps=[{"id": "main", "title": "UI Palette Swatches", "subtitle": "Applies Brettel/Vienot color-vision transformation matrices.", "controls": [{"name": "primary", "label": "Primary Accent", "kind": "color_picker", "default": "#2563EB"}, {"name": "success", "label": "Success State", "kind": "color_picker", "default": "#10B981"}, {"name": "danger", "label": "Error / Alert", "kind": "color_picker", "default": "#EF4444"}]}],
    fine_tune=[],
)
def run_color_blindness_palette_sim(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("color_blindness_palette_sim", "Colorblind-Safe Palette Simulator SVG", "image_design_studio", ctx, params, files)

@register_tool(
    id="duotone_filter_svg_studio",
    name="SVG Duotone Color-Matrix Filter Lab",
    short_pitch="Compute an exact `<feColorMatrix>` SVG duotone filter from highlight and shadow hex swatches with live.",
    category="image_design_studio",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["duotone", "svg filter", "fecolormatrix", "graphic", "color"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Render Filter",
    companion_ids=["brand_palette_swatch_extractor", "css_clip_path_shape_studio"],
    steps=[{"id": "main", "title": "Shadow & Highlight Swatches", "subtitle": "Outputs copyable SVG `<filter>` code usable on any HTML `<img>`.", "controls": [{"name": "shadow", "label": "Shadow Ink", "kind": "color_picker", "default": "#060C1A"}, {"name": "highlight", "label": "Highlight Ink", "kind": "color_picker", "default": "#60A5FA"}]}],
    fine_tune=[],
)
def run_duotone_filter_svg_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("duotone_filter_svg_studio", "SVG Duotone Color-Matrix Filter Lab", "image_design_studio", ctx, params, files)

@register_tool(
    id="device_frame_browser_svg",
    name="Clean Browser Window Mockup SVG",
    short_pitch="Generate a crisp, minimal desktop browser frame SVG with custom URL bar, title, and accent.",
    category="image_design_studio",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["mockup", "browser", "frame", "svg", "screenshot", "docs"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Render SVG",
    companion_ids=["social_og_banner_svg_studio", "brand_guidelines_sheet_html"],
    steps=[{"id": "main", "title": "Window Chrome Details", "subtitle": "Produces a clean scalable vector presentation frame.", "controls": [{"name": "url_bar", "label": "Displayed URL", "kind": "text_input", "default": "https://app.example.com/workspace", "required": True}, {"name": "screen_title", "label": "Viewport Title", "kind": "text_input", "default": "Live Workspace Telemetry"}, {"name": "accent", "label": "Accent Color", "kind": "color_picker", "default": "#2563EB"}]}],
    fine_tune=[],
)
def run_device_frame_browser_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("device_frame_browser_svg", "Clean Browser Window Mockup SVG", "image_design_studio", ctx, params, files)

@register_tool(
    id="grid_pattern_background_svg",
    name="Seamless Geometric Grid Pattern SVG",
    short_pitch="Generate tileable SVG dot-grid, blueprint-grid, or diagonal-hatch background patterns with copyable CSS Data URI.",
    category="image_design_studio",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["pattern", "grid", "dots", "svg", "background", "seamless"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate SVG",
    companion_ids=["css_clip_path_shape_studio", "placeholder_lqip_svg_builder"],
    steps=[{"id": "main", "title": "Pattern Geometry & Spacing", "subtitle": "Lightweight seamless tile ready for hero backgrounds.", "controls": [{"name": "pattern_type", "label": "Pattern Style", "kind": "chip_select", "default": "dots", "options": [{"value": "dots", "label": "Precision Dot Matrix"}, {"value": "grid", "label": "Architectural Grid"}, {"value": "diagonal", "label": "Fine Diagonal Hatch"}]}, {"name": "cell_size", "label": "Tile Size (px)", "kind": "slider", "default": 28, "min_value": 12, "max_value": 64, "step": 4, "unit": "px"}, {"name": "stroke_color", "label": "Line / Dot Color", "kind": "color_picker", "default": "#3B82F6"}]}],
    fine_tune=[],
)
def run_grid_pattern_background_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("grid_pattern_background_svg", "Seamless Geometric Grid Pattern SVG", "image_design_studio", ctx, params, files)

@register_tool(
    id="email_signature_badge_svg",
    name="Crisp Vector Brand Badge Studio",
    short_pitch="Design compact status, version, or verified-build SVG badges for READMEs, docs portals, and release notes.",
    category="image_design_studio",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["badge", "shields", "readme", "svg", "status"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Render Badge",
    companion_ids=["favicon_pwa_icon_pack_svg", "social_og_banner_svg_studio"],
    steps=[{"id": "main", "title": "Badge Label & Value", "subtitle": "Computes exact dynamic text widths cleanly.", "controls": [{"name": "label", "label": "Left Label", "kind": "text_input", "default": "build", "required": True}, {"name": "value", "label": "Right Value", "kind": "text_input", "default": "passing · 600 tools", "required": True}, {"name": "color", "label": "Right Accent", "kind": "color_picker", "default": "#10B981"}]}],
    fine_tune=[],
)
def run_email_signature_badge_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("email_signature_badge_svg", "Crisp Vector Brand Badge Studio", "image_design_studio", ctx, params, files)

@register_tool(
    id="sprite_css_position_calc",
    name="CSS Sprite Coordinates & Size Calc",
    short_pitch="Calculate exact `background-position` pixel offsets and CSS classes for uniform icon/tile sprite sheets.",
    category="image_design_studio",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["sprite", "css", "tiles", "coordinates", "icons"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate CSS",
    companion_ids=["svg_sprite_sheet_compiler", "aspect_ratio_crop_calculator"],
    steps=[{"id": "main", "title": "Grid Dimensions", "subtitle": "Produces copyable CSS rules for every tile coordinate.", "controls": [{"name": "tile_size", "label": "Tile Size (px)", "kind": "slider", "default": 32, "min_value": 16, "max_value": 128, "step": 8, "unit": "px"}, {"name": "cols", "label": "Columns", "kind": "slider", "default": 4, "min_value": 1, "max_value": 16, "step": 1}, {"name": "rows", "label": "Rows", "kind": "slider", "default": 3, "min_value": 1, "max_value": 16, "step": 1}]}],
    fine_tune=[],
)
def run_sprite_css_position_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("sprite_css_position_calc", "CSS Sprite Coordinates & Size Calc", "image_design_studio", ctx, params, files)

@register_tool(
    id="image_alt_text_quality_lint",
    name="Image Alt-Text Accessibility Auditor",
    short_pitch="Audit HTML `<img>` tags for missing `alt`, redundant \"image of\" phrasing, excessive length (>125 chars), and missing dimensions.",
    category="image_design_studio",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["alt text", "accessibility", "a11y", "images", "html", "seo"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Audit Tags",
    companion_ids=["responsive_srcset_picture_kit", "aria_landmark_structure_lint"],
    steps=[{"id": "main", "title": "Paste HTML Snippet", "subtitle": "Flags WCAG 1.1.1 non-text content issues immediately.", "controls": [{"name": "html_snippet", "label": "HTML Markup", "kind": "prompt_box", "default": "<img src=\"/hero.webp\" alt=\"Image of dashboard\">\n<img src=\"/logo.svg\">\n<img src=\"/chart.png\" alt=\"Quarterly revenue grew 32% from Q1 to Q4\" width=\"800\" height=\"450\">", "required": True}]}],
    fine_tune=[],
)
def run_image_alt_text_quality_lint(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("image_alt_text_quality_lint", "Image Alt-Text Accessibility Auditor", "image_design_studio", ctx, params, files)

@register_tool(
    id="exif_privacy_risk_explainer",
    name="EXIF / GPS Risk Inspector & Guide",
    short_pitch="Inspect uploaded JPEG/SVG buffers for raw EXIF/APP1 headers, GPS markers, and camera tags with privacy.",
    category="image_design_studio",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["exif", "gps", "privacy", "jpeg", "metadata", "audit"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Inspect Risk",
    companion_ids=["image_privacy_optimizer", "document_metadata_scrubber"],
    steps=[{"id": "main", "title": "Drop Image to Scan Headers", "subtitle": "Scans JPEG binary APP1/COM segments without uploading data externally.", "controls": [{"name": "file", "label": "Image File (Optional)", "kind": "drop_zone", "accept": "image/*,.svg"}, {"name": "camera_note", "label": "Optional Asset Context", "kind": "text_input", "default": "Public blog hero upload"}]}],
    fine_tune=[],
)
def run_exif_privacy_risk_explainer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("exif_privacy_risk_explainer", "EXIF / GPS Risk Inspector & Guide", "image_design_studio", ctx, params, files)

@register_tool(
    id="brand_guidelines_sheet_html",
    name="One-Page Brand Guidelines HTML Sheet",
    short_pitch="Generate a clean HTML5 brand style sheet showcasing primary/accent swatches, typography hierarchy, and spacing rules.",
    category="image_design_studio",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["brand", "guidelines", "styleguide", "colors", "typography", "html"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build HTML",
    companion_ids=["brand_palette_swatch_extractor", "design_token_system_studio"],
    steps=[{"id": "main", "title": "Brand Identity Tokens", "subtitle": "Outputs a clean shareable HTML5 brand reference page.", "controls": [{"name": "brand_name", "label": "Brand Name", "kind": "text_input", "default": "Acme Studio", "required": True}, {"name": "primary", "label": "Primary Accent", "kind": "color_picker", "default": "#2563EB"}, {"name": "surface", "label": "Dark Canvas", "kind": "color_picker", "default": "#060C1A"}, {"name": "display_font", "label": "Display Font", "kind": "text_input", "default": "Outfit"}]}],
    fine_tune=[],
)
def run_brand_guidelines_sheet_html(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("brand_guidelines_sheet_html", "One-Page Brand Guidelines HTML Sheet", "image_design_studio", ctx, params, files)
