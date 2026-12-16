import React, { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import type {
  CatalogPayload,
  SearchIndexItem,
  SearchIndexPayload,
  SupportedLang,
} from './lib/platformTypes';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { SearchPalette } from './components/SearchPalette';
import { StudioShell } from './components/StudioShell';
import { DocsPortal } from './components/DocsPortal';

const PINNED_KEY = 'solviqua_pinned_v1';
const RECENT_KEY = 'solviqua_recent_v1';

const STARTER_PROMPTS = [
  'Compress a large PDF',
  'Remove image background',
  'Add subtitles to a video',
  'Normalize podcast loudness',
];

const LEGAL_DOCS: Record<string, { title: string; subtitle: string; sections: Array<[string, string]> }> = {
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'Built for on-device privacy with zero accounts or advertising trackers.',
    sections: [
      ['On-Device Processing', 'Studios marked Private · On your device run directly inside your browser memory. Files you open there never upload to any server.'],
      ['Temporary Cloud Assistance', 'When a specialized studio uses temporary cloud assistance, your files are encrypted in transit, processed inside a private isolated session, and deleted automatically once your download finishes.'],
      ['Zero Ad Trackers', 'Solviqua stores only your chosen theme, language, pinned studios, and recent items inside your own browser storage.'],
    ],
  },
  terms: {
    title: 'Terms of Use',
    subtitle: 'Clear, plain-language terms for using Solviqua studios.',
    sections: [
      ['Everyday & Commercial Use', 'You may use Solviqua for personal, educational, and commercial work without accounts, subscriptions, or watermarks.'],
      ['Your Files & Ownership', 'You retain full ownership of every file you open and every output you export.'],
      ['Verification', 'Studios are provided as-is. Always review important legal, financial, or clinical outputs before final submission.'],
    ],
  },
  cookies: {
    title: 'Cookies & Local Storage',
    subtitle: 'No third-party advertising cookies — only your local workspace preferences.',
    sections: [
      ['Essential Local Preferences', 'Solviqua uses browser storage strictly to remember your dark or light theme, language direction, pinned studios, and recent items.'],
      ['Clearing Preferences', 'You can clear site data for Solviqua anytime in your browser privacy settings to reset all local preferences.'],
    ],
  },
  dmca: {
    title: 'Copyright & DMCA',
    subtitle: 'Respecting intellectual property and creator ownership.',
    sections: [
      ['No Public File Hosting', 'Solviqua does not host a public repository of user files. All processing is initiated directly by you and cleared immediately.'],
      ['Reporting Concerns', 'If you believe any platform asset infringes your copyright, contact the site maintainer with specific URLs and ownership details.'],
    ],
  },
  accessibility: {
    title: 'Accessibility Statement',
    subtitle: 'Designed for keyboard navigation, screen readers, and comfortable contrast.',
    sections: [
      ['Standards Alignment', 'Solviqua targets WCAG 2.2 AA contrast ratios across dark and light modes, semantic landmarks, logical spacing for right-to-left languages, and full keyboard focus control.'],
      ['Keyboard Shortcuts', 'Press Command+K or Control+K to open Search, Question Mark inside any studio to open the three-page Guide, and Command+Enter to run the active action.'],
    ],
  },
};

