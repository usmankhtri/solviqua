"""
Solviqua Modular Plugin Registry (`core/registry.py`).

Houses the canonical 30-category taxonomy (`CATEGORY_META`, 20 tools planned per category = 600 tools),
structured interactive UI schemas (`guided_wizard`, `drop_canvas`, `spotlight_bar`, `live_workbench`),
and the `@register_tool(...)` decorator for automatic route, sitemap, and assistant registration.
"""
from __future__ import annotations

import copy
from dataclasses import dataclass, field
from typing import Any, Callable, Literal

try:
    from pydantic import BaseModel, Field
except ImportError:
    class _FieldDefault:
        def __init__(self, default: Any = None, default_factory: Callable[[], Any] | None = None) -> None:
            self.default = default
            self.default_factory = default_factory

    def Field(default: Any = None, *, default_factory: Callable[[], Any] | None = None, **_kwargs: Any) -> Any:  # type: ignore[misc]
        return _FieldDefault(default=default, default_factory=default_factory)

    class BaseModel:  # type: ignore[no-redef]
        def __init__(self, **kwargs: Any) -> None:
            annotations: dict[str, Any] = {}
            for cls in reversed(type(self).__mro__):
                annotations.update(getattr(cls, "__annotations__", {}))
            for name in annotations:
                if name in kwargs:
                    val = kwargs[name]
                else:
                    cls_attr = getattr(type(self), name, None)
                    if isinstance(cls_attr, _FieldDefault):
                        val = cls_attr.default_factory() if cls_attr.default_factory is not None else copy.deepcopy(cls_attr.default)
                    else:
                        val = copy.deepcopy(cls_attr)
                setattr(self, name, val)

        @classmethod
        def model_validate(cls, data: Any) -> Any:
            if isinstance(data, cls):
                return data
            if not isinstance(data, dict):
                raise ValueError(f"Expected dict for {cls.__name__}")
            parsed = dict(data)
            if cls.__name__ == "InteractiveStep" and "controls" in parsed:
                parsed["controls"] = [
                    c if isinstance(c, StepControl) else StepControl.model_validate(c)
                    for c in (parsed.get("controls") or [])
                ]
            if cls.__name__ == "StepControl" and "options" in parsed:
                parsed["options"] = [
                    o if isinstance(o, ControlOption) else ControlOption.model_validate(o)
                    for o in (parsed.get("options") or [])
                ]
            return cls(**parsed)

        def model_dump(self) -> dict[str, Any]:
            def _ser(v: Any) -> Any:
                if isinstance(v, BaseModel):
                    return v.model_dump()
                if isinstance(v, list):
                    return [_ser(x) for x in v]
                if isinstance(v, dict):
                    return {k: _ser(val) for k, val in v.items()}
                return v

            return {k: _ser(v) for k, v in self.__dict__.items()}


UIMode = Literal["guided_wizard", "drop_canvas", "spotlight_bar", "live_workbench"]
ControlKind = Literal[
    "visual_cards",
    "swatch_pills",
    "chip_select",
    "toggle_pills",
    "slider",
    "color_picker",
    "drop_zone",
    "spotlight_input",
    "prompt_box",
    "code_editor",
    "text_input",
    "number_input",
]


class CategoryMeta(BaseModel):
    slug: str
    index: int
    name: str
    short_title: str
    tagline: str
    description: str
    icon: str
    domain_group: str
    planned_count: int = 20
    phase: int
    accent: str = "#2563EB"
    highlights: list[str] = Field(default_factory=list)


class ProductHubSpec(BaseModel):
    """Metadata descriptor for an isolated top-level product hub mounted alongside core tools."""

    slug: str
    label: str
    href: str
    description: str = ""
    icon: str = "layers"
    order: int = 100
    nav_visible: bool = True
    enabled: bool = True


class ControlOption(BaseModel):
    value: str
    label: str
    description: str = ""
    swatch: str | None = None
    icon: str | None = None
    badge: str | None = None


