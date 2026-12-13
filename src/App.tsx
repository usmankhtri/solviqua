import { useCallback, useEffect, useState } from 'react';
import { ALL_TOOLS, type LangCode, type ToolSpec } from './lib/catalog';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { usePageSeo } from './hooks/usePageSeo';
import { TopNav } from './components/TopNav';
import { Footer } from './components/Footer';
import { AssistDrawer } from './components/AssistDrawer';
import { CommandPalette } from './components/CommandPalette';
import { ToastProvider, useToast } from './components/ToastProvider';
import { ToolWorkspace } from './components/ToolWorkspace';
import { CategoriesPage, CategoryDetailPage, DocsGuidePage, LandingPage, LegalPage } from './components/Pages';

const RECENT_STORAGE_KEY = 'solviqua_recent_ids';
const PINNED_STORAGE_KEY = 'solviqua_pinned_ids';

function getInitialDark(): boolean {
  if (typeof window === 'undefined') return true;
  const saved = localStorage.getItem('solviqua_theme');
  return saved ? saved === 'dark' : true;
}

function getInitialLang(): LangCode {
  if (typeof window === 'undefined') return 'en';
  const saved = localStorage.getItem('solviqua_lang');
  if (saved && ['en', 'ar', 'ur', 'es', 'fr'].includes(saved)) return saved as LangCode;
  return 'en';
}

