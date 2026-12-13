import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  FileText,
  Globe,
  Image as ImageIcon,
  LayoutGrid,
  Search,
  Shield,
  Sparkles,
} from 'lucide-react';
import { ALL_TOOLS, CATEGORIES, LEGAL_DOCS, type LangCode } from '../lib/catalog';

interface NavProp {
  onNavigate: (path: string) => void;
}

const STARTER_CHIPS = [
  { label: 'Compress 500MB PDF', path: '/tool/scan_5engine_pdf_compressor' },
  { label: 'Create AI Reel', path: '/tool/ken_burns_reel_studio' },
  { label: 'Audit Website SEO', path: '/tool/smart_url_auditor' },
  { label: 'Build a Website', path: '/tool/landing_blueprint_builder' },
];

const SHOWCASE_SLIDES = [
  { id: '0', label: '01. Guided Wizard' },
  { id: '1', label: '02. Drop Canvas' },
  { id: '2', label: '03. Smart Auditor' },
  { id: '3', label: '04. Instant Handoff' },
] as const;

const APPLE_BENTO_PILLARS = [
  {
    slug: 'ai_visual_studio',
    title: 'AI Visual & Video',
    desc: 'Synthesize graphics, motion reels, device frames, and broadcast graphics locally.',
    span: 'md:col-span-4',
    icon: ImageIcon,
  },
  {
    slug: 'website_builder',
    title: 'Website & WordPress Builder',
    desc: 'Generate landing pages, themes, and responsive blueprints with live preview.',
    span: 'md:col-span-2',
    icon: Globe,
  },
  {
    slug: 'deep_research',
    title: 'Deep Research & Study',
    desc: 'Parse DOIs, structure citations, and build spaced-repetition study decks.',
    span: 'md:col-span-2',
    icon: BookOpen,
  },
  {
    slug: 'technical_seo_auditors',
    title: 'Smart SEO',
    desc: 'Inspect Core Web Vitals, structured schema, and live headers with bot-wall awareness.',
    span: 'md:col-span-4',
    icon: Search,
  },
  {
    slug: 'smart_documents_ocr',
    title: 'Ultra Document & OCR',
    desc: 'Compress large PDFs, redact sensitive pages, and extract clean searchable text.',
    span: 'md:col-span-3',
    icon: FileText,
  },
  {
    slug: 'cybersecurity_network',
    title: 'Dev & Security',
    desc: 'Audit headers, validate tokens, inspect APIs, and harden configs without cloud leaks.',
    span: 'md:col-span-3',
    icon: Shield,
  },
];