class StepControl(BaseModel):
    name: str
    label: str
    kind: ControlKind
    required: bool = False
    default: Any = None
    placeholder: str = ""
    help_text: str = ""
    options: list[ControlOption] = Field(default_factory=list)
    min_value: float | None = None
    max_value: float | None = None
    step: float | None = None
    unit: str = ""
    accept: str = ""
    multiple: bool = False
    advanced: bool = False


class InteractiveStep(BaseModel):
    id: str
    title: str
    subtitle: str = ""
    controls: list[StepControl] = Field(default_factory=list)


class ToolSpec(BaseModel):
    id: str
    name: str
    short_pitch: str
    category: str
    icon: str = "layers"
    badge: str = ""
    keywords: list[str] = Field(default_factory=list)
    ui_mode: UIMode = "spotlight_bar"
    steps: list[InteractiveStep] = Field(default_factory=list)
    fine_tune: list[StepControl] = Field(default_factory=list)
    sample_values: list[dict[str, Any]] = Field(default_factory=list)
    companion_ids: list[str] = Field(default_factory=list)
    accepts_handoff_types: list[str] = Field(default_factory=list)
    output_kind: Literal["html", "markdown", "json", "image", "svg", "audio", "video", "file", "report"] = "report"
    cta_label: str = "Run Tool"
    timeout_seconds: int = 60
    cacheable: bool = False


CACHEABLE_CATEGORIES = {
    "technical_seo_auditors",
    "seo_research_growth",
    "deep_research",
    "web_intelligence",
    "cybersecurity_network",
    "devops_cloud",
}


@dataclass
class RegisteredTool:
    spec: ToolSpec
    handler: Callable[..., Any]
    module_name: str = ""
    metadata: dict[str, Any] = field(default_factory=dict)


# ---------------------------------------------------------------------------
# Canonical 30 Categories (20 High-Value Tools Each = 600 Tools)
# ---------------------------------------------------------------------------

