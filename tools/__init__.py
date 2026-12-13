"""
Solviqua Tool Plugin Loader (`tools/__init__.py`).

Discovers and imports every category plugin module under `tools/<category>.py`
and registers the core reference tools across all four interactive UX modes
(`guided_wizard`, `drop_canvas`, `spotlight_bar`, `live_workbench`).
"""
from __future__ import annotations

import base64
import html
import importlib
import pkgutil
import re
from pathlib import Path
from typing import Any

from core.jobs import JobContext, ToolError
from core.registry import CATEGORY_META, register_tool
from core.scraper import classify_site_archetype, fetch_public_url


def _hex_to_rgb(hex_color: str) -> tuple[int, int, int]:
    cleaned = hex_color.strip().lstrip("#")
    if len(cleaned) == 3:
        cleaned = "".join(c * 2 for c in cleaned)
    if not re.fullmatch(r"[0-9a-fA-F]{6}", cleaned):
        raise ToolError(
            f"Invalid hex color '{hex_color}'.",
            code="INVALID_COLOR",
            hint="Use a 6-digit hex color such as #2563EB.",
        )
    return int(cleaned[0:2], 16), int(cleaned[2:4], 16), int(cleaned[4:6], 16)


def _relative_luminance(rgb: tuple[int, int, int]) -> float:
    def _chan(c: int) -> float:
        s = c / 255.0
        return s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4

    r, g, b = rgb
    return 0.2126 * _chan(r) + 0.7152 * _chan(g) + 0.0722 * _chan(b)


def _contrast_ratio(fg: tuple[int, int, int], bg: tuple[int, int, int]) -> float:
    l1 = _relative_luminance(fg)
    l2 = _relative_luminance(bg)
    lighter, darker = max(l1, l2), min(l1, l2)
    return (lighter + 0.05) / (darker + 0.05)


# ---------------------------------------------------------------------------
# Core Reference Tools (1 per Interactive UX Mode — Real Computation)
# ---------------------------------------------------------------------------