/** Reusable Gliding Apple Segmented Control */
export function GlidingSegmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
  size = 'sm',
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  className?: string;
  size?: 'xs' | 'sm';
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const sync = () => {
      const wrap = containerRef.current;
      const active = btnRefs.current[value];
      if (!wrap || !active) return;
      const wRect = wrap.getBoundingClientRect();
      const bRect = active.getBoundingClientRect();
      const isRtl = document.documentElement.dir === 'rtl';
      const offset = isRtl ? -(wRect.right - bRect.right) : bRect.left - wRect.left;
      setPill({ left: offset, width: bRect.width, ready: true });
    };
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, [value, options]);

  const padClass = size === 'xs' ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs';

  return (
    <div ref={containerRef} role="tablist" aria-label={ariaLabel} className={`sq-segmented font-semibold ${className}`}>
      <span
        aria-hidden="true"
        className="sq-glide-indicator"
        style={{
          transform: `translateX(${pill.left}px)`,
          width: `${pill.width}px`,
          opacity: pill.ready ? 1 : 0,
        }}
      />
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              btnRefs.current[opt.value] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`sq-segmented-btn ${padClass} whitespace-nowrap cursor-pointer ${
              active ? 'text-white' : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1326] dark:hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

const HERO_COPY: Record<LangCode, { title: string; sub: string }> = {
  en: {
    title: 'Every tool. One calm workspace.',
    sub: '600 local-first utilities across 30 disciplines — instant previews, zero tracking, effortless handoff.',
  },
  ar: {
    title: 'كل أداة. في مساحة عمل هادئة.',
    sub: '600 أداة محلية عبر 30 مجالاً — معاينة فورية، بلا تتبع، وانتقال سلس بين الأدوات.',
  },
  ur: {
    title: 'ہر ٹول۔ ایک پُرسکون ورک اسپیس۔',
    sub: '30 شعبوں میں 600 مقامی ٹولز — فوری پیش نظارہ، صفر ٹریکنگ، اور آسان ہینڈ آف۔',
  },
  es: {
    title: 'Cada herramienta. Un espacio sereno.',
    sub: '600 utilidades locales en 30 disciplinas — vista previa instantánea y cero rastreo.',
  },
  fr: {
    title: 'Chaque outil. Un espace apaisé.',
    sub: '600 utilitaires locaux sur 30 disciplines — aperçu instantané et zéro suivi.',
  },
};

export const LandingPage: React.FC<
  NavProp & { lang: LangCode; onOpenAssist: () => void; onOpenPalette: (initialQuery?: string) => void }
> = ({ lang, onNavigate, onOpenPalette }) => {
  const [heroQuery, setHeroQuery] = useState('');
  const [slideIdx, setSlideIdx] = useState(0);
  const hero = HERO_COPY[lang] || HERO_COPY.en;

  const handleSpotlightSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onOpenPalette(heroQuery.trim());
  };

  const stepSlide = (delta: number) => {
    setSlideIdx((prev) => (prev + delta + SHOWCASE_SLIDES.length) % SHOWCASE_SLIDES.length);
  };

  return (
    <div>
      {/* ACT 1: Minimalist Apple Keynote Hero */}
      <section className="sq-hero-atmosphere pt-20 sm:pt-28 pb-16 sm:pb-24">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h1 className="font-display sq-hero-headline font-extrabold">{hero.title}</h1>
          <p className="mt-6 text-base sm:text-xl text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl mx-auto">
            {hero.sub}
          </p>

          <form
            onSubmit={handleSpotlightSubmit}
            role="search"
            aria-label="Search any tool or describe your goal"
            className="mt-10 sq-glass-strong sq-r-card p-2 flex items-center gap-2 max-w-2xl mx-auto"
          >
            <Search aria-hidden="true" className="w-4.5 h-4.5 text-[#2563EB] dark:text-[#60A5FA] ms-3.5 shrink-0" />
            <label htmlFor="hero-spotlight-input" className="sr-only">
              Search any tool or describe your goal
            </label>
            <input
              id="hero-spotlight-input"
              type="search"
              value={heroQuery}
              onChange={(e) => setHeroQuery(e.target.value)}
              placeholder="Search any tool or describe your goal…"
              className="flex-1 bg-transparent py-3 text-sm sm:text-base text-[#0B1326] dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              className="sq-pressable sq-btn-primary px-5 py-2.5 sq-r-pill text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Search
            </button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 text-xs sm:text-sm">
            {STARTER_CHIPS.map((chip) => (
              <button
                key={chip.path}
                type="button"
                onClick={() => onNavigate(chip.path)}
                className="sq-pressable px-4 py-2 sq-r-pill sq-glass text-[#0B1326] dark:text-slate-100 hover:border-[#60A5FA]/60 whitespace-nowrap cursor-pointer"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ACT 2: Interactive Apple Product Showcase Stage (4-Tab Presentation Deck) */}
      <section className="max-w-5xl mx-auto px-6 py-12 sm:py-20">
        <div className="sq-glass-strong sq-r-showcase p-5 sm:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-900/8 dark:border-slate-400/14">
            <div className="overflow-x-auto max-w-full">
              <GlidingSegmented
                ariaLabel="Workspace modes showcase"
                value={String(slideIdx)}
                onChange={(v) => setSlideIdx(Number(v))}
                options={SHOWCASE_SLIDES.map((s) => ({ value: s.id, label: s.label }))}
              />
            </div>

            <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0">
              <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                {String(slideIdx + 1).padStart(2, '0')} / 04
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous showcase slide"
                  onClick={() => stepSlide(-1)}
                  className="sq-pressable sq-well w-9 h-9 sq-r-pill flex items-center justify-center text-[#0B1326] dark:text-slate-200 hover:border-[#60A5FA]/60 cursor-pointer"
                >
                  <span className="rtl-flip inline-block" aria-hidden="true">&larr;</span>
                </button>
                <button
                  type="button"
                  aria-label="Next showcase slide"
                  onClick={() => stepSlide(1)}
                  className="sq-pressable sq-well w-9 h-9 sq-r-pill flex items-center justify-center text-[#0B1326] dark:text-slate-200 hover:border-[#60A5FA]/60 cursor-pointer"
                >
                  <span className="rtl-flip inline-block" aria-hidden="true">&rarr;</span>
                </button>
              </div>
            </div>
          </div>

          {slideIdx === 0 && (
            <div key="slide-0" className="sq-panel-fade grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs font-mono-tabular text-[#1D4ED8] dark:text-[#93C5FD]">01 &middot; Guided Wizard</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1326] dark:text-white">
                  Pick cards, not config flags.
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  Complex builders unfold into calm visual steps with swatches, layout previews, and one-click exports.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/tool/landing_blueprint_builder')}
                  className="sq-pressable inline-flex items-center gap-2 px-4 py-2.5 sq-r-pill sq-well text-xs font-semibold text-[#1D4ED8] dark:text-[#93C5FD] hover:border-[#60A5FA]/60 whitespace-nowrap cursor-pointer"
                >
                  <span>Launch Website Builder</span>
                  <span className="rtl-flip inline-block" aria-hidden="true">&rarr;</span>
                </button>
              </div>
              <div className="lg:col-span-7 sq-well sq-r-card p-5 sm:p-6 space-y-5">
                <div className="flex items-center gap-2 text-xs font-mono-tabular">
                  <span className="px-2.5 py-1 rounded-lg bg-[#2563EB] text-white">1. Layout</span>
                  <span className="px-2.5 py-1 rounded-lg text-slate-500 dark:text-slate-400">2. Palette</span>
                  <span className="px-2.5 py-1 rounded-lg text-slate-500 dark:text-slate-400">3. Copy</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="sq-r-pill p-3.5 border border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/10">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#0B1326] dark:text-white">Editorial</span>
                      <span className="text-xs text-[#2563EB] dark:text-[#93C5FD]" aria-hidden="true">&#10003;</span>
                    </div>
                    <div className="mt-3 space-y-1.5">
                      <div className="h-2 w-12 rounded-full bg-[#2563EB]/70" />
                      <div className="h-1.5 w-full rounded-full bg-slate-400/30" />
                    </div>
                  </div>
                  <div className="sq-r-pill p-3.5 border border-slate-900/8 dark:border-slate-400/14">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Product</span>
                    <div className="mt-3 space-y-1.5">
                      <div className="h-2 w-10 rounded-full bg-slate-400/40" />
                      <div className="h-1.5 w-4/5 rounded-full bg-slate-400/25" />
                    </div>
                  </div>
                  <div className="sq-r-pill p-3.5 border border-slate-900/8 dark:border-slate-400/14">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Studio</span>
                    <div className="mt-3 space-y-1.5">
                      <div className="h-2 w-11 rounded-full bg-slate-400/40" />
                      <div className="h-1.5 w-3/4 rounded-full bg-slate-400/25" />
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs font-mono text-slate-600 dark:text-slate-400 pt-1">
                  <span>Output: Standalone HTML5 + CSS</span>
                  <span className="text-[#1D4ED8] dark:text-[#93C5FD]">Live Preview Ready</span>
                </div>
              </div>
            </div>
          )}

          {slideIdx === 1 && (
            <div key="slide-1" className="sq-panel-fade grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs font-mono-tabular text-[#1D4ED8] dark:text-[#93C5FD]">02 &middot; Drop Canvas</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1326] dark:text-white">
                  Drop a file. Pick a preset. Done.
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  Magic-byte validation checks every PDF, image, or media file in milliseconds, with live before-and-after compression telemetry.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/tool/scan_5engine_pdf_compressor')}
                  className="sq-pressable inline-flex items-center gap-2 px-4 py-2.5 sq-r-pill sq-well text-xs font-semibold text-[#1D4ED8] dark:text-[#93C5FD] hover:border-[#60A5FA]/60 whitespace-nowrap cursor-pointer"
                >
                  <span>Launch PDF Compressor</span>
                  <span className="rtl-flip inline-block" aria-hidden="true">&rarr;</span>
                </button>
              </div>
              <div className="lg:col-span-7 sq-well sq-r-card p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0B1326] dark:text-white truncate">
                      annual-report-scan.pdf
                    </div>
                    <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                      Balanced Preset &middot; 60m Auto-Delete
                    </div>
                  </div>
                  <span className="font-mono-tabular text-sm font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                    -87.4%
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 font-mono-tabular">
                  <div className="sq-r-pill p-3.5 border border-slate-900/8 dark:border-slate-400/14">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Before</div>
                    <div className="mt-1 text-lg font-bold text-[#0B1326] dark:text-white">482.0 MB</div>
                  </div>
                  <div className="sq-r-pill p-3.5 border border-[#2563EB]/40 bg-[#2563EB]/8">
                    <div className="text-[11px] text-[#1D4ED8] dark:text-[#93C5FD]">After</div>
                    <div className="mt-1 text-lg font-bold text-[#0B1326] dark:text-white">60.7 MB</div>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-slate-900/10 dark:bg-slate-400/15 overflow-hidden">
                  <div className="h-full w-[87%] rounded-full sq-shimmer-bar" />
                </div>
              </div>
            </div>
          )}

          {slideIdx === 2 && (
            <div key="slide-2" className="sq-panel-fade grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs font-mono-tabular text-[#1D4ED8] dark:text-[#93C5FD]">03 &middot; Smart Auditor</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1326] dark:text-white">
                  Paste any URL, domain, or DOI.
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  Context-aware inspection detects SPAs, search portals, and bot walls automatically so diagnostics stay accurate and actionable.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/tool/smart_url_auditor')}
                  className="sq-pressable inline-flex items-center gap-2 px-4 py-2.5 sq-r-pill sq-well text-xs font-semibold text-[#1D4ED8] dark:text-[#93C5FD] hover:border-[#60A5FA]/60 whitespace-nowrap cursor-pointer"
                >
                  <span>Launch Smart Auditor</span>
                  <span className="rtl-flip inline-block" aria-hidden="true">&rarr;</span>
                </button>
              </div>
              <div className="lg:col-span-7 sq-well sq-r-card p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between gap-2 sq-r-pill px-4 py-2.5 border border-slate-900/8 dark:border-slate-400/14 font-mono text-xs">
                  <span className="truncate text-[#0B1326] dark:text-white">https://solviqua.app</span>
                  <span className="text-[#1D4ED8] dark:text-[#93C5FD] shrink-0">Public URL</span>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center font-mono-tabular">
                  <div className="sq-r-pill p-3.5 border border-slate-900/8 dark:border-slate-400/14">
                    <div className="text-xl font-bold text-[#0B1326] dark:text-white">99</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Technical SEO</div>
                  </div>
                  <div className="sq-r-pill p-3.5 border border-slate-900/8 dark:border-slate-400/14">
                    <div className="text-xl font-bold text-[#1D4ED8] dark:text-[#93C5FD]">100</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Accessibility</div>
                  </div>
                  <div className="sq-r-pill p-3.5 border border-slate-900/8 dark:border-slate-400/14">
                    <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300">0.00</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Layout Shift</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {slideIdx === 3 && (
            <div key="slide-3" className="sq-panel-fade grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs font-mono-tabular text-[#1D4ED8] dark:text-[#93C5FD]">04 &middot; Instant Handoff</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1326] dark:text-white">
                  Chain tools without re-uploading.
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  Send finished PDFs, designs, or audit reports straight into the next companion workspace with a single click.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/tool/image_privacy_optimizer')}
                  className="sq-pressable inline-flex items-center gap-2 px-4 py-2.5 sq-r-pill sq-well text-xs font-semibold text-[#1D4ED8] dark:text-[#93C5FD] hover:border-[#60A5FA]/60 whitespace-nowrap cursor-pointer"
                >
                  <span>Try Studio Handoff</span>
                  <span className="rtl-flip inline-block" aria-hidden="true">&rarr;</span>
                </button>
              </div>
              <div className="lg:col-span-7 sq-well sq-r-card p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="flex-1 sq-r-pill p-3.5 border border-slate-900/8 dark:border-slate-400/14">
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">Step 1</div>
                    <div className="mt-0.5 text-sm font-semibold text-[#0B1326] dark:text-white">Compress PDF</div>
                  </div>
                  <span className="text-slate-400 text-center rtl-flip" aria-hidden="true">&rarr;</span>
                  <div className="flex-1 sq-r-pill p-3.5 border border-[#2563EB]/45 bg-[#2563EB]/10">
                    <div className="text-[11px] font-mono text-[#1D4ED8] dark:text-[#93C5FD]">Step 2 &middot; Auto-Staged</div>
                    <div className="mt-0.5 text-sm font-semibold text-[#0B1326] dark:text-white">Extract OCR Text</div>
                  </div>
                </div>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  Zero downloads in between &middot; Artifacts expire locally in 60 minutes.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ACT 3: Spacious 6-Tile Apple Bento Showcase */}
      <section className="max-w-6xl mx-auto px-6 py-16 sm:py-24">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1326] dark:text-white">
            Six studios. Endless craft.
          </h2>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-300">
            Purpose-built workspaces designed to feel quiet, fast, and unmistakable.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
          {APPLE_BENTO_PILLARS.map((tile) => {
            const Icon = tile.icon;
            return (
              <a
                key={tile.slug}
                href={`/category/${tile.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`/category/${tile.slug}`);
                }}
                className={`spotlight-card sq-r-card p-7 sm:p-8 block ${tile.span}`}
              >
                <Icon aria-hidden="true" className="w-6 h-6 text-[#1D4ED8] dark:text-[#93C5FD]" strokeWidth={1.75} />
                <h3 className="mt-5 font-display text-xl sm:text-2xl font-bold text-[#0B1326] dark:text-white">
                  {tile.title}
                </h3>
                <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg">
                  {tile.desc}
                </p>
              </a>
            );
          })}
        </div>
      </section>

      {/* ACT 4: Calm 3-Step "How It Works" Strip + Category Gateway */}
      <section className="max-w-5xl mx-auto px-6 py-16 sm:py-24">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-12 border-b border-slate-900/8 dark:border-slate-400/14">
          <div>
            <div className="font-mono-tabular text-xs text-[#1D4ED8] dark:text-[#93C5FD]">01</div>
            <h3 className="mt-2 font-display text-xl font-bold text-[#0B1326] dark:text-white">Pick or Drop</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Choose a guided visual option, paste a URL, or drop a file straight onto the canvas.
            </p>
          </div>
          <div>
            <div className="font-mono-tabular text-xs text-[#1D4ED8] dark:text-[#93C5FD]">02</div>
            <h3 className="mt-2 font-display text-xl font-bold text-[#0B1326] dark:text-white">Live Local Engine</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Watch real-time stage progress with zero artificial delays and automatic 60-minute cleanup.
            </p>
          </div>
          <div>
            <div className="font-mono-tabular text-xs text-[#1D4ED8] dark:text-[#93C5FD]">03</div>
            <h3 className="mt-2 font-display text-xl font-bold text-[#0B1326] dark:text-white">Preview &amp; Chain</h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Inspect your result inline, download cleanly, or hand off straight to a companion tool.
            </p>
          </div>
        </div>

        <div className="mt-12 text-center">
          <a
            href="/categories"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/categories');
            }}
            className="sq-pressable sq-btn-primary inline-flex items-center gap-2 px-7 py-3.5 sq-r-pill text-sm font-semibold whitespace-nowrap"
          >
            <span>Explore All 30 Categories</span>
            <span className="rtl-flip inline-block" aria-hidden="true">&rarr;</span>
          </a>
        </div>
      </section>
    </div>
  );
};

