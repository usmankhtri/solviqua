"""
Category 18: UI/UX, Typography & Accessibility (tools/uiux_accessibility.py).
19 registered plugin tools powering UI/UX, Typography & Accessibility.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="fluid_css_clamp_calculator",
    name="Fluid CSS clamp() Typography Scale",
    short_pitch="Compute exact viewport-fluid CSS `clamp(min, preferred, max)` declarations in `rem` with zero horizontal overflow risk.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["clamp", "fluid typography", "css", "responsive", "rem", "type scale"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate clamp()",
    companion_ids=["modular_type_scale_preview", "design_token_system_studio"],
    steps=[{"id": "main", "title": "Viewport & Font Size Bounds", "subtitle": "Solves exact linear slope and intercept for WCAG 1.4.4 zoom-safe `rem` output.", "controls": [{"name": "min_px", "label": "Min Size (px)", "kind": "slider", "default": 28, "min_value": 12, "max_value": 64, "step": 1, "unit": "px"}, {"name": "max_px", "label": "Max Size (px)", "kind": "slider", "default": 56, "min_value": 16, "max_value": 120, "step": 2, "unit": "px"}, {"name": "min_vw", "label": "Min Viewport (px)", "kind": "slider", "default": 375, "min_value": 320, "max_value": 768, "step": 5, "unit": "px"}, {"name": "max_vw", "label": "Max Viewport (px)", "kind": "slider", "default": 1440, "min_value": 960, "max_value": 1920, "step": 20, "unit": "px"}]}],
    fine_tune=[],
)
def run_fluid_css_clamp_calculator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("fluid_css_clamp_calculator", "Fluid CSS clamp() Typography Scale", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="design_token_system_studio",
    name="Multi-Theme Design Token JSON/CSS Kit",
    short_pitch="Generate W3C Design Tokens JSON and light/dark CSS custom properties from a single brand seed.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["design tokens", "css variables", "w3c", "theme", "dark mode"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Export Tokens",
    companion_ids=["wcag_token_studio", "semantic_color_ramp_builder"],
    steps=[{"id": "main", "title": "System Seed Parameters", "subtitle": "Exports synchronized `:root`, `[data-theme=\"dark\"]`, and W3C JSON.", "controls": [{"name": "prefix", "label": "Token Prefix", "kind": "text_input", "default": "acme", "required": True}, {"name": "accent", "label": "Brand Accent", "kind": "color_picker", "default": "#2563EB"}, {"name": "radius_px", "label": "Base Radius (px)", "kind": "slider", "default": 12, "min_value": 0, "max_value": 24, "step": 2, "unit": "px"}]}],
    fine_tune=[],
)
def run_design_token_system_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("design_token_system_studio", "Multi-Theme Design Token JSON/CSS Kit", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="svg_path_minifier_optimizer",
    name="SVG Path & Attribute Optimizer",
    short_pitch="Drop or paste SVG markup to strip editor namespaces, round excessive decimal precision, remove comments.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["svg", "minify", "optimize", "svgo", "vector", "cleanup"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Optimize Markup",
    companion_ids=["image_privacy_optimizer", "svg_sprite_sheet_compiler"],
    steps=[{"id": "main", "title": "Drop SVG File or Paste Markup", "subtitle": "Rounds coordinates to 2 decimals and strips unsafe `<script>` blocks.", "controls": [{"name": "file", "label": "SVG File (Optional)", "kind": "drop_zone", "accept": ".svg"}, {"name": "svg_input", "label": "SVG Markup", "kind": "prompt_box", "default": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 120 120\"><!-- exported --><path d=\"M 10.12345 20.98765 L 110.55555 20.11111 L 60.00001 105.43210 Z\" fill=\"#2563EB\"/></svg>"}]}],
    fine_tune=[],
)
def run_svg_path_minifier_optimizer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("svg_path_minifier_optimizer", "SVG Path & Attribute Optimizer", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="modular_type_scale_preview",
    name="Modular Typography Scale SVG Preview",
    short_pitch="Generate a visual typographic hierarchy specimen with CSS tokens.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["typography", "type scale", "modular", "ratio", "css", "svg"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Render SVG",
    companion_ids=["fluid_css_clamp_calculator", "line_height_measure_auditor"],
    steps=[{"id": "main", "title": "Base Size & Harmonic Ratio", "subtitle": "Previews h1 through caption steps with exact `rem` and `px` values.", "controls": [{"name": "base_px", "label": "Body Base (px)", "kind": "slider", "default": 16, "min_value": 14, "max_value": 20, "step": 1, "unit": "px"}, {"name": "ratio", "label": "Scale Ratio", "kind": "chip_select", "default": "1.25", "options": [{"value": "1.125", "label": "Major Second (1.125)"}, {"value": "1.2", "label": "Minor Third (1.200)"}, {"value": "1.25", "label": "Major Third (1.250)"}, {"value": "1.333", "label": "Perfect Fourth (1.333)"}]}]}],
    fine_tune=[],
)
def run_modular_type_scale_preview(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("modular_type_scale_preview", "Modular Typography Scale SVG Preview", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="spacing_8pt_grid_generator",
    name="4pt / 8pt Spatial Rhythm Scale",
    short_pitch="Generate a clean geometric spacing token scale in `px` and `rem` with Tailwind mapping.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["spacing", "8pt grid", "rhythm", "layout", "css tokens"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Tokens",
    companion_ids=["design_token_system_studio", "border_radius_harmony_calc"],
    steps=[{"id": "main", "title": "Base Spatial Unit", "subtitle": "Ensures consistent vertical and horizontal cadence across UI layouts.", "controls": [{"name": "unit_px", "label": "Base Grid Unit", "kind": "chip_select", "default": "4", "options": [{"value": "4", "label": "4px Micro Grid"}, {"value": "8", "label": "8px Macro Grid"}]}]}],
    fine_tune=[],
)
def run_spacing_8pt_grid_generator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("spacing_8pt_grid_generator", "4pt / 8pt Spatial Rhythm Scale", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="aria_landmark_structure_lint",
    name="HTML ARIA & Landmark Tree Auditor",
    short_pitch="Inspect raw HTML markup for `<main>`, `<nav>`, heading skips, unlabeled buttons, and invalid clickable `<div>` anti-patterns.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["aria", "landmarks", "a11y", "accessibility", "wcag", "html"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Audit Semantics",
    companion_ids=["accessible_form_markup_kit", "image_alt_text_quality_lint"],
    steps=[{"id": "main", "title": "Paste Page HTML Fragment", "subtitle": "Surfaces concrete WCAG 2.2 structural accessibility findings.", "controls": [{"name": "html_code", "label": "HTML Fragment", "kind": "prompt_box", "default": "<header><nav><a href=\"/\">Home</a></nav></header><main><h1>Dashboard</h1><h3>Skipped H2</h3><div onclick=\"save()\">Save</div><button aria-label=\"Close\">X</button></main>", "required": True}]}],
    fine_tune=[],
)
def run_aria_landmark_structure_lint(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("aria_landmark_structure_lint", "HTML ARIA & Landmark Tree Auditor", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="focus_ring_contrast_checker",
    name="WCAG 2.2 Focus Ring Contrast Lab",
    short_pitch="Verify WCAG 2.2 Focus Appearance (>=3:1 non-text contrast) between focus outline, button fill, and page canvas.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["focus ring", "wcag 2.2", "keyboard", "contrast", "a11y"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Audit Visibility",
    companion_ids=["wcag_token_studio", "touch_target_size_auditor"],
    steps=[{"id": "main", "title": "Focus Indicator Colors", "subtitle": "Checks both ring-vs-canvas and ring-vs-control contrast ratios.", "controls": [{"name": "ring_hex", "label": "Focus Outline Color", "kind": "color_picker", "default": "#60A5FA"}, {"name": "canvas_hex", "label": "Page Background", "kind": "color_picker", "default": "#060C1A"}, {"name": "control_hex", "label": "Control Surface", "kind": "color_picker", "default": "#2563EB"}]}],
    fine_tune=[],
)
def run_focus_ring_contrast_checker(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("focus_ring_contrast_checker", "WCAG 2.2 Focus Ring Contrast Lab", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="touch_target_size_auditor",
    name="WCAG 2.2 Tap Target Size Checker",
    short_pitch="Evaluate interactive button dimensions against WCAG 2.2 AA (24×24px), Apple HIG (44×44px), and Material (48×48px) targets.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["tap target", "touch", "wcag 2.2", "mobile", "hig"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Evaluate Sizes",
    companion_ids=["focus_ring_contrast_checker", "spacing_8pt_grid_generator"],
    steps=[{"id": "main", "title": "Control Dimensions & Spacing", "subtitle": "Computes exact hit-area adequacy and recommended padding fixes.", "controls": [{"name": "width_px", "label": "Button Width (px)", "kind": "slider", "default": 36, "min_value": 12, "max_value": 120, "step": 2, "unit": "px"}, {"name": "height_px", "label": "Button Height (px)", "kind": "slider", "default": 36, "min_value": 12, "max_value": 96, "step": 2, "unit": "px"}, {"name": "gap_px", "label": "Gap to Adjacent Target (px)", "kind": "slider", "default": 8, "min_value": 0, "max_value": 32, "step": 2, "unit": "px"}]}],
    fine_tune=[],
)
def run_touch_target_size_auditor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("touch_target_size_auditor", "WCAG 2.2 Tap Target Size Checker", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="elevation_shadow_scale_lab",
    name="Layered CSS Elevation Shadow Studio",
    short_pitch="Generate natural multi-layered CSS `box-shadow` elevation tokens tuned for light or dark surfaces.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["box-shadow", "elevation", "shadows", "css", "depth"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate CSS",
    companion_ids=["design_token_system_studio", "border_radius_harmony_calc"],
    steps=[{"id": "main", "title": "Surface Lighting Mode", "subtitle": "Avoids muddy single-blur shadows by pairing ambient and key layers.", "controls": [{"name": "mode", "label": "Surface Lighting", "kind": "chip_select", "default": "dark", "options": [{"value": "light", "label": "Crisp Light Surface"}, {"value": "dark", "label": "Deep Navy Surface"}]}, {"name": "tint", "label": "Shadow Tint", "kind": "color_picker", "default": "#020617"}]}],
    fine_tune=[],
)
def run_elevation_shadow_scale_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("elevation_shadow_scale_lab", "Layered CSS Elevation Shadow Studio", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="border_radius_harmony_calc",
    name="Nested Corner Radius Concentric Calc",
    short_pitch="Compute mathematically concentric inner/outer border radii so nested cards never look awkward.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["border-radius", "concentric", "ui", "cards", "css"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Radii",
    companion_ids=["spacing_8pt_grid_generator", "elevation_shadow_scale_lab"],
    steps=[{"id": "main", "title": "Inner Radius & Container Padding", "subtitle": "Renders an exact geometric SVG preview of concentric corners.", "controls": [{"name": "inner_radius", "label": "Inner Element Radius (px)", "kind": "slider", "default": 10, "min_value": 0, "max_value": 32, "step": 2, "unit": "px"}, {"name": "padding_px", "label": "Container Padding (px)", "kind": "slider", "default": 12, "min_value": 4, "max_value": 40, "step": 2, "unit": "px"}]}],
    fine_tune=[],
)
def run_border_radius_harmony_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("border_radius_harmony_calc", "Nested Corner Radius Concentric Calc", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="line_height_measure_auditor",
    name="Optimal Reading Measure (45–75ch) Lab",
    short_pitch="Calculate ideal `max-width` in pixels and `line-height` ratio for comfortable long-form reading across desktop and mobile.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["measure", "line-height", "typography", "readability", "ch"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Measure",
    companion_ids=["modular_type_scale_preview", "fluid_css_clamp_calculator"],
    steps=[{"id": "main", "title": "Body Font Parameters", "subtitle": "Enforces the classic 55–70 character optimal line length.", "controls": [{"name": "font_px", "label": "Body Font Size (px)", "kind": "slider", "default": 16, "min_value": 13, "max_value": 24, "step": 1, "unit": "px"}, {"name": "chars_per_line", "label": "Target Characters / Line", "kind": "slider", "default": 65, "min_value": 35, "max_value": 110, "step": 1, "unit": "ch"}]}],
    fine_tune=[],
)
def run_line_height_measure_auditor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("line_height_measure_auditor", "Optimal Reading Measure (45–75ch) Lab", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="reduced_motion_css_kit",
    name="prefers-reduced-motion Safe CSS Kit",
    short_pitch="Generate WCAG 2.3.3 compliant CSS transition helpers and React hook snippet.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["reduced motion", "a11y", "css", "animations", "wcag"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Kit",
    companion_ids=["aria_landmark_structure_lint", "design_token_system_studio"],
    steps=[{"id": "main", "title": "Animation Duration Baseline", "subtitle": "Provides safe opacity-only fallbacks when reduced motion is enabled.", "controls": [{"name": "duration_ms", "label": "Standard Transition (ms)", "kind": "slider", "default": 180, "min_value": 80, "max_value": 500, "step": 20, "unit": "ms"}]}],
    fine_tune=[],
)
def run_reduced_motion_css_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("reduced_motion_css_kit", "prefers-reduced-motion Safe CSS Kit", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="semantic_color_ramp_builder",
    name="50–950 Tonal Color Ramp Generator",
    short_pitch="Generate an 11-step perceptually balanced Tailwind-style 50–950 color ramp with SVG preview and CSS custom properties.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["color ramp", "shades", "tailwind", "50-950", "palette", "svg"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Ramp",
    companion_ids=["wcag_token_studio", "design_token_system_studio"],
    steps=[{"id": "main", "title": "Midtone 500 Seed Color", "subtitle": "Interpolates luminance smoothly from crisp 50 tint to deep 950 shade.", "controls": [{"name": "token_name", "label": "Scale Name", "kind": "text_input", "default": "brand", "required": True}, {"name": "seed_hex", "label": "Base 500 Hex", "kind": "color_picker", "default": "#2563EB"}]}],
    fine_tune=[],
)
def run_semantic_color_ramp_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("semantic_color_ramp_builder", "50–950 Tonal Color Ramp Generator", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="accessible_form_markup_kit",
    name="WCAG Form Error & Label Pattern Kit",
    short_pitch="Generate accessible HTML form field patterns with `aria-describedby`, `aria-invalid`, `role=\"alert\"`, and visible `<label>` bindings.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["form", "a11y", "aria-describedby", "wcag", "labels", "html"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Form",
    companion_ids=["aria_landmark_structure_lint", "focus_ring_contrast_checker"],
    steps=[{"id": "main", "title": "Field Specification", "subtitle": "Eliminates placeholder-only inputs and unannounced validation errors.", "controls": [{"name": "field_id", "label": "Field ID", "kind": "text_input", "default": "work_email", "required": True}, {"name": "label_text", "label": "Visible Label", "kind": "text_input", "default": "Work Email Address", "required": True}, {"name": "help_text", "label": "Helper Hint", "kind": "text_input", "default": "Used only for invoice receipts and workspace alerts."}]}],
    fine_tune=[],
)
def run_accessible_form_markup_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("accessible_form_markup_kit", "WCAG Form Error & Label Pattern Kit", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="keyboard_shortcut_map_html",
    name="Accessible Keyboard Shortcut Matrix",
    short_pitch="Build a clean semantic `<kbd>` shortcut reference table in HTML5 with macOS and Windows/Linux modifiers.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["keyboard", "shortcuts", "kbd", "accessibility", "cheatsheet"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Matrix",
    companion_ids=["focus_ring_contrast_checker", "aria_landmark_structure_lint"],
    steps=[{"id": "main", "title": "Shortcut Entries (Action | Key)", "subtitle": "Formats crisp accessible `<kbd>` tables ready for help modals.", "controls": [{"name": "shortcuts_text", "label": "Shortcuts (Action | Key per line)", "kind": "prompt_box", "default": "Open Command Search | K\nRun Active Tool | Enter\nToggle Solviqua Assist | /\nClose Active Drawer | Escape", "required": True}]}],
    fine_tune=[],
)
def run_keyboard_shortcut_map_html(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("keyboard_shortcut_map_html", "Accessible Keyboard Shortcut Matrix", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="zindex_layer_registry_builder",
    name="Deterministic CSS Z-Index Token Map",
    short_pitch="Eliminate `z-index: 999999` wars with a structured CSS stacking-context token registry covering base, sticky, drawer.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["z-index", "stacking", "css", "tokens", "layers"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Scale",
    companion_ids=["design_token_system_studio", "elevation_shadow_scale_lab"],
    steps=[{"id": "main", "title": "Step Increment", "subtitle": "Produces clean named layers with room for intermediate overlays.", "controls": [{"name": "step_size", "label": "Layer Step Interval", "kind": "slider", "default": 10, "min_value": 5, "max_value": 100, "step": 5}]}],
    fine_tune=[],
)
def run_zindex_layer_registry_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("zindex_layer_registry_builder", "Deterministic CSS Z-Index Token Map", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="font_pairing_preview_svg",
    name="Display & Body Font Pairing Card SVG",
    short_pitch="Render a clean editorial specimen SVG testing heading, lead, body, and monospace pairings side-by-side.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["font pairing", "typography", "specimen", "svg", "ui"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Render SVG",
    companion_ids=["modular_type_scale_preview", "brand_guidelines_sheet_html"],
    steps=[{"id": "main", "title": "Typography Pairing", "subtitle": "Previews visual contrast between display headline and body prose.", "controls": [{"name": "display_font", "label": "Display Font Family", "kind": "text_input", "default": "Outfit", "required": True}, {"name": "body_font", "label": "Body Font Family", "kind": "text_input", "default": "Plus Jakarta Sans", "required": True}, {"name": "headline", "label": "Sample Headline", "kind": "text_input", "default": "Precision Interfaces Built for Clarity"}]}],
    fine_tune=[],
)
def run_font_pairing_preview_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("font_pairing_preview_svg", "Display & Body Font Pairing Card SVG", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="rtl_logical_css_converter",
    name="Physical-to-Logical CSS RTL Converter",
    short_pitch="Automatically convert physical CSS properties (`margin-left`, `padding-right`, `left`, `text-align: left`) into RTL-safe logical properties (`margin-inline-start`, etc.).",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["rtl", "css logical properties", "i18n", "arabic", "urdu", "css"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Convert CSS",
    companion_ids=["rtl_bilingual_document_builder", "design_token_system_studio"],
    steps=[{"id": "main", "title": "Paste Physical CSS", "subtitle": "Rewrites directional CSS rules so Arabic & Urdu layouts mirror automatically.", "controls": [{"name": "css_text", "label": "CSS Rules", "kind": "prompt_box", "default": ".card {\n  margin-left: 16px;\n  padding-right: 24px;\n  border-left: 3px solid #2563EB;\n  text-align: left;\n}", "required": True}]}],
    fine_tune=[],
)
def run_rtl_logical_css_converter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("rtl_logical_css_converter", "Physical-to-Logical CSS RTL Converter", "uiux_accessibility", ctx, params, files)

@register_tool(
    id="ux_heuristic_audit_scorecard",
    name="Nielsen 10-Heuristic UX Scorecard",
    short_pitch="Score a web application across Jakob Nielsen’s 10 usability heuristics to produce a weighted UX.",
    category="uiux_accessibility",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["ux", "heuristics", "usability", "nielsen", "audit", "scorecard"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Scorecard",
    companion_ids=["aria_landmark_structure_lint", "touch_target_size_auditor"],
    steps=[{"id": "main", "title": "Core Usability Ratings (1–5)", "subtitle": "Highlights lowest-scoring usability pillars for immediate sprint action.", "controls": [{"name": "product_name", "label": "Product / Flow Audited", "kind": "text_input", "default": "Checkout & Workspace Flow", "required": True}, {"name": "visibility", "label": "System Status Visibility (1–5)", "kind": "slider", "default": 4, "min_value": 1, "max_value": 5, "step": 1}, {"name": "error_prev", "label": "Error Prevention & Recovery (1–5)", "kind": "slider", "default": 3, "min_value": 1, "max_value": 5, "step": 1}, {"name": "consistency", "label": "Consistency & Standards (1–5)", "kind": "slider", "default": 5, "min_value": 1, "max_value": 5, "step": 1}, {"name": "minimalism", "label": "Aesthetic & Minimalist Design (1–5)", "kind": "slider", "default": 4, "min_value": 1, "max_value": 5, "step": 1}]}],
    fine_tune=[],
)
def run_ux_heuristic_audit_scorecard(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("ux_heuristic_audit_scorecard", "Nielsen 10-Heuristic UX Scorecard", "uiux_accessibility", ctx, params, files)