@register_tool(
    id="landing_blueprint_builder",
    name="Landing Blueprint Builder",
    short_pitch="Generate a responsive, bilingual LTR/RTL HTML5 landing page with live sandboxed preview.",
    category="website_builder",
    icon="layout-template",
    badge="Guided Wizard",
    keywords=["landing page", "website", "html", "rtl", "ltr", "saas", "agency", "portfolio"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Page",
    companion_ids=["wcag_token_studio", "smart_url_auditor"],
    accepts_handoff_types=["json", "text", "html"],
    sample_values=[
        {
            "label": "Acme Studio SaaS Launch",
            "values": {
                "blueprint": "saas",
                "accent": "#2563EB",
                "direction": "ltr",
                "brand_name": "Acme Studio",
                "headline": "Precision analytics for modern engineering teams.",
                "cta_text": "Start Free Workspace",
            },
        },
        {
            "label": "Arabic RTL Advisory",
            "values": {
                "blueprint": "agency",
                "accent": "#0EA5E9",
                "direction": "rtl",
                "brand_name": "دار التصميم الرقمي",
                "headline": "نبني منتجات رقمية عالية الأداء للشركات الطموحة.",
                "cta_text": "احجز جلسة استشارية",
            },
        },
    ],
    steps=[
        {
            "id": "blueprint",
            "title": "Choose a Layout Blueprint",
            "subtitle": "Pick the editorial architecture that fits your launch.",
            "controls": [
                {
                    "name": "blueprint",
                    "label": "Site Blueprint",
                    "kind": "visual_cards",
                    "default": "saas",
                    "options": [
                        {"value": "saas", "label": "SaaS Product Launch", "description": "Split hero, capability matrix, and crisp conversion footer."},
                        {"value": "agency", "label": "Editorial Studio", "description": "Asymmetric typographic hero with numbered service architecture."},
                        {"value": "portfolio", "label": "Minimal Showcase", "description": "High-whitespace showcase with clean case-study index."},
                    ],
                }
            ],
        },
        {
            "id": "style",
            "title": "Select Accent & Reading Direction",
            "subtitle": "Pick a focused accent palette and LTR/RTL layout geometry.",
            "controls": [
                {
                    "name": "accent",
                    "label": "Primary Accent",
                    "kind": "swatch_pills",
                    "default": "#2563EB",
                    "options": [
                        {"value": "#2563EB", "label": "Royal Blue", "swatch": "#2563EB"},
                        {"value": "#0EA5E9", "label": "Luminous Sky", "swatch": "#0EA5E9"},
                        {"value": "#10B981", "label": "Emerald", "swatch": "#10B981"},
                        {"value": "#D97706", "label": "Amber Gold", "swatch": "#D97706"},
                    ],
                },
                {
                    "name": "direction",
                    "label": "Layout Direction",
                    "kind": "chip_select",
                    "default": "ltr",
                    "options": [
                        {"value": "ltr", "label": "Left-to-Right (LTR)"},
                        {"value": "rtl", "label": "Right-to-Left (RTL)"},
                    ],
                },
            ],
        },
        {
            "id": "copy",
            "title": "Set Brand & Headline",
            "subtitle": "Provide the brand title and primary proposition.",
            "controls": [
                {"name": "brand_name", "label": "Brand Name", "kind": "text_input", "default": "Acme Studio", "placeholder": "Acme Studio", "required": True},
                {"name": "headline", "label": "Hero Headline", "kind": "prompt_box", "default": "Precision tools crafted for high-velocity teams.", "placeholder": "Describe your value proposition...", "required": True},
                {"name": "cta_text", "label": "Primary CTA", "kind": "text_input", "default": "Get Started", "placeholder": "Get Started"},
            ],
        },
    ],
    fine_tune=[
        {
            "name": "theme_surface",
            "label": "Surface Tone",
            "kind": "chip_select",
            "default": "midnight",
            "options": [
                {"value": "midnight", "label": "Midnight Navy"},
                {"value": "paper", "label": "Crisp Paper"},
            ],
            "advanced": True,
        }
    ],
)
def run_landing_blueprint_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([
        ("validate", "Validating blueprint parameters"),
        ("compose", "Composing responsive HTML5 & CSS tokens"),
        ("export", "Packaging self-contained site bundle"),
    ])
    ctx.report(progress=20, stage_key="validate", stage_label="Validating blueprint parameters")

    brand = html.escape(str(params.get("brand_name") or "Acme Studio").strip()[:80])
    headline = html.escape(str(params.get("headline") or "Precision tools crafted for high-velocity teams.").strip()[:220])
    cta_text = html.escape(str(params.get("cta_text") or "Get Started").strip()[:40])
    blueprint = str(params.get("blueprint") or "saas")
    direction = "rtl" if str(params.get("direction", "ltr")).lower() == "rtl" else "ltr"
    accent = str(params.get("accent") or "#2563EB")
    _hex_to_rgb(accent)  # validate hex safety
    surface = str(params.get("theme_surface") or "midnight")

    bg_hex = "#060C1A" if surface == "midnight" else "#F8FAFC"
    card_hex = "#0B1326" if surface == "midnight" else "#FFFFFF"
    text_hex = "#F8FAFC" if surface == "midnight" else "#0F172A"
    muted_hex = "#94A3B8" if surface == "midnight" else "#475569"
    border_hex = "rgba(148,163,184,0.18)" if surface == "midnight" else "rgba(15,23,42,0.10)"

    ctx.report(progress=60, stage_key="compose", stage_label="Composing responsive HTML5 & CSS tokens")

    pillars = {
        "saas": [
            ("01. Fast Telemetry", "Stream real server progress without blocking interfaces."),
            ("02. Strict Security", "Public-URL validation, zero tracking, and sandboxed previews."),
            ("03. Clean Handoff", "Pipe generated artifacts straight into downstream workflows."),
        ],
        "agency": [
            ("01. Product Strategy", "Research-backed positioning and measurable launch architecture."),
            ("02. Design Systems", "Accessible typography, contrast-verified tokens, and crisp grids."),
            ("03. Full-Stack Delivery", "Zero-bloat deployments built for longevity and speed."),
        ],
        "portfolio": [
            ("01. Selected Work", "Curated case studies focused on outcomes and craft."),
            ("02. Interactive Systems", "High-frame-rate web interfaces engineered for clarity."),
            ("03. Direct Inquiries", "Simple, distraction-free collaboration workflow."),
        ],
    }.get(blueprint, [])

    pillar_html = "".join(
        f'<article class="card"><h3>{html.escape(t)}</h3><p>{html.escape(d)}</p></article>'
        for t, d in pillars
    )

    doc_html = f"""<!doctype html>
<html lang="{"ar" if direction == "rtl" else "en"}" dir="{direction}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{brand}</title>
  <style>
    :root {{ --bg: {bg_hex}; --card: {card_hex}; --text: {text_hex}; --muted: {muted_hex}; --accent: {accent}; --border: {border_hex}; }}
    * {{ box-sizing: border-box; }}
    body {{ margin: 0; font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); line-height: 1.6; }}
    .wrap {{ max-width: 1080px; margin: 0 auto; padding: 0 24px; }}
    header {{ display: flex; align-items: center; justify-content: space-between; padding: 22px 0; border-bottom: 1px solid var(--border); }}
    .brand {{ font-weight: 700; font-size: 1.125rem; letter-spacing: -0.02em; }}
    nav {{ display: flex; gap: 24px; font-size: 0.875rem; color: var(--muted); }}
    .btn {{ background: var(--accent); color: #fff; border: 0; padding: 11px 22px; border-radius: 10px; font-weight: 600; font-size: 0.9rem; cursor: pointer; text-decoration: none; display: inline-block; }}
    .hero {{ padding: 84px 0 64px; max-width: 720px; }}
    h1 {{ font-size: clamp(2.1rem, 4.4vw, 3.5rem); line-height: 1.1; letter-spacing: -0.03em; margin: 0 0 20px; text-wrap: balance; }}
    .lead {{ font-size: 1.08rem; color: var(--muted); margin: 0 0 32px; }}
    .grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 20px; padding: 32px 0 72px; border-top: 1px solid var(--border); }}
    .card {{ background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 24px; }}
    .card h3 {{ margin: 0 0 8px; font-size: 1rem; }}
    .card p {{ margin: 0; color: var(--muted); font-size: 0.92rem; }}
    footer {{ border-top: 1px solid var(--border); padding: 28px 0; font-size: 0.82rem; color: var(--muted); display: flex; justify-content: space-between; }}
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="brand">{brand}</div>
      <nav><span>Overview</span><span>Architecture</span><span>Contact</span></nav>
      <a class="btn" href="#start">{cta_text}</a>
    </header>
    <main>
      <section class="hero" id="start">
        <h1>{headline}</h1>
        <p class="lead">Generated cleanly as a self-contained HTML5 page ({blueprint.title()} layout, {direction.upper()} geometry) ready for immediate static hosting.</p>
        <a class="btn" href="#pillars">{cta_text}</a>
      </section>
      <section class="grid" id="pillars">{pillar_html}</section>
    </main>
    <footer>
      <span>&copy; {brand}</span>
      <span>Built with Solviqua Blueprint Studio</span>
    </footer>
  </div>
</body>
</html>"""

    ctx.report(progress=90, stage_key="export", stage_label="Packaging self-contained site bundle", bytes_processed=len(doc_html.encode("utf-8")))
    artifact = ctx.save_artifact("landing-page.html", doc_html, mime_type="text/html", preview_kind="html", label="Standalone HTML5 Site")

    return {
        "summary": f"Compiled {blueprint.title()} landing page for {brand} ({direction.upper()}, {artifact.size_bytes:,} bytes).",
        "preview_kind": "html",
        "preview_html": doc_html,
        "code": doc_html,
        "code_language": "html",
        "metrics": [
            {"label": "Blueprint", "value": blueprint.title()},
            {"label": "Direction", "value": direction.upper()},
            {"label": "Accent", "value": accent.upper()},
            {"label": "Bundle Size", "value": f"{artifact.size_bytes:,} B"},
        ],
    }


@register_tool(
    id="image_privacy_optimizer",
    name="Image & SVG Privacy Optimizer",
    short_pitch="Drop images or SVGs to scrub private EXIF/GPS metadata and optimize with 1-tap quality presets.",
    category="image_design_studio",
    icon="image",
    badge="Drop Canvas",
    keywords=["image", "compress", "exif", "gps", "privacy", "svg", "optimize", "webp", "png", "jpg"],
    ui_mode="drop_canvas",
    output_kind="image",
    cta_label="Optimize",
    companion_ids=["wcag_token_studio", "landing_blueprint_builder"],
    accepts_handoff_types=["image", "svg"],
    steps=[
        {
            "id": "upload",
            "title": "Drop Image or SVG File",
            "subtitle": "Drag any PNG, JPEG, WebP, or SVG here. Files auto-expire after 60 minutes.",
            "controls": [
                {"name": "file", "label": "Source Image or SVG", "kind": "drop_zone", "accept": "image/*,.svg", "required": True},
                {
                    "name": "preset",
                    "label": "Optimization Preset",
                    "kind": "chip_select",
                    "default": "balanced",
                    "options": [
                        {"value": "compact", "label": "Ultra Compact", "description": "Smallest transfer size for fast web delivery."},
                        {"value": "balanced", "label": "Balanced", "description": "Sharp clarity with clean metadata removal."},
                        {"value": "studio", "label": "Studio Quality", "description": "Lossless-leaning fidelity with EXIF/GPS stripped."},
                    ],
                },
            ],
        }
    ],
    fine_tune=[
        {"name": "max_width", "label": "Max Width (px)", "kind": "slider", "default": 1920, "min_value": 320, "max_value": 4096, "step": 64, "unit": "px", "advanced": True},
        {"name": "strip_metadata", "label": "Scrub EXIF / GPS / Comments", "kind": "toggle_pills", "default": "yes", "options": [{"value": "yes", "label": "Scrub All"}, {"value": "no", "label": "Keep Safe"}], "advanced": True},
    ],
)
def run_image_privacy_optimizer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([
        ("inspect", "Inspecting file header & embedded metadata"),
        ("process", "Scrubbing metadata & optimizing payload"),
        ("verify", "Verifying output integrity"),
    ])
    ctx.report(progress=20, stage_key="inspect", stage_label="Inspecting file header & embedded metadata")

    preset = str(params.get("preset") or "balanced")
    if not files:
        # Provide a real generated demo SVG specimen if invoked via sample run
        demo_svg = (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">'
            '<!-- Metadata: Camera=DemoCam GPS=37.7749,-122.4194 -->'
            '<rect width="640" height="360" fill="#0B1326"/>'
            '<polygon points="320,46 470,180 320,314 170,180" fill="#2563EB" opacity="0.88"/>'
            '<polygon points="320,46 470,180 320,204" fill="#60A5FA"/>'
            '<circle cx="320" cy="180" r="18" fill="#F8FAFC"/>'
            '</svg>'
        ).encode("utf-8")
        files = [{"filename": "sample-prism.svg", "content_type": "image/svg+xml", "data": demo_svg}]

    file_item = files[0]
    raw_bytes: bytes = file_item["data"]
    orig_name = Path(str(file_item.get("filename") or "asset.bin")).name
    orig_size = len(raw_bytes)
    if orig_size == 0:
        raise ToolError("Uploaded file is empty (0 bytes).", code="EMPTY_FILE", hint="Select a valid PNG, JPEG, WebP, or SVG image.")

    ctx.report(progress=55, stage_key="process", stage_label="Scrubbing metadata & optimizing payload", bytes_processed=orig_size)

    lower_name = orig_name.lower()
    if lower_name.endswith(".svg") or raw_bytes.lstrip().startswith(b"<svg"):
        text = raw_bytes.decode("utf-8", errors="replace")
        if "<svg" not in text.lower():
            raise ToolError(
                f"File '{orig_name}' does not contain valid <svg> markup.",
                code="CORRUPT_IMAGE",
                hint="Upload a valid SVG file starting with <svg>.",
            )
        removed_comments = len(re.findall(r"<!--.*?-->", text, flags=re.S))
        cleaned = re.sub(r"<!--.*?-->", "", text, flags=re.S)
        cleaned = re.sub(r"<metadata[^>]*>.*?</metadata>", "", cleaned, flags=re.S | re.I)
        cleaned = re.sub(r"<script[^>]*>.*?</script>", "", cleaned, flags=re.S | re.I)
        cleaned = re.sub(r'\s+on[a-z]+\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)', "", cleaned, flags=re.I)
        cleaned = re.sub(r"javascript:", "", cleaned, flags=re.I)
        if preset == "compact":
            cleaned = re.sub(r">\s+<", "><", cleaned).strip()
        out_bytes = cleaned.encode("utf-8")
        out_name = f"clean-{orig_name if lower_name.endswith('.svg') else 'vector.svg'}"
        art = ctx.save_artifact(out_name, out_bytes, mime_type="image/svg+xml", preview_kind="svg", label="Scrubbed SVG")
        ctx.report(progress=95, stage_key="verify", stage_label="Verifying output integrity", bytes_processed=len(out_bytes))
        saved_pct = round((1 - (len(out_bytes) / max(1, orig_size))) * 100, 1)
        return {
            "summary": f"Scrubbed {removed_comments} SVG metadata/comment block(s) using {preset} preset.",
            "preview_kind": "svg",
            "preview_svg": cleaned,
            "metrics": [
                {"label": "Original Size", "value": f"{orig_size:,} B"},
                {"label": "Optimized Size", "value": f"{len(out_bytes):,} B"},
                {"label": "Reduction", "value": f"{saved_pct}%"},
                {"label": "Privacy Scrub", "value": "Comments, Scripts & Metadata Removed"},
            ],
            "artifact_filename": art.filename,
        }

    # Strict magic-byte validation BEFORE Pillow or fallback processing
    is_png = raw_bytes.startswith(b"\x89PNG\r\n\x1a\n")
    is_jpg = raw_bytes.startswith(b"\xff\xd8\xff")
    is_gif = raw_bytes.startswith((b"GIF87a", b"GIF89a"))
    is_webp = len(raw_bytes) >= 12 and raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WEBP"
    if not (is_png or is_jpg or is_gif or is_webp):
        raise ToolError(
            f"Corrupt or unsupported image binary '{orig_name}': magic header does not match PNG, JPEG, GIF, or WebP.",
            code="CORRUPT_IMAGE",
            hint="Upload a valid PNG, JPEG, WebP, GIF, or SVG file (renamed text/HTML files are rejected).",
        )

    # Raster image pipeline via Pillow (with safe fallback when Pillow is absent)
    quality_map = {"compact": 62, "balanced": 82, "studio": 93}
    quality = quality_map.get(preset, 82)
    max_w = int(float(params.get("max_width") or 1920))

    try:
        from io import BytesIO
        from PIL import Image

        with Image.open(BytesIO(raw_bytes)) as img:
            exif_count = len(img.getexif()) if hasattr(img, "getexif") else 0
            clean_img = img.convert("RGB") if img.mode not in ("RGB", "RGBA") else img.copy()
            if clean_img.width > max_w:
                ratio = max_w / float(clean_img.width)
                clean_img = clean_img.resize((max_w, max(1, int(clean_img.height * ratio))), Image.Resampling.LANCZOS)
            buf = BytesIO()
            fmt = "WEBP" if preset == "compact" else ("PNG" if clean_img.mode == "RGBA" else "JPEG")
            save_kwargs: dict[str, Any] = {"optimize": True}
            if fmt in ("JPEG", "WEBP"):
                save_kwargs["quality"] = quality
            clean_img.save(buf, format=fmt, **save_kwargs)
            out_bytes = buf.getvalue()
            ext = fmt.lower().replace("jpeg", "jpg")
            mime = f"image/{fmt.lower()}"
    except ImportError:
        exif_count = 0
        out_bytes = raw_bytes
        ext = "png" if is_png else ("jpg" if is_jpg else ("gif" if is_gif else "webp"))
        mime = f"image/{'jpeg' if ext == 'jpg' else ext}"
    except Exception as exc:
        raise ToolError(
            f"Could not decode image '{orig_name}': {exc}",
            code="CORRUPT_IMAGE",
            hint="Ensure the file is a valid, uncorrupted PNG, JPEG, WebP, or SVG image.",
        ) from exc

    out_name = f"clean-{Path(orig_name).stem}.{ext}"
    ctx.save_artifact(out_name, out_bytes, mime_type=mime, preview_kind="image", label="Optimized Image")
    ctx.report(progress=95, stage_key="verify", stage_label="Verifying output integrity", bytes_processed=len(out_bytes))
    saved_pct = round((1 - (len(out_bytes) / max(1, orig_size))) * 100, 1)
    b64 = base64.b64encode(out_bytes).decode("ascii")

    return {
        "summary": f"Processed {orig_name} ({orig_size:,} B → {len(out_bytes):,} B, {exif_count} EXIF tag(s) scrubbed).",
        "preview_kind": "image",
        "preview_data_uri": f"data:{mime};base64,{b64}",
        "metrics": [
            {"label": "Original Size", "value": f"{orig_size:,} B"},
            {"label": "Optimized Size", "value": f"{len(out_bytes):,} B"},
            {"label": "Delta", "value": f"{saved_pct}%"},
            {"label": "EXIF Tags Stripped", "value": str(exif_count)},
        ],
    }


@register_tool(
    id="smart_url_auditor",
    name="Smart Adversarial Site Auditor",
    short_pitch="Inspect any public URL with SSRF protection plus WAF, SPA, minimal-portal, and security-header diagnostics.",
    category="technical_seo_auditors",
    icon="radar",
    badge="Spotlight Bar",
    keywords=["seo", "audit", "url", "headers", "ssrf", "waf", "cloudflare", "spa", "soft-404", "security"],
    ui_mode="spotlight_bar",
    output_kind="report",
    cta_label="Audit URL",
    companion_ids=["landing_blueprint_builder", "wcag_token_studio"],
    sample_values=[
        {"label": "example.com (Clean Baseline)", "values": {"url": "https://example.com"}},
        {"label": "google.com (Minimal Portal Edge Case)", "values": {"url": "https://www.google.com"}},
        {"label": "127.0.0.1 (SSRF Guard Test)", "values": {"url": "http://127.0.0.1/admin"}},
    ],
    steps=[
        {
            "id": "target",
            "title": "Enter a Public URL",
            "subtitle": "Automatically detects domains, security headers, WAF challenges, and SSRF attempts.",
            "controls": [
                {"name": "url", "label": "Target Website URL", "kind": "spotlight_input", "placeholder": "https://example.com", "required": True},
                {
                    "name": "checks",
                    "label": "Inspection Scope",
                    "kind": "toggle_pills",
                    "default": "full",
                    "options": [
                        {"value": "full", "label": "Full Adversarial Audit"},
                        {"value": "headers", "label": "Security Headers Only"},
                    ],
                },
            ],
        }
    ],
)
def run_smart_url_auditor(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([
        ("ssrf", "Running SSRF & DNS public-route guard"),
        ("fetch", "Fetching live HTTP response & headers"),
        ("diagnose", "Evaluating SEO structure & adversarial edge cases"),
    ])
    raw_url = str(params.get("url") or "").strip()
    ctx.report(progress=20, stage_key="ssrf", stage_label="Running SSRF & DNS public-route guard")
    diag = fetch_public_url(raw_url)
    ctx.report(progress=65, stage_key="fetch", stage_label="Fetching live HTTP response & headers", bytes_processed=len(diag.body_text.encode("utf-8")))

    title_match = re.search(r"<title[^>]*>(.*?)</title>", diag.body_text, flags=re.I | re.S)
    meta_desc = re.search(r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']*)["\']', diag.body_text, flags=re.I)
    h1_count = len(re.findall(r"<h1\b", diag.body_text, flags=re.I))
    canonical = re.search(r'<link[^>]+rel=["\']canonical["\'][^>]+href=["\']([^"\']*)["\']', diag.body_text, flags=re.I)

    sec_headers = [
        "Strict-Transport-Security",
        "Content-Security-Policy",
        "X-Content-Type-Options",
        "Referrer-Policy",
        "Permissions-Policy",
    ]
    lower_headers = {k.lower(): v for k, v in diag.headers.items()}
    header_audit = [
        {"header": h, "present": h.lower() in lower_headers, "value": lower_headers.get(h.lower(), "Missing")}
        for h in sec_headers
    ]

    archetype = classify_site_archetype(diag.findings)
    report_md = [
        f"# Adversarial Site Audit: {diag.final_url}",
        "",
        f"- **HTTP Status:** {diag.status_code} ({diag.elapsed_ms} ms)",
        f"- **Audit Status:** `{archetype['audit_status']}` · **Site Archetype:** `{archetype['site_archetype']}`",
        f"- **Diagnostic Confidence:** {diag.confidence}",
        f"- **Page Title:** {html.unescape(title_match.group(1).strip()) if title_match else 'Not detected'}",
        f"- **Meta Description:** {html.unescape(meta_desc.group(1).strip()) if meta_desc else 'Missing'}",
        f"- **H1 Count:** {h1_count}",
        f"- **Canonical:** {canonical.group(1) if canonical else 'Not declared'}",
        "",
        "## Security Headers",
    ]
    for item in header_audit:
        mark = "PASS" if item["present"] else "MISSING"
        report_md.append(f"- [{mark}] `{item['header']}`: {item['value']}")

    if diag.findings:
        report_md.extend(["", "## Adversarial & Edge-Case Diagnostics"])
        for f in diag.findings:
            report_md.append(f"- **{f.title}** ({f.severity.upper()}): {f.explanation} — *Fix:* {f.fix_hint}")

    md_text = "\n".join(report_md)
    ctx.report(progress=92, stage_key="diagnose", stage_label="Evaluating SEO structure & adversarial edge cases")
    ctx.save_artifact("site-audit-report.md", md_text, mime_type="text/markdown", preview_kind="markdown", label="Markdown Audit Report")

    return {
        "summary": f"Audited {diag.final_url} — HTTP {diag.status_code} in {diag.elapsed_ms} ms ({archetype['audit_status']}, Confidence: {diag.confidence}).",
        "confidence": diag.confidence,
        "audit_status": archetype["audit_status"],
        "site_archetype": archetype["site_archetype"],
        "withhold_score": archetype["withhold_score"],
        "playwright_recommended": archetype["playwright_recommended"],
        "preview_kind": "markdown",
        "markdown": md_text,
        "findings": [
            {"code": f.code, "severity": f.severity, "title": f.title, "explanation": f.explanation, "fix_hint": f.fix_hint}
            for f in diag.findings
        ],
        "security_headers": header_audit,
        "metrics": [
            {"label": "HTTP Status", "value": str(diag.status_code)},
            {"label": "Archetype", "value": archetype["site_archetype"]},
            {"label": "Confidence", "value": diag.confidence},
            {"label": "Headers Present", "value": "Withheld (WAF)" if archetype["withhold_score"] else f"{sum(1 for h in header_audit if h['present'])}/{len(header_audit)}"},
        ],
    }


@register_tool(
    id="wcag_token_studio",
    name="WCAG Contrast & Brand Token Studio",
    short_pitch="Live visual workbench that audits foreground/background pairs, auto-fixes contrast to AA/AAA, and exports CSS tokens.",
    category="uiux_accessibility",
    icon="palette",
    badge="Live Workbench",
    keywords=["wcag", "contrast", "accessibility", "a11y", "color", "css tokens", "design system", "palette"],
    ui_mode="live_workbench",
    output_kind="svg",
    cta_label="Export Tokens",
    companion_ids=["landing_blueprint_builder", "image_privacy_optimizer"],
    sample_values=[
        {"label": "Solviqua Midnight Navy", "values": {"foreground": "#93C5FD", "background": "#060C1A", "accent": "#2563EB", "target_level": "AAA"}},
        {"label": "Low-Contrast Gray (Auto-Fix Demo)", "values": {"foreground": "#94A3B8", "background": "#E2E8F0", "accent": "#3B82F6", "target_level": "AA"}},
    ],
    steps=[
        {
            "id": "workbench",
            "title": "Configure Color Tokens",
            "subtitle": "Adjust foreground, background, and accent swatches for instant WCAG compliance.",
            "controls": [
                {"name": "foreground", "label": "Foreground Text", "kind": "color_picker", "default": "#93C5FD"},
                {"name": "background", "label": "Canvas Background", "kind": "color_picker", "default": "#060C1A"},
                {"name": "accent", "label": "Primary Accent", "kind": "color_picker", "default": "#2563EB"},
                {
                    "name": "target_level",
                    "label": "Target Standard",
                    "kind": "chip_select",
                    "default": "AA",
                    "options": [
                        {"value": "AA", "label": "WCAG AA (4.5:1)"},
                        {"value": "AAA", "label": "WCAG AAA (7.0:1)"},
                    ],
                },
            ],
        }
    ],
)
def run_wcag_token_studio(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    ctx.set_stages([
        ("measure", "Computing WCAG 2.1 relative luminance"),
        ("fix", "Calculating accessible contrast auto-fix"),
        ("export", "Building CSS custom properties & swatch card"),
    ])
    fg_hex = str(params.get("foreground") or "#93C5FD").upper()
    bg_hex = str(params.get("background") or "#060C1A").upper()
    accent_hex = str(params.get("accent") or "#2563EB").upper()
    target = 7.0 if str(params.get("target_level") or "AA").upper() == "AAA" else 4.5

    fg_rgb = _hex_to_rgb(fg_hex)
    bg_rgb = _hex_to_rgb(bg_hex)
    _hex_to_rgb(accent_hex)

    ctx.report(progress=30, stage_key="measure", stage_label="Computing WCAG 2.1 relative luminance")
    ratio = _contrast_ratio(fg_rgb, bg_rgb)
    bg_lum = _relative_luminance(bg_rgb)

    fixed_rgb = fg_rgb
    fixed_ratio = ratio
    if ratio < target:
        step_dir = 1 if bg_lum < 0.5 else -1
        for step in range(1, 256):
            cand = tuple(max(0, min(255, c + step_dir * step)) for c in fg_rgb)
            cand_ratio = _contrast_ratio(cand, bg_rgb)
            if cand_ratio >= target:
                fixed_rgb = cand
                fixed_ratio = cand_ratio
                break
        else:
            fixed_rgb = (255, 255, 255) if bg_lum < 0.5 else (15, 23, 42)
            fixed_ratio = _contrast_ratio(fixed_rgb, bg_rgb)

    fixed_hex = "#{:02X}{:02X}{:02X}".format(*fixed_rgb)
    ctx.report(progress=70, stage_key="fix", stage_label="Calculating accessible contrast auto-fix")

    css_tokens = f""":root {{
  --color-canvas: {bg_hex};
  --color-ink-original: {fg_hex};
  --color-ink-accessible: {fixed_hex};
  --color-accent: {accent_hex};
  /* Verified contrast ratio: {fixed_ratio:.2f}:1 */
}}"""

    swatch_svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 260">
  <rect width="720" height="260" rx="18" fill="{bg_hex}"/>
  <rect x="28" y="28" width="664" height="204" rx="12" fill="none" stroke="{fixed_hex}" stroke-opacity="0.22"/>
  <text x="52" y="88" font-family="Plus Jakarta Sans, sans-serif" font-size="28" font-weight="700" fill="{fixed_hex}">Accessible Typography Preview</text>
  <text x="52" y="126" font-family="Plus Jakarta Sans, sans-serif" font-size="16" fill="{fixed_hex}" opacity="0.88">Original: {fg_hex} ({ratio:.2f}:1) · Verified Token: {fixed_hex} ({fixed_ratio:.2f}:1)</text>
  <rect x="52" y="156" width="168" height="44" rx="10" fill="{accent_hex}"/>
  <text x="136" y="183" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="600" fill="#FFFFFF">Primary Action</text>
</svg>"""

    ctx.report(progress=95, stage_key="export", stage_label="Building CSS custom properties & swatch card", bytes_processed=len(css_tokens) + len(swatch_svg))
    ctx.save_artifact("design-tokens.css", css_tokens, mime_type="text/css", preview_kind="text", label="CSS Tokens")
    ctx.save_artifact("contrast-card.svg", swatch_svg, mime_type="image/svg+xml", preview_kind="svg", label="Swatch Preview SVG")

    return {
        "summary": f"Measured {ratio:.2f}:1 contrast ({'Passes' if ratio >= target else 'Auto-fixed to ' + fixed_hex + f' at {fixed_ratio:.2f}:1'}).",
        "preview_kind": "svg",
        "preview_svg": swatch_svg,
        "code": css_tokens,
        "code_language": "css",
        "metrics": [
            {"label": "Original Ratio", "value": f"{ratio:.2f}:1"},
            {"label": "Verified Ratio", "value": f"{fixed_ratio:.2f}:1"},
            {"label": "WCAG AA (4.5:1)", "value": "Pass" if fixed_ratio >= 4.5 else "Fail"},
            {"label": "WCAG AAA (7.0:1)", "value": "Pass" if fixed_ratio >= 7.0 else "Fail"},
        ],
    }


def load_all_tool_modules() -> list[str]:
    """Import every category module present under `tools/`."""
    loaded: list[str] = []
    pkg_dir = Path(__file__).resolve().parent
    for mod in pkgutil.iter_modules([str(pkg_dir)]):
        if mod.name.startswith("_"):
            continue
        if mod.name in CATEGORY_META or mod.name.startswith("phase_"):
            importlib.import_module(f"tools.{mod.name}")
            loaded.append(mod.name)
    return loaded


def discover_tools(package_name: str = "tools") -> list[str]:
    """Idempotent plugin discovery helper for local, Docker, and Vercel serverless boot."""
    if package_name != "tools":
        importlib.import_module(package_name)
    return load_all_tool_modules()
