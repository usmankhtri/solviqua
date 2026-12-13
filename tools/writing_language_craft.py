"""
Category 30: Writing, Copywriting & Language Craft (tools/writing_language_craft.py).
20 registered plugin tools powering Writing, Copywriting & Language Craft.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="readability_passive_voice_auditor",
    name="Readability Grade & Passive-Voice Auditor",
    short_pitch="Audit any article or essay for Flesch-Kincaid grade level, passive-voice constructions, and overlong sentences.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["readability", "passive voice", "flesch kincaid", "editing", "writing", "prose"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Audit Voice",
    companion_ids=["sentence_rhythm_visualizer_svg", "filler_cliche_word_detector"],
    steps=[{"id": "main", "title": "Draft Prose to Audit", "subtitle": "Flags exact passive clauses and sentences over 25 words.", "controls": [{"name": "prose", "label": "Draft Text", "kind": "prompt_box", "default": "The quarterly report was written by the operations team last Friday. Our product metrics were improved significantly when onboarding steps were reduced from six to two. Clear, active sentences keep readers engaged and drive immediate action."}]}],
    fine_tune=[],
)
def run_readability_passive_voice_auditor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("readability_passive_voice_auditor", "Readability Grade & Passive-Voice Auditor", "writing_language_craft", ctx, params, files)

@register_tool(
    id="headline_clarity_power_scorer",
    name="Headline Clarity, Specificity & Power Scorer",
    short_pitch="Score blog, newsletter, or landing-page headlines across character length, numeric specificity, emotional power words, and clarity.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["headline", "copywriting", "ctr", "title", "blog", "writing"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Score Headline",
    companion_ids=["readability_passive_voice_auditor", "cta_microcopy_ab_variants"],
    steps=[{"id": "main", "title": "Candidate Headline", "subtitle": "Benchmarks against optimal 45–65 character SERP and inbox widths.", "controls": [{"name": "headline", "label": "Headline to Evaluate", "kind": "text_input", "default": "7 Proven Ways to Cut Build Latency by 40% Without Rewriting Your Stack", "required": True}]}],
    fine_tune=[],
)
def run_headline_clarity_power_scorer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("headline_clarity_power_scorer", "Headline Clarity, Specificity & Power Scorer", "writing_language_craft", ctx, params, files)

@register_tool(
    id="markdown_linter_toc_studio",
    name="Markdown Linter & Automatic Anchor TOC",
    short_pitch="Lint Markdown headings and generate a clean GitHub-compatible Table of Contents.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["markdown", "toc", "table of contents", "linter", "documentation", "writing"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Lint TOC",
    companion_ids=["ascii_box_table_formatter", "readability_passive_voice_auditor"],
    steps=[{"id": "main", "title": "Markdown Document", "subtitle": "Generates exact `#slug-anchor` links matching GitHub Markdown rules.", "controls": [{"name": "markdown", "label": "Markdown Source", "kind": "prompt_box", "default": "# Solviqua Architecture Guide\n\n## Core Principles\n\n### Modular Tool Registry\n\n### Async Job Streaming\n\n## Security & SSRF Defenses\n\n## Deployment Checklist"}]}],
    fine_tune=[],
)
def run_markdown_linter_toc_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("markdown_linter_toc_studio", "Markdown Linter & Automatic Anchor TOC", "writing_language_craft", ctx, params, files)

@register_tool(
    id="bilingual_ltr_rtl_brief_builder",
    name="Bilingual LTR / RTL Editorial Brief Studio",
    short_pitch="Render a polished side-by-side HTML editorial preview pairing English (LTR) with Arabic or Urdu (RTL).",
    category="writing_language_craft",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["rtl", "ltr", "arabic", "urdu", "bilingual", "localization", "writing"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Render Brief",
    companion_ids=["readability_passive_voice_auditor", "executive_email_polisher"],
    steps=[{"id": "main", "title": "LTR & RTL Copy Blocks", "subtitle": "Applies clean `dir=\"rtl\"` isolation and Noto/system typography stacks.", "controls": [{"name": "en_title", "label": "English Headline (LTR)", "kind": "text_input", "default": "Built for Clarity Across Every Language", "required": True}, {"name": "en_body", "label": "English Body", "kind": "text_input", "default": "Every tool adapts cleanly to your workflow with instant previews and zero clutter."}, {"name": "rtl_title", "label": "Arabic / Urdu Headline (RTL)", "kind": "text_input", "default": "مصمم للوضوح والسرعة في كل لغة"}, {"name": "rtl_body", "label": "Arabic / Urdu Body", "kind": "text_input", "default": "تتكيف كل أداة بسلاسة مع سير عملك مع معاينات فورية وتجربة نظيفة."}]}],
    fine_tune=[],
)
def run_bilingual_ltr_rtl_brief_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("bilingual_ltr_rtl_brief_builder", "Bilingual LTR / RTL Editorial Brief Studio", "writing_language_craft", ctx, params, files)

@register_tool(
    id="filler_cliche_word_detector",
    name="Filler Words, Weasel Words & Cliché Stripper",
    short_pitch="Detect weak adverbs (`very`, `really`, `just`, `actually`), corporate buzzwords (`synergy`, `leverage`), and provide crisp replacements.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["filler words", "weasel words", "cliche", "editing", "copywriting", "writing"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Detect Fillers",
    companion_ids=["readability_passive_voice_auditor", "executive_email_polisher"],
    steps=[{"id": "main", "title": "Text to Tighten", "subtitle": "Highlights exact counts of weak qualifiers and bloated phrases.", "controls": [{"name": "text", "label": "Draft Copy", "kind": "prompt_box", "default": "We really just want to leverage best-in-class synergy in order to basically make a very unique and game-changing platform for our users at the end of the day."}]}],
    fine_tune=[],
)
def run_filler_cliche_word_detector(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("filler_cliche_word_detector", "Filler Words, Weasel Words & Cliché Stripper", "writing_language_craft", ctx, params, files)

@register_tool(
    id="sentence_rhythm_visualizer_svg",
    name="Sentence Length Rhythm Visualizer SVG",
    short_pitch="Visualize paragraph cadence as an SVG bar chart contrasting punchy short sentences (<10w) against long.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["sentence length", "rhythm", "cadence", "svg", "editing", "writing"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Visualize Rhythm",
    companion_ids=["readability_passive_voice_auditor", "lexical_diversity_ttr_lab"],
    steps=[{"id": "main", "title": "Paragraph to Map", "subtitle": "Great writing varies sentence length like music.", "controls": [{"name": "text", "label": "Prose Sample", "kind": "prompt_box", "default": "Short sentences land hard. When you follow a crisp opening with a slightly longer explanation that unpacks the mechanics and context behind the idea, readers glide effortlessly. Then stop. Reset the beat. Contrast creates momentum."}]}],
    fine_tune=[],
)
def run_sentence_rhythm_visualizer_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("sentence_rhythm_visualizer_svg", "Sentence Length Rhythm Visualizer SVG", "writing_language_craft", ctx, params, files)

@register_tool(
    id="case_slug_transformer_lab",
    name="Case & URL Slug Transformer (All 8 Formats)",
    short_pitch="Convert any phrase simultaneously into `camelCase`, `PascalCase`, `snake_case`, `kebab-case`, `CONSTANT_CASE`, `Title Case`, and URL-safe slug.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["case converter", "camelCase", "snake_case", "kebab-case", "slug", "title case"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Transform Slug",
    companion_ids=["smart_text_cleaner_deduper", "headline_clarity_power_scorer"],
    steps=[{"id": "main", "title": "Source Phrase or Identifier", "subtitle": "Handles punctuation, accents, and mixed casing cleanly.", "controls": [{"name": "phrase", "label": "Input Phrase", "kind": "text_input", "default": "Solviqua 600-Tool Self-Hosted Platform!", "required": True}]}],
    fine_tune=[],
)
def run_case_slug_transformer_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("case_slug_transformer_lab", "Case & URL Slug Transformer (All 8 Formats)", "writing_language_craft", ctx, params, files)

@register_tool(
    id="lexical_diversity_ttr_lab",
    name="Vocabulary Richness (TTR) & Word Frequency",
    short_pitch="Calculate Type-Token Ratio (lexical diversity), top repeated content words, and overused-word flags for sharper essays.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["word frequency", "vocabulary", "ttr", "lexical diversity", "writing", "nlp"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Analyze Vocabulary",
    companion_ids=["sentence_rhythm_visualizer_svg", "filler_cliche_word_detector"],
    steps=[{"id": "main", "title": "Article or Essay Text", "subtitle": "Ignores common stopwords to spotlight true thematic repetition.", "controls": [{"name": "text", "label": "Text Sample", "kind": "prompt_box", "default": "Design systems scale product consistency when teams document design tokens clearly. Clear design tokens align engineering and design teams around shared color, spacing, and typography constraints."}]}],
    fine_tune=[],
)
def run_lexical_diversity_ttr_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("lexical_diversity_ttr_lab", "Vocabulary Richness (TTR) & Word Frequency", "writing_language_craft", ctx, params, files)

@register_tool(
    id="reading_speech_time_estimator",
    name="Reading, Skimming & Keynote Speech Timer",
    short_pitch="Estimate silent reading time (238 WPM), fast skimming time, and confident stage keynote delivery time.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["reading time", "speech timer", "keynote", "wpm", "blog", "writing"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Estimate Time",
    companion_ids=["video_script_teleprompter_pacer", "readability_passive_voice_auditor"],
    steps=[{"id": "main", "title": "Article or Speech Draft", "subtitle": "Also computes word, character, and paragraph counts.", "controls": [{"name": "text", "label": "Draft Copy", "kind": "prompt_box", "default": "Good morning everyone. Today we are talking about why fast, local-first software wins user trust. Every millisecond saved multiplies across thousands of daily decisions."}]}],
    fine_tune=[],
)
def run_reading_speech_time_estimator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("reading_speech_time_estimator", "Reading, Skimming & Keynote Speech Timer", "writing_language_craft", ctx, params, files)

@register_tool(
    id="executive_email_polisher",
    name="Executive BLUF Email & Memo Architect",
    short_pitch="Restructure verbose drafts into crisp BLUF executive emails with clear asks, deadlines, and bullet context.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["email", "bluf", "executive", "memo", "communication", "writing"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Format Email",
    companion_ids=["meeting_minutes_action_extractor", "bilingual_ltr_rtl_brief_builder"],
    steps=[{"id": "main", "title": "Subject, Core Ask & Deadline", "subtitle": "Busy leaders read the first 2 lines — put the decision right on top.", "controls": [{"name": "subject", "label": "Email Topic", "kind": "text_input", "default": "Q3 Infrastructure Budget Sign-Off", "required": True}, {"name": "ask", "label": "Decision / Action Needed", "kind": "text_input", "default": "Approve $4,200/mo dedicated cluster migration by Thursday 17:00 UTC"}, {"name": "context", "label": "Key Supporting Facts (comma-separated)", "kind": "text_input", "default": "Cuts P95 latency 42%, Zero downtime cutover planned, Saves $1,800/mo vs managed tier"}]}],
    fine_tune=[],
)
def run_executive_email_polisher(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("executive_email_polisher", "Executive BLUF Email & Memo Architect", "writing_language_craft", ctx, params, files)

@register_tool(
    id="proofreading_style_linter",
    name="Typography & Punctuation Consistency Linter",
    short_pitch="Check drafts for doubled words, mixed straight/curly quotes, double spaces, inconsistent Oxford commas, and trailing whitespace.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["proofreading", "grammar", "typography", "linter", "editing", "writing"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Lint Punctuation",
    companion_ids=["readability_passive_voice_auditor", "markdown_linter_toc_studio"],
    steps=[{"id": "main", "title": "Draft to Proofread", "subtitle": "Catches mechanical errors spellcheckers routinely miss.", "controls": [{"name": "text", "label": "Draft Prose", "kind": "prompt_box", "default": "We shipped the the release on  Monday morning. Users loved the speed, clarity and reliability!  However \"mixed quotes\" and extra spaces should be cleaned up."}]}],
    fine_tune=[],
)
def run_proofreading_style_linter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("proofreading_style_linter", "Typography & Punctuation Consistency Linter", "writing_language_craft", ctx, params, files)

@register_tool(
    id="cta_microcopy_ab_variants",
    name="High-Converting CTA & UX Microcopy Lab",
    short_pitch="Generate 8 action-oriented button, empty-state, and signup microcopy variations tailored to your product value proposition.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["cta", "ux writing", "microcopy", "conversion", "copywriting", "buttons"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Variants",
    companion_ids=["headline_clarity_power_scorer", "value_prop_framework_builder"],
    steps=[{"id": "main", "title": "User Outcome & Friction Reducer", "subtitle": "Replaces generic \"Submit\" labels with clear, low-friction verbs.", "controls": [{"name": "outcome", "label": "Core User Outcome", "kind": "text_input", "default": "audit site speed in 10 seconds", "required": True}, {"name": "reducer", "label": "Friction Reducer", "kind": "text_input", "default": "No account required"}]}],
    fine_tune=[],
)
def run_cta_microcopy_ab_variants(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cta_microcopy_ab_variants", "High-Converting CTA & UX Microcopy Lab", "writing_language_craft", ctx, params, files)

@register_tool(
    id="value_prop_framework_builder",
    name="PAS / AIDA / JTBD Copywriting Framework Kit",
    short_pitch="Structure any product offer simultaneously across Problem-Agitate-Solve (PAS), AIDA, and Jobs-To-Be-Done positioning statements.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["copywriting", "pas", "aida", "jtbd", "positioning", "marketing"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Frameworks",
    companion_ids=["cta_microcopy_ab_variants", "headline_clarity_power_scorer"],
    steps=[{"id": "main", "title": "Product, Audience & Pain Point", "subtitle": "Produces ready-to-test hero copy blocks without buzzwords.", "controls": [{"name": "product", "label": "Product Name", "kind": "text_input", "default": "Solviqua", "required": True}, {"name": "audience", "label": "Target Audience", "kind": "text_input", "default": "builders, analysts, and creators"}, {"name": "pain", "label": "Core Frustration Solved", "kind": "text_input", "default": "juggling dozens of slow, ad-heavy utility sites"}]}],
    fine_tune=[],
)
def run_value_prop_framework_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("value_prop_framework_builder", "PAS / AIDA / JTBD Copywriting Framework Kit", "writing_language_craft", ctx, params, files)

@register_tool(
    id="release_notes_changelog_craft",
    name="User-Facing Release Notes & Changelog Craft",
    short_pitch="Transform terse developer commit bullets (`feat:`, `fix:`, `perf:`) into clear, benefit-led customer release notes.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["release notes", "changelog", "product writing", "saas", "updates"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Polish Notes",
    companion_ids=["markdown_linter_toc_studio", "executive_email_polisher"],
    steps=[{"id": "main", "title": "Version & Raw Commit Lines", "subtitle": "Groups changes under Highlights, Improvements, and Fixes cleanly.", "controls": [{"name": "version", "label": "Release Version", "kind": "text_input", "default": "v2.4.0", "required": True}, {"name": "commits", "label": "Raw Commits (one per line)", "kind": "prompt_box", "default": "feat: add QR SVG generator with WiFi and vCard modes\nperf: reduce SSE telemetry overhead by 35%\nfix: preserve RTL direction in bilingual brief exports\nfeat: add ZIP path-traversal and zip-bomb inspector"}]}],
    fine_tune=[],
)
def run_release_notes_changelog_craft(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("release_notes_changelog_craft", "User-Facing Release Notes & Changelog Craft", "writing_language_craft", ctx, params, files)

@register_tool(
    id="press_release_ap_formatter",
    name="AP-Style Press Release & Media Boilerplate",
    short_pitch="Assemble a journalist-ready press release with FOR IMMEDIATE RELEASE dateline, inverted-pyramid lead, quote block, and boilerplate.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["press release", "pr", "ap style", "media", "announcement", "writing"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Draft Release",
    companion_ids=["value_prop_framework_builder", "headline_clarity_power_scorer"],
    steps=[{"id": "main", "title": "Announcement Core Facts", "subtitle": "Follows standard newsroom inverted-pyramid formatting.", "controls": [{"name": "org", "label": "Organization Name", "kind": "text_input", "default": "Acme Studio", "required": True}, {"name": "city", "label": "Dateline City", "kind": "text_input", "default": "SAN FRANCISCO"}, {"name": "news", "label": "Headline Announcement", "kind": "text_input", "default": "Launches Self-Hosted 600-Tool Utility Platform for Global Teams"}]}],
    fine_tune=[],
)
def run_press_release_ap_formatter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("press_release_ap_formatter", "AP-Style Press Release & Media Boilerplate", "writing_language_craft", ctx, params, files)

@register_tool(
    id="cold_outreach_personalizer",
    name="Non-Spammy B2B Cold Email Framework",
    short_pitch="Craft a crisp 75-word personalized outreach email anchored in a concrete observation, relevant proof.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["cold email", "outreach", "b2b", "sales copy", "writing"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Draft Email",
    companion_ids=["executive_email_polisher", "value_prop_framework_builder"],
    steps=[{"id": "main", "title": "Prospect Observation & Value", "subtitle": "Stays strictly under 90 words for maximum mobile reply rate.", "controls": [{"name": "recipient_role", "label": "Recipient Role / Team", "kind": "text_input", "default": "Head of Engineering", "required": True}, {"name": "observation", "label": "Specific Observation", "kind": "text_input", "default": "your recent post on consolidating internal dev scripts"}, {"name": "offer", "label": "Concrete Value Offer", "kind": "text_input", "default": "a self-hosted toolkit covering DevOps, SEO, and security audits"}]}],
    fine_tune=[],
)
def run_cold_outreach_personalizer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cold_outreach_personalizer", "Non-Spammy B2B Cold Email Framework", "writing_language_craft", ctx, params, files)

@register_tool(
    id="glossary_acronym_extractor",
    name="Technical Acronym & Glossary Extractor",
    short_pitch="Automatically detect uppercase acronyms in technical prose and build a clean Markdown glossary table.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["glossary", "acronyms", "documentation", "technical writing", "editing"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Extract Acronyms",
    companion_ids=["markdown_linter_toc_studio", "lexical_diversity_ttr_lab"],
    steps=[{"id": "main", "title": "Technical Document Text", "subtitle": "Lists every unique acronym with frequency and definition stubs.", "controls": [{"name": "doc", "label": "Technical Draft", "kind": "prompt_box", "default": "Our PWA streams SSE updates over HTTPS with strict SSRF validation, WCAG AA contrast checks, and automated JSON/CSV exports."}]}],
    fine_tune=[],
)
def run_glossary_acronym_extractor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("glossary_acronym_extractor", "Technical Acronym & Glossary Extractor", "writing_language_craft", ctx, params, files)

@register_tool(
    id="tone_voice_styleguide_kit",
    name="Brand Voice & Tone Matrix Builder",
    short_pitch="Generate a practical brand voice guide with concrete Do/Don’t sentence rewrites across Support, Docs.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["brand voice", "tone", "style guide", "content strategy", "writing"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Guide",
    companion_ids=["value_prop_framework_builder", "cta_microcopy_ab_variants"],
    steps=[{"id": "main", "title": "Brand Name & 3 Voice Pillars", "subtitle": "Defines crisp guardrails any writer or contributor can follow immediately.", "controls": [{"name": "brand", "label": "Brand Name", "kind": "text_input", "default": "Solviqua", "required": True}, {"name": "pillars", "label": "3 Voice Pillars (comma-sep)", "kind": "text_input", "default": "Direct, Technically Honest, Calmly Helpful"}]}],
    fine_tune=[],
)
def run_tone_voice_styleguide_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("tone_voice_styleguide_kit", "Brand Voice & Tone Matrix Builder", "writing_language_craft", ctx, params, files)

@register_tool(
    id="plain_english_jargon_translator",
    name="Plain-English Jargon Simplifier Audit",
    short_pitch="Identify bureaucratic and legalistic phrases and replace them with clear English.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["plain english", "jargon", "clarity", "editing", "writing", "accessibility"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Simplify Jargon",
    companion_ids=["filler_cliche_word_detector", "readability_passive_voice_auditor"],
    steps=[{"id": "main", "title": "Complex Draft", "subtitle": "Produces an instant simplified rewrite alongside every substitution made.", "controls": [{"name": "text", "label": "Draft to Simplify", "kind": "prompt_box", "default": "In the event that users wish to utilize the aforementioned utility prior to commencing deployment, they should endeavor to ascertain whether all parameters are sufficient."}]}],
    fine_tune=[],
)
def run_plain_english_jargon_translator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("plain_english_jargon_translator", "Plain-English Jargon Simplifier Audit", "writing_language_craft", ctx, params, files)

@register_tool(
    id="character_social_limits_checker",
    name="Multi-Platform Character & Byte Limit Checker",
    short_pitch="Check copy simultaneously against X (280), Meta Title (60), Meta Description (155), LinkedIn (3000), SMS.",
    category="writing_language_craft",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["character counter", "word counter", "meta description", "sms", "social limits", "writing"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Check Limits",
    companion_ids=["headline_clarity_power_scorer", "case_slug_transformer_lab"],
    steps=[{"id": "main", "title": "Copy to Measure", "subtitle": "Shows exact remaining headroom or overflow for 6 major channels.", "controls": [{"name": "copy", "label": "Copy Block", "kind": "prompt_box", "default": "Solviqua brings 600 authentic, self-hosted tools across 30 categories into one fast installable PWA with live previews and zero clutter."}]}],
    fine_tune=[],
)
def run_character_social_limits_checker(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("character_social_limits_checker", "Multi-Platform Character & Byte Limit Checker", "writing_language_craft", ctx, params, files)