export const CategoriesPage: React.FC<NavProp> = ({ onNavigate }) => {
  const [search, setSearch] = useState('');
  const [activeGroup, setActiveGroup] = useState('All');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const domainGroups = useMemo(() => ['All', ...Array.from(new Set(CATEGORIES.map((c) => c.domainGroup)))], []);
  const liveCountBySlug = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tool of ALL_TOOLS) map[tool.category] = (map[tool.category] || 0) + 1;
    return map;
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CATEGORIES.filter((cat) => {
      const groupMatch = activeGroup === 'All' || cat.domainGroup === activeGroup;
      const queryMatch =
        !q ||
        `${cat.name} ${cat.tagline} ${cat.description} ${cat.highlights.join(' ')}`.toLowerCase().includes(q);
      return groupMatch && queryMatch;
    });
  }, [search, activeGroup]);

  return (
    <section className="sq-hero-atmosphere pt-16 sm:pt-20 pb-20">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-900/8 dark:border-slate-400/14">
          <div>
            <p className="text-xs font-mono-tabular text-[#1D4ED8] dark:text-[#93C5FD]">
              30 Categories &middot; {ALL_TOOLS.length} Tools
            </p>
            <h1 className="mt-2 font-display text-3xl sm:text-5xl font-extrabold text-[#0B1326] dark:text-white">
              All Categories
            </h1>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
            <div className="relative w-full sm:w-72">
              <Search
                aria-hidden="true"
                className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10"
              />
              <label htmlFor="category-filter-input" className="sr-only">
                Filter categories
              </label>
              <input
                id="category-filter-input"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter categories…"
                className="w-full sq-glass sq-r-pill ps-10 pe-4 py-2.5 text-sm text-[#0B1326] dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <GlidingSegmented
              ariaLabel="Category view layout"
              value={viewMode}
              onChange={setViewMode}
              className="self-start sm:self-auto"
              options={[
                { value: 'grid', label: 'Grid' },
                { value: 'list', label: 'List' },
              ]}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Filter categories by discipline">
          {domainGroups.map((grp) => {
            const active = activeGroup === grp;
            return (
              <button
                key={grp}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveGroup(grp)}
                className={`sq-pressable px-3.5 py-2 sq-r-pill text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  active ? 'sq-btn-primary' : 'sq-glass text-[#0B1326] dark:text-slate-200 hover:border-[#60A5FA]/60'
                }`}
              >
                {grp}
              </button>
            );
          })}
        </div>

        <div
          className={`mt-8 ${
            viewMode === 'list' ? 'sq-list-grid' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
          }`}
          data-testid="category-grid"
        >
          {filtered.map((cat) => (
            <a
              key={cat.slug}
              href={`/category/${cat.slug}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(`/category/${cat.slug}`);
              }}
              className="spotlight-card sq-r-card p-6 sm:p-7 block"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <span className="w-10 h-10 sq-r-pill sq-well flex items-center justify-center text-[#1D4ED8] dark:text-[#93C5FD] shrink-0">
                    <LayoutGrid aria-hidden="true" className="w-4.5 h-4.5" strokeWidth={1.75} />
                  </span>
                  <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    {liveCountBySlug[cat.slug] || 0} tools
                  </span>
                </div>
                <h2 className="mt-4 font-display text-lg font-bold text-[#0B1326] dark:text-white">{cat.name}</h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                  {cat.tagline || cat.description}
                </p>
              </div>
            </a>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="mt-10 sq-glass sq-r-showcase p-8 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-300">No categories match “{search}”.</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setActiveGroup('All');
              }}
              className="mt-4 sq-pressable sq-btn-primary px-4 py-2 sq-r-pill text-xs font-semibold cursor-pointer"
            >
              Reset
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export const CategoryDetailPage: React.FC<NavProp & { slug: string }> = ({ slug, onNavigate }) => {
  const [toolFilter, setToolFilter] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const cat = CATEGORIES.find((c) => c.slug === slug);
  if (!cat) {
    return (
      <section className="max-w-4xl mx-auto px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#0B1326] dark:text-white">Category Not Found</h1>
        <button
          type="button"
          onClick={() => onNavigate('/categories')}
          className="mt-5 sq-pressable sq-btn-primary px-4 py-2 sq-r-pill text-xs font-semibold cursor-pointer"
        >
          All Categories
        </button>
      </section>
    );
  }

  const allCategoryTools = ALL_TOOLS.filter((t) => t.category === slug);
  const q = toolFilter.trim().toLowerCase();
  const liveTools = q
    ? allCategoryTools.filter((t) => `${t.name} ${t.shortPitch} ${t.keywords.join(' ')}`.toLowerCase().includes(q))
    : allCategoryTools;

  return (
    <section className="sq-hero-atmosphere pt-14 sm:pt-20 pb-20">
      <div className="max-w-6xl mx-auto px-6">
        <nav aria-label="Breadcrumb" className="text-xs text-slate-600 dark:text-slate-400 mb-6 flex items-center gap-2">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="hover:text-[#0B1326] dark:hover:text-white"
          >
            Home
          </a>
          <span aria-hidden="true">/</span>
          <a
            href="/categories"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/categories');
            }}
            className="hover:text-[#0B1326] dark:hover:text-white"
          >
            Categories
          </a>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-[#0B1326] dark:text-white font-semibold">
            {cat.name}
          </span>
        </nav>

        <div className="pb-8 border-b border-slate-900/8 dark:border-slate-400/14 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-mono-tabular text-[#1D4ED8] dark:text-[#93C5FD]">
              {allCategoryTools.length} Workspaces
            </p>
            <h1 className="mt-2 font-display text-3xl sm:text-5xl font-extrabold text-[#0B1326] dark:text-white">
              {cat.name}
            </h1>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-300 leading-relaxed">{cat.description}</p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            {allCategoryTools.length > 6 && (
              <div className="relative w-full sm:w-68">
                <Search
                  aria-hidden="true"
                  className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10"
                />
                <label htmlFor="category-tool-filter" className="sr-only">
                  Filter tools in {cat.name}
                </label>
                <input
                  id="category-tool-filter"
                  type="search"
                  value={toolFilter}
                  onChange={(e) => setToolFilter(e.target.value)}
                  placeholder={`Filter ${allCategoryTools.length} tools…`}
                  className="w-full sq-glass sq-r-pill ps-10 pe-4 py-2.5 text-sm text-[#0B1326] dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            )}

            <GlidingSegmented
              ariaLabel="Tool view layout"
              value={viewMode}
              onChange={setViewMode}
              className="self-start sm:self-auto"
              options={[
                { value: 'grid', label: 'Grid' },
                { value: 'list', label: 'List' },
              ]}
            />
          </div>
        </div>

        <div
          className={`mt-8 ${viewMode === 'list' ? 'sq-list-grid' : 'grid grid-cols-1 md:grid-cols-2 gap-5'}`}
          data-testid="category-tool-grid"
        >
          {liveTools.map((tool) => (
            <a
              key={tool.id}
              href={`/tool/${tool.id}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(`/tool/${tool.id}`);
              }}
              className="spotlight-card sq-r-card p-6 sm:p-7 block"
            >
              <div className="flex items-start gap-4 min-w-0 flex-1">
                <span className="w-9 h-9 sq-r-pill sq-well flex items-center justify-center text-[#1D4ED8] dark:text-[#93C5FD] shrink-0 mt-0.5">
                  <Sparkles aria-hidden="true" className="w-4 h-4" strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-lg font-bold text-[#0B1326] dark:text-white">{tool.name}</h2>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                    {tool.shortPitch}
                  </p>
                </div>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};

export const DocsGuidePage: React.FC = () => {
  const [status, setStatus] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    fetch('/api/system-status')
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => {});
  }, []);

  return (
    <section className="sq-hero-atmosphere pt-14 sm:pt-20 pb-20">
      <div className="max-w-5xl mx-auto px-6 space-y-10">
        <div className="pb-6 border-b border-slate-900/8 dark:border-slate-400/14">
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-[#0B1326] dark:text-white">
            Platform Guide
          </h1>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
            Local execution, zero tracking, and automatic 60-minute workspace cleanup across all 600 tools.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <article className="sq-glass sq-r-card p-7 space-y-3">
            <h2 className="font-display text-lg font-bold text-[#0B1326] dark:text-white">Workspace Modes</h2>
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              <li>
                <strong className="text-[#0B1326] dark:text-white">Guided Wizard:</strong> Step-by-step cards and swatches.
              </li>
              <li>
                <strong className="text-[#0B1326] dark:text-white">Drop Canvas:</strong> Drag-and-drop with 1-tap presets.
              </li>
              <li>
                <strong className="text-[#0B1326] dark:text-white">Spotlight Bar:</strong> Smart URL, domain, and DOI input with SSRF guards.
              </li>
              <li>
                <strong className="text-[#0B1326] dark:text-white">Live Workbench:</strong> Interactive controls paired with instant preview.
              </li>
            </ul>
          </article>

          <article className="sq-glass sq-r-card p-7 space-y-3">
            <h2 className="font-display text-lg font-bold text-[#0B1326] dark:text-white">Local Runtime</h2>
            {status ? (
              <dl className="space-y-2.5 text-xs font-mono-tabular">
                <div className="flex justify-between py-1.5 border-b border-slate-900/8 dark:border-slate-400/14">
                  <dt className="text-slate-600 dark:text-slate-300">Categories</dt>
                  <dd className="text-[#0B1326] dark:text-white font-semibold">{String(status.categories_total)}</dd>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-900/8 dark:border-slate-400/14">
                  <dt className="text-slate-600 dark:text-slate-300">Tools</dt>
                  <dd className="text-[#0B1326] dark:text-white font-semibold">
                    {String(status.tools_live)} / {String(status.tools_planned)}
                  </dd>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-900/8 dark:border-slate-400/14">
                  <dt className="text-slate-600 dark:text-slate-300">Auto-Cleanup</dt>
                  <dd className="text-[#0B1326] dark:text-white font-semibold">{String(status.workspace_ttl_minutes)} min</dd>
                </div>
                <div className="flex justify-between py-1">
                  <dt className="text-slate-600 dark:text-slate-300">Host</dt>
                  <dd className="text-[#0B1326] dark:text-white font-semibold">
                    {String(status.node_version)} ({String(status.platform)})
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-300">Loading…</p>
            )}
          </article>
        </div>
      </div>
    </section>
  );
};