CATEGORY_META: dict[str, CategoryMeta] = {
    "ai_visual_studio": CategoryMeta(
        slug="ai_visual_studio",
        index=1,
        name="AI Visual & Art Studio",
        short_title="AI Visual Studio",
        tagline="Generative artwork, logos, textures, and smart cutouts",
        description="Synthesize high-resolution imagery, style-transfer compositions, vector brand marks, seamless surface textures, and device mockups.",
        icon="sparkles",
        domain_group="Creative & Media",
        phase=1,
        highlights=["AI Image Generator", "Vector Logo Kit", "Seamless Textures", "Smart Background Cutout"],
    ),
    "ai_video_motion": CategoryMeta(
        slug="ai_video_motion",
        index=2,
        name="AI Video & Motion Lab",
        short_title="Video & Motion",
        tagline="Ken Burns reels, kinetic type, and vertical reframing",
        description="Assemble automated motion reels, kinetic typography cuts, multi-scene storyboards, lower-thirds, and vertical Shorts reframing via FFmpeg.",
        icon="film",
        domain_group="Creative & Media",
        phase=1,
        highlights=["Ken Burns Reels", "Kinetic Typography", "Vertical Shorts Reframer", "Intro & Lower-Thirds"],
    ),
    "voice_audio_mastering": CategoryMeta(
        slug="voice_audio_mastering",
        index=3,
        name="Voice, Speech & Audio Mastering",
        short_title="Voice & Audio",
        tagline="TTS synthesis, FFT denoise, and EBU R128 loudness",
        description="Clean podcast and vlog recordings with FFT noise reduction, EBU R128 loudness normalization, EQ shaping, waveform art, and speech synthesis.",
        icon="audio-lines",
        domain_group="Creative & Media",
        phase=1,
        highlights=["Podcast FFT Denoise", "EBU R128 Normalizer", "Speech Synthesis", "Waveform Cover Art"],
    ),
    "video_stream_downloader": CategoryMeta(
        slug="video_stream_downloader",
        index=4,
        name="Video, Reels & Stream Downloader",
        short_title="Stream Downloader",
        tagline="Public video, unencrypted HLS/MP4, and transcripts",
        description="Inspect and archive public videos, Shorts, Reels, thumbnails, and subtitles with strict DRM refusal and automatic JS runtime detection.",
        icon="download",
        domain_group="Web & Streams",
        phase=2,
        highlights=["Universal Public Downloader", "Unencrypted Stream Inspector", "Subtitle & Transcript Ripper", "Format Bitrate Inspector"],
    ),
    "web_intelligence": CategoryMeta(
        slug="web_intelligence",
        index=5,
        name="Web Intelligence & Extraction",
        short_title="Web Intelligence",
        tagline="LLM-ready Markdown, table scraping, and RSS/OG parsing",
        description="Convert live web pages into clean Markdown, extract HTML tables to CSV, compile flipbooks, and inspect OpenGraph and syndication feeds.",
        icon="globe",
        domain_group="Web & Streams",
        phase=2,
        highlights=["LLM-Ready Markdown Reader", "HTML Table-to-CSV", "RSS & OpenGraph Parser", "Flipbook Compiler"],
    ),
    "website_builder": CategoryMeta(
        slug="website_builder",
        index=6,
        name="No-Code Website & Landing Builder",
        short_title="Website Builder",
        tagline="LTR/RTL landing pages, link-in-bio, and component kits",
        description="Generate self-contained responsive HTML5 sites for SaaS, agencies, portfolios, changelogs, and bilingual LTR/RTL campaigns.",
        icon="layout-template",
        domain_group="Web & Engineering",
        phase=2,
        highlights=["Landing Blueprint Builder", "Link-in-Bio Studio", "Changelog & Waitlist Pages", "Bilingual LTR/RTL Sites"],
    ),
    "wordpress_cms": CategoryMeta(
        slug="wordpress_cms",
        index=7,
        name="WordPress & CMS Engineering",
        short_title="WordPress & CMS",
        tagline="Installable themes, plugin ZIPs, blocks, and hardening",
        description="Scaffold clean installable WordPress theme and plugin archives, custom post types, Gutenberg block.json manifests, and .htaccess security kits.",
        icon="blocks",
        domain_group="Web & Engineering",
        phase=3,
        highlights=["Installable Theme Builder", "Plugin ZIP Scaffolder", "Gutenberg block.json", ".htaccess Security Hardener"],
    ),
    "fullstack_pwa": CategoryMeta(
        slug="fullstack_pwa",
        index=8,
        name="Full-Stack & PWA Scaffolder",
        short_title="Full-Stack & PWA",
        tagline="FastAPI/Express starters, PWA kits, and Docker stacks",
        description="Produce production-ready CRUD starters, OpenAPI specifications, installable PWA manifest and service worker bundles, and Nginx/Compose stacks.",
        icon="layers",
        domain_group="Web & Engineering",
        phase=3,
        highlights=["FastAPI & Express Starters", "PWA Manifest & SW Kit", "OpenAPI 3.1 Builder", "Docker & Nginx Stacks"],
    ),
    "technical_seo_auditors": CategoryMeta(
        slug="technical_seo_auditors",
        index=9,
        name="Technical SEO & Crawl Auditors",
        short_title="Technical SEO",
        tagline="Adversarial site audits, link crawlers, and TLS checks",
        description="Run context-aware technical SEO diagnostics with bot-wall, SPA, and soft-404 detection alongside robots.txt, sitemap, redirect, and security checks.",
        icon="radar",
        domain_group="SEO & Growth",
        phase=3,
        highlights=["Smart Adversarial Auditor", "Concurrent Link Checker", "Robots & Sitemap Validator", "Redirect & TLS Grader"],
    ),
    "seo_research_growth": CategoryMeta(
        slug="seo_research_growth",
        index=10,
        name="SEO Research & Growth Intelligence",
        short_title="SEO Research",
        tagline="JSON-LD schemas, n-gram readability, and SERP previews",
        description="Analyze content n-grams and readability, compose validated JSON-LD structured data, map heading hierarchies, and build clean UTM campaigns.",
        icon="trending-up",
        domain_group="SEO & Growth",
        phase=4,
        highlights=["JSON-LD Rich Snippets", "N-Gram & Flesch Analyzer", "SERP Snippet Previewer", "UTM Campaign Builder"],
    ),
    "deep_research": CategoryMeta(
        slug="deep_research",
        index=11,
        name="Deep Research & Academic Discovery",
        short_title="Deep Research",
        tagline="Wikipedia, arXiv, Crossref dossiers, and BibTeX",
        description="Synthesize multi-source academic dossiers, pull arXiv literature matrices, format APA/MLA/Chicago citations from DOIs, and compare evidence.",
        icon="book-open",
        domain_group="Knowledge & Learning",
        phase=4,
        highlights=["Multi-Source Dossier", "arXiv BibTeX Matrix", "DOI Citation Builder", "Evidence Comparison Tables"],
    ),
    "study_memory_lab": CategoryMeta(
        slug="study_memory_lab",
        index=12,
        name="Study, Learning & Memory Lab",
        short_title="Study & Memory",
        tagline="Flashcard decks, SVG mind maps, and spaced repetition",
        description="Turn lecture notes into interactive HTML flip-cards and Anki decks, TF-IDF summaries, vector mind maps, active-recall quizzes, and GPA plans.",
        icon="graduation-cap",
        domain_group="Knowledge & Learning",
        phase=4,
        highlights=["Interactive Flip-Cards", "TF-IDF Summarizer", "Visual SVG Mind Maps", "Spaced-Repetition Planner"],
    ),
    "content_social_growth": CategoryMeta(
        slug="content_social_growth",
        index=13,
        name="Content Automation & Social Growth",
        short_title="Content & Social",
        tagline="Multi-platform repurposing, chapters, and SRT/VTT tools",
        description="Repurpose long-form posts across five channels, validate YouTube chapter timestamps, format newsletters, and shift or clean SRT/VTT captions.",
        icon="share-2",
        domain_group="Growth & Operations",
        phase=5,
        highlights=["1-to-5 Repurposer", "YouTube Chapters Validator", "SRT/VTT Time-Shifter", "Carousel & Thread Architect"],
    ),
    "workflow_automation": CategoryMeta(
        slug="workflow_automation",
        index=14,
        name="Workflow Automation & Integrations",
        short_title="Automation Lab",
        tagline="n8n JSON blueprints, GitHub Actions, and cron scripts",
        description="Build importable n8n workflow graphs, Python webhook and cron workers, GitHub Actions CI/CD pipelines, and structured webhook payload templates.",
        icon="workflow",
        domain_group="Growth & Operations",
        phase=5,
        highlights=["n8n Workflow Builder", "GitHub Actions CI/CD", "Python Cron & Webhooks", "Payload Formatter"],
    ),
    "freelance_agency_ops": CategoryMeta(
        slug="freelance_agency_ops",
        index=15,
        name="Freelance, Agency & Client Ops",
        short_title="Agency Ops",
        tagline="Proposals, SOW PDFs, invoices, and retainer calculators",
        description="Draft executive client proposals and statements of work, render print-ready invoices, model retainer margins, and build onboarding checklists.",
        icon="briefcase",
        domain_group="Growth & Operations",
        phase=5,
        highlights=["Proposal & SOW PDF", "Invoice & Receipt Studio", "Retainer Profit Model", "Onboarding Checklists"],
    ),
    "smart_documents_ocr": CategoryMeta(
        slug="smart_documents_ocr",
        index=16,
        name="Smart Document Publishing & OCR",
        short_title="Documents & OCR",
        tagline="5-engine scan compression, OCR PDF, and true redaction",
        description="High-impact document workflows only: CCITT G4 target-MB scan compression, Tesseract searchable OCR, Markdown-to-PDF publishing, spread splitting, and true redaction.",
        icon="file-text",
        domain_group="Files & Design",
        phase=6,
        highlights=["5-Engine Scan Compressor", "Tesseract OCR PDF", "Markdown-to-Executive PDF", "True Keyword Redactor"],
    ),
    "image_design_studio": CategoryMeta(
        slug="image_design_studio",
        index=17,
        name="Image Studio & Design Assets",
        short_title="Image Studio",
        tagline="Target-KB compression, EXIF scrub, and PWA/OG packs",
        description="Optimize raster and vector assets to exact KB targets, scrub private EXIF/GPS tags, extract brand color palettes, and generate favicon and OG packs.",
        icon="image",
        domain_group="Files & Design",
        phase=6,
        highlights=["Image & EXIF Scrubber", "Target-KB Auto-Fit", "Favicon & PWA Pack", "Brand Palette Extractor"],
    ),
    "uiux_accessibility": CategoryMeta(
        slug="uiux_accessibility",
        index=18,
        name="UI/UX, Typography & Accessibility",
        short_title="UI/UX & A11y",
        tagline="WCAG AA/AAA contrast fixer, fluid clamp(), and tokens",
        description="Audit and auto-correct color contrast to WCAG AA/AAA standards, calculate fluid CSS clamp() scales, design spacing tokens, and optimize SVGs.",
        icon="palette",
        domain_group="Files & Design",
        phase=6,
        highlights=["WCAG Contrast Auto-Fixer", "Fluid CSS clamp() Scale", "Design Token System", "SVG Path Optimizer"],
    ),
    "frontend_dev_lab": CategoryMeta(
        slug="frontend_dev_lab",
        index=19,
        name="Frontend & JS Dev Workbench",
        short_title="Frontend Lab",
        tagline="JSON-to-TypeScript, minifiers, and Data-URI encoders",
        description="Generate strict TypeScript interfaces from JSON, minify HTML/CSS/SVG, convert utility classes, encode Base64 Data URIs, and validate meta tags.",
        icon="code-2",
        domain_group="Software Engineering",
        phase=7,
        highlights=["JSON-to-TypeScript", "CSS/HTML/SVG Minifier", "Base64 Data-URI Studio", "Meta & Viewport Tester"],
    ),
    "backend_api_db": CategoryMeta(
        slug="backend_api_db",
        index=20,
        name="Backend, API & Database Toolkit",
        short_title="Backend & API",
        tagline="cURL converters, Pydantic v2 models, and SQL builders",
        description="Translate cURL commands into typed Python/JS clients, validate JSON/YAML/XML with caret diagnostics, build Pydantic v2 schemas, and diff API contracts.",
        icon="database",
        domain_group="Software Engineering",
        phase=7,
        highlights=["cURL-to-Python/JS", "Pydantic v2 Builder", "SQL DDL & Migrations", "API Contract Diff"],
    ),
    "cybersecurity_network": CategoryMeta(
        slug="cybersecurity_network",
        index=21,
        name="Cybersecurity, Crypto & Network Lab",
        short_title="Security & Net",
        tagline="CSPRNG vaults, JWT alg:none audits, and ReDoS checks",
        description="Generate cryptographic keys, inspect JWTs with alg:none warnings, verify streaming file hashes, probe DNS/TLS endpoints, and detect ReDoS regexes.",
        icon="shield-check",
        domain_group="Security & Infrastructure",
        phase=7,
        highlights=["JWT Security Inspector", "CSPRNG Vault Generator", "Streaming File Checksums", "ReDoS Regex Workbench"],
    ),
    "devops_cloud": CategoryMeta(
        slug="devops_cloud",
        index=22,
        name="DevOps, Cloud & Server Architecture",
        short_title="DevOps & Cloud",
        tagline="Cron schedules, CIDR subnets, .env secret lint, Nginx",
        description="Humanize cron expressions with next 10 run times, compute CIDR subnets, scan .env files for leaked secrets, and generate systemd, Caddy, and Nginx configs.",
        icon="server",
        domain_group="Security & Infrastructure",
        phase=8,
        highlights=["Cron Humanizer + Runs", "CIDR Subnet Calculator", ".env Secret Scanner", "Nginx & Systemd Builder"],
    ),
    "data_analytics": CategoryMeta(
        slug="data_analytics",
        index=23,
        name="Data Science, CSV & Analytics",
        short_title="Data & CSV",
        tagline="Dataset profiler, pivot engine, converters, and diffs",
        description="Profile CSV/JSON datasets for anomalies and nulls, deduplicate columns, compute summary statistics and pivots, and export side-by-side HTML diffs.",
        icon="bar-chart-3",
        domain_group="Data & Finance",
        phase=8,
        highlights=["Dataset Quality Profiler", "CSV/JSON/SQL Converter", "Summary Stats & Pivots", "Side-by-Side HTML Diff"],
    ),
    "finance_business_math": CategoryMeta(
        slug="finance_business_math",
        index=24,
        name="Finance, Business & E-Commerce Math",
        short_title="Finance Math",
        tagline="Margins, SaaS LTV/CAC, loan amortization, and ROI",
        description="Calculate profit margins, break-even thresholds, SaaS MRR/churn/LTV/CAC unit economics, EMI amortization schedules, and compound investment growth.",
        icon="calculator",
        domain_group="Data & Finance",
        phase=8,
        highlights=["SaaS LTV/CAC & Churn", "Loan EMI Amortization", "Margin & Break-Even", "Compound Growth Engine"],
    ),
    "gaming_esports": CategoryMeta(
        slug="gaming_esports",
        index=25,
        name="Gaming, Esports & Streamer Studio",
        short_title="Gaming & Esports",
        tagline="cm/360° eDPI, crosshair PNGs, brackets, and kits",
        description="Convert FPS sensitivity across games, render custom crosshair overlays and CS2 configs, calculate stretched FOV, balance squads, and build tournament brackets.",
        icon="gamepad-2",
        domain_group="Creator & Lifestyle",
        phase=9,
        highlights=["FPS cm/360° & eDPI", "Crosshair & CS2 Config", "Tournament Brackets", "Twitch & Discord Asset Kit"],
    ),
    "creator_entertainment": CategoryMeta(
        slug="creator_entertainment",
        index=26,
        name="Creator Media & Entertainment",
        short_title="Creator Media",
        tagline="Panorama splitters, film grades, cover art, and BPM",
        description="Split seamless Instagram panoramas, grade stills with cinematic film profiles, compose podcast cover art, and calculate video bitrates and audio BPM.",
        icon="clapperboard",
        domain_group="Creator & Lifestyle",
        phase=9,
        highlights=["IG Panorama Splitter", "Cinematic Film Grades", "Podcast Cover Studio", "Bitrate & BPM Calculators"],
    ),
    "fitness_performance": CategoryMeta(
        slug="fitness_performance",
        index=27,
        name="Fitness, Sports & Performance Lab",
        short_title="Fitness Lab",
        tagline="TDEE macros, progressive splits, 1RM, and race pacing",
        description="Build progressive overload splits, compute TDEE and precision macronutrients, predict race times via Riegel formulas, and map heart-rate training zones.",
        icon="activity",
        domain_group="Health & Everyday",
        phase=9,
        highlights=["TDEE & Macro Planner", "Riegel Race Predictor", "1RM Strength Charts", "Heart-Rate Training Zones"],
    ),
    "culinary_recipes": CategoryMeta(
        slug="culinary_recipes",
        index=28,
        name="Culinary, Recipes & Nutrition Chef",
        short_title="Culinary Chef",
        tagline="Live global recipes, serving scalers, and meal prep",
        description="Search live global recipes via TheMealDB, plan fridge-ingredient meals, scale serving ratios, convert kitchen weight/volume, and generate grocery lists.",
        icon="utensils",
        domain_group="Health & Everyday",
        phase=10,
        highlights=["Global Recipe Finder", "Fridge Meal Planner", "Serving Ratio Scaler", "Macro Grocery Builder"],
    ),
    "everyday_productivity": CategoryMeta(
        slug="everyday_productivity",
        index=29,
        name="Productivity, Time & Everyday Tools",
        short_title="Everyday Tools",
        tagline="QR Studio, ZIP security audit, timezones, and units",
        description="Generate vector/PNG QR codes (URL, WiFi, vCard), audit ZIP archives for zip-bombs and path traversal, plan cross-timezone schedules, and clean text.",
        icon="clock",
        domain_group="Health & Everyday",
        phase=10,
        highlights=["QR Studio (SVG/PNG)", "ZIP Security Auditor", "Timezone & Business Days", "Smart Text Cleaner"],
    ),
    "writing_language_craft": CategoryMeta(
        slug="writing_language_craft",
        index=30,
        name="Writing, Copywriting & Language Craft",
        short_title="Writing Craft",
        tagline="Readability audits, headline scoring, and Markdown TOC",
        description="Audit prose for readability and passive voice, score headline clarity, lint Markdown with automatic TOC generation, and format bilingual LTR/RTL briefs.",
        icon="pen-tool",
        domain_group="Health & Everyday",
        phase=10,
        highlights=["Readability & Passive Audit", "Headline Clarity Scorer", "Markdown Linter & TOC", "Bilingual LTR/RTL Briefs"],
    ),
}


