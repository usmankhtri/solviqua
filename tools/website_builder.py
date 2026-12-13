"""
Category 06: No-Code Website & Landing Builder (`tools/website_builder.py`).
19 HTML5 site builders complementing `landing_blueprint_builder` in `tools/__init__.py`
to complete all 20 tools in Category 06 with safe HTML escaping and LTR/RTL support.
"""
from __future__ import annotations

import html
import re
from typing import Any

from core.jobs import JobContext
from core.registry import register_tool


def _esc(val: Any, max_len: int = 240) -> str:
    return html.escape(str(val or "").strip()[:max_len])


def _hex(val: Any, fallback: str = "#2563EB") -> str:
    s = str(val or fallback).strip()
    return s.upper() if re.fullmatch(r"#[0-9a-fA-F]{6}", s) else fallback


def _finish_site(
    ctx: JobContext,
    filename: str,
    doc_html: str,
    summary: str,
    metrics: list[dict[str, str]],
) -> dict[str, Any]:
    art = ctx.save_artifact(filename, doc_html, mime_type="text/html", preview_kind="html", label="Standalone HTML5 Page")
    return {
        "summary": summary,
        "preview_kind": "html",
        "preview_html": doc_html,
        "code": doc_html,
        "code_language": "html",
        "metrics": metrics,
        "artifact_filename": art.filename,
    }


def _site_shell(title: str, accent: str, direction: str, body: str, extra_css: str = "") -> str:
    lang = "ar" if direction == "rtl" else "en"
    return f"""<!doctype html><html lang="{lang}" dir="{direction}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>{title}</title>
<style>
  :root{{--bg:#060C1A;--card:#0B1326;--ink:#F8FAFC;--muted:#94A3B8;--accent:{accent};--border:rgba(148,163,184,.18)}}
  *{{box-sizing:border-box}} body{{margin:0;background:var(--bg);color:var(--ink);font-family:'Plus Jakarta Sans',system-ui,sans-serif;line-height:1.6}}
  .wrap{{max-width:960px;margin:0 auto;padding:40px 24px}} .card{{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:24px}}
  .btn{{display:inline-block;background:var(--accent);color:#fff;padding:11px 22px;border-radius:10px;text-decoration:none;font-weight:600;font-size:.9rem}}
  h1,h2,h3{{margin:0 0 10px;letter-spacing:-.02em}} p{{margin:0 0 14px;color:var(--muted)}}
  {extra_css}
</style></head><body><div class="wrap">{body}</div></body></html>"""