function readStoredIds(key: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function SolviquaShell() {
  const { pushToast } = useToast();
  const [locationKey, setLocationKey] = useState(() =>
    typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/'
  );
  const [isDark, setIsDark] = useState<boolean>(getInitialDark);
  const [lang, setLang] = useState<LangCode>(getInitialLang);
  const [assistOpen, setAssistOpen] = useState(false);
  const [assistPrompt, setAssistPrompt] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [recentIds, setRecentIds] = useState<string[]>(() => readStoredIds(RECENT_STORAGE_KEY));
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => readStoredIds(PINNED_STORAGE_KEY));
  const [cookieAck, setCookieAck] = useState<boolean>(() =>
    typeof window !== 'undefined' ? Boolean(localStorage.getItem('solviqua_cookie_ack')) : true
  );
  const isOnline = useOnlineStatus();

  const [pathname, searchStr = ''] = locationKey.split('?');
  const searchParams = new URLSearchParams(searchStr);

  // Dynamic per-route Technical SEO (title, meta description, canonical, OG/Twitter, JSON-LD)
  usePageSeo(pathname);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('solviqua_theme', isDark ? 'dark' : 'light');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#060C1A' : '#F6F8FC');
  }, [isDark]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr';
    localStorage.setItem('solviqua_lang', lang);
  }, [lang]);

  // Support WebSite JSON-LD SearchAction (/?q={search_term_string})
  useEffect(() => {
    const q = new URLSearchParams(searchStr).get('q');
    if (q && q.trim()) {
      setPaletteQuery(q.trim());
      setPaletteOpen(true);
    }
  }, [searchStr]);

  // Global Ctrl+K / Cmd+K Command Palette & GPU Pointer Spotlight
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const onPop = () => setLocationKey(`${window.location.pathname}${window.location.search}`);
    window.addEventListener('popstate', onPop);

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteQuery('');
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const allowSpotlight =
      window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let activeMagnetic: HTMLElement | null = null;
    const onPointerMove = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const card = target?.closest?.('.spotlight-card') as HTMLElement | null;
      if (card) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      }

      const mag = target?.closest?.('.sq-magnetic') as HTMLElement | null;
      if (activeMagnetic && activeMagnetic !== mag) {
        activeMagnetic.style.setProperty('--mag-x', '0px');
        activeMagnetic.style.setProperty('--mag-y', '0px');
        activeMagnetic = null;
      }
      if (mag) {
        activeMagnetic = mag;
        const rect = mag.getBoundingClientRect();
        const dx = Math.max(-3, Math.min(3, ((e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2 || 1)) * 3));
        const dy = Math.max(-3, Math.min(3, ((e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2 || 1)) * 3));
        mag.style.setProperty('--mag-x', `${dx.toFixed(2)}px`);
        mag.style.setProperty('--mag-y', `${dy.toFixed(2)}px`);
      }
    };

    const progressEl = document.getElementById('sq-scroll-progress');
    let rafId = 0;
    const updateScrollBar = () => {
      rafId = 0;
      if (!progressEl) return;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      progressEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScrollBar);
    };
    updateScrollBar();
    window.addEventListener('scroll', onScroll, { passive: true });

    if (allowSpotlight) {
      document.addEventListener('pointermove', onPointerMove, { passive: true });
    }

    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (allowSpotlight) {
        document.removeEventListener('pointermove', onPointerMove);
      }
    };
  }, []);

  // Scroll-reveal stagger observer on route updates
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      return;
    }
    const items = Array.from(document.querySelectorAll<HTMLElement>('.reveal-item'));
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.remove('is-hidden-reveal');
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    items.forEach((el, idx) => {
      const rect = el.getBoundingClientRect();
      if (rect.top > window.innerHeight * 0.92) {
        el.classList.add('is-hidden-reveal');
        el.style.transitionDelay = `${Math.min(idx % 6, 5) * 45}ms`;
        io.observe(el);
      }
    });

    return () => io.disconnect();
  }, [locationKey]);

  const navigate = useCallback((nextPath: string) => {
    if (nextPath !== `${window.location.pathname}${window.location.search}`) {
      window.history.pushState({}, '', nextPath);
      setLocationKey(nextPath);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // Track recent tool visits
  useEffect(() => {
    if (!pathname.startsWith('/tool/')) return;
    const toolId = decodeURIComponent(pathname.slice('/tool/'.length));
    if (!ALL_TOOLS.some((t) => t.id === toolId)) return;
    setRecentIds((prev) => {
      const next = [toolId, ...prev.filter((id) => id !== toolId)].slice(0, 12);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }, [pathname]);

  const togglePin = useCallback(
    (tool: ToolSpec) => {
      setPinnedIds((prev) => {
        const exists = prev.includes(tool.id);
        const next = exists ? prev.filter((id) => id !== tool.id) : [tool.id, ...prev].slice(0, 20);
        try {
          localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore quota errors
        }
        pushToast(exists ? 'Removed from pinned' : 'Pinned to quick access', tool.name, exists ? 'info' : 'success');
        return next;
      });
    },
    [pushToast]
  );

  const openAssistWithPrompt = (prompt: string) => {
    setAssistPrompt(prompt);
    setAssistOpen(true);
  };

  const openPaletteWithQuery = (q = '') => {
    setPaletteQuery(q);
    setPaletteOpen(true);
  };

  let content = (
    <LandingPage
      lang={lang}
      onNavigate={navigate}
      onOpenAssist={() => {
        setAssistPrompt('');
        setAssistOpen(true);
      }}
      onOpenPalette={openPaletteWithQuery}
    />
  );

  if (pathname === '/categories') {
    content = <CategoriesPage onNavigate={navigate} />;
  } else if (pathname.startsWith('/category/')) {
    const slug = decodeURIComponent(pathname.slice('/category/'.length));
    content = <CategoryDetailPage slug={slug} onNavigate={navigate} />;
  } else if (pathname.startsWith('/tool/')) {
    const toolId = decodeURIComponent(pathname.slice('/tool/'.length));
    const tool = ALL_TOOLS.find((t) => t.id === toolId);
    content = tool ? (
      <ToolWorkspace
        tool={tool}
        handoffId={searchParams.get('handoff')}
        isPinned={pinnedIds.includes(tool.id)}
        onTogglePin={togglePin}
        onNavigate={navigate}
        onAskAssist={openAssistWithPrompt}
      />
    ) : (
      <section className="max-w-4xl mx-auto px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#0B1326] dark:text-white">Tool Not Found</h1>
        <button
          type="button"
          onClick={() => navigate('/categories')}
          className="mt-5 sq-pressable sq-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
        >
          All Categories
        </button>
      </section>
    );
  } else if (pathname === '/docs-guide') {
    content = <DocsGuidePage />;
  } else if (pathname.startsWith('/legal/')) {
    const slug = decodeURIComponent(pathname.slice('/legal/'.length));
    content = <LegalPage slug={slug} onNavigate={navigate} />;
  } else if (pathname === '/offline') {
    content = (
      <section className="sq-hero-atmosphere pt-16 pb-20">
        <div className="max-w-xl mx-auto px-6">
          <div className="sq-glass-strong rounded-3xl p-8 text-center space-y-4">
            <h1 className="font-display text-3xl font-extrabold text-[#0B1326] dark:text-white">
              You are offline
            </h1>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              The app shell is cached locally. Reconnect to run server tools.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="sq-pressable sq-btn-primary px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="sq-pressable sq-glass px-5 py-2.5 rounded-xl text-xs font-semibold text-[#0B1326] dark:text-white cursor-pointer"
              >
                Home
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FBFBFD] dark:bg-[#060C1A] text-[#0B1326] dark:text-slate-100">
      <a href="#main-content" className="sq-skip-link">
        Skip to main content
      </a>

      <TopNav
        currentPath={pathname}
        lang={lang}
        isDark={isDark}
        recentIds={recentIds}
        pinnedIds={pinnedIds}
        onNavigate={navigate}
        onOpenPalette={() => openPaletteWithQuery('')}
        onOpenAssist={() => {
          setAssistPrompt('');
          setAssistOpen(true);
        }}
        onChangeLang={setLang}
        onToggleTheme={() => setIsDark((d) => !d)}
        onNotifyInstallFallback={() =>
          pushToast('Install Solviqua PWA', 'Use your browser menu → Install App or Add to Home Screen.')
        }
      />

      {!isOnline && (
        <div role="status" aria-live="polite" className="bg-amber-700 text-white text-xs text-center py-1.5 px-4 font-medium">
          Offline Mode — Cached shell active. Live server tools require a connection.
        </div>
      )}

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {content}
      </main>

      {!cookieAck && (
        <aside aria-label="Cookie notice" className="sq-cookie-pill">
          <div className="sq-popover sq-r-card px-4 py-3 text-xs flex items-center justify-between gap-3">
            <p className="text-slate-700 dark:text-slate-200 leading-snug">
              Zero tracking. Local preferences only.
            </p>
            <div className="flex items-center gap-2.5 shrink-0">
              <a
                href="/legal/cookies"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/legal/cookies');
                }}
                className="text-slate-600 dark:text-slate-300 hover:underline whitespace-nowrap"
              >
                Policy
              </a>
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem('solviqua_cookie_ack', '1');
                  setCookieAck(true);
                }}
                className="sq-pressable sq-btn-primary px-3 py-1.5 sq-r-pill font-semibold whitespace-nowrap cursor-pointer"
              >
                OK
              </button>
            </div>
          </div>
        </aside>
      )}

      <Footer onNavigate={navigate} />

      <CommandPalette
        open={paletteOpen}
        initialQuery={paletteQuery}
        recentIds={recentIds}
        pinnedIds={pinnedIds}
        onClose={() => setPaletteOpen(false)}
        onNavigate={navigate}
        onTogglePin={togglePin}
        onOpenAssist={openAssistWithPrompt}
      />

      <AssistDrawer
        open={assistOpen}
        lang={lang}
        initialPrompt={assistPrompt}
        onClose={() => setAssistOpen(false)}
        onNavigate={navigate}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <SolviquaShell />
    </ToastProvider>
  );
}