function readStorageList<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [route, setRoute] = useState(() => ({
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
    hash: window.location.hash || '',
  }));
  const [catalog, setCatalog] = useState<CatalogPayload>({
    live_count: 0,
    sub_tool_count: 0,
    categories: [],
    studios: [],
  });
  const [searchItems, setSearchItems] = useState<SearchIndexItem[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchPrefill, setSearchPrefill] = useState('');

  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  );
  const [lang, setLang] = useState<SupportedLang>(() => {
    const saved = (localStorage.getItem('solviqua_lang') || 'en') as SupportedLang;
    return ['en', 'ar', 'ur', 'es', 'fr'].includes(saved) ? saved : 'en';
  });
  const [pinned, setPinned] = useState<Array<{ slug: string; name: string }>>(() =>
    readStorageList(PINNED_KEY),
  );
  const [recent, setRecent] = useState<Array<{ url: string; title: string }>>(() =>
    readStorageList(RECENT_KEY),
  );

  // Fetch live dynamic registry catalog & search index from server.ts -> core/registry.py
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/catalog').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/search-index.json').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([catData, idxData]) => {
        if (!active) return;
        if (catData) setCatalog(catData as CatalogPayload);
        if (idxData) setSearchItems(((idxData as SearchIndexPayload).items || []) as SearchIndexItem[]);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const openSearch = useCallback((prefill = '') => {
    setSearchPrefill(prefill);
    setSearchOpen(true);
  }, []);

  const navigate = useCallback((target: string) => {
    const url = new URL(target, window.location.origin);
    if (url.pathname === '/docs-guide') {
      url.pathname = '/docs';
    }
    window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
    setRoute({ pathname: url.pathname, search: url.search, hash: url.hash });
    if (url.hash) {
      requestAnimationFrame(() => {
        const el = document.getElementById(url.hash.slice(1));
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onPop = () => {
      setRoute({
        pathname: window.location.pathname || '/',
        search: window.location.search || '',
        hash: window.location.hash || '',
      });
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => {
          if (!prev) setSearchPrefill('');
          return !prev;
        });
      }
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      try {
        localStorage.setItem('solviqua_theme', next);
      } catch {
        // Ignore
      }
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', next === 'dark' ? '#060C1A' : '#F8FAFC');
      return next;
    });
  };

  const handleChangeLang = (nextLang: SupportedLang) => {
    setLang(nextLang);
    document.documentElement.lang = nextLang;
    document.documentElement.dir = nextLang === 'ar' || nextLang === 'ur' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('solviqua_lang', nextLang);
    } catch {
      // Ignore
    }
  };

  const handleTogglePin = (slug: string, name: string) => {
    setPinned((prev) => {
      const exists = prev.some((p) => p.slug === slug);
      const next = exists ? prev.filter((p) => p.slug !== slug) : [{ slug, name }, ...prev].slice(0, 8);
      try {
        localStorage.setItem(PINNED_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const handleSearchSelect = (url: string, title: string) => {
    setRecent((prev) => {
      const next = [{ url, title }, ...prev.filter((r) => r.url !== url)].slice(0, 8);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
    navigate(url);
  };

  const renderLegal = (pageKey: string) => {
    const doc = LEGAL_DOCS[pageKey] || LEGAL_DOCS.privacy;
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        <aside className="md:col-span-3 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#93C5FD] px-3 pb-1">
            Legal &amp; Trust
          </div>
          <nav className="space-y-1 text-sm">
            {Object.entries(LEGAL_DOCS).map(([key, item]) => (
              <a
                key={key}
                href={`/${key}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/${key}`);
                }}
                className={`block px-3 py-2 rounded-lg transition-colors ${
                  key === pageKey
                    ? 'bg-[#2563EB]/12 text-[#2563EB] dark:text-[#93C5FD] font-semibold'
                    : 'text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-[#0F1D32]'
                }`}
              >
                {item.title}
              </a>
            ))}
          </nav>
        </aside>
        <article className="md:col-span-9 space-y-8 max-w-2xl">
          <header className="border-b border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] pb-6 space-y-2">
            <h1 className="font-display font-extrabold text-3xl text-[#0F172A] dark:text-[#F8FAFC]">{doc.title}</h1>
            <p className="text-[#334155] dark:text-[#CBD5E1]">{doc.subtitle}</p>
          </header>
          <div className="space-y-6">
            {doc.sections.map(([heading, body]) => (
              <section key={heading} className="space-y-2">
                <h2 className="font-display font-semibold text-lg text-[#0F172A] dark:text-[#F8FAFC]">{heading}</h2>
                <p className="text-sm sm:text-base text-[#334155] dark:text-[#CBD5E1] leading-relaxed">{body}</p>
              </section>
            ))}
          </div>
        </article>
      </div>
    );
  };

  const renderNotFound = (heading = 'Page not found', message = 'The page you requested could not be found. Try searching for a studio or head back to the workspace.') => (
    <section className="max-w-xl mx-auto px-4 sm:px-6 py-24 text-center space-y-5">
      <p className="font-mono text-xs uppercase tracking-widest text-[#2563EB] dark:text-[#60A5FA]">404</p>
      <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#0F172A] dark:text-[#F8FAFC]">{heading}</h1>
      <p className="text-sm sm:text-base text-[#334155] dark:text-[#CBD5E1]">{message}</p>
      <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center justify-center h-11 px-5 rounded-lg sq-btn-primary text-sm font-semibold"
        >
          Back to Solviqua
        </button>
        <button
          type="button"
          onClick={() => openSearch()}
          className="inline-flex items-center justify-center h-11 px-5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#0A1728] text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#2563EB] dark:hover:border-[#60A5FA] transition-colors"
        >
          Search Studios
        </button>
      </div>
    </section>
  );

  const renderMain = () => {
    const path = route.pathname.replace(/\/+$/, '') || '/';

    if (path === '/docs') {
      return (
        <DocsPortal
          studios={catalog.studios}
          categories={catalog.categories}
          liveCount={catalog.live_count}
          subToolCount={catalog.sub_tool_count}
          onNavigate={navigate}
        />
      );
    }

    if (path === '/categories') {
      return (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-10">
          <div className="max-w-2xl space-y-3">
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#0F172A] dark:text-[#F8FAFC]">
              Explore Studios
            </h1>
            <p className="text-base text-[#334155] dark:text-[#CBD5E1]">
              Browse every active studio organized cleanly by workflow—zero empty shelves, zero cluttered micro-pages.
            </p>
            {catalog.live_count > 0 && (
              <p className="font-mono text-xs text-[#64748B] dark:text-[#93C5FD] tabular-nums">
                {catalog.live_count === 1 ? '1 live studio' : `${catalog.live_count} live studios`} · {catalog.sub_tool_count} built-in tools
              </p>
            )}
          </div>

          {catalog.categories.length > 0 ? (
            <div className={`grid grid-cols-1 md:grid-cols-2 ${catalog.categories.length === 2 || catalog.categories.length === 4 ? '' : 'lg:grid-cols-3'} gap-6`}>
              {catalog.categories.map((cat) => (
                <a
                  key={cat.slug}
                  href={`/category/${cat.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/category/${cat.slug}`);
                  }}
                  className="block p-6 rounded-xl sq-surface sq-surface-interactive"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-display font-semibold text-lg text-[#0F172A] dark:text-[#F8FAFC]">
                      {cat.name}
                    </h2>
                    <span className="font-mono text-xs text-[#64748B] dark:text-[#93C5FD] tabular-nums">
                      {cat.studio_count === 1 ? '1 studio' : `${cat.studio_count} studios`}
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">{cat.description}</p>
                </a>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl sq-surface p-8 sm:p-10 max-w-2xl space-y-4">
              <p className="font-mono text-xs uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">Directory Ready</p>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-[#0F172A] dark:text-[#F8FAFC]">
                Ready for your first studios
              </h2>
              <p className="text-sm sm:text-base text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                Solviqua only displays active domains once studios are live so you never hit an empty folder. In the meantime, explore the Help &amp; Guides or try Smart Search.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <a
                  href="/docs"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/docs');
                  }}
                  className="inline-flex items-center justify-center h-10 px-4 rounded-lg sq-btn-primary text-sm font-medium"
                >
                  Open Help &amp; Guides
                </a>
                <button
                  type="button"
                  onClick={() => openSearch()}
                  className="inline-flex items-center justify-center h-10 px-4 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#F8FAFC] dark:bg-[#0F1D32] text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#2563EB] dark:hover:border-[#60A5FA] transition-colors"
                >
                  Try Smart Search
                </button>
              </div>
            </div>
          )}
        </section>
      );
    }

    if (path.startsWith('/category/')) {
      const slug = decodeURIComponent(path.slice('/category/'.length));
      const cat = catalog.categories.find((c) => c.slug === slug);
      if (!cat) {
        return renderNotFound('Domain not found', 'This domain does not have any live studios yet.');
      }

      const mode = route.hash === '#local' || route.hash === '#local-only' ? 'local' : route.hash === '#batch' ? 'batch' : 'all';
      const studiosInCat = catalog.studios.filter(
        (s) => s.primary_category === cat.slug || s.secondary_categories.includes(cat.slug),
      );
      const filtered = studiosInCat.filter((s) =>
        mode === 'local' ? s.local_only : mode === 'batch' ? s.supports_batch : true,
      );

      return (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2.5">
              <nav aria-label="Breadcrumb" className="text-xs text-[#64748B] dark:text-[#94A3B8] flex items-center gap-2">
                <a
                  href="/categories"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/categories');
                  }}
                  className="hover:text-[#0F172A] dark:hover:text-white"
                >
                  Explore
                </a>
                <span>/</span>
                <span className="text-[#0F172A] dark:text-[#F8FAFC]">{cat.name}</span>
              </nav>
              <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#0F172A] dark:text-[#F8FAFC]">
                {cat.name}
              </h1>
              <p className="text-base text-[#334155] dark:text-[#CBD5E1]">{cat.description}</p>
            </div>

            {/* Client-side hash-based filters */}
            <div className="flex items-center gap-2 text-sm" role="group" aria-label="Filter studios">
              {[
                ['#all', 'All', 'all'],
                ['#local', 'On Device Only', 'local'],
                ['#batch', 'Batch Support', 'batch'],
              ].map(([hash, label, key]) => (
                <a
                  key={key}
                  href={hash}
                  onClick={(e) => {
                    e.preventDefault();
                    window.location.hash = hash;
                    setRoute((r) => ({ ...r, hash }));
                  }}
                  className={`px-3.5 py-1.5 rounded-lg border text-sm transition-colors ${
                    mode === key
                      ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#93C5FD] font-semibold bg-[#2563EB]/10'
                      : 'border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#FFFFFF] dark:bg-[#0A1728] text-[#334155] dark:text-[#CBD5E1]'
                  }`}
                >
                  {label}
                </a>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((studio) => (
              <article
                key={studio.slug}
                className="p-6 rounded-xl sq-surface sq-surface-interactive flex flex-col justify-between gap-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-display font-semibold text-lg text-[#0F172A] dark:text-[#F8FAFC]">
                      <a
                        href={studio.url}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(studio.url);
                        }}
                        className="hover:text-[#2563EB] dark:hover:text-[#60A5FA]"
                      >
                        {studio.name}
                      </a>
                    </h2>
                    <span className="font-mono text-xs text-[#64748B] dark:text-[#93C5FD] tabular-nums shrink-0">
                      {studio.sub_tool_count} tabs
                    </span>
                  </div>
                  <p className="text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">{studio.tagline}</p>
                  {studio.sub_tools && studio.sub_tools.length > 0 && (
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] pt-1">
                      Includes: {studio.sub_tools.slice(0, 4).map((s) => s.title).join(' · ')}
                    </p>
                  )}
                </div>
                <div className="pt-4 border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
                  <span>{studio.local_only ? 'Private · On your device' : 'Cloud assisted'}</span>
                  <a
                    href={studio.url}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(studio.url);
                    }}
                    className="font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                  >
                    Open Studio →
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      );
    }

    if (path.startsWith('/tool/')) {
      const slug = decodeURIComponent(path.slice('/tool/'.length)).toLowerCase();
      const studio = catalog.studios.find((s) => s.slug === slug);
      if (!studio) {
        return renderNotFound('Studio not found', 'That studio is not live yet. Try searching for another workflow or explore Help & Guides.');
      }
      const params = new URLSearchParams(route.search);
      return (
        <StudioShell
          studio={studio}
          initialTab={params.get('tab') || undefined}
          isPinned={pinned.some((p) => p.slug === studio.slug)}
          onTogglePin={handleTogglePin}
          onNavigate={navigate}
        />
      );
    }

    if (path === '/privacy' || path === '/terms' || path === '/cookies' || path === '/dmca' || path === '/accessibility') {
      return renderLegal(path.slice(1));
    }

    if (path.startsWith('/legal/')) {
      const pageKey = path.slice('/legal/'.length).toLowerCase();
      if (!LEGAL_DOCS[pageKey]) return renderNotFound();
      return renderLegal(pageKey);
    }

    if (path === '/offline') {
      return (
        <section className="max-w-xl mx-auto px-4 sm:px-6 py-24 text-center space-y-5">
          <p className="font-mono text-xs uppercase tracking-widest text-[#2563EB] dark:text-[#60A5FA]">Offline Mode</p>
          <h1 className="font-display font-extrabold text-3xl text-[#0F172A] dark:text-[#F8FAFC]">You are currently offline</h1>
          <p className="text-sm sm:text-base text-[#334155] dark:text-[#CBD5E1]">
            Reconnect to browse new studios, or return to any on-device studio you have already opened on this computer or phone.
          </p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="h-11 px-5 rounded-lg sq-btn-primary text-sm font-semibold"
          >
            Try Again
          </button>
        </section>
      );
    }

    if (path !== '/') {
      return renderNotFound();
    }

    // Default: Flagship Apple / Stripe / Linear Landing Page
    return (
      <>
        {/* Editorial Hero */}
        <section className="sq-hero-backdrop border-b border-[#E2E8F0] dark:border-[rgba(148,163,184,0.12)]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-20 pb-16 sm:pt-24 sm:pb-20 text-center">
            <h1 className="font-display font-extrabold text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.08] tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
              Every studio you need, in one calm workspace
            </h1>
            <p className="mt-5 max-w-2xl mx-auto text-base sm:text-lg text-[#334155] dark:text-[#CBD5E1]">
              Open a single focused studio for documents, images, media, data, or everyday tasks—keep your files in memory across tabs and export cleanly with zero watermarks.
            </p>

            {/* Prominent Interactive Hero Search + Smart Assist Bar */}
            <div className="mt-10 max-w-2xl mx-auto space-y-4">
              <button
                type="button"
                onClick={() => openSearch()}
                className="w-full h-14 px-5 rounded-xl border border-[#CBD5E1] dark:border-[rgba(148,163,184,0.24)] bg-[#FFFFFF] dark:bg-[#0A1728] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-start flex items-center justify-between gap-4 shadow-sm transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0 flex-1 text-[#64748B] dark:text-[#94A3B8]">
                  <Search className="w-5 h-5 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                  <span className="truncate text-base">
                    Search studios, describe your goal, or paste a URL, JSON, or hex color…
                  </span>
                </span>
                <kbd className="hidden sm:inline-flex items-center px-2 py-1 text-xs font-mono rounded border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] text-[#64748B] dark:text-[#94A3B8] shrink-0">
                  ⌘K
                </kbd>
              </button>

              {/* Clickable Natural-Language Starter Prompts */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => openSearch(prompt)}
                    className="px-3.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#FFFFFF] dark:bg-[#0A1728] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-xs font-medium text-[#334155] dark:text-[#CBD5E1] hover:text-[#2563EB] dark:hover:text-[#93C5FD] transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Clean 4-Item Horizontal Trust & Value Strip */}
        <section aria-label="Core principles" className="border-b border-[#E2E8F0] dark:border-[rgba(148,163,184,0.12)] bg-[#FFFFFF] dark:bg-[#0A1728]/50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-4 text-center text-xs sm:text-sm font-medium text-[#334155] dark:text-[#CBD5E1]">
            <div>No Paywalls or Watermarks</div>
            <div>Private On-Device Processing</div>
            <div>Beginner-Ready, Detailed Controls</div>
            <div>Works Offline as an App</div>
          </div>
        </section>

        {/* Dynamic Studios & Categories Showcase */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          {catalog.categories.length > 0 ? (
            <>
              <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                <div>
                  <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0F172A] dark:text-[#F8FAFC]">
                    Active Studios &amp; Domains
                  </h2>
                  <p className="mt-1.5 text-sm text-[#334155] dark:text-[#94A3B8]">
                    {catalog.live_count === 1 ? '1 live studio' : `${catalog.live_count} live studios`} · {catalog.sub_tool_count} built-in tools ready right now.
                  </p>
                </div>
                <a
                  href="/categories"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/categories');
                  }}
                  className="text-sm font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                >
                  Explore all domains →
                </a>
              </div>
              <div className={`grid grid-cols-1 md:grid-cols-2 ${catalog.categories.length === 2 || catalog.categories.length === 4 ? '' : 'lg:grid-cols-3'} gap-5`}>
                {catalog.categories.map((cat) => (
                  <a
                    key={cat.slug}
                    href={`/category/${cat.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/category/${cat.slug}`);
                    }}
                    className="block p-6 rounded-xl sq-surface sq-surface-interactive"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display font-semibold text-lg text-[#0F172A] dark:text-[#F8FAFC]">
                        {cat.name}
                      </h3>
                      <span className="font-mono text-xs text-[#64748B] dark:text-[#93C5FD] tabular-nums">
                        {cat.studio_count === 1 ? '1 studio' : `${cat.studio_count} studios`}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">{cat.description}</p>
                  </a>
                ))}
              </div>
            </>
          ) : (
            <div className="rounded-2xl sq-surface p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-2xl space-y-3">
                <p className="font-mono text-xs uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
                  Workspace Foundation Ready
                </p>
                <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0F172A] dark:text-[#F8FAFC]">
                  Ready for your first studios
                </h2>
                <p className="text-sm sm:text-base text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                  The workspace, smart search, offline app support, and on-device privacy safeguards are live. As each flagship studio arrives, it will appear right here automatically—organized cleanly by workflow with zero empty folders.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <a
                  href="/docs"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/docs');
                  }}
                  className="inline-flex items-center justify-center h-11 px-5 rounded-lg sq-btn-primary text-sm font-semibold"
                >
                  Read Quick Start
                </a>
                <button
                  type="button"
                  onClick={() => openSearch()}
                  className="inline-flex items-center justify-center h-11 px-5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#F8FAFC] dark:bg-[#0F1D32] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] transition-colors"
                >
                  Try Smart Search
                </button>
              </div>
            </div>
          )}
        </section>

        {/* How Solviqua Works (3 Simple Steps) */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
          <div className="mb-8">
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0F172A] dark:text-[#F8FAFC]">
              How Solviqua works
            </h2>
            <p className="mt-1.5 text-sm text-[#334155] dark:text-[#94A3B8]">
              Designed for effortless everyday tasks and deep precision when you need it.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-xl sq-surface space-y-2.5">
              <div className="font-mono text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">01</div>
              <h3 className="font-display font-semibold text-lg text-[#0F172A] dark:text-[#F8FAFC]">
                Search or describe your goal
              </h3>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                Press <kbd className="font-mono text-xs px-1.5 py-0.5 rounded border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)]">⌘K</kbd>, type what you want to accomplish in plain English, or paste a link or snippet to jump straight to the right tab.
              </p>
            </div>

            <div className="p-6 rounded-xl sq-surface space-y-2.5">
              <div className="font-mono text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">02</div>
              <h3 className="font-display font-semibold text-lg text-[#0F172A] dark:text-[#F8FAFC]">
                Chain edits without re-uploading
              </h3>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                Drop your file once and move freely across tabs inside the same studio—combine, compress, inspect, or adjust settings while your file stays loaded.
              </p>
            </div>

            <div className="p-6 rounded-xl sq-surface space-y-2.5">
              <div className="font-mono text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">03</div>
              <h3 className="font-display font-semibold text-lg text-[#0F172A] dark:text-[#F8FAFC]">
                Export cleanly with zero watermarks
              </h3>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                Preview your output side by side, copy or download immediately, and rest easy knowing private on-device studios never upload your files.
              </p>
            </div>
          </div>
        </section>
      </>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#060C1A] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header
        currentPath={route.pathname}
        onNavigate={navigate}
        onOpenSearch={() => openSearch()}
        lang={lang}
        onChangeLang={handleChangeLang}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        pinned={pinned}
        recent={recent}
      />
      <main className="flex-1">{renderMain()}</main>
      <Footer
        liveCount={catalog.live_count}
        subToolCount={catalog.sub_tool_count}
        popularStudios={catalog.studios}
        onNavigate={navigate}
      />
      <SearchPalette
        open={searchOpen}
        initialQuery={searchPrefill}
        items={searchItems}
        liveCount={catalog.live_count}
        subToolCount={catalog.sub_tool_count}
        onClose={() => setSearchOpen(false)}
        onSelect={(url, title) => handleSearchSelect(url, title)}
      />
    </div>
  );
}