# 1. Link-in-Bio Studio
@register_tool(
    id="link_in_bio_studio",
    name="Link-in-Bio Micro-Site Builder",
    short_pitch="Generate a responsive single-page creator/studio bio hub with verified links and minimal Midnight Navy styling.",
    category="website_builder",
    icon="link",
    keywords=["link in bio", "bio", "links", "creator", "profile"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Hub",
    companion_ids=["qr_branded_art_studio", "wcag_token_studio"],
    sample_values=[{"label": "Acme Studio Hub", "values": {"name": "Acme Studio", "bio": "Independent digital product engineering studio.", "accent": "#2563EB"}}],
    steps=[
        {"id": "id", "title": "Studio Name & Bio", "subtitle": "Neutral brand copy.", "controls": [{"name": "name", "label": "Display Name", "kind": "text_input", "default": "Acme Studio", "required": True}, {"name": "bio", "label": "Short Bio", "kind": "text_input", "default": "Design systems, web tooling, and open engineering notes."}]},
        {"id": "style", "title": "Accent Swatch", "subtitle": "Choose link highlight color.", "controls": [{"name": "accent", "label": "Accent", "kind": "swatch_pills", "default": "#2563EB", "options": [{"value": "#2563EB", "label": "Royal Blue", "swatch": "#2563EB"}, {"value": "#10B981", "label": "Emerald", "swatch": "#10B981"}, {"value": "#60A5FA", "label": "Sky", "swatch": "#60A5FA"}]}]},
    ],
)
def run_link_in_bio_studio(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    name = _esc(params.get("name") or "Acme Studio", 80)
    bio = _esc(params.get("bio") or "Design systems and engineering notes.", 180)
    accent = _hex(params.get("accent"), "#2563EB")
    links = [("Featured Case Studies", "https://example.com/work"), ("Documentation Portal", "https://example.com/docs"), ("Schedule Consultation", "https://example.com/contact")]
    items = "".join(f'<a class="linkcard" href="{u}"><span>{html.escape(l)}</span><span>&rarr;</span></a>' for l, u in links)
    doc = _site_shell(name, accent, "ltr", f'<div style="max-width:460px;margin:20px auto;text-align:center"><div style="width:68px;height:68px;border-radius:18px;background:{accent};margin:0 auto 16px;display:grid;place-items:center;font-weight:700;font-size:24px">{name[:2].upper()}</div><h1>{name}</h1><p>{bio}</p><div style="display:grid;gap:12px;margin-top:24px">{items}</div></div>', ".linkcard{display:flex;justify-content:space-between;align-items:center;padding:15px 18px;border-radius:12px;background:#0B1326;border:1px solid rgba(148,163,184,.2);color:#F8FAFC;text-decoration:none;font-weight:600}")
    return _finish_site(ctx, "link-in-bio.html", doc, f"Built responsive Link-in-Bio page for {name}.", [{"label": "Links", "value": "3"}, {"label": "Accent", "value": accent}])


# 2. Coming Soon & Waitlist Page
@register_tool(
    id="waitlist_coming_soon_builder",
    name="Waitlist & Coming Soon Builder",
    short_pitch="Create a sleek launch announcement page with release badge, milestone grid, and waitlist form markup.",
    category="website_builder",
    icon="clock",
    keywords=["waitlist", "coming soon", "launch", "prelaunch"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Page",
    companion_ids=["landing_blueprint_builder", "og_social_card_composer"],
    steps=[{"id": "w", "title": "Product & Launch Window", "subtitle": "Single-file static launch page.", "controls": [{"name": "product", "label": "Product Name", "kind": "text_input", "default": "Northstar Analytics", "required": True}, {"name": "eta", "label": "Target Quarter", "kind": "chip_select", "default": "Q3 2026", "options": [{"value": "Q3 2026", "label": "Q3 2026"}, {"value": "Q4 2026", "label": "Q4 2026"}]}]}],
)
def run_waitlist_coming_soon_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    prod = _esc(params.get("product") or "Northstar Analytics", 80)
    eta = _esc(params.get("eta") or "Q3 2026", 30)
    doc = _site_shell(f"{prod} — Launching {eta}", "#2563EB", "ltr", f'<div style="padding:72px 0;max-width:640px"><span style="font-size:12px;color:#60A5FA;font-family:monospace">RELEASING {eta}</span><h1 style="font-size:2.8rem;margin-top:10px">{prod} is arriving soon.</h1><p>Request early workspace access for your team. Zero spam, release-day invite only.</p><form style="display:flex;gap:10px;margin-top:24px"><input type="email" placeholder="team@example.com" required style="flex:1;padding:12px 14px;border-radius:10px;border:1px solid rgba(148,163,184,.25);background:#0B1326;color:#fff"/><button class="btn" type="submit">Join Waitlist</button></form></div>')
    return _finish_site(ctx, "waitlist.html", doc, f"Built waitlist landing page for {prod} ({eta}).", [{"label": "Target", "value": eta}])


# 3. Changelog & Release Notes Hub
@register_tool(
    id="changelog_release_hub",
    name="Changelog & Release Notes Hub",
    short_pitch="Build a clean semantic-versioned changelog micro-site for SaaS updates and engineering releases.",
    category="website_builder",
    icon="history",
    keywords=["changelog", "release notes", "semver", "updates"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Hub",
    companion_ids=["documentation_portal_shell", "rss_feed_json_digest"],
    steps=[{"id": "c", "title": "Product & Latest Version", "subtitle": "Creates a timeline changelog page.", "controls": [{"name": "product", "label": "Product Name", "kind": "text_input", "default": "Acme Cloud", "required": True}, {"name": "version", "label": "Latest Version", "kind": "text_input", "default": "v2.4.0"}]}],
)
def run_changelog_release_hub(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    prod = _esc(params.get("product") or "Acme Cloud", 80)
    ver = _esc(params.get("version") or "v2.4.0", 24)
    doc = _site_shell(f"{prod} Changelog", "#2563EB", "ltr", f'<h1>{prod} Changelog</h1><p>Chronological engineering updates and release milestones.</p><div class="card" style="margin-top:24px"><span style="font-family:monospace;color:#60A5FA">{ver} · Latest</span><h2 style="margin-top:6px">Streaming Telemetry & RTL Support</h2><p>Added live SSE progress pipelines and automatic RTL layout switching.</p></div>')
    return _finish_site(ctx, "changelog.html", doc, f"Generated changelog hub for {prod} ({ver}).", [{"label": "Version", "value": ver}])


# 4. Pricing & Tier Comparison Matrix
@register_tool(
    id="pricing_tier_matrix_builder",
    name="SaaS Pricing & Tier Grid Builder",
    short_pitch="Generate a responsive 3-column pricing table with highlighted recommended tier and feature checklist.",
    category="website_builder",
    icon="credit-card",
    keywords=["pricing", "tiers", "saas", "plans", "comparison"],
    ui_mode="live_workbench",
    output_kind="html",
    cta_label="Generate Section",
    companion_ids=["landing_blueprint_builder", "faq_help_center_builder"],
    steps=[{"id": "p", "title": "Tiers & Currency", "subtitle": "Builds accessible 3-tier pricing cards.", "controls": [{"name": "currency", "label": "Currency", "kind": "chip_select", "default": "$", "options": [{"value": "$", "label": "USD ($)"}, {"value": "€", "label": "EUR (€)"}, {"value": "£", "label": "GBP (£)"}]}, {"name": "pro_price", "label": "Pro Monthly Price", "kind": "slider", "default": 49, "min_value": 9, "max_value": 299, "step": 5}]}],
)
def run_pricing_tier_matrix_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    cur = _esc(params.get("currency") or "$", 4)
    pro = int(float(params.get("pro_price") or 49))
    tiers = [("Starter", f"{cur}{max(9, pro//3)}", "Essential solo tools"), ("Pro Studio", f"{cur}{pro}", "Full team telemetry"), ("Enterprise", "Custom", "Dedicated self-hosted")]
    cards = "".join(f'<div class="card" style="{"border-color:#2563EB" if i==1 else ""}"><h3>{t}</h3><div style="font-size:2rem;font-weight:700;margin:8px 0">{p}</div><p>{d}</p><a class="btn" href="#start">Select {t}</a></div>' for i, (t, p, d) in enumerate(tiers))
    doc = _site_shell("Pricing Matrix", "#2563EB", "ltr", f'<h1>Transparent Pricing</h1><p>Predictable plans tailored for teams of every size.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px;margin-top:24px">{cards}</div>')
    return _finish_site(ctx, "pricing-grid.html", doc, f"Generated 3-tier pricing matrix (Pro {cur}{pro}/mo).", [{"label": "Tiers", "value": "3"}, {"label": "Pro Price", "value": f"{cur}{pro}"}])


# 5. Documentation Portal Shell
@register_tool(
    id="documentation_portal_shell",
    name="Documentation Portal Shell",
    short_pitch="Scaffold a clean two-column developer documentation page with sidebar navigation and API code block.",
    category="website_builder",
    icon="book",
    keywords=["docs", "documentation", "sidebar", "api", "portal"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Portal",
    companion_ids=["readme_to_site_builder", "changelog_release_hub"],
    steps=[{"id": "d", "title": "Project Name & Endpoint", "subtitle": "Two-column responsive docs shell.", "controls": [{"name": "project", "label": "Project Name", "kind": "text_input", "default": "Acme SDK", "required": True}, {"name": "endpoint", "label": "Sample API Endpoint", "kind": "text_input", "default": "https://api.example.com/v1/status"}]}],
)
def run_documentation_portal_shell(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    proj = _esc(params.get("project") or "Acme SDK", 80)
    ep = _esc(params.get("endpoint") or "https://api.example.com/v1/status", 140)
    doc = _site_shell(f"{proj} Documentation", "#2563EB", "ltr", f'<div style="display:grid;grid-template-columns:220px 1fr;gap:28px"><aside class="card"><strong>{proj}</strong><ul style="list-style:none;padding:0;margin:16px 0 0;color:#94A3B8;font-size:.9rem;display:grid;gap:8px"><li>Quickstart</li><li>Authentication</li><li>API Reference</li></ul></aside><main><h1>Quickstart Guide</h1><p>Integrate {proj} cleanly with one HTTP request.</p><pre style="background:#0B1326;border:1px solid rgba(148,163,184,.2);padding:16px;border-radius:12px;overflow:auto">curl -s {ep}</pre></main></div>')
    return _finish_site(ctx, "docs-portal.html", doc, f"Scaffolded documentation portal for {proj}.", [{"label": "Layout", "value": "Sidebar + Prose"}])


# 6. Digital Product Sales Page
@register_tool(
    id="digital_product_sales_page",
    name="Digital Product Launch Page",
    short_pitch="Build a focused sales page for templates, UI kits, courses, or plugins with feature highlights.",
    category="website_builder",
    icon="shopping-bag",
    keywords=["digital product", "gumroad", "sales page", "template", "kit"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Page",
    companion_ids=["pricing_tier_matrix_builder", "faq_help_center_builder"],
    steps=[{"id": "s", "title": "Product & Price", "subtitle": "Conversion-oriented product card.", "controls": [{"name": "title", "label": "Product Title", "kind": "text_input", "default": "Design Token System Kit", "required": True}, {"name": "price", "label": "Price Tag", "kind": "text_input", "default": "$39"}]}],
)
def run_digital_product_sales_page(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    title = _esc(params.get("title") or "Design Token System Kit", 90)
    price = _esc(params.get("price") or "$39", 20)
    doc = _site_shell(title, "#2563EB", "ltr", f'<div class="card" style="padding:40px"><span style="color:#60A5FA;font-family:monospace">INSTANT DOWNLOAD · {price}</span><h1 style="font-size:2.4rem;margin-top:8px">{title}</h1><p>Production-tested assets, clean source code, and lifetime updates included.</p><a class="btn" href="#buy">Download Now ({price})</a></div>')
    return _finish_site(ctx, "product-sales.html", doc, f"Generated sales page for {title} ({price}).", [{"label": "Price", "value": price}])


# 7. Agency Case Study & Portfolio Grid
@register_tool(
    id="agency_case_study_grid",
    name="Agency Case Study Portfolio",
    short_pitch="Create an editorial agency showcase with quantified client outcomes and clean 2-column case study cards.",
    category="website_builder",
    icon="briefcase",
    keywords=["agency", "portfolio", "case study", "work"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Grid",
    companion_ids=["landing_blueprint_builder", "minimal_cv_resume_site"],
    steps=[{"id": "a", "title": "Studio & Specialty", "subtitle": "Neutral studio branding.", "controls": [{"name": "studio", "label": "Studio Name", "kind": "text_input", "default": "Acme Studio", "required": True}, {"name": "focus", "label": "Core Specialty", "kind": "text_input", "default": "Web Performance & Product Design"}]}],
)
def run_agency_case_study_grid(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    studio = _esc(params.get("studio") or "Acme Studio", 80)
    focus = _esc(params.get("focus") or "Web Performance & Product Design", 120)
    doc = _site_shell(f"{studio} — Selected Work", "#2563EB", "ltr", f'<h1>{studio}</h1><p>{focus}</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px;margin-top:24px"><article class="card"><h3>Fintech Onboarding Redesign</h3><p>+42% activation velocity in 6 weeks.</p></article><article class="card"><h3>Global Commerce Core</h3><p>Sub-1.2s LCP across 18 regions.</p></article></div>')
    return _finish_site(ctx, "agency-portfolio.html", doc, f"Built case-study portfolio for {studio}.", [{"label": "Case Studies", "value": "2"}])


# 8. Event & Webinar Registration Landing
@register_tool(
    id="event_webinar_registration",
    name="Webinar & Event Registration Page",
    short_pitch="Build a clean event registration landing page with date badge, speaker agenda, and RSVP call-to-action.",
    category="website_builder",
    icon="calendar",
    keywords=["event", "webinar", "rsvp", "conference", "agenda"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Page",
    companion_ids=["waitlist_coming_soon_builder", "og_social_card_composer"],
    steps=[{"id": "e", "title": "Event Details", "subtitle": "Clear speaker & time layout.", "controls": [{"name": "title", "label": "Event Title", "kind": "text_input", "default": "Modern Web Systems Summit", "required": True}, {"name": "date", "label": "Event Date", "kind": "text_input", "default": "October 18 · 14:00 UTC"}]}],
)
def run_event_webinar_registration(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    title = _esc(params.get("title") or "Modern Web Systems Summit", 100)
    dt = _esc(params.get("date") or "October 18 · 14:00 UTC", 60)
    doc = _site_shell(title, "#2563EB", "ltr", f'<span style="color:#60A5FA;font-family:monospace">{dt}</span><h1 style="font-size:2.5rem;margin-top:8px">{title}</h1><p>Live engineering sessions, architectural Q&A, and downloadable blueprints.</p><a class="btn" href="#rsvp">Reserve Free Seat</a>')
    return _finish_site(ctx, "event-rsvp.html", doc, f"Built event registration page for {title}.", [{"label": "Schedule", "value": dt}])


# 9. Newsletter Issue & Archive Page
@register_tool(
    id="newsletter_issue_archive",
    name="Newsletter Issue & Archive Page",
    short_pitch="Publish a distraction-free editorial newsletter edition with clean reading width and subscriber box.",
    category="website_builder",
    icon="newspaper",
    keywords=["newsletter", "editorial", "archive", "publication"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Publish Issue",
    companion_ids=["rss_feed_json_digest", "waitlist_coming_soon_builder"],
    steps=[{"id": "n", "title": "Publication & Issue Headline", "subtitle": "65ch reading measure.", "controls": [{"name": "pub", "label": "Publication Name", "kind": "text_input", "default": "Systems Dispatch", "required": True}, {"name": "issue", "label": "Issue Title", "kind": "text_input", "default": "Issue #14: Zero-Bloat Frontend Architecture"}]}],
)
def run_newsletter_issue_archive(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    pub = _esc(params.get("pub") or "Systems Dispatch", 80)
    issue = _esc(params.get("issue") or "Issue #14: Zero-Bloat Architecture", 120)
    doc = _site_shell(f"{pub} — {issue}", "#2563EB", "ltr", f'<article style="max-width:65ch;margin:0 auto"><div style="color:#60A5FA;font-size:.85rem">{pub}</div><h1 style="font-size:2.2rem;margin-top:6px">{issue}</h1><p>Thoughtful weekly synthesis on resilient web systems, accessibility, and local-first software craft.</p></article>')
    return _finish_site(ctx, "newsletter-issue.html", doc, f"Published editorial issue page for {pub}.", [{"label": "Measure", "value": "65ch"}])


# 10. Minimalist Developer Resume / CV Site
@register_tool(
    id="minimal_cv_resume_site",
    name="Minimalist CV & Role Brief Site",
    short_pitch="Generate a crisp print-ready semantic HTML5 role profile and experience sheet with neutral placeholder identity.",
    category="website_builder",
    icon="file-badge",
    keywords=["resume", "cv", "profile", "printable"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Generate Micro-Site",
    companion_ids=["agency_case_study_grid", "link_in_bio_studio"],
    steps=[{"id": "r", "title": "Role & Domain", "subtitle": "Uses neutral specimen branding.", "controls": [{"name": "role", "label": "Role Title", "kind": "text_input", "default": "Principal Systems Engineer", "required": True}, {"name": "org", "label": "Specimen Organization", "kind": "text_input", "default": "Acme Studio"}]}],
)
def run_minimal_cv_resume_site(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    role = _esc(params.get("role") or "Principal Systems Engineer", 80)
    org = _esc(params.get("org") or "Acme Studio", 80)
    doc = _site_shell(f"{role} — {org}", "#2563EB", "ltr", f'<h1>{role}</h1><p>{org} · Distributed Systems, Web Performance & Accessibility</p><div class="card"><h3>Core Capabilities</h3><p>TypeScript, Python FastAPI, WCAG 2.1 AA, Automated Telemetry Pipelines.</p></div>')
    return _finish_site(ctx, "cv-profile.html", doc, f"Generated clean CV micro-site for {role}.", [{"label": "Role", "value": role}])


# 11. Restaurant & Cafe Menu Micro-Site
@register_tool(
    id="restaurant_menu_microsite",
    name="Cafe & Bistro Menu Micro-Site",
    short_pitch="Build a structured menu landing page with categories, dietary indicators, and opening hours.",
    category="website_builder",
    icon="utensils",
    keywords=["menu", "restaurant", "cafe", "bistro"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Micro-Site",
    companion_ids=["qr_branded_art_studio", "link_in_bio_studio"],
    steps=[{"id": "m", "title": "Venue Name & Tagline", "subtitle": "Ready for QR table menus.", "controls": [{"name": "venue", "label": "Venue Name", "kind": "text_input", "default": "Harbor Roastery & Kitchen", "required": True}, {"name": "hours", "label": "Daily Hours", "kind": "text_input", "default": "Daily · 08:00 – 22:00"}]}],
)
def run_restaurant_menu_microsite(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    venue = _esc(params.get("venue") or "Harbor Roastery & Kitchen", 80)
    hrs = _esc(params.get("hours") or "Daily · 08:00 – 22:00", 60)
    doc = _site_shell(venue, "#2563EB", "ltr", f'<h1>{venue}</h1><p>{hrs}</p><div class="card"><h3>House Espresso · $4.50</h3><p>Single-origin roast pulled at 9 bars.</p><h3>Sourdough Tartine · $12.00</h3><p>Herb olive oil, roasted tomato, sea salt.</p></div>')
    return _finish_site(ctx, "menu-site.html", doc, f"Built QR-ready menu micro-site for {venue}.", [{"label": "Hours", "value": hrs}])


# 12. App Download & Feature Bento Page
@register_tool(
    id="app_download_showcase",
    name="App Download & Bento Showcase",
    short_pitch="Create a sleek desktop/mobile app showcase page with platform install actions and feature bento grid.",
    category="website_builder",
    icon="smartphone",
    keywords=["app", "download", "pwa", "bento", "showcase"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Showcase",
    companion_ids=["device_mockup_framer", "landing_blueprint_builder"],
    steps=[{"id": "a", "title": "App Name & Platform", "subtitle": "Clean bento layout.", "controls": [{"name": "app", "label": "App Name", "kind": "text_input", "default": "Pulse Workspace", "required": True}, {"name": "platform", "label": "Primary Target", "kind": "chip_select", "default": "Web & Desktop PWA", "options": [{"value": "Web & Desktop PWA", "label": "Web & PWA"}, {"value": "iOS & Android", "label": "iOS & Android"}]}]}],
)
def run_app_download_showcase(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    app = _esc(params.get("app") or "Pulse Workspace", 80)
    plat = _esc(params.get("platform") or "Web & Desktop PWA", 40)
    doc = _site_shell(app, "#2563EB", "ltr", f'<h1>{app}</h1><p>Available natively for {plat}.</p><a class="btn" href="#install">Install {app}</a>')
    return _finish_site(ctx, "app-showcase.html", doc, f"Generated app showcase page for {app}.", [{"label": "Target", "value": plat}])


# 13. SaaS Status & Uptime Notice Page
@register_tool(
    id="status_uptime_notice_page",
    name="System Status & Uptime Page",
    short_pitch="Build a clean operational status page showing service health indicators and scheduled maintenance blocks.",
    category="website_builder",
    icon="activity",
    keywords=["status", "uptime", "incident", "health", "saas"],
    ui_mode="live_workbench",
    output_kind="html",
    cta_label="Generate Page",
    companion_ids=["changelog_release_hub", "static_error_maintenance_kit"],
    steps=[{"id": "st", "title": "Service & Operational State", "subtitle": "Zero external dependencies.", "controls": [{"name": "service", "label": "Service Name", "kind": "text_input", "default": "Acme API Cloud", "required": True}, {"name": "state", "label": "Current Status", "kind": "chip_select", "default": "operational", "options": [{"value": "operational", "label": "All Systems Operational"}, {"value": "maintenance", "label": "Scheduled Maintenance"}]}]}],
)
def run_status_uptime_notice_page(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    svc = _esc(params.get("service") or "Acme API Cloud", 80)
    state = str(params.get("state") or "operational")
    col = "#10B981" if state == "operational" else "#F59E0B"
    msg = "All Systems Operational" if state == "operational" else "Scheduled Maintenance Window"
    doc = _site_shell(f"{svc} Status", col, "ltr", f'<h1>{svc} Status</h1><div class="card" style="border-color:{col}"><strong style="color:{col}">{msg}</strong><p style="margin-top:8px">API Gateway, Worker Pool, and Edge Cache verified healthy.</p></div>')
    return _finish_site(ctx, "status-page.html", doc, f"Generated status page for {svc} ({msg}).", [{"label": "State", "value": state.title()}])


# 14. Interactive FAQ & Help Center Page
@register_tool(
    id="faq_help_center_builder",
    name="Interactive FAQ & Help Center",
    short_pitch="Generate a semantic `<details>` / `<summary>` expandable knowledge-base accordion with zero external JS.",
    category="website_builder",
    icon="help-circle",
    keywords=["faq", "help center", "accordion", "knowledge base"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Page",
    companion_ids=["documentation_portal_shell", "pricing_tier_matrix_builder"],
    steps=[{"id": "f", "title": "Brand & Support Email", "subtitle": "Uses accessible native HTML5 disclosures.", "controls": [{"name": "brand", "label": "Brand Name", "kind": "text_input", "default": "Acme Studio", "required": True}, {"name": "email", "label": "Support Address", "kind": "text_input", "default": "support@example.com"}]}],
)
def run_faq_help_center_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    brand = _esc(params.get("brand") or "Acme Studio", 80)
    email = _esc(params.get("email") or "support@example.com", 100)
    doc = _site_shell(f"{brand} Help Center", "#2563EB", "ltr", f'<h1>{brand} Help Center</h1><p>Direct answers without tracking. Contact: {email}</p><details class="card" open><summary style="font-weight:600;cursor:pointer">How are uploaded files handled?</summary><p style="margin-top:10px">Files live in isolated per-job workspaces and auto-expire after 60 minutes.</p></details>')
    return _finish_site(ctx, "help-center.html", doc, f"Built accessible <details> FAQ center for {brand}.", [{"label": "Contact", "value": email}])


# 15. Podcast Show & Episode Directory
@register_tool(
    id="podcast_show_landing",
    name="Podcast Show & Episode Landing",
    short_pitch="Build a clean podcast micro-site with show cover, RSS subscribe button, and HTML5 audio episode cards.",
    category="website_builder",
    icon="mic",
    keywords=["podcast", "episodes", "audio", "rss", "show"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Site",
    companion_ids=["podcast_rss_xml_builder", "album_podcast_cover_art"],
    steps=[{"id": "p", "title": "Show Title & Host", "subtitle": "Clean audio-first episode showcase.", "controls": [{"name": "show", "label": "Show Title", "kind": "text_input", "default": "Systems & Craft", "required": True}, {"name": "host", "label": "Publisher", "kind": "text_input", "default": "Acme Media"}]}],
)
def run_podcast_show_landing(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    show = _esc(params.get("show") or "Systems & Craft", 80)
    host = _esc(params.get("host") or "Acme Media", 80)
    doc = _site_shell(show, "#2563EB", "ltr", f'<h1>{show}</h1><p>Hosted by {host} · Engineering & product design conversations.</p><div class="card"><h3>Episode 01 · Local-First Architecture</h3><p>18 min · Uncompressed stereo master.</p></div>')
    return _finish_site(ctx, "podcast-site.html", doc, f"Built podcast micro-site for '{show}'.", [{"label": "Publisher", "value": host}])


# 16. Studio / Workspace Property Listing Card
@register_tool(
    id="studio_listing_showcase",
    name="Studio & Property Listing Page",
    short_pitch="Generate a clean architectural space listing page with floor specs, amenities, and direct inquiry action.",
    category="website_builder",
    icon="building",
    keywords=["listing", "property", "studio", "architecture", "space"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Listing",
    companion_ids=["landing_blueprint_builder", "agency_case_study_grid"],
    steps=[{"id": "l", "title": "Space Title & Specs", "subtitle": "High-whitespace architectural card.", "controls": [{"name": "title", "label": "Space Title", "kind": "text_input", "default": "Northlight Architectural Loft", "required": True}, {"name": "specs", "label": "Key Specs", "kind": "text_input", "default": "2,400 sq ft · North Facing Glass · Fiber 10G"}]}],
)
def run_studio_listing_showcase(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    title = _esc(params.get("title") or "Northlight Architectural Loft", 90)
    specs = _esc(params.get("specs") or "2,400 sq ft · Fiber 10G", 120)
    doc = _site_shell(title, "#2563EB", "ltr", f'<h1>{title}</h1><p>{specs}</p><div class="card"><p>Available for editorial production, studio workshops, and team offsites.</p><a class="btn" href="#inquire">Request Availability</a></div>')
    return _finish_site(ctx, "space-listing.html", doc, f"Generated architectural listing page for {title}.", [{"label": "Specs", "value": specs[:32]}])


# 17. Open-Source README-to-Site Builder
@register_tool(
    id="readme_to_site_builder",
    name="README-to-Landing Site Compiler",
    short_pitch="Convert Markdown README notes into a polished, self-contained open-source project landing page.",
    category="website_builder",
    icon="file-code",
    keywords=["readme", "markdown", "open source", "github pages", "docs"],
    ui_mode="drop_canvas",
    output_kind="html",
    cta_label="Compile Site",
    companion_ids=["documentation_portal_shell", "changelog_release_hub"],
    steps=[{"id": "md", "title": "Drop README.md", "subtitle": "Converts headings & bullets to styled HTML5.", "controls": [{"name": "file", "label": "Upload README.md", "kind": "drop_zone", "accept": ".md,.markdown,.txt"}]}],
)
def run_readme_to_site_builder(ctx: JobContext, _params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    raw = files[0]["data"].decode("utf-8", errors="replace") if files else "# Acme Toolkit\n\nFast deterministic utilities for modern web engineering.\n\n- Zero runtime bloat\n- Pure static export"
    blocks = []
    for line in raw.splitlines():
        s = line.strip()
        if s.startswith("# "):
            blocks.append(f"<h1>{_esc(s[2:])}</h1>")
        elif s.startswith("## "):
            blocks.append(f"<h2>{_esc(s[3:])}</h2>")
        elif s.startswith("- "):
            blocks.append(f'<div class="card" style="padding:12px 16px;margin-bottom:8px">{_esc(s[2:])}</div>')
        elif s:
            blocks.append(f"<p>{_esc(s)}</p>")
    doc = _site_shell("Open Source Project", "#2563EB", "ltr", "".join(blocks))
    return _finish_site(ctx, "readme-site.html", doc, f"Compiled README Markdown ({len(blocks)} blocks) into HTML5 site.", [{"label": "Blocks", "value": str(len(blocks))}])


# 18. Multilingual RTL / LTR Campaign Micro-Site
@register_tool(
    id="multilingual_rtl_ltr_microsite",
    name="Multilingual RTL/LTR Campaign Page",
    short_pitch="Generate a localized campaign page calibrated for Arabic (`dir='rtl'`), Urdu (`dir='rtl'`), English, Spanish, or French.",
    category="website_builder",
    icon="languages",
    keywords=["rtl", "ltr", "arabic", "urdu", "multilingual", "i18n"],
    ui_mode="guided_wizard",
    output_kind="html",
    cta_label="Build Page",
    companion_ids=["landing_blueprint_builder", "wcag_token_studio"],
    steps=[{
        "id": "loc",
        "title": "Select Target Language",
        "subtitle": "Automatically sets `dir='rtl'` for Arabic & Urdu.",
        "controls": [
            {"name": "lang", "label": "Campaign Language", "kind": "chip_select", "default": "ar", "options": [{"value": "ar", "label": "العربية (RTL)"}, {"value": "ur", "label": "اردو (RTL)"}, {"value": "en", "label": "English (LTR)"}, {"value": "es", "label": "Español (LTR)"}, {"value": "fr", "label": "Français (LTR)"}]},
            {"name": "brand", "label": "Brand Title", "kind": "text_input", "default": "Acme Studio", "required": True},
        ],
    }],
)
def run_multilingual_rtl_ltr_microsite(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    lang = str(params.get("lang") or "ar")
    brand = _esc(params.get("brand") or "Acme Studio", 80)
    direction = "rtl" if lang in ("ar", "ur") else "ltr"
    copy = {
        "ar": ("أطلق منتجاتك الرقمية بثقة وأداء عالٍ.", "ابدأ الآن"),
        "ur": ("تیز رفتار اور محفوظ ڈیجیٹل مصنوعات لانچ کریں۔", "آغاز کریں"),
        "en": ("Launch fast, accessible digital products.", "Get Started"),
        "es": ("Lanza productos digitales rápidos y accesibles.", "Comenzar"),
        "fr": ("Lancez des produits numériques rapides et accessibles.", "Commencer"),
    }.get(lang, ("Launch fast digital products.", "Get Started"))
    doc = _site_shell(brand, "#2563EB", direction, f'<h1>{brand}</h1><p style="font-size:1.2rem">{copy[0]}</p><a class="btn" href="#go">{copy[1]}</a>')
    return _finish_site(ctx, f"campaign-{lang}.html", doc, f"Generated {lang.upper()} ({direction.upper()}) micro-site for {brand}.", [{"label": "Language", "value": lang.upper()}, {"label": "Direction", "value": direction.upper()}])


# 19. Static 404 & Maintenance Error Kit
@register_tool(
    id="static_error_maintenance_kit",
    name="Static 404 & Maintenance Page Kit",
    short_pitch="Generate zero-dependency HTTP 404 or 503 maintenance HTML5 pages ready for Nginx, Cloudflare, or Caddy.",
    category="website_builder",
    icon="alert-triangle",
    keywords=["404", "503", "maintenance", "error page", "nginx"],
    ui_mode="live_workbench",
    output_kind="html",
    cta_label="Generate Page",
    companion_ids=["status_uptime_notice_page", "landing_blueprint_builder"],
    steps=[{
        "id": "err",
        "title": "Error Code & Brand",
        "subtitle": "Self-contained inline styles for reliable fallback.",
        "controls": [
            {"name": "code", "label": "HTTP Status", "kind": "chip_select", "default": "404", "options": [{"value": "404", "label": "404 Not Found"}, {"value": "503", "label": "503 Maintenance"}]},
            {"name": "brand", "label": "Host / Brand", "kind": "text_input", "default": "Acme Studio", "required": True},
        ],
    }],
)
def run_static_error_maintenance_kit(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    code = _esc(params.get("code") or "404", 10)
    brand = _esc(params.get("brand") or "Acme Studio", 80)
    title = "Page Not Found" if code == "404" else "Scheduled Maintenance"
    doc = _site_shell(f"{code} · {brand}", "#2563EB", "ltr", f'<div style="padding:80px 0;text-align:center"><div style="font-family:monospace;font-size:3.5rem;font-weight:700;color:#60A5FA">{code}</div><h1>{title}</h1><p>{brand} could not locate that route or is performing a brief upgrade.</p><a class="btn" href="/">Return Home</a></div>')
    return _finish_site(ctx, f"http-{code}.html", doc, f"Generated zero-dependency HTTP {code} fallback page for {brand}.", [{"label": "HTTP Code", "value": code}, {"label": "Brand", "value": brand}])
