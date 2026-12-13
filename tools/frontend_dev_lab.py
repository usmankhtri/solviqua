"""
Category 19: Frontend & JS Dev Workbench (tools/frontend_dev_lab.py).
20 registered plugin tools powering Frontend & JS Dev Workbench.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="json_to_typescript_interfaces",
    name="JSON-to-TypeScript Interface Generator",
    short_pitch="Infer clean, strictly typed nested TypeScript interfaces directly from any JSON payload.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["typescript", "json", "interface", "types", "codegen"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Types",
    companion_ids=["typescript_zod_schema_builder", "pydantic_v2_model_builder"],
    steps=[{"id": "main", "title": "Paste Sample JSON", "subtitle": "Detects primitive, array, nullable, and nested object shapes recursively.", "controls": [{"name": "root_name", "label": "Root Interface Name", "kind": "text_input", "default": "WorkspacePayload", "required": True}, {"name": "json_input", "label": "JSON Sample", "kind": "prompt_box", "default": "{\"id\": 42, \"name\": \"Acme Studio\", \"active\": true, \"tags\": [\"pwa\", \"seo\"], \"owner\": {\"email\": \"team@example.com\", \"seats\": 12}}", "required": True}]}],
    fine_tune=[],
)
def run_json_to_typescript_interfaces(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("json_to_typescript_interfaces", "JSON-to-TypeScript Interface Generator", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="css_html_svg_minifier_lab",
    name="HTML / CSS / SVG Minifier",
    short_pitch="Minify HTML, CSS, or SVG source safely by stripping comments and redundant whitespace.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["minify", "css", "html", "svg", "compress", "frontend"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Minify Source",
    companion_ids=["bundle_budget_gzip_estimator", "svg_path_minifier_optimizer"],
    steps=[{"id": "main", "title": "Source Code & Language", "subtitle": "Preserves functional spacing inside quotes and expressions.", "controls": [{"name": "lang", "label": "Source Language", "kind": "chip_select", "default": "css", "options": [{"value": "css", "label": "CSS"}, {"value": "html", "label": "HTML"}, {"value": "svg", "label": "SVG"}]}, {"name": "source", "label": "Code Input", "kind": "prompt_box", "default": "/* Header styles */\n.site-nav {\n  display: flex;\n  align-items: center;\n  gap: 16px;\n  padding: 12px 24px;\n}", "required": True}]}],
    fine_tune=[],
)
def run_css_html_svg_minifier_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("css_html_svg_minifier_lab", "HTML / CSS / SVG Minifier", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="base64_data_uri_studio",
    name="Base64 & Data-URI Encoder/Decoder",
    short_pitch="Encode dropped files or strings into Base64 / CSS Data URIs, or decode Base64 strings.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["base64", "data uri", "encode", "decode", "frontend"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Encode Base64",
    companion_ids=["html_entity_escape_studio", "placeholder_lqip_svg_builder"],
    steps=[{"id": "main", "title": "Drop File or Paste Text", "subtitle": "Supports bidirectional UTF-8 Base64 encoding and safe decoding.", "controls": [{"name": "file", "label": "File to Encode (Optional)", "kind": "drop_zone", "accept": "*/*"}, {"name": "mode", "label": "Operation", "kind": "chip_select", "default": "encode", "options": [{"value": "encode", "label": "Encode -> Base64"}, {"value": "decode", "label": "Decode Base64 -> UTF-8"}]}, {"name": "input_text", "label": "Text Input", "kind": "prompt_box", "default": "Solviqua zero-tracking web utility platform"}]}],
    fine_tune=[],
)
def run_base64_data_uri_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("base64_data_uri_studio", "Base64 & Data-URI Encoder/Decoder", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="tailwind_to_vanilla_css_map",
    name="Tailwind Utility-to-CSS Translator",
    short_pitch="Translate common Tailwind utility class strings into clean semantic vanilla CSS declarations.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["tailwind", "css", "utilities", "convert", "frontend"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Convert CSS",
    companion_ids=["css_specificity_calculator", "css_grid_layout_builder"],
    steps=[{"id": "main", "title": "Utility Classes", "subtitle": "Maps spacing, flex, grid, typography, and color utilities cleanly.", "controls": [{"name": "classes", "label": "Tailwind Classes", "kind": "prompt_box", "default": "flex items-center justify-between gap-4 p-6 rounded-xl text-sm font-semibold", "required": True}]}],
    fine_tune=[],
)
def run_tailwind_to_vanilla_css_map(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("tailwind_to_vanilla_css_map", "Tailwind Utility-to-CSS Translator", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="meta_viewport_social_tester",
    name="Meta Tags & Viewport Head Builder",
    short_pitch="Generate complete SEO, OpenGraph, Twitter Card, canonical, and responsive viewport `<head>` HTML tags.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["meta tags", "opengraph", "viewport", "html", "seo"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Tags",
    companion_ids=["robots_csp_meta_generator", "social_og_banner_svg_studio"],
    steps=[{"id": "main", "title": "Page Identity", "subtitle": "Produces clean copy-ready HTML `<head>` metadata.", "controls": [{"name": "title", "label": "Page Title", "kind": "text_input", "default": "Acme Studio — Interactive Utility Platform", "required": True}, {"name": "description", "label": "Meta Description", "kind": "prompt_box", "default": "Self-hosted progressive web application engineered for fast local workflows."}, {"name": "url", "label": "Canonical URL", "kind": "text_input", "default": "https://example.com/"}]}],
    fine_tune=[],
)
def run_meta_viewport_social_tester(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("meta_viewport_social_tester", "Meta Tags & Viewport Head Builder", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="url_query_params_inspector",
    name="URL & Query String Workbench",
    short_pitch="Parse any URL into protocol, host, path segments, hash, and decoded query parameter JSON table.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Spotlight Bar",
    keywords=["url", "query string", "params", "parse", "decode"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Parse Structure",
    companion_ids=["utm_social_campaign_matrix", "ssrf_url_guard_tester"],
    steps=[{"id": "main", "title": "Enter URL to Inspect", "subtitle": "Handles percent-encoded characters and duplicate query keys cleanly.", "controls": [{"name": "url", "label": "URL String", "kind": "spotlight_input", "default": "https://example.com/search?q=self+hosted+pwa&page=2&sort=recent#results", "required": True}]}],
    fine_tune=[],
)
def run_url_query_params_inspector(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("url_query_params_inspector", "URL & Query String Workbench", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="css_grid_layout_builder",
    name="Responsive CSS Grid Code Builder",
    short_pitch="Generate fluid `repeat(auto-fit, minmax(...))` CSS Grid containers with custom gap and column bounds.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["css grid", "layout", "responsive", "minmax", "css"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Grid",
    companion_ids=["css_flexbox_alignment_lab", "spacing_8pt_grid_generator"],
    steps=[{"id": "main", "title": "Grid Geometry", "subtitle": "Creates zero-media-query responsive card grids.", "controls": [{"name": "min_col_px", "label": "Min Column Width (px)", "kind": "slider", "default": 260, "min_value": 140, "max_value": 480, "step": 20, "unit": "px"}, {"name": "gap_px", "label": "Grid Gap (px)", "kind": "slider", "default": 20, "min_value": 4, "max_value": 48, "step": 4, "unit": "px"}]}],
    fine_tune=[],
)
def run_css_grid_layout_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("css_grid_layout_builder", "Responsive CSS Grid Code Builder", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="css_flexbox_alignment_lab",
    name="CSS Flexbox Alignment Studio",
    short_pitch="Generate clean Flexbox container rules with direction, justify, align, wrap, and gap controls.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["flexbox", "css", "layout", "alignment", "frontend"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate CSS",
    companion_ids=["css_grid_layout_builder", "tailwind_to_vanilla_css_map"],
    steps=[{"id": "main", "title": "Flex Container Controls", "subtitle": "Outputs clean modern Flexbox CSS with `gap`.", "controls": [{"name": "direction", "label": "Direction", "kind": "chip_select", "default": "row", "options": [{"value": "row", "label": "Row"}, {"value": "column", "label": "Column"}]}, {"name": "justify", "label": "Justify Content", "kind": "chip_select", "default": "space-between", "options": [{"value": "flex-start", "label": "Start"}, {"value": "center", "label": "Center"}, {"value": "space-between", "label": "Space Between"}]}, {"name": "align", "label": "Align Items", "kind": "chip_select", "default": "center", "options": [{"value": "stretch", "label": "Stretch"}, {"value": "center", "label": "Center"}, {"value": "flex-start", "label": "Start"}]}]}],
    fine_tune=[],
)
def run_css_flexbox_alignment_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("css_flexbox_alignment_lab", "CSS Flexbox Alignment Studio", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="json_formatter_diff_linter",
    name="JSON Formatter, Sorter & Diff Linter",
    short_pitch="Validate JSON syntax, recursively sort keys alphabetically for clean Git diffs, and report nesting depth.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["json", "format", "pretty", "sort keys", "lint"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Format JSON",
    companion_ids=["json_to_typescript_interfaces", "json_yaml_xml_converter"],
    steps=[{"id": "main", "title": "Raw JSON Input", "subtitle": "Produces deterministic canonical JSON formatting.", "controls": [{"name": "json_text", "label": "JSON Payload", "kind": "prompt_box", "default": "{\"z_flag\":true,\"name\":\"Solviqua\",\"metrics\":{\"latency_ms\":14,\"uptime\":99.98}}", "required": True}]}],
    fine_tune=[],
)
def run_json_formatter_diff_linter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("json_formatter_diff_linter", "JSON Formatter, Sorter & Diff Linter", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="html_entity_escape_studio",
    name="HTML Entity & XSS Escape Workbench",
    short_pitch="Safely escape HTML metacharacters (`<`, `>`, `&`, `\"`, `'`) to prevent XSS injection or decode escaped entities.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["html escape", "xss", "entities", "sanitize", "security"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Escape HTML",
    companion_ids=["base64_data_uri_studio", "csp_header_hardening_builder"],
    steps=[{"id": "main", "title": "HTML / Text Input", "subtitle": "Converts raw strings into safe HTML entities.", "controls": [{"name": "mode", "label": "Mode", "kind": "chip_select", "default": "escape", "options": [{"value": "escape", "label": "Escape HTML Entities"}, {"value": "unescape", "label": "Unescape Entities"}]}, {"name": "text", "label": "Input String", "kind": "prompt_box", "default": "<script>alert(\"xss\")</script> & <strong>safe</strong>", "required": True}]}],
    fine_tune=[],
)
def run_html_entity_escape_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("html_entity_escape_studio", "HTML Entity & XSS Escape Workbench", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="web_component_scaffolder",
    name="Zero-Dependency Web Component Kit",
    short_pitch="Scaffold a clean Shadow DOM Custom Element with observed attributes and CSS slots.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["web component", "custom element", "shadow dom", "javascript"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Scaffold Component",
    companion_ids=["css_keyframes_animation_lab", "json_to_typescript_interfaces"],
    steps=[{"id": "main", "title": "Element Tag & Attributes", "subtitle": "Enforces hyphenated custom element naming per HTML spec.", "controls": [{"name": "tag_name", "label": "Custom Tag Name", "kind": "text_input", "default": "acme-metric-card", "required": True}, {"name": "attrs", "label": "Observed Attributes (comma-separated)", "kind": "text_input", "default": "label, value, trend"}]}],
    fine_tune=[],
)
def run_web_component_scaffolder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("web_component_scaffolder", "Zero-Dependency Web Component Kit", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="css_specificity_calculator",
    name="CSS Selector Specificity Calculator",
    short_pitch="Compute exact `(ID, Class/Attr/Pseudo, Element)` specificity tuples for CSS selectors and rank which rule wins.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["css specificity", "selectors", "cascade", "frontend"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Specificity",
    companion_ids=["tailwind_to_vanilla_css_map", "css_html_svg_minifier_lab"],
    steps=[{"id": "main", "title": "Selectors (1 per line)", "subtitle": "Ranks selectors from highest to lowest cascade weight.", "controls": [{"name": "selectors", "label": "CSS Selectors", "kind": "prompt_box", "default": "#main .card > h2:hover\n.card h2\narticle.featured .card h2.title", "required": True}]}],
    fine_tune=[],
)
def run_css_specificity_calculator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("css_specificity_calculator", "CSS Selector Specificity Calculator", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="typescript_zod_schema_builder",
    name="JSON-to-Zod Runtime Validator",
    short_pitch="Generate strict TypeScript `zod` validation schemas (`z.object(...)`) directly from sample API JSON.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["zod", "typescript", "validation", "schema", "json"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Schema",
    companion_ids=["json_to_typescript_interfaces", "pydantic_v2_model_builder"],
    steps=[{"id": "main", "title": "Sample API Response JSON", "subtitle": "Infers string, number, boolean, array, and nested object schemas.", "controls": [{"name": "schema_name", "label": "Schema Variable Name", "kind": "text_input", "default": "UserProfileSchema", "required": True}, {"name": "json_input", "label": "JSON Sample", "kind": "prompt_box", "default": "{\"id\": \"usr_1\", \"email\": \"dev@example.com\", \"verified\": true, \"roles\": [\"editor\"]}", "required": True}]}],
    fine_tune=[],
)
def run_typescript_zod_schema_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("typescript_zod_schema_builder", "JSON-to-Zod Runtime Validator", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="localstorage_budget_estimator",
    name="Web Storage Quota & JSON Size Lab",
    short_pitch="Measure exact UTF-16 byte footprint of a JSON payload against the 5 MB browser `localStorage` quota.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["localstorage", "quota", "utf16", "json", "browser"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Measure Footprint",
    companion_ids=["bundle_budget_gzip_estimator", "json_formatter_diff_linter"],
    steps=[{"id": "main", "title": "JSON Payload to Measure", "subtitle": "Calculates UTF-8 vs UTF-16 storage cost and remaining quota percentage.", "controls": [{"name": "payload", "label": "JSON State Payload", "kind": "prompt_box", "default": "{\"theme\":\"dark\",\"lang\":\"en\",\"recentTools\":[\"qr_code_svg_studio\",\"cron_humanizer_next_runs\"]}", "required": True}, {"name": "multiplier", "label": "Simulated Record Count", "kind": "slider", "default": 500, "min_value": 1, "max_value": 10000, "step": 50}]}],
    fine_tune=[],
)
def run_localstorage_budget_estimator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("localstorage_budget_estimator", "Web Storage Quota & JSON Size Lab", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="css_keyframes_animation_lab",
    name="CSS @keyframes Motion Snippet Builder",
    short_pitch="Generate smooth GPU-composited (`transform` & `opacity` only) CSS `@keyframes` snippets with reduced-motion fallback.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["keyframes", "css animation", "transform", "motion", "gpu"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate CSS",
    companion_ids=["reduced_motion_css_kit", "web_component_scaffolder"],
    steps=[{"id": "main", "title": "Animation Preset & Timing", "subtitle": "Avoids layout-thrashing properties (`top`/`left`/`width`).", "controls": [{"name": "preset", "label": "Motion Preset", "kind": "chip_select", "default": "fade_up", "options": [{"value": "fade_up", "label": "Fade & Lift"}, {"value": "pulse_soft", "label": "Subtle Pulse"}, {"value": "slide_in", "label": "Slide Reveal"}]}, {"name": "duration_ms", "label": "Duration (ms)", "kind": "slider", "default": 320, "min_value": 100, "max_value": 1500, "step": 20, "unit": "ms"}]}],
    fine_tune=[],
)
def run_css_keyframes_animation_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("css_keyframes_animation_lab", "CSS @keyframes Motion Snippet Builder", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="robots_csp_meta_generator",
    name="Frontend Meta & CSP Policy Builder",
    short_pitch="Compose strict HTML `<meta name=\"robots\">` and `<meta http-equiv=\"Content-Security-Policy\">` directives for static sites.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["robots meta", "csp", "security", "html", "seo"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Directives",
    companion_ids=["meta_viewport_social_tester", "csp_header_hardening_builder"],
    steps=[{"id": "main", "title": "Indexing & Script Policy", "subtitle": "Generates copy-ready head directives.", "controls": [{"name": "indexing", "label": "Crawler Directive", "kind": "chip_select", "default": "index, follow", "options": [{"value": "index, follow", "label": "Public (index, follow)"}, {"value": "noindex, nofollow", "label": "Staging (noindex, nofollow)"}]}, {"name": "allow_inline_style", "label": "Style Policy", "kind": "chip_select", "default": "self", "options": [{"value": "self", "label": "Strict ('self')"}, {"value": "unsafe-inline", "label": "Allow Inline Styles"}]}]}],
    fine_tune=[],
)
def run_robots_csp_meta_generator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("robots_csp_meta_generator", "Frontend Meta & CSP Policy Builder", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="package_json_scripts_auditor",
    name="package.json Scripts & Dep Auditor",
    short_pitch="Inspect a `package.json` file for missing `build`/`lint`/`test` scripts, unpinned `*`/`latest` ranges, and dev/prod separation.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["package.json", "npm", "dependencies", "audit", "node"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Audit package.json",
    companion_ids=["bundle_budget_gzip_estimator", "github_actions_cicd_studio"],
    steps=[{"id": "main", "title": "Drop or Paste package.json", "subtitle": "Flags risky wildcard version ranges and missing lifecycle checks.", "controls": [{"name": "file", "label": "package.json (Optional)", "kind": "drop_zone", "accept": ".json"}, {"name": "pkg_json", "label": "package.json Content", "kind": "prompt_box", "default": "{\"name\":\"acme-web\",\"scripts\":{\"dev\":\"vite\",\"build\":\"vite build\"},\"dependencies\":{\"react\":\"^19.0.0\",\"lodash\":\"latest\"}}"}]}],
    fine_tune=[],
)
def run_package_json_scripts_auditor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("package_json_scripts_auditor", "package.json Scripts & Dep Auditor", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="regex_js_match_visualizer",
    name="JavaScript Regex Match & Group Tester",
    short_pitch="Test JavaScript regular expressions against sample text with ReDoS safety guard, match indices, and capture groups.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["regex", "regexp", "javascript", "match", "groups"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Test Matches",
    companion_ids=["redos_regex_safety_scanner", "email_parser_rule_extractor"],
    steps=[{"id": "main", "title": "Pattern & Sample Text", "subtitle": "Caps execution safely and lists every capture group.", "controls": [{"name": "pattern", "label": "Regex Pattern (without slashes)", "kind": "text_input", "default": "(?<prefix>INV)-(?<year>\\d{4})-(?<seq>\\d+)", "required": True}, {"name": "flags", "label": "Flags", "kind": "text_input", "default": "g"}, {"name": "sample_text", "label": "Test String", "kind": "prompt_box", "default": "Invoices: INV-2026-0014 and INV-2026-0098 processed.", "required": True}]}],
    fine_tune=[],
)
def run_regex_js_match_visualizer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("regex_js_match_visualizer", "JavaScript Regex Match & Group Tester", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="cors_preflight_header_lab",
    name="CORS Preflight Header Configurator",
    short_pitch="Generate least-privilege `Access-Control-Allow-*` response headers and Express/FastAPI CORS middleware without unsafe wildcards.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["cors", "headers", "preflight", "express", "fastapi", "security"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Config",
    companion_ids=["http_security_headers_kit", "api_rate_limit_headers_kit"],
    steps=[{"id": "main", "title": "Allowed Origins & Methods", "subtitle": "Prevents the classic wildcard + credentials security misconfiguration.", "controls": [{"name": "origin", "label": "Allowed Origin", "kind": "text_input", "default": "https://app.example.com", "required": True}, {"name": "methods", "label": "Allowed Methods", "kind": "text_input", "default": "GET, POST, PUT, DELETE"}, {"name": "credentials", "label": "Allow Credentials?", "kind": "chip_select", "default": "true", "options": [{"value": "true", "label": "Yes (Explicit Origin Only)"}, {"value": "false", "label": "No Cookies/Credentials"}]}]}],
    fine_tune=[],
)
def run_cors_preflight_header_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cors_preflight_header_lab", "CORS Preflight Header Configurator", "frontend_dev_lab", ctx, params, files)

@register_tool(
    id="bundle_budget_gzip_estimator",
    name="JS/CSS Bundle Transfer Time Estimator",
    short_pitch="Estimate compressed transfer size and download + parse time across Fast 3G, 4G, and Broadband connections.",
    category="frontend_dev_lab",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["bundle size", "gzip", "brotli", "performance", "lcp"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Estimate Budget",
    companion_ids=["css_html_svg_minifier_lab", "localstorage_budget_estimator"],
    steps=[{"id": "main", "title": "Raw Bundle Sizes (KB)", "subtitle": "Evaluates against the 170 KB gzipped critical-path budget.", "controls": [{"name": "js_kb", "label": "Uncompressed JS (KB)", "kind": "slider", "default": 320, "min_value": 10, "max_value": 3000, "step": 10, "unit": "KB"}, {"name": "css_kb", "label": "Uncompressed CSS (KB)", "kind": "slider", "default": 64, "min_value": 4, "max_value": 500, "step": 4, "unit": "KB"}]}],
    fine_tune=[],
)
def run_bundle_budget_gzip_estimator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("bundle_budget_gzip_estimator", "JS/CSS Bundle Transfer Time Estimator", "frontend_dev_lab", ctx, params, files)