class ToolRegistry:
    """Thread-safe in-memory plugin registry for Solviqua tools and optional top-level product hubs."""

    def __init__(self) -> None:
        self._tools: dict[str, RegisteredTool] = {}
        self._hubs: dict[str, ProductHubSpec] = {}

    def register(self, spec: ToolSpec, handler: Callable[..., Any]) -> Callable[..., Any]:
        if spec.category not in CATEGORY_META:
            raise ValueError(f"Unknown Solviqua category '{spec.category}' for tool '{spec.id}'")
        self._tools[spec.id] = RegisteredTool(
            spec=spec,
            handler=handler,
            module_name=getattr(handler, "__module__", ""),
        )
        return handler

    def register_hub(self, hub: ProductHubSpec) -> ProductHubSpec:
        """Register an isolated top-level product hub without altering existing tool routes."""
        if not hub.href.startswith("/"):
            raise ValueError(f"Hub '{hub.slug}' href must start with '/'")
        self._hubs[hub.slug] = hub
        return hub

    def get_hub(self, slug: str) -> ProductHubSpec | None:
        return self._hubs.get(slug)

    def list_hubs(self, *, nav_only: bool = False) -> list[ProductHubSpec]:
        hubs = [h for h in self._hubs.values() if h.enabled and (not nav_only or h.nav_visible)]
        hubs.sort(key=lambda h: (h.order, h.label.lower()))
        return hubs

    def get(self, tool_id: str) -> RegisteredTool | None:
        return self._tools.get(tool_id)

    def list_all(self) -> list[ToolSpec]:
        return [entry.spec for entry in self._tools.values()]

    def list_by_category(self, slug: str) -> list[ToolSpec]:
        return [entry.spec for entry in self._tools.values() if entry.spec.category == slug]

    def count_by_category(self) -> dict[str, int]:
        counts = {slug: 0 for slug in CATEGORY_META}
        for entry in self._tools.values():
            counts[entry.spec.category] = counts.get(entry.spec.category, 0) + 1
        return counts

    def companions_for(self, tool_id: str) -> list[ToolSpec]:
        tool = self._tools.get(tool_id)
        if not tool:
            return []
        result: list[ToolSpec] = []
        for cid in tool.spec.companion_ids:
            comp = self._tools.get(cid)
            if comp:
                result.append(comp.spec)
        return result

    def search(self, query: str, limit: int = 20) -> list[ToolSpec]:
        q = query.strip().lower()
        if not q:
            return self.list_all()[:limit]
        tokens = [t for t in q.split() if t]
        scored: list[tuple[int, ToolSpec]] = []
        for entry in self._tools.values():
            spec = entry.spec
            haystack = " ".join([
                spec.id,
                spec.name,
                spec.short_pitch,
                spec.category,
                " ".join(spec.keywords),
            ]).lower()
            score = sum(3 if t in spec.name.lower() else (2 if t in " ".join(spec.keywords).lower() else 1) for t in tokens if t in haystack)
            if score > 0:
                scored.append((score, spec))
        scored.sort(key=lambda item: (-item[0], item[1].name))
        return [spec for _, spec in scored[:limit]]

    def sitemap_paths(self) -> list[str]:
        paths = ["/", "/categories", "/docs-guide", "/legal/privacy", "/legal/terms", "/legal/cookies", "/legal/dmca"]
        for hub in self.list_hubs():
            if hub.href not in paths:
                paths.append(hub.href)
        for slug in CATEGORY_META:
            paths.append(f"/category/{slug}")
        for tool_id in self._tools:
            paths.append(f"/tool/{tool_id}")
        return paths


