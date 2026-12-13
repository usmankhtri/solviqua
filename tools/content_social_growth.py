"""
Category 13: Content Automation & Social Growth (tools/content_social_growth.py).
20 registered plugin tools powering Content Automation & Social Growth.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="social_1to5_repurposer",
    name="1-to-5 Platform Content Repurposer",
    short_pitch="Transform one long-form article or draft into tailored posts for LinkedIn, X thread, newsletter, short.",
    category="content_social_growth",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["repurpose", "social", "linkedin", "thread", "newsletter", "content"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Repurpose Channels",
    companion_ids=["x_thread_splitter_workbench", "social_carousel_architect"],
    steps=[{"id": "voice", "title": "Choose Editorial Tone & Audience", "subtitle": "Adapts phrasing, pacing, and structural hooks for each platform.", "controls": [{"name": "tone", "label": "Editorial Voice", "kind": "visual_cards", "default": "analytical", "options": [{"value": "analytical", "label": "Analytical & Crisp", "description": "Data-backed points with clean transitions."}, {"value": "conversational", "label": "Direct & Practical", "description": "Short punchy lines built for high retention."}, {"value": "executive", "label": "Executive Brief", "description": "Strategic framing focused on outcomes and ROI."}]}, {"name": "audience", "label": "Target Audience", "kind": "text_input", "default": "Product & Engineering Teams"}]}, {"id": "source", "title": "Paste Core Article or Notes", "subtitle": "Extracts key theses and formats them into 5 ready-to-publish assets.", "controls": [{"name": "source_text", "label": "Source Content", "kind": "prompt_box", "default": "Fast feedback loops outperform bloated roadmaps. Teams that ship measurable weekly improvements cut rework, build user trust, and surface real bottlenecks early. Pair automated checks with concise public release notes to compound momentum.", "required": True}]}],
    fine_tune=[],
)
def run_social_1to5_repurposer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("social_1to5_repurposer", "1-to-5 Platform Content Repurposer", "content_social_growth", ctx, params, files)

@register_tool(
    id="youtube_chapter_validator",
    name="YouTube Chapter Timestamp Validator",
    short_pitch="Validate YouTube chapter markers for 00:00 start, monotonic order, >=10s segment duration, and clean formatting.",
    category="content_social_growth",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["youtube", "chapters", "timestamps", "video", "seo"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Validate Chapters",
    companion_ids=["srt_vtt_caption_shifter", "video_script_pacing_estimator"],
    steps=[{"id": "chapters", "title": "Paste Chapter List", "subtitle": "Checks all official YouTube chapter rules and generates copy-ready output.", "controls": [{"name": "chapters_text", "label": "Timestamps (MM:SS Title)", "kind": "prompt_box", "default": "00:00 Introduction\n00:38 Architecture Overview\n02:45 Live Demo\n06:12 Wrap-up & Takeaways", "required": True}, {"name": "total_duration", "label": "Video Total Duration (MM:SS)", "kind": "text_input", "default": "08:20"}]}],
    fine_tune=[],
)
def run_youtube_chapter_validator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("youtube_chapter_validator", "YouTube Chapter Timestamp Validator", "content_social_growth", ctx, params, files)

@register_tool(
    id="srt_vtt_caption_shifter",
    name="SRT / VTT Caption Time-Shifter",
    short_pitch="Drop an SRT or WebVTT subtitle file to shift timestamps by milliseconds and convert between.",
    category="content_social_growth",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["srt", "vtt", "captions", "subtitles", "offset", "sync"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Shift Captions",
    companion_ids=["youtube_chapter_validator", "podcast_show_notes_compiler"],
    steps=[{"id": "upload", "title": "Drop Caption File or Paste SRT/VTT", "subtitle": "Shifts every cue cleanly while preventing negative timestamps.", "controls": [{"name": "file", "label": "SRT / VTT File (Optional)", "kind": "drop_zone", "accept": ".srt,.vtt,.txt"}, {"name": "captions_text", "label": "Or Paste SRT / VTT Content", "kind": "prompt_box", "default": "1\n00:00:01,000 --> 00:00:04,200\nWelcome to the walkthrough on clean workflow automation.\n\n2\n00:00:04,500 --> 00:00:08,100\nEvery caption cue shifts cleanly with zero drift."}, {"name": "offset_ms", "label": "Time Shift (ms)", "kind": "slider", "default": 1500, "min_value": -10000, "max_value": 10000, "step": 100, "unit": "ms"}, {"name": "output_format", "label": "Output Format", "kind": "chip_select", "default": "vtt", "options": [{"value": "vtt", "label": "WebVTT (.vtt)"}, {"value": "srt", "label": "SubRip (.srt)"}]}]}],
    fine_tune=[],
)
def run_srt_vtt_caption_shifter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("srt_vtt_caption_shifter", "SRT / VTT Caption Time-Shifter", "content_social_growth", ctx, params, files)

@register_tool(
    id="social_carousel_architect",
    name="Visual Slide Carousel SVG Architect",
    short_pitch="Turn structured bullet takeaways into a crisp multi-slide SVG storyboard sheet for LinkedIn and Instagram carousels.",
    category="content_social_growth",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["carousel", "slides", "svg", "linkedin", "instagram", "deck"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Render Sheet",
    companion_ids=["quote_card_svg_generator", "social_1to5_repurposer"],
    steps=[{"id": "design", "title": "Slide Theme & Copy", "subtitle": "Generates a clean 4-slide visual preview sheet with safe typography margins.", "controls": [{"name": "accent", "label": "Accent Color", "kind": "swatch_pills", "default": "#2563EB", "options": [{"value": "#2563EB", "label": "Royal Blue", "swatch": "#2563EB"}, {"value": "#0EA5E9", "label": "Sky Blue", "swatch": "#0EA5E9"}, {"value": "#10B981", "label": "Emerald", "swatch": "#10B981"}, {"value": "#D97706", "label": "Amber", "swatch": "#D97706"}]}, {"name": "deck_title", "label": "Cover Headline", "kind": "text_input", "default": "4 Habits of High-Output Engineering Teams", "required": True}, {"name": "slides_text", "label": "Slide Points (1 per line)", "kind": "prompt_box", "default": "Automate repetitive release checks before writing new features.\nMeasure real latency at the 95th percentile.\nDocument architecture decisions in 1-page briefs.\nRun blameless weekly retrospectives."}]}],
    fine_tune=[],
)
def run_social_carousel_architect(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("social_carousel_architect", "Visual Slide Carousel SVG Architect", "content_social_growth", ctx, params, files)

@register_tool(
    id="x_thread_splitter_workbench",
    name="X & Mastodon Thread Splitter",
    short_pitch="Split long drafts into character-safe numbered posts with automatic hook preservation and link budget checks.",
    category="content_social_growth",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["twitter", "x", "thread", "mastodon", "splitter", "characters"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Split Thread",
    companion_ids=["social_1to5_repurposer", "linkedin_post_formatter"],
    steps=[{"id": "draft", "title": "Draft & Character Limit", "subtitle": "Preserves sentence boundaries and appends clean 1/N counters.", "controls": [{"name": "draft_text", "label": "Long-Form Draft", "kind": "prompt_box", "default": "Shipping reliable software is mostly about removing friction from daily workflows. First, keep every build reproducible so new contributors run tests in under two minutes. Second, surface real telemetry instead of guesswork. Third, treat documentation as part of the product rather than an afterthought. When teams follow these three habits consistently, release stress drops dramatically.", "required": True}, {"name": "limit", "label": "Platform Limit", "kind": "chip_select", "default": "280", "options": [{"value": "280", "label": "X / Bluesky (280 chars)"}, {"value": "500", "label": "Mastodon / Threads (500 chars)"}]}]}],
    fine_tune=[],
)
def run_x_thread_splitter_workbench(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("x_thread_splitter_workbench", "X & Mastodon Thread Splitter", "content_social_growth", ctx, params, files)

@register_tool(
    id="newsletter_issue_html_builder",
    name="Responsive Newsletter Issue Builder",
    short_pitch="Compile an inline-CSS email-client-safe HTML newsletter issue with live preview and plain-text fallback.",
    category="content_social_growth",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["newsletter", "email", "html", "inline css", "digest"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build HTML",
    companion_ids=["social_1to5_repurposer", "utm_social_campaign_matrix"],
    steps=[{"id": "issue", "title": "Newsletter Issue Details", "subtitle": "Generates clean table-safe responsive email markup.", "controls": [{"name": "pub_name", "label": "Publication Name", "kind": "text_input", "default": "Acme Weekly Dispatch", "required": True}, {"name": "issue_title", "label": "Issue Subject Line", "kind": "text_input", "default": "Issue #42: Practical Systems for Calm Launches", "required": True}, {"name": "accent", "label": "Brand Accent", "kind": "swatch_pills", "default": "#2563EB", "options": [{"value": "#2563EB", "label": "Cobalt", "swatch": "#2563EB"}, {"value": "#0F766E", "label": "Teal", "swatch": "#0F766E"}, {"value": "#4F46E5", "label": "Indigo", "swatch": "#4F46E5"}]}, {"name": "body_points", "label": "Key Sections (Title | Summary per line)", "kind": "prompt_box", "default": "Lead Essay | Why small weekly releases compound faster than quarterly rewrites.\nTool Spotlight | Automate schema checks directly inside CI pipelines.\nReading Note | Practical takeaways from modern observability postmortems."}]}],
    fine_tune=[],
)
def run_newsletter_issue_html_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("newsletter_issue_html_builder", "Responsive Newsletter Issue Builder", "content_social_growth", ctx, params, files)

@register_tool(
    id="hook_angle_variant_lab",
    name="Multi-Angle Opening Hook Studio",
    short_pitch="Generate 6 structured opening hook angles (contrarian, metric, story, blueprint, mistake, checklist) for any topic.",
    category="content_social_growth",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["hooks", "copywriting", "openers", "retention", "social"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Variants",
    companion_ids=["cta_microcopy_ab_matrix", "linkedin_post_formatter"],
    steps=[{"id": "topic", "title": "Topic & Outcome", "subtitle": "Creates crisp non-clickbait hooks grounded in your real proof point.", "controls": [{"name": "topic", "label": "Core Topic", "kind": "text_input", "default": "Migrating legacy forms to guided step wizards", "required": True}, {"name": "metric", "label": "Proof Metric or Outcome", "kind": "text_input", "default": "34% higher completion rate"}]}],
    fine_tune=[],
)
def run_hook_angle_variant_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("hook_angle_variant_lab", "Multi-Angle Opening Hook Studio", "content_social_growth", ctx, params, files)

@register_tool(
    id="hashtag_cluster_optimizer",
    name="Platform Hashtag Mix & Cadence Lab",
    short_pitch="Organize broad, niche, and branded tags into balanced platform-safe sets without spam triggers.",
    category="content_social_growth",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["hashtags", "social", "reach", "tags", "linkedin", "instagram"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Build Matrix",
    companion_ids=["social_bio_character_studio", "editorial_content_calendar_csv"],
    steps=[{"id": "tags", "title": "Seed Keywords & Platform", "subtitle": "Filters duplicates, enforces CamelCase accessibility, and respects platform caps.", "controls": [{"name": "keywords", "label": "Seed Topics (comma-separated)", "kind": "text_input", "default": "web performance, technical seo, developer tools, pwa, accessibility", "required": True}, {"name": "platform", "label": "Primary Channel", "kind": "chip_select", "default": "linkedin", "options": [{"value": "linkedin", "label": "LinkedIn (3–5 tags)"}, {"value": "instagram", "label": "Instagram (8–12 tags)"}, {"value": "youtube", "label": "YouTube (3–6 tags)"}]}]}],
    fine_tune=[],
)
def run_hashtag_cluster_optimizer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("hashtag_cluster_optimizer", "Platform Hashtag Mix & Cadence Lab", "content_social_growth", ctx, params, files)

@register_tool(
    id="linkedin_post_formatter",
    name="LinkedIn Readability & Fold Formatter",
    short_pitch="Inspect the 210-character \"See More\" fold cutoff, line rhythm, and scannability of LinkedIn posts.",
    category="content_social_growth",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["linkedin", "fold", "see more", "readability", "formatting"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Audit Rhythm",
    companion_ids=["hook_angle_variant_lab", "social_1to5_repurposer"],
    steps=[{"id": "post", "title": "Paste LinkedIn Draft", "subtitle": "Highlights exact fold truncation and optimizes paragraph whitespace.", "controls": [{"name": "post_text", "label": "Post Draft", "kind": "prompt_box", "default": "Most dashboards fail not because of missing charts, but because nobody knows which decision each metric changes.\n\nBefore adding a new KPI card, ask three questions:\n- What threshold triggers action?\n- Who owns the fix?\n- How fast can we verify recovery?\n\nClarity beats metric volume every single week.", "required": True}]}],
    fine_tune=[],
)
def run_linkedin_post_formatter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("linkedin_post_formatter", "LinkedIn Readability & Fold Formatter", "content_social_growth", ctx, params, files)

@register_tool(
    id="podcast_show_notes_compiler",
    name="Podcast Show Notes & Chapter Kit",
    short_pitch="Compile episode transcripts or outlines into structured Markdown show notes, key quotes, and timestamped chapters.",
    category="content_social_growth",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["podcast", "show notes", "chapters", "episode", "transcript"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Compile Notes",
    companion_ids=["youtube_chapter_validator", "srt_vtt_caption_shifter"],
    steps=[{"id": "notes", "title": "Drop Transcript or Paste Episode Outline", "subtitle": "Formats guest metadata, chapter list, and listener takeaways.", "controls": [{"name": "file", "label": "Transcript / Outline File (Optional)", "kind": "drop_zone", "accept": ".txt,.md,.srt,.vtt"}, {"name": "episode_title", "label": "Episode Title", "kind": "text_input", "default": "Ep. 18 — Designing Zero-Latency Self-Hosted Apps"}, {"name": "outline_text", "label": "Outline / Key Notes", "kind": "prompt_box", "default": "00:00 Welcome and context on local-first architectures.\n04:20 Why SSE telemetry beats fake progress bars.\n11:15 Security guardrails for SSRF and strict DRM refusal.\n18:40 Practical checklist for solo builders."}]}],
    fine_tune=[],
)
def run_podcast_show_notes_compiler(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("podcast_show_notes_compiler", "Podcast Show Notes & Chapter Kit", "content_social_growth", ctx, params, files)

@register_tool(
    id="editorial_content_calendar_csv",
    name="30-Day Editorial Calendar Builder",
    short_pitch="Generate a balanced 30-day multi-channel publishing calendar exported as Markdown and importable CSV.",
    category="content_social_growth",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["calendar", "editorial", "csv", "schedule", "publishing"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Calendar",
    companion_ids=["social_1to5_repurposer", "utm_social_campaign_matrix"],
    steps=[{"id": "cadence", "title": "Pillars & Weekly Cadence", "subtitle": "Distributes educational, case study, and product posts cleanly across 4 weeks.", "controls": [{"name": "pillars", "label": "Content Pillars (comma-separated)", "kind": "text_input", "default": "Tutorials, Benchmarks, Customer Stories, Industry Notes", "required": True}, {"name": "cadence", "label": "Posts Per Week", "kind": "chip_select", "default": "3", "options": [{"value": "2", "label": "2x / Week (Lean)"}, {"value": "3", "label": "3x / Week (Steady)"}, {"value": "5", "label": "5x / Week (Daily Weekday)"}]}, {"name": "start_date", "label": "Start Date (YYYY-MM-DD)", "kind": "text_input", "default": "2026-01-05"}]}],
    fine_tune=[],
)
def run_editorial_content_calendar_csv(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("editorial_content_calendar_csv", "30-Day Editorial Calendar Builder", "content_social_growth", ctx, params, files)

@register_tool(
    id="cta_microcopy_ab_matrix",
    name="CTA Microcopy A/B Variant Matrix",
    short_pitch="Generate action-oriented button copy and trust sub-lines grouped by funnel intent with character-fit scores.",
    category="content_social_growth",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["cta", "microcopy", "conversion", "ab test", "buttons"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Matrix",
    companion_ids=["hook_angle_variant_lab", "newsletter_issue_html_builder"],
    steps=[{"id": "cta", "title": "Offer & Conversion Goal", "subtitle": "Produces concise high-clarity button labels and friction-reducer sublines.", "controls": [{"name": "product", "label": "Product / Resource", "kind": "text_input", "default": "Workspace Audit Kit", "required": True}, {"name": "goal", "label": "Funnel Action", "kind": "chip_select", "default": "trial", "options": [{"value": "trial", "label": "Free Trial / Sandbox"}, {"value": "download", "label": "Guide / Template Download"}, {"value": "demo", "label": "Consultation / Demo"}]}]}],
    fine_tune=[],
)
def run_cta_microcopy_ab_matrix(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cta_microcopy_ab_matrix", "CTA Microcopy A/B Variant Matrix", "content_social_growth", ctx, params, files)

@register_tool(
    id="social_bio_character_studio",
    name="Cross-Platform Bio & Link Studio",
    short_pitch="Craft synchronized profile bios tuned to exact character limits for X (160), Instagram (150), LinkedIn.",
    category="content_social_growth",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["bio", "profile", "characters", "social", "positioning"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compile Bios",
    companion_ids=["hashtag_cluster_optimizer", "sponsor_media_kit_builder"],
    steps=[{"id": "bio", "title": "Positioning Inputs", "subtitle": "Checks live character utilization for every major social profile.", "controls": [{"name": "role", "label": "Role / Brand", "kind": "text_input", "default": "Acme Studio — Developer Tooling", "required": True}, {"name": "proof", "label": "Key Proof Point", "kind": "text_input", "default": "Building fast, privacy-first web utilities"}, {"name": "cta_url", "label": "Link / Call to Action", "kind": "text_input", "default": "example.com/tools"}]}],
    fine_tune=[],
)
def run_social_bio_character_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("social_bio_character_studio", "Cross-Platform Bio & Link Studio", "content_social_growth", ctx, params, files)

@register_tool(
    id="utm_social_campaign_matrix",
    name="Social Campaign UTM Tag Matrix",
    short_pitch="Generate normalized, lowercase UTM tracking URLs across LinkedIn, X, YouTube, and Newsletter with CSV export.",
    category="content_social_growth",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["utm", "tracking", "analytics", "campaign", "social"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Links",
    companion_ids=["editorial_content_calendar_csv", "newsletter_issue_html_builder"],
    steps=[{"id": "utm", "title": "Destination & Campaign Slug", "subtitle": "Produces clean, collision-free GA4/Plausible campaign URLs.", "controls": [{"name": "base_url", "label": "Destination URL", "kind": "text_input", "default": "https://example.com/launch", "required": True}, {"name": "campaign", "label": "Campaign Name", "kind": "text_input", "default": "q1_product_launch", "required": True}, {"name": "content_tag", "label": "Creative Variant Tag", "kind": "text_input", "default": "hero_card"}]}],
    fine_tune=[],
)
def run_utm_social_campaign_matrix(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("utm_social_campaign_matrix", "Social Campaign UTM Tag Matrix", "content_social_growth", ctx, params, files)

@register_tool(
    id="video_script_pacing_estimator",
    name="Spoken Script Timing & WPM Pacer",
    short_pitch="Measure exact spoken runtime across slow, natural, and energetic WPM paces with 60-second Shorts cutoff alerts.",
    category="content_social_growth",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["script", "wpm", "pacing", "shorts", "teleprompter", "timing"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Estimate Runtime",
    companion_ids=["youtube_chapter_validator", "srt_vtt_caption_shifter"],
    steps=[{"id": "script", "title": "Paste Spoken Script", "subtitle": "Computes word count, pause overhead, and Shorts/Reels fit.", "controls": [{"name": "script_text", "label": "Script Copy", "kind": "prompt_box", "default": "Here is the fastest way to cut page load times in half without rewriting your backend. First, inline critical fonts and compress oversized hero images. Second, remove blocking third-party scripts from the head tag. Third, verify your improvements using real server response metrics.", "required": True}, {"name": "wpm", "label": "Speaking Pace (WPM)", "kind": "slider", "default": 145, "min_value": 100, "max_value": 200, "step": 5, "unit": "wpm"}]}],
    fine_tune=[],
)
def run_video_script_pacing_estimator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("video_script_pacing_estimator", "Spoken Script Timing & WPM Pacer", "content_social_growth", ctx, params, files)

@register_tool(
    id="sponsor_media_kit_builder",
    name="Creator Sponsor Media Kit HTML",
    short_pitch="Build a clean, print-ready HTML5 creator sponsorship media kit with audience demographics and rate cards.",
    category="content_social_growth",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["media kit", "sponsor", "creator", "rate card", "html"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Kit",
    companion_ids=["social_bio_character_studio", "newsletter_issue_html_builder"],
    steps=[{"id": "kit", "title": "Channel Metrics & Packages", "subtitle": "Produces a standalone HTML5 sponsor deck ready to save as PDF.", "controls": [{"name": "channel_name", "label": "Channel / Publication", "kind": "text_input", "default": "Acme Engineering Brief", "required": True}, {"name": "subscribers", "label": "Audience Size", "kind": "text_input", "default": "48,000 Subscribers"}, {"name": "open_rate", "label": "Engagement / Open Rate", "kind": "text_input", "default": "46% Avg. Open Rate"}, {"name": "rate_primary", "label": "Primary Placement Rate ($)", "kind": "text_input", "default": "$1,250 / issue"}]}],
    fine_tune=[],
)
def run_sponsor_media_kit_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("sponsor_media_kit_builder", "Creator Sponsor Media Kit HTML", "content_social_growth", ctx, params, files)

@register_tool(
    id="quote_card_svg_generator",
    name="Editorial Quote Card SVG Studio",
    short_pitch="Render crisp typographic quote cards as scalable SVG graphics ready for X, LinkedIn, and blog embeds.",
    category="content_social_growth",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["quote", "card", "svg", "graphic", "social"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Render SVG",
    companion_ids=["social_carousel_architect", "social_1to5_repurposer"],
    steps=[{"id": "quote", "title": "Quote Text & Palette", "subtitle": "Word-wraps cleanly inside a 1080x600 editorial frame.", "controls": [{"name": "quote_text", "label": "Quote", "kind": "prompt_box", "default": "Simplicity is achieved when every control earns its space and every metric informs a real decision.", "required": True}, {"name": "author", "label": "Attribution", "kind": "text_input", "default": "Acme Design Notes"}, {"name": "theme", "label": "Card Surface", "kind": "chip_select", "default": "midnight", "options": [{"value": "midnight", "label": "Midnight Navy"}, {"value": "ivory", "label": "Editorial Paper"}, {"value": "slate", "label": "Deep Slate"}]}]}],
    fine_tune=[],
)
def run_quote_card_svg_generator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("quote_card_svg_generator", "Editorial Quote Card SVG Studio", "content_social_growth", ctx, params, files)

@register_tool(
    id="community_poll_question_kit",
    name="Engagement Poll & Survey Architect",
    short_pitch="Design balanced 4-option social polls and follow-up comment prompts tuned to platform character limits.",
    category="content_social_growth",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["poll", "survey", "engagement", "community", "questions"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Build Kit",
    companion_ids=["linkedin_post_formatter", "hook_angle_variant_lab"],
    steps=[{"id": "poll", "title": "Poll Theme", "subtitle": "Enforces 30-character option limits for LinkedIn and X polls.", "controls": [{"name": "topic", "label": "Discussion Topic", "kind": "text_input", "default": "Biggest bottleneck in weekly releases", "required": True}, {"name": "options_csv", "label": "4 Poll Options (comma-separated)", "kind": "text_input", "default": "Slow CI tests, Code review lag, Flaky deploys, Unclear scope"}]}],
    fine_tune=[],
)
def run_community_poll_question_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("community_poll_question_kit", "Engagement Poll & Survey Architect", "content_social_growth", ctx, params, files)

@register_tool(
    id="content_decay_refresh_planner",
    name="Evergreen Content Refresh Planner",
    short_pitch="Score published articles by age, traffic trend, and conversion priority to build an ordered refresh queue.",
    category="content_social_growth",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["content decay", "refresh", "evergreen", "seo", "audit"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Prioritize Queue",
    companion_ids=["editorial_content_calendar_csv", "social_1to5_repurposer"],
    steps=[{"id": "inventory", "title": "Article Inventory (Title | Months Old | Monthly Visits | Trend %)", "subtitle": "Ranks highest-ROI refresh candidates first.", "controls": [{"name": "rows_text", "label": "Published Articles", "kind": "prompt_box", "default": "Complete PWA Caching Guide | 18 | 4200 | -28\nFastAPI Async Patterns | 14 | 3100 | -19\nCSS Grid Layout Cheat Sheet | 24 | 1900 | -35\nDocker Compose Security | 8 | 2600 | 12", "required": True}]}],
    fine_tune=[],
)
def run_content_decay_refresh_planner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("content_decay_refresh_planner", "Evergreen Content Refresh Planner", "content_social_growth", ctx, params, files)

@register_tool(
    id="press_release_wire_formatter",
    name="AP-Style Press Release Formatter",
    short_pitch="Structure a clean, journalist-ready press release with dateline, inverted pyramid lead, boilerplate, and media contact block.",
    category="content_social_growth",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["press release", "pr", "announcement", "media", "newsroom"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Format Release",
    companion_ids=["newsletter_issue_html_builder", "social_1to5_repurposer"],
    steps=[{"id": "pr", "title": "Announcement Details", "subtitle": "Formats standard FOR IMMEDIATE RELEASE wire markup.", "controls": [{"name": "company", "label": "Organization", "kind": "text_input", "default": "Acme Studio", "required": True}, {"name": "city", "label": "Dateline City", "kind": "text_input", "default": "AUSTIN, TX"}, {"name": "headline", "label": "Headline", "kind": "text_input", "default": "Acme Studio Launches Self-Hosted Analytics Engine 2.0", "required": True}, {"name": "quote", "label": "Executive Quote", "kind": "prompt_box", "default": "Teams deserve fast, transparent diagnostics without surrendering data privacy."}]}],
    fine_tune=[],
)
def run_press_release_wire_formatter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("press_release_wire_formatter", "AP-Style Press Release Formatter", "content_social_growth", ctx, params, files)