export const LegalPage: React.FC<NavProp & { slug: string }> = ({ slug, onNavigate }) => {
  const doc = LEGAL_DOCS[slug] || LEGAL_DOCS.privacy;
  const host = typeof window !== 'undefined' ? window.location.host : 'localhost:3000';
  const legalList = Object.values(LEGAL_DOCS);

  return (
    <section className="sq-hero-atmosphere pt-14 sm:pt-20 pb-20">
      <div className="max-w-3xl mx-auto px-6">
        <div className="mb-10">
          <GlidingSegmented
            ariaLabel="Legal documents"
            value={doc.slug}
            onChange={(nextSlug) => onNavigate(`/legal/${nextSlug}`)}
            className="flex-wrap"
            options={legalList.map((item) => ({ value: item.slug, label: item.title }))}
          />
        </div>

        <div className="pb-8 border-b border-slate-900/8 dark:border-slate-400/14">
          <p className="text-xs font-mono-tabular text-[#1D4ED8] dark:text-[#93C5FD]">
            {host} &middot; {doc.updated}
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-[#0B1326] dark:text-white">
            {doc.title}
          </h1>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-300 leading-relaxed">{doc.summary}</p>
        </div>

        <div className="mt-8 space-y-5">
          {doc.sections.map((sec) => (
            <article key={sec.heading} className="sq-glass sq-r-card p-6 sm:p-7">
              <h2 className="font-display text-lg font-bold text-[#0B1326] dark:text-white">{sec.heading}</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{sec.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
