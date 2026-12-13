import React, { useEffect, useRef, useState } from 'react';
import { Clock, Download, Menu, Pin, Search, X } from 'lucide-react';
import { ALL_TOOLS, I18N, type LangCode } from '../lib/catalog';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useFocusTrap } from '../hooks/useFocusTrap';

export interface ProductHubNavLink {
  slug: string;
  label: string;
  href: string;
}

interface TopNavProps {
  currentPath: string;
  lang: LangCode;
  isDark: boolean;
  recentIds: string[];
  pinnedIds: string[];
  hubs?: ProductHubNavLink[];
  onNavigate: (path: string) => void;
  onOpenPalette: () => void;
  onOpenAssist: () => void;
  onChangeLang: (lang: LangCode) => void;
  onToggleTheme: () => void;
  onNotifyInstallFallback: () => void;
}

interface SystemStatusPayload {
  categories_total?: number;
  tools_live?: number;
  tools_planned?: number;
  workspace_ttl_minutes?: number;
}

export const TopNav: React.FC<TopNavProps> = ({
  currentPath,
  lang,
  isDark,
  recentIds,
  pinnedIds,
  hubs = [],
  onNavigate,
  onOpenPalette,
  onOpenAssist,
  onChangeLang,
  onToggleTheme,
  onNotifyInstallFallback,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);
  const [status, setStatus] = useState<SystemStatusPayload | null>(null);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);
  const menuPopRef = useRef<HTMLDivElement | null>(null);
  const recentDrawerRef = useRef<HTMLDivElement | null>(null);

  const { isInstallable, isInstalled, install } = usePWAInstall();
  const t = I18N[lang];

  useFocusTrap(menuPopRef, menuOpen, () => setMenuOpen(false));
  useFocusTrap(recentDrawerRef, recentOpen, () => setRecentOpen(false));

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuOpen && menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, [menuOpen]);

  const toggleMenu = () => {
    const next = !menuOpen;
    setMenuOpen(next);
    if (next && !status) {
      fetch('/api/system-status')
        .then((r) => r.json())
        .then((d: SystemStatusPayload) => setStatus(d))
        .catch(() => {});
    }
  };

  const handleLink = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setMenuOpen(false);
    setRecentOpen(false);
    onNavigate(path);
  };

  const pinnedTools = pinnedIds
    .map((id) => ALL_TOOLS.find((item) => item.id === id))
    .filter((item): item is (typeof ALL_TOOLS)[number] => Boolean(item));

  const recentTools = recentIds
    .map((id) => ALL_TOOLS.find((item) => item.id === id))
    .filter((item): item is (typeof ALL_TOOLS)[number] => Boolean(item));

  return (
    <>
      <header className="sticky top-0 z-40 sq-apple-nav">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* 1. Start: Brand Logo + Wordmark */}
          <a
            href="/"
            onClick={(e) => handleLink(e, '/')}
            className="flex items-center gap-2.5 font-display text-base font-bold tracking-tight text-[#0B1326] dark:text-white whitespace-nowrap shrink-0"
          >
            <img src="/logo.svg" alt="Solviqua" width={28} height={28} className="w-7 h-7 rounded-lg" />
            <span>Solviqua</span>
          </a>

          {/* 2. Center: Clean 2-Link Nav + Centered Search Pill */}
          <div className="flex items-center justify-center gap-5 flex-1 min-w-0">
            <nav
              className="hidden md:flex items-center gap-5 text-[13px] font-medium text-slate-600 dark:text-slate-300"
              aria-label="Primary navigation"
            >
              <a
                href="/categories"
                onClick={(e) => handleLink(e, '/categories')}
                aria-current={currentPath.startsWith('/categor') ? 'page' : undefined}
                className={`transition-colors whitespace-nowrap shrink-0 ${
                  currentPath.startsWith('/categor')
                    ? 'text-[#0B1326] dark:text-white font-semibold'
                    : 'hover:text-[#0B1326] dark:hover:text-white'
                }`}
              >
                {t.nav_categories}
              </a>
              {hubs.map((hub) => (
                <a
                  key={hub.slug}
                  href={hub.href}
                  onClick={(e) => handleLink(e, hub.href)}
                  aria-current={currentPath.startsWith(hub.href) ? 'page' : undefined}
                  className={`transition-colors whitespace-nowrap shrink-0 ${
                    currentPath.startsWith(hub.href)
                      ? 'text-[#0B1326] dark:text-white font-semibold'
                      : 'hover:text-[#0B1326] dark:hover:text-white'
                  }`}
                >
                  {hub.label}
                </a>
              ))}
              <a
                href="/docs-guide"
                onClick={(e) => handleLink(e, '/docs-guide')}
                aria-current={currentPath === '/docs-guide' ? 'page' : undefined}
                className={`transition-colors whitespace-nowrap shrink-0 ${
                  currentPath === '/docs-guide'
                    ? 'text-[#0B1326] dark:text-white font-semibold'
                    : 'hover:text-[#0B1326] dark:hover:text-white'
                }`}
              >
                {t.nav_docs}
              </a>
            </nav>

            <button
              type="button"
              onClick={onOpenPalette}
              aria-label="Search 600 tools (Command K)"
              className="sq-pressable flex items-center justify-between gap-3 w-full max-w-[260px] sm:max-w-[300px] h-9 px-3.5 sq-r-pill sq-well text-xs text-slate-600 dark:text-slate-300 hover:border-[#60A5FA]/60 cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Search aria-hidden="true" className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span className="sm:hidden truncate">Search…</span>
                <span className="hidden sm:inline truncate">Search 600 tools…</span>
              </span>
              <kbd className="hidden sm:inline-block font-mono text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                ⌘K
              </kbd>
            </button>
          </div>

          {/* 3 & 4. End: Compact Assist + Unified Menu / Settings Popover */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenAssist}
              className="sq-pressable h-9 px-3.5 sq-r-pill bg-[#2563EB]/10 dark:bg-[#2563EB]/20 border border-[#2563EB]/25 dark:border-[#93C5FD]/25 text-xs font-semibold text-[#1D4ED8] dark:text-[#93C5FD] hover:bg-[#2563EB]/16 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav_assist}
            </button>

            <div ref={menuWrapRef} className="relative">
              <button
                type="button"
                onClick={toggleMenu}
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                aria-controls="apple-menu-popover"
                aria-label="Open menu and settings"
                className="sq-pressable inline-flex items-center gap-1.5 h-9 px-3 sq-r-pill sq-well text-xs font-medium text-[#0B1326] dark:text-slate-100 hover:border-[#60A5FA]/60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Menu aria-hidden="true" className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Menu</span>
              </button>

              {menuOpen && (
                <div
                  id="apple-menu-popover"
                  ref={menuPopRef}
                  role="dialog"
                  aria-label="Workspace settings and navigation"
                  className="absolute end-0 mt-2.5 w-72 sq-popover sq-r-card p-4 z-50 space-y-4 text-xs"
                >
                  <div className="md:hidden space-y-1 pb-3 border-b border-slate-900/8 dark:border-slate-400/14">
                    <a
                      href="/categories"
                      onClick={(e) => handleLink(e, '/categories')}
                      className="block px-3 py-2 sq-r-pill font-medium text-[#0B1326] dark:text-white hover:bg-slate-900/5 dark:hover:bg-white/5"
                    >
                      {t.nav_categories}
                    </a>
                    {hubs.map((hub) => (
                      <a
                        key={hub.slug}
                        href={hub.href}
                        onClick={(e) => handleLink(e, hub.href)}
                        className="block px-3 py-2 sq-r-pill font-medium text-[#0B1326] dark:text-white hover:bg-slate-900/5 dark:hover:bg-white/5"
                      >
                        {hub.label}
                      </a>
                    ))}
                    <a
                      href="/docs-guide"
                      onClick={(e) => handleLink(e, '/docs-guide')}
                      className="block px-3 py-2 sq-r-pill font-medium text-[#0B1326] dark:text-white hover:bg-slate-900/5 dark:hover:bg-white/5"
                    >
                      {t.nav_docs}
                    </a>
                  </div>

                  {/* Theme & Language */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium text-slate-600 dark:text-slate-300">Appearance</span>
                      <button
                        type="button"
                        onClick={onToggleTheme}
                        aria-pressed={isDark}
                        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                        className="sq-pressable sq-well px-3 py-1.5 sq-r-pill font-semibold text-[#0B1326] dark:text-white hover:border-[#60A5FA]/60 cursor-pointer"
                      >
                        {isDark ? 'Dark' : 'Light'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <label htmlFor="topnav-lang-select" className="font-medium text-slate-600 dark:text-slate-300">
                        Language
                      </label>
                      <select
                        id="topnav-lang-select"
                        aria-label="Language"
                        value={lang}
                        onChange={(e) => onChangeLang(e.target.value as LangCode)}
                        className="sq-well px-2.5 py-1.5 sq-r-pill text-[#0B1326] dark:text-white font-medium cursor-pointer"
                      >
                        <option value="en">English (LTR)</option>
                        <option value="ar">العربية (RTL)</option>
                        <option value="ur">اردو (RTL)</option>
                        <option value="es">Español (LTR)</option>
                        <option value="fr">Français (LTR)</option>
                      </select>
                    </div>
                  </div>

                  {/* Recent & Install PWA */}
                  <div className="pt-3 border-t border-slate-900/8 dark:border-slate-400/14 space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setRecentOpen(true);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 sq-r-pill text-start font-medium text-[#0B1326] dark:text-white hover:bg-slate-900/5 dark:hover:bg-white/5 cursor-pointer"
                    >
                      <span>Recent &amp; Pinned</span>
                      <span aria-hidden="true" className="text-slate-400 rtl-flip">&rarr;</span>
                    </button>

                    {!isInstalled && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          if (isInstallable) void install();
                          else onNotifyInstallFallback();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 sq-r-pill text-start font-semibold text-[#1D4ED8] dark:text-[#93C5FD] hover:bg-[#2563EB]/10 cursor-pointer"
                      >
                        <span>Install App (PWA)</span>
                        <Download aria-hidden="true" className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Local Engines Status */}
                  <div className="pt-3 border-t border-slate-900/8 dark:border-slate-400/14 space-y-2">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Local Engine Status</div>
                    <dl className="space-y-1.5 font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300">
                      <div className="flex justify-between">
                        <dt>Tools Ready</dt>
                        <dd className="font-semibold text-[#0B1326] dark:text-white">
                          {status?.tools_live ?? 600} / {status?.tools_planned ?? 600}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Categories</dt>
                        <dd className="font-semibold text-[#0B1326] dark:text-white">{status?.categories_total ?? 30}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Auto-Cleanup</dt>
                        <dd className="font-semibold text-[#0B1326] dark:text-white">
                          {status?.workspace_ttl_minutes ?? 60} min
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Recent & Pinned Quick Access Sheet */}
      {recentOpen && (
        <div
          id="recent-drawer"
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="recent-drawer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRecentOpen(false);
          }}
        >
          <div
            ref={recentDrawerRef}
            className="w-full max-w-sm h-full sq-popover border-s border-slate-900/10 dark:border-slate-400/15 flex flex-col p-6"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-900/8 dark:border-slate-400/14">
              <h2 id="recent-drawer-title" className="font-display text-lg font-bold text-[#0B1326] dark:text-white">
                Quick Access
              </h2>
              <button
                type="button"
                onClick={() => setRecentOpen(false)}
                aria-label="Close Quick Access"
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-[#0B1326] dark:hover:text-white cursor-pointer"
              >
                <X aria-hidden="true" className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-5 space-y-6">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
                  <Pin aria-hidden="true" className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#93C5FD]" />
                  <span>Pinned</span>
                </div>
                {pinnedTools.length > 0 ? (
                  <div className="space-y-2">
                    {pinnedTools.map((tool) => (
                      <a
                        key={tool.id}
                        href={`/tool/${tool.id}`}
                        onClick={(e) => handleLink(e, `/tool/${tool.id}`)}
                        className="block sq-well sq-r-card px-3.5 py-2.5 hover:border-[#60A5FA]/60 transition-colors"
                      >
                        <div className="text-xs font-semibold text-[#0B1326] dark:text-white">{tool.name}</div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                          {tool.shortPitch}
                        </div>
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">No pinned tools yet.</p>
                )}
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
                  <Clock aria-hidden="true" className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#93C5FD]" />
                  <span>Recent</span>
                </div>
                {recentTools.length > 0 ? (
                  <div className="space-y-2">
                    {recentTools.map((tool) => (
                      <a
                        key={tool.id}
                        href={`/tool/${tool.id}`}
                        onClick={(e) => handleLink(e, `/tool/${tool.id}`)}
                        className="block sq-well sq-r-card px-3.5 py-2.5 hover:border-[#60A5FA]/60 transition-colors"
                      >
                        <div className="text-xs font-semibold text-[#0B1326] dark:text-white">{tool.name}</div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                          {tool.shortPitch}
                        </div>
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">No recent tools yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