REGISTRY = ToolRegistry()


def register_hub(
    *,
    slug: str,
    label: str,
    href: str,
    description: str = "",
    icon: str = "layers",
    order: int = 100,
    nav_visible: bool = True,
    enabled: bool = True,
) -> ProductHubSpec:
    """Register a top-level Solviqua product hub into the global registry."""
    return REGISTRY.register_hub(
        ProductHubSpec(
            slug=slug,
            label=label,
            href=href,
            description=description,
            icon=icon,
            order=order,
            nav_visible=nav_visible,
            enabled=enabled,
        )
    )


def register_tool(
    *,
    id: str,
    name: str,
    short_pitch: str,
    category: str,
    icon: str = "layers",
    badge: str = "",
    keywords: list[str] | None = None,
    ui_mode: UIMode = "spotlight_bar",
    steps: list[dict[str, Any] | InteractiveStep] | None = None,
    fine_tune: list[dict[str, Any] | StepControl] | None = None,
    sample_values: list[dict[str, Any]] | None = None,
    companion_ids: list[str] | None = None,
    accepts_handoff_types: list[str] | None = None,
    output_kind: Literal["html", "markdown", "json", "image", "svg", "audio", "video", "file", "report"] = "report",
    cta_label: str = "Run Tool",
    timeout_seconds: int | None = None,
    cacheable: bool | None = None,
) -> Callable[[Callable[..., Any]], Callable[..., Any]]:
    """Decorator registering an interactive Solviqua tool into the global registry."""
    parsed_steps = [
        s if isinstance(s, InteractiveStep) else InteractiveStep.model_validate(s)
        for s in (steps or [])
    ]
    parsed_fine_tune = [
        c if isinstance(c, StepControl) else StepControl.model_validate(c)
        for c in (fine_tune or [])
    ]
    parsed_samples = list(sample_values or [])
    if not parsed_samples and parsed_steps:
        default_vals: dict[str, Any] = {}
        all_ctrls = [ctrl for st in parsed_steps for ctrl in st.controls] + list(parsed_fine_tune)
        for ctrl in all_ctrls:
            if ctrl.kind in ("drop_zone", "file_drop"):
                continue
            if ctrl.default is not None and ctrl.default != "":
                default_vals[ctrl.name] = ctrl.default
            elif ctrl.options:
                default_vals[ctrl.name] = ctrl.options[0].value
            elif ctrl.placeholder:
                default_vals[ctrl.name] = ctrl.placeholder
        if not default_vals:
            default_vals = {"sample_mode": "built_in_demo", "preset": "balanced"}
        parsed_samples = [{"label": f"Sample: {name}", "values": default_vals}]

    resolved_timeout = timeout_seconds if timeout_seconds is not None else (
        120 if category in ("ai_video_motion", "video_stream_downloader", "voice_audio_mastering") else 45
    )
    resolved_cacheable = cacheable if cacheable is not None else (category in CACHEABLE_CATEGORIES)

    spec = ToolSpec(
        id=id,
        name=name,
        short_pitch=short_pitch,
        category=category,
        icon=icon,
        badge=badge,
        keywords=keywords or [],
        ui_mode=ui_mode,
        steps=parsed_steps,
        fine_tune=parsed_fine_tune,
        sample_values=parsed_samples,
        companion_ids=companion_ids or [],
        accepts_handoff_types=accepts_handoff_types or [],
        output_kind=output_kind,
        cta_label=cta_label,
        timeout_seconds=resolved_timeout,
        cacheable=resolved_cacheable,
    )

    def decorator(fn: Callable[..., Any]) -> Callable[..., Any]:
        REGISTRY.register(spec, fn)
        return fn

    return decorator
