import { PHASE1_TOOLS } from './phase1Catalog';
import { PHASE2_TOOLS } from './phase2Catalog';
import { PHASE3_TOOLS } from './phase3Catalog';
import { PHASE4_TOOLS } from './phase4Catalog';
import { PHASE5_TOOLS } from './phase5Catalog';
import { PHASE6_TOOLS } from './phase6Catalog';
import { PHASE7_TOOLS } from './phase7Catalog';
import { PHASE8_TOOLS } from './phase8Catalog';
import { PHASE9_TOOLS } from './phase9Catalog';
import { PHASE10_TOOLS } from './phase10Catalog';

export type UIMode = 'guided_wizard' | 'drop_canvas' | 'spotlight_bar' | 'live_workbench';
export type LangCode = 'en' | 'ar' | 'ur' | 'es' | 'fr';

export interface CategoryMeta {
  slug: string;
  index: number;
  name: string;
  shortTitle: string;
  tagline: string;
  description: string;
  domainGroup: string;
  plannedCount: number;
  phase: number;
  highlights: string[];
}

export interface ControlOption {
  value: string;
  label: string;
  description?: string;
  swatch?: string;
}

export interface StepControl {
  name: string;
  label: string;
  kind:
    | 'visual_cards'
    | 'swatch_pills'
    | 'chip_select'
    | 'toggle_pills'
    | 'slider'
    | 'color_picker'
    | 'drop_zone'
    | 'spotlight_input'
    | 'prompt_box'
    | 'text_input';
  required?: boolean;
  defaultValue?: string | number;
  placeholder?: string;
  options?: ControlOption[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  accept?: string;
}

export interface InteractiveStep {
  id: string;
  title: string;
  subtitle: string;
  controls: StepControl[];
}

export interface ToolSpec {
  id: string;
  name: string;
  shortPitch: string;
  category: string;
  uiMode: UIMode;
  ctaLabel: string;
  keywords: string[];
  companionIds: string[];
  sampleValues: Array<{ label: string; values: Record<string, string | number> }>;
  steps: InteractiveStep[];
  fineTune: StepControl[];
}

export const CATEGORIES: CategoryMeta[] = [
  {
    slug: 'ai_visual_studio',
    index: 1,
    name: 'AI Visual & Art Studio',
    shortTitle: 'AI Visual Studio',
    tagline: 'Generative artwork, vector logos, seamless textures, and smart cutouts',
    description: 'Synthesize high-resolution imagery, style-transfer compositions, vector brand marks, seamless surface textures, and device mockups.',
    domainGroup: 'Creative & Media',
    plannedCount: 20,
    phase: 1,
    highlights: ['AI Image Generator', 'Vector Logo Kit', 'Seamless Textures', 'Smart Background Cutout'],
  },
  {
    slug: 'ai_video_motion',
    index: 2,
    name: 'AI Video & Motion Lab',
    shortTitle: 'Video & Motion',
    tagline: 'Ken Burns reels, kinetic type, and vertical Shorts reframing',
    description: 'Assemble automated motion reels, kinetic typography cuts, multi-scene storyboards, lower-thirds, and vertical Shorts reframing.',
    domainGroup: 'Creative & Media',
    plannedCount: 20,
    phase: 1,
    highlights: ['Ken Burns Reels', 'Kinetic Typography', 'Vertical Shorts Reframer', 'Intro & Lower-Thirds'],
  },
  {
    slug: 'voice_audio_mastering',
    index: 3,
    name: 'Voice, Speech & Audio Mastering',
    shortTitle: 'Voice & Audio',
    tagline: 'Speech synthesis, podcast FFT denoise, and EBU R128 loudness',
    description: 'Clean podcast recordings with FFT noise reduction, EBU R128 loudness normalization, EQ shaping, waveform art, and speech synthesis.',
    domainGroup: 'Creative & Media',
    plannedCount: 20,
    phase: 1,
    highlights: ['Podcast FFT Denoise', 'EBU R128 Normalizer', 'Speech Synthesis', 'Waveform Cover Art'],
  },
  {
    slug: 'video_stream_downloader',
    index: 4,
    name: 'Video, Reels & Stream Downloader',
    shortTitle: 'Stream Downloader',
    tagline: 'Public video, unencrypted HLS/MP4 sniffer, and transcripts',
    description: 'Inspect and archive public videos, Shorts, Reels, thumbnails, and subtitles with strict DRM refusal and automatic JS runtime detection.',
    domainGroup: 'Web & Streams',
    plannedCount: 20,
    phase: 2,
    highlights: ['Universal Public Downloader', 'Unencrypted Stream Inspector', 'Subtitle & Transcript Ripper', 'Format Inspector'],
  },
  {
    slug: 'web_intelligence',
    index: 5,
    name: 'Web Intelligence & Extraction',
    shortTitle: 'Web Intelligence',
    tagline: 'LLM-ready Markdown reader, table-to-CSV, and RSS/OG parsing',
    description: 'Convert live web pages into clean Markdown, extract HTML tables to CSV, compile flipbooks, and inspect OpenGraph feeds.',
    domainGroup: 'Web & Streams',
    plannedCount: 20,
    phase: 2,
    highlights: ['LLM-Ready Markdown Reader', 'HTML Table-to-CSV', 'RSS & OpenGraph Parser', 'Flipbook Compiler'],
  },
  {
    slug: 'website_builder',
    index: 6,
    name: 'No-Code Website & Landing Builder',
    shortTitle: 'Website Builder',
    tagline: 'LTR/RTL landing pages, link-in-bio cards, and component kits',
    description: 'Generate self-contained responsive HTML5 sites for SaaS, agencies, portfolios, changelogs, and bilingual LTR/RTL launches.',
    domainGroup: 'Web & Engineering',
    plannedCount: 20,
    phase: 2,
    highlights: ['Landing Blueprint Builder', 'Link-in-Bio Studio', 'Changelog & Waitlist Pages', 'Bilingual LTR/RTL Sites'],
  },
  {
    slug: 'wordpress_cms',
    index: 7,
    name: 'WordPress & CMS Engineering',
    shortTitle: 'WordPress & CMS',
    tagline: 'Installable theme/plugin ZIPs, block.json, and hardening kits',
    description: 'Scaffold clean installable WordPress theme and plugin archives, custom post types, Gutenberg block.json manifests, and security kits.',
    domainGroup: 'Web & Engineering',
    plannedCount: 20,
    phase: 3,
    highlights: ['Installable Theme Builder', 'Plugin ZIP Scaffolder', 'Gutenberg block.json', '.htaccess Security Hardener'],
  },
  {
    slug: 'fullstack_pwa',
    index: 8,
    name: 'Full-Stack & PWA Scaffolder',
    shortTitle: 'Full-Stack & PWA',
    tagline: 'FastAPI/Express starters, PWA kits, OpenAPI, and Docker stacks',
    description: 'Produce production CRUD starters, OpenAPI 3.1 specifications, installable PWA manifest and service worker bundles, and Compose stacks.',
    domainGroup: 'Web & Engineering',
    plannedCount: 20,
    phase: 3,
    highlights: ['FastAPI & Express Starters', 'PWA Manifest & SW Kit', 'OpenAPI 3.1 Builder', 'Docker & Nginx Stacks'],
  },
  {
    slug: 'technical_seo_auditors',
    index: 9,
    name: 'Technical SEO & Crawl Auditors',
    shortTitle: 'Technical SEO',
    tagline: 'Adversarial site audits, broken-link crawlers, and TLS graders',
    description: 'Run context-aware technical SEO diagnostics with bot-wall, SPA, and soft-404 detection alongside robots.txt, sitemap, and security checks.',
    domainGroup: 'SEO & Growth',
    plannedCount: 20,
    phase: 3,
    highlights: ['Smart Adversarial Auditor', 'Concurrent Link Checker', 'Robots & Sitemap Validator', 'Redirect & TLS Grader'],
  },
  {
    slug: 'seo_research_growth',
    index: 10,
    name: 'SEO Research & Growth Intelligence',
    shortTitle: 'SEO Research',
    tagline: 'JSON-LD rich snippets, n-gram readability, and SERP previews',
    description: 'Analyze content n-grams and readability, compose validated JSON-LD structured data, map heading hierarchies, and build UTM campaigns.',
    domainGroup: 'SEO & Growth',
    plannedCount: 20,
    phase: 4,
    highlights: ['JSON-LD Rich Snippets', 'N-Gram & Flesch Analyzer', 'SERP Snippet Previewer', 'UTM Campaign Builder'],
  },
  {
    slug: 'deep_research',
    index: 11,
    name: 'Deep Research & Academic Discovery',
    shortTitle: 'Deep Research',
    tagline: 'Wikipedia, arXiv, Crossref dossiers, and DOI citations',
    description: 'Synthesize multi-source academic dossiers, pull arXiv literature matrices, format APA/MLA/Chicago citations from DOIs, and compare evidence.',
    domainGroup: 'Knowledge & Learning',
    plannedCount: 20,
    phase: 4,
    highlights: ['Multi-Source Dossier', 'arXiv BibTeX Matrix', 'DOI Citation Builder', 'Evidence Comparison Tables'],
  },
  {
    slug: 'study_memory_lab',
    index: 12,
    name: 'Study, Learning & Memory Lab',
    shortTitle: 'Study & Memory',
    tagline: 'Interactive flip-cards, SVG mind maps, and spaced repetition',
    description: 'Turn notes into interactive HTML flip-cards and Anki decks, TF-IDF summaries, vector mind maps, active-recall quizzes, and GPA plans.',
    domainGroup: 'Knowledge & Learning',
    plannedCount: 20,
    phase: 4,
    highlights: ['Interactive Flip-Cards', 'TF-IDF Summarizer', 'Visual SVG Mind Maps', 'Spaced-Repetition Planner'],
  },
  {
    slug: 'content_social_growth',
    index: 13,
    name: 'Content Automation & Social Growth',
    shortTitle: 'Content & Social',
    tagline: '1-to-5 platform repurposing, chapters, and SRT/VTT tools',
    description: 'Repurpose long-form posts across five channels, validate YouTube chapter timestamps, format newsletters, and shift SRT/VTT captions.',
    domainGroup: 'Growth & Operations',
    plannedCount: 20,
    phase: 5,
    highlights: ['1-to-5 Repurposer', 'YouTube Chapters Validator', 'SRT/VTT Time-Shifter', 'Carousel & Thread Architect'],
  },
  {
    slug: 'workflow_automation',
    index: 14,
    name: 'Workflow Automation & Integrations',
    shortTitle: 'Automation Lab',
    tagline: 'n8n workflow JSON, GitHub Actions CI/CD, and webhook scripts',
    description: 'Build importable n8n workflow graphs, Python webhook and cron workers, GitHub Actions CI/CD pipelines, and payload formatters.',
    domainGroup: 'Growth & Operations',
    plannedCount: 20,
    phase: 5,
    highlights: ['n8n Workflow Builder', 'GitHub Actions CI/CD', 'Python Cron & Webhooks', 'Payload Formatter'],
  },
  {
    slug: 'freelance_agency_ops',
    index: 15,
    name: 'Freelance, Agency & Client Ops',
    shortTitle: 'Agency Ops',
    tagline: 'Executive proposals, SOW PDFs, invoices, and retainer math',
    description: 'Draft executive client proposals and statements of work, render print-ready invoices, model retainer margins, and build checklists.',
    domainGroup: 'Growth & Operations',
    plannedCount: 20,
    phase: 5,
    highlights: ['Proposal & SOW PDF', 'Invoice & Receipt Studio', 'Retainer Profit Model', 'Onboarding Checklists'],
  },
  {
    slug: 'smart_documents_ocr',
    index: 16,
    name: 'Smart Document Publishing & OCR',
    shortTitle: 'Documents & OCR',
    tagline: '5-engine scan compression, Tesseract OCR, and true redaction',
    description: 'Focused high-impact document workflows: CCITT G4 target-MB scan compression, searchable OCR PDFs, Markdown-to-PDF, and true keyword redaction.',
    domainGroup: 'Files & Design',
    plannedCount: 20,
    phase: 6,
    highlights: ['5-Engine Scan Compressor', 'Tesseract OCR PDF', 'Markdown-to-Executive PDF', 'True Keyword Redactor'],
  },
  {
    slug: 'image_design_studio',
    index: 17,
    name: 'Image Studio & Design Assets',
    shortTitle: 'Image Studio',
    tagline: 'Target-KB compression, EXIF/GPS scrub, and PWA/OG packs',
    description: 'Optimize raster and vector assets to exact KB targets, scrub private EXIF/GPS tags, extract brand color palettes, and generate favicon packs.',
    domainGroup: 'Files & Design',
    plannedCount: 20,
    phase: 6,
    highlights: ['Image & EXIF Scrubber', 'Target-KB Auto-Fit', 'Favicon & PWA Pack', 'Brand Palette Extractor'],
  },
  {
    slug: 'uiux_accessibility',
    index: 18,
    name: 'UI/UX, Typography & Accessibility',
    shortTitle: 'UI/UX & A11y',
    tagline: 'WCAG AA/AAA contrast auto-fixer, fluid clamp(), and tokens',
    description: 'Audit and auto-correct color contrast to WCAG AA/AAA standards, calculate fluid CSS clamp() scales, design spacing tokens, and optimize SVGs.',
    domainGroup: 'Files & Design',
    plannedCount: 20,
    phase: 6,
    highlights: ['WCAG Contrast Auto-Fixer', 'Fluid CSS clamp() Scale', 'Design Token System', 'SVG Path Optimizer'],
  },
  {
    slug: 'frontend_dev_lab',
    index: 19,
    name: 'Frontend & JS Dev Workbench',
    shortTitle: 'Frontend Lab',
    tagline: 'JSON-to-TypeScript, CSS/SVG minifiers, and Data-URI studio',
    description: 'Generate strict TypeScript interfaces from JSON, minify HTML/CSS/SVG, convert utility classes, encode Base64 Data URIs, and test meta tags.',
    domainGroup: 'Software Engineering',
    plannedCount: 20,
    phase: 7,
    highlights: ['JSON-to-TypeScript', 'CSS/HTML/SVG Minifier', 'Base64 Data-URI Studio', 'Meta & Viewport Tester'],
  },
  {
    slug: 'backend_api_db',
    index: 20,
    name: 'Backend, API & Database Toolkit',
    shortTitle: 'Backend & API',
    tagline: 'cURL converters, Pydantic v2 models, SQL DDL, and contract diffs',
    description: 'Translate cURL commands into typed Python/JS clients, validate JSON/YAML/XML with caret diagnostics, build Pydantic v2 schemas, and diff APIs.',
    domainGroup: 'Software Engineering',
    plannedCount: 20,
    phase: 7,
    highlights: ['cURL-to-Python/JS', 'Pydantic v2 Builder', 'SQL DDL & Migrations', 'API Contract Diff'],
  },
  {
    slug: 'cybersecurity_network',
    index: 21,
    name: 'Cybersecurity, Crypto & Network Lab',
    shortTitle: 'Security & Net',
    tagline: 'CSPRNG vaults, JWT alg:none audits, checksums, and ReDoS checks',
    description: 'Generate cryptographic keys, inspect JWTs with alg:none warnings, verify streaming file hashes, probe DNS/TLS endpoints, and catch ReDoS regexes.',
    domainGroup: 'Security & Infrastructure',
    plannedCount: 20,
    phase: 7,
    highlights: ['JWT Security Inspector', 'CSPRNG Vault Generator', 'Streaming File Checksums', 'ReDoS Regex Workbench'],
  },
  {
    slug: 'devops_cloud',
    index: 22,
    name: 'DevOps, Cloud & Server Architecture',
    shortTitle: 'DevOps & Cloud',
    tagline: 'Cron next-10 runs, CIDR subnets, .env secret lint, and Nginx',
    description: 'Humanize cron expressions with next 10 run times, compute CIDR subnets, scan .env files for leaked secrets, and build systemd and Nginx configs.',
    domainGroup: 'Security & Infrastructure',
    plannedCount: 20,
    phase: 8,
    highlights: ['Cron Humanizer + Runs', 'CIDR Subnet Calculator', '.env Secret Scanner', 'Nginx & Systemd Builder'],
  },
  {
    slug: 'data_analytics',
    index: 23,
    name: 'Data Science, CSV & Analytics',
    shortTitle: 'Data & CSV',
    tagline: 'Dataset quality profiler, pivot engine, converters, and HTML diffs',
    description: 'Profile CSV/JSON datasets for anomalies and nulls, deduplicate columns, compute summary statistics and pivots, and export HTML diffs.',
    domainGroup: 'Data & Finance',
    plannedCount: 20,
    phase: 8,
    highlights: ['Dataset Quality Profiler', 'CSV/JSON/SQL Converter', 'Summary Stats & Pivots', 'Side-by-Side HTML Diff'],
  },
  {
    slug: 'finance_business_math',
    index: 24,
    name: 'Finance, Business & E-Commerce Math',
    shortTitle: 'Finance Math',
    tagline: 'Profit margins, SaaS MRR/LTV/CAC, loan EMI, and compound growth',
    description: 'Calculate profit margins, break-even thresholds, SaaS MRR/churn/LTV/CAC unit economics, EMI amortization schedules, and compound growth.',
    domainGroup: 'Data & Finance',
    plannedCount: 20,
    phase: 8,
    highlights: ['SaaS LTV/CAC & Churn', 'Loan EMI Amortization', 'Margin & Break-Even', 'Compound Growth Engine'],
  },
  {
    slug: 'gaming_esports',
    index: 25,
    name: 'Gaming, Esports & Streamer Studio',
    shortTitle: 'Gaming & Esports',
    tagline: 'FPS cm/360° & eDPI, crosshair PNGs, FOV, and tournament brackets',
    description: 'Convert FPS sensitivity across titles, render custom crosshair overlays and CS2 configs, calculate stretched FOV, and balance tournament brackets.',
    domainGroup: 'Creator & Lifestyle',
    plannedCount: 20,
    phase: 9,
    highlights: ['FPS cm/360° & eDPI', 'Crosshair & CS2 Config', 'Tournament Brackets', 'Twitch & Discord Asset Kit'],
  },
  {
    slug: 'creator_entertainment',
    index: 26,
    name: 'Creator Media & Entertainment',
    shortTitle: 'Creator Media',
    tagline: 'IG panorama splitters, film color grades, cover art, and BPM',
    description: 'Split seamless Instagram panoramas, grade stills with cinematic film profiles, compose podcast cover art, and calculate bitrates and BPM.',
    domainGroup: 'Creator & Lifestyle',
    plannedCount: 20,
    phase: 9,
    highlights: ['IG Panorama Splitter', 'Cinematic Film Grades', 'Podcast Cover Studio', 'Bitrate & BPM Calculators'],
  },
  {
    slug: 'fitness_performance',
    index: 27,
    name: 'Fitness, Sports & Performance Lab',
    shortTitle: 'Fitness Lab',
    tagline: 'TDEE macros, progressive splits, 1RM charts, and race pacing',
    description: 'Build progressive overload splits, compute TDEE and macronutrients, predict race times via Riegel formulas, and map heart-rate zones.',
    domainGroup: 'Health & Everyday',
    plannedCount: 20,
    phase: 9,
    highlights: ['TDEE & Macro Planner', 'Riegel Race Predictor', '1RM Strength Charts', 'Heart-Rate Training Zones'],
  },
  {
    slug: 'culinary_recipes',
    index: 28,
    name: 'Culinary, Recipes & Nutrition Chef',
    shortTitle: 'Culinary Chef',
    tagline: 'Live global recipes, fridge meal planner, and serving scalers',
    description: 'Search live global recipes via TheMealDB, plan fridge-ingredient meals, scale serving ratios, convert kitchen weights, and build grocery lists.',
    domainGroup: 'Health & Everyday',
    plannedCount: 20,
    phase: 10,
    highlights: ['Global Recipe Finder', 'Fridge Meal Planner', 'Serving Ratio Scaler', 'Macro Grocery Builder'],
  },
  {
    slug: 'everyday_productivity',
    index: 29,
    name: 'Productivity, Time & Everyday Tools',
    shortTitle: 'Everyday Tools',
    tagline: 'QR Studio (SVG/PNG), ZIP security auditor, timezones, and units',
    description: 'Generate vector/PNG QR codes (URL, WiFi, vCard), audit ZIP archives for zip-bombs and path traversal, plan timezones, and clean text.',
    domainGroup: 'Health & Everyday',
    plannedCount: 20,
    phase: 10,
    highlights: ['QR Studio (SVG/PNG)', 'ZIP Security Auditor', 'Timezone & Business Days', 'Smart Text Cleaner'],
  },
  {
    slug: 'writing_language_craft',
    index: 30,
    name: 'Writing, Copywriting & Language Craft',
    shortTitle: 'Writing Craft',
    tagline: 'Readability & passive-voice audits, headline scoring, and TOC',
    description: 'Audit prose for readability and passive voice, score headline clarity, lint Markdown with automatic TOC generation, and format LTR/RTL briefs.',
    domainGroup: 'Health & Everyday',
    plannedCount: 20,
    phase: 10,
    highlights: ['Readability & Passive Audit', 'Headline Clarity Scorer', 'Markdown Linter & TOC', 'Bilingual LTR/RTL Briefs'],
  },
];

export const PHASE0_TOOLS: ToolSpec[] = [
  {
    id: 'landing_blueprint_builder',
    name: 'Landing Blueprint Builder',
    shortPitch: 'Generate a responsive, bilingual LTR/RTL HTML5 landing page with live sandboxed preview and clean code export.',
    category: 'website_builder',
    uiMode: 'guided_wizard',
    ctaLabel: 'Build Page',
    keywords: ['landing', 'website', 'html', 'rtl', 'ltr', 'saas', 'agency', 'portfolio'],
    companionIds: ['wcag_token_studio', 'smart_url_auditor'],
    sampleValues: [
      {
        label: 'Acme Studio SaaS',
        values: {
          blueprint: 'saas',
          accent: '#2563EB',
          direction: 'ltr',
          brand_name: 'Acme Studio',
          headline: 'Precision telemetry and interactive tools for focused teams.',
          cta_text: 'Launch Workspace',
        },
      },
      {
        label: 'Arabic RTL Studio',
        values: {
          blueprint: 'agency',
          accent: '#0EA5E9',
          direction: 'rtl',
          brand_name: 'دار التصميم الرقمي',
          headline: 'نبني منتجات رقمية عالية الأداء للشركات الطموحة.',
          cta_text: 'احجز جلسة استشارية',
        },
      },
    ],
    steps: [
      {
        id: 'blueprint',
        title: 'Choose a Layout Blueprint',
        subtitle: 'Select the structural composition for your site.',
        controls: [
          {
            name: 'blueprint',
            label: 'Site Blueprint',
            kind: 'visual_cards',
            defaultValue: 'saas',
            options: [
              { value: 'saas', label: 'SaaS Product Launch', description: 'Crisp split hero, three-pillar architecture, and clean conversion bar.' },
              { value: 'agency', label: 'Editorial Studio', description: 'Asymmetric display typography with numbered capability index.' },
              { value: 'portfolio', label: 'Minimal Showcase', description: 'High-whitespace editorial frame tailored for case studies.' },
            ],
          },
        ],
      },
      {
        id: 'palette',
        title: 'Accent & Direction',
        subtitle: 'Pick a focused accent swatch and LTR or RTL flow.',
        controls: [
          {
            name: 'accent',
            label: 'Primary Accent',
            kind: 'swatch_pills',
            defaultValue: '#2563EB',
            options: [
              { value: '#2563EB', label: 'Royal Blue', swatch: '#2563EB' },
              { value: '#0EA5E9', label: 'Luminous Sky', swatch: '#0EA5E9' },
              { value: '#10B981', label: 'Emerald', swatch: '#10B981' },
              { value: '#D97706', label: 'Amber Gold', swatch: '#D97706' },
            ],
          },
          {
            name: 'direction',
            label: 'Reading Direction',
            kind: 'chip_select',
            defaultValue: 'ltr',
            options: [
              { value: 'ltr', label: 'Left-to-Right (LTR)' },
              { value: 'rtl', label: 'Right-to-Left (RTL)' },
            ],
          },
        ],
      },
      {
        id: 'copy',
        title: 'Brand & Proposition',
        subtitle: 'Enter your neutral brand name and core headline.',
        controls: [
          { name: 'brand_name', label: 'Brand Name', kind: 'text_input', defaultValue: 'Acme Studio', placeholder: 'Acme Studio', required: true },
          { name: 'headline', label: 'Hero Headline', kind: 'prompt_box', defaultValue: 'Precision tools crafted for high-velocity teams.', placeholder: 'Write a concrete value proposition...', required: true },
          { name: 'cta_text', label: 'Primary Action', kind: 'text_input', defaultValue: 'Start Free Workspace', placeholder: 'Start Free Workspace' },
        ],
      },
    ],
    fineTune: [
      {
        name: 'theme_surface',
        label: 'Surface Theme',
        kind: 'chip_select',
        defaultValue: 'midnight',
        options: [
          { value: 'midnight', label: 'Midnight Navy' },
          { value: 'paper', label: 'Crisp Paper' },
        ],
      },
    ],
  },
  {
    id: 'image_privacy_optimizer',
    name: 'Image & SVG Privacy Optimizer',
    shortPitch: 'Drop images or SVGs to scrub private EXIF/GPS metadata and optimize payloads with 1-tap quality presets.',
    category: 'image_design_studio',
    uiMode: 'drop_canvas',
    ctaLabel: 'Optimize',
    keywords: ['image', 'compress', 'exif', 'gps', 'privacy', 'svg', 'png', 'webp', 'optimize'],
    companionIds: ['wcag_token_studio', 'landing_blueprint_builder'],
    sampleValues: [],
    steps: [
      {
        id: 'canvas',
        title: 'Drop Image or SVG',
        subtitle: 'Drag any PNG, JPEG, WebP, or SVG file below, or run with our built-in vector specimen.',
        controls: [
          { name: 'file', label: 'Source Asset', kind: 'drop_zone', accept: 'image/*,.svg' },
          {
            name: 'preset',
            label: 'Optimization Preset',
            kind: 'chip_select',
            defaultValue: 'balanced',
            options: [
              { value: 'compact', label: 'Ultra Compact', description: 'Aggressive whitespace and payload reduction.' },
              { value: 'balanced', label: 'Balanced', description: 'Crisp quality with metadata stripped.' },
              { value: 'studio', label: 'Studio Quality', description: 'High fidelity with private EXIF/comments removed.' },
            ],
          },
        ],
      },
    ],
    fineTune: [
      { name: 'max_width', label: 'Max Width', kind: 'slider', defaultValue: 1920, min: 320, max: 4096, step: 64, unit: 'px' },
      {
        name: 'strip_metadata',
        label: 'Scrub EXIF / GPS / Comments',
        kind: 'toggle_pills',
        defaultValue: 'yes',
        options: [
          { value: 'yes', label: 'Scrub All' },
          { value: 'no', label: 'Keep Safe Tags' },
        ],
      },
    ],
  },
  {
    id: 'smart_url_auditor',
    name: 'Smart Adversarial Site Auditor',
    shortPitch: 'Inspect any public URL with private-IP SSRF protection plus WAF, SPA, minimal-portal, and security-header diagnostics.',
    category: 'technical_seo_auditors',
    uiMode: 'spotlight_bar',
    ctaLabel: 'Audit URL',
    keywords: ['seo', 'audit', 'url', 'headers', 'ssrf', 'waf', 'cloudflare', 'spa', 'security', 'links'],
    companionIds: ['landing_blueprint_builder', 'wcag_token_studio'],
    sampleValues: [
      { label: 'example.com (Baseline)', values: { url: 'https://example.com' } },
      { label: 'google.com (Minimal Portal)', values: { url: 'https://www.google.com' } },
      { label: '127.0.0.1 (SSRF Guard Test)', values: { url: 'http://127.0.0.1/admin' } },
    ],
    steps: [
      {
        id: 'spotlight',
        title: 'Inspect Public Destination',
        subtitle: 'Auto-detects domain structure, TLS security headers, bot walls, and SSRF attempts.',
        controls: [
          { name: 'url', label: 'Target Website URL', kind: 'spotlight_input', defaultValue: 'https://example.com', placeholder: 'https://example.com', required: true },
          {
            name: 'checks',
            label: 'Audit Depth',
            kind: 'toggle_pills',
            defaultValue: 'full',
            options: [
              { value: 'full', label: 'Full Adversarial Audit' },
              { value: 'headers', label: 'Security Headers Only' },
            ],
          },
        ],
      },
    ],
    fineTune: [],
  },
  {
    id: 'wcag_token_studio',
    name: 'WCAG Contrast & Brand Token Studio',
    shortPitch: 'Live visual workbench that audits foreground/background pairs, auto-fixes contrast to AA/AAA, and exports CSS tokens.',
    category: 'uiux_accessibility',
    uiMode: 'live_workbench',
    ctaLabel: 'Export Tokens',
    keywords: ['wcag', 'contrast', 'accessibility', 'a11y', 'color', 'css tokens', 'palette'],
    companionIds: ['landing_blueprint_builder', 'image_privacy_optimizer'],
    sampleValues: [
      { label: 'Solviqua Midnight Navy', values: { foreground: '#93C5FD', background: '#060C1A', accent: '#2563EB', target_level: 'AAA' } },
      { label: 'Low-Contrast Auto-Fix Demo', values: { foreground: '#94A3B8', background: '#E2E8F0', accent: '#2563EB', target_level: 'AA' } },
    ],
    steps: [
      {
        id: 'workbench',
        title: 'Live Color & Contrast Controls',
        subtitle: 'Adjust swatches for instant real-time WCAG ratio calculation and accessible auto-correction.',
        controls: [
          { name: 'foreground', label: 'Foreground Text', kind: 'color_picker', defaultValue: '#93C5FD' },
          { name: 'background', label: 'Canvas Background', kind: 'color_picker', defaultValue: '#060C1A' },
          { name: 'accent', label: 'Primary Accent', kind: 'color_picker', defaultValue: '#2563EB' },
          {
            name: 'target_level',
            label: 'Target Standard',
            kind: 'chip_select',
            defaultValue: 'AA',
            options: [
              { value: 'AA', label: 'WCAG AA (4.5:1)' },
              { value: 'AAA', label: 'WCAG AAA (7.0:1)' },
            ],
          },
        ],
      },
    ],
    fineTune: [],
  },
];

export const ALL_TOOLS: ToolSpec[] = [
  ...PHASE0_TOOLS,
  ...PHASE1_TOOLS,
  ...PHASE2_TOOLS,
  ...PHASE3_TOOLS,
  ...PHASE4_TOOLS,
  ...PHASE5_TOOLS,
  ...PHASE6_TOOLS,
  ...PHASE7_TOOLS,
  ...PHASE8_TOOLS,
  ...PHASE9_TOOLS,
  ...PHASE10_TOOLS,
];

export const I18N: Record<LangCode, Record<string, string>> = {
  en: {
    nav_categories: 'Categories',
    nav_docs: 'Docs',
    nav_assist: 'Assist',
    hero_kicker: '30 Categories · 600 Tools · Local-First',
    hero_title: '600 utility tools. One quiet workspace.',
    hero_sub: 'Visual workspaces, live progress, and instant handoff across 30 categories — locally, with zero tracking.',
    modes_title: 'Four Workspace Modes',
    dir_title: 'Categories',
    dir_sub: '20 focused tools per category across 30 disciplines.',
  },
  ar: {
    nav_categories: 'الفئات',
    nav_docs: 'الدليل',
    nav_assist: 'المساعد',
    hero_kicker: '30 فئة · 600 أداة · تشغيل محلي',
    hero_title: '600 أداة عملية في مساحة واحدة.',
    hero_sub: 'مساحات عمل مرئية، متابعة فورية للتقدم، وتمرير مباشر بين الأدوات عبر 30 فئة بدون تتبع.',
    modes_title: 'أربعة أنماط عمل',
    dir_title: 'الفئات',
    dir_sub: '20 أداة مركزة في كل فئة عبر 30 مجالاً.',
  },
  ur: {
    nav_categories: 'اقسام',
    nav_docs: 'گائیڈ',
    nav_assist: 'معاون',
    hero_kicker: '30 اقسام · 600 ٹولز · لوکل ورک اسپیس',
    hero_title: '600 عملی ٹولز، ایک پُرسکون ورک اسپیس۔',
    hero_sub: 'بصری ورک اسپیسز، لائیو پروگریس، اور 30 شعبوں میں فوری ہینڈ آف — بغیر کسی ٹریکنگ کے۔',
    modes_title: 'چار ورک اسپیس موڈز',
    dir_title: 'اقسام',
    dir_sub: '30 شعبوں میں ہر زمرے کے 20 ٹولز۔',
  },
  es: {
    nav_categories: 'Categorías',
    nav_docs: 'Guía',
    nav_assist: 'Asistente',
    hero_kicker: '30 Categorías · 600 Herramientas · Local',
    hero_title: '600 herramientas. Un espacio sereno.',
    hero_sub: 'Espacios visuales, progreso en directo y paso inmediato entre herramientas en 30 categorías, sin rastreo.',
    modes_title: 'Cuatro Modos de Trabajo',
    dir_title: 'Categorías',
    dir_sub: '20 herramientas enfocadas por cada una de las 30 categorías.',
  },
  fr: {
    nav_categories: 'Catégories',
    nav_docs: 'Guide',
    nav_assist: 'Assistant',
    hero_kicker: '30 Catégories · 600 Outils · Local',
    hero_title: '600 outils. Un espace épuré.',
    hero_sub: 'Espaces visuels, suivi en direct et transfert instantané entre 30 catégories, localement et sans pistage.',
    modes_title: 'Quatre Modes de Travail',
    dir_title: 'Catégories',
    dir_sub: '20 outils ciblés dans chacune des 30 catégories.',
  },
};

export interface LegalDoc {
  slug: string;
  title: string;
  updated: string;
  summary: string;
  sections: Array<{ heading: string; body: string }>;
}

export const LEGAL_DOCS: Record<string, LegalDoc> = {
  privacy: {
    slug: 'privacy',
    title: 'Privacy Policy',
    updated: 'Current Policy',
    summary: 'Solviqua operates with zero third-party analytics, zero behavioral tracking, and ephemeral 60-minute workspace auto-deletion.',
    sections: [
      {
        heading: 'Local-First Ephemeral Workspaces',
        body: 'Files, payloads, and artifacts created during a job are stored inside an isolated per-job temporary folder on this host and purged automatically after 60 minutes.',
      },
      {
        heading: 'Zero Third-Party Trackers',
        body: 'Solviqua embeds zero advertising scripts, behavioral beacons, or external telemetry SDKs. Only local preferences for theme, language, and notice dismissal are persisted in browser storage.',
      },
      {
        heading: 'Outbound Public Requests',
        body: 'Site auditing tools contact only user-specified public HTTP(S) endpoints after passing strict private-IP and metadata SSRF checks.',
      },
    ],
  },
  terms: {
    slug: 'terms',
    title: 'Terms of Service',
    updated: 'Current Policy',
    summary: 'Responsible usage terms for operating and interacting with a self-hosted Solviqua deployment.',
    sections: [
      {
        heading: 'Authorized Use Only',
        body: 'Inspect, process, or archive only websites, files, and media that you own or have explicit legal authorization to access.',
      },
      {
        heading: 'Strict DRM & SSRF Refusal',
        body: 'Solviqua refuses DRM-encrypted media manifests and blocks loopback, private RFC1918, and cloud metadata addresses by architecture.',
      },
      {
        heading: 'Verification Responsibility',
        body: 'Diagnostic scores, security checks, and generated code are provided as decision aids; verify outputs before production deployment.',
      },
    ],
  },
  cookies: {
    slug: 'cookies',
    title: 'Cookie & Local Storage Notice',
    updated: 'Current Policy',
    summary: 'Zero tracking cookies. Only three essential browser preference keys are used.',
    sections: [
      {
        heading: 'Essential Preference Keys',
        body: 'Solviqua stores only solviqua_theme (dark/light), solviqua_lang (en/ar/ur/es/fr), and solviqua_cookie_ack locally on your device.',
      },
      {
        heading: 'No Cross-Site Cookies',
        body: 'No third-party or advertising cookies are created or shared with external domains.',
      },
    ],
  },
  dmca: {
    slug: 'dmca',
    title: 'DMCA & Copyright Policy',
    updated: 'Current Policy',
    summary: 'Solviqua hosts no media libraries, enforces strict DRM refusal, and deletes temporary job files automatically.',
    sections: [
      {
        heading: 'Transient Local Processing',
        body: 'This self-hosted platform processes short-lived user requests inside ephemeral workspaces that expire automatically after 60 minutes.',
      },
      {
        heading: 'Host Operator Notices',
        body: 'For inquiries concerning a specific deployed host, contact the operator responsible for that domain.',
      },
    ],
  },
};
