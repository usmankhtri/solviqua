import React, { useEffect, useRef, useState } from 'react';
import { Search, Settings, Sun, Moon, Download } from 'lucide-react';
import type { SupportedLang } from '../lib/platformTypes';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onOpenSearch: () => void;
  lang: SupportedLang;
  onChangeLang: (lang: SupportedLang) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  pinned: Array<{ slug: string; name: string }>;
  recent: Array<{ url: string; title: string }>;
}

const LABELS: Record<SupportedLang, { explore: string; docs: string; settings: string; search: string }> = {
  en: { explore: 'Explore', docs: 'Help & Guides', settings: 'Settings', search: 'Search studios or describe what you need…' },
  ar: { explore: 'استكشاف', docs: 'المساعدة والأدلة', settings: 'الإعدادات', search: 'ابحث عن استوديو أو صف ما تحتاج إليه…' },
  ur: { explore: 'تلاش کریں', docs: 'مدد اور رہنمائی', settings: 'ترتیبات', search: 'اسٹوڈیو تلاش کریں یا اپنی ضرورت لکھیں…' },
  es: { explore: 'Explorar', docs: 'Ayuda y Guías', settings: 'Ajustes', search: 'Busca estudios o describe lo que necesitas…' },
  fr: { explore: 'Explorer', docs: 'Aide & Guides', settings: 'Paramètres', search: 'Rechercher un studio ou décrire votre besoin…' },
};

export const Header: React.FC<HeaderProps> = ({
  currentPath,
  onNavigate,
  onOpenSearch,
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  pinned,
  recent,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { isInstallable, install } = usePWAInstall();
  const copy = LABELS[lang] || LABELS.en;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuOpen && menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menuOpen) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const handleNav = (e: React.MouseEvent, target: string) => {
    e.preventDefault();
    setMenuOpen(false);
    onNavigate(target);
  };

  return (
    <header className="sticky top-0 z-40 sq-glass-bar border-b border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-4">
        {/* Region 1 & 2: Brand mark + Explore & Help & Guides */}
        <div className="flex items-center gap-6 shrink-0">
          <a
            href="/"
            onClick={(e) => handleNav(e, '/')}
            className="flex items-center gap-2.5 text-[#0F172A] dark:text-[#F8FAFC] hover:opacity-90 transition-opacity"
          >
            <img src="/logo.svg" alt="Solviqua" className="w-7 h-7" />
            <span className="font-display font-bold text-[1.0625rem] tracking-tight">Solviqua</span>
          </a>
          <nav aria-label="Primary" className="hidden md:flex items-center gap-5 text-sm font-medium">
            <a
              href="/categories"
              onClick={(e) => handleNav(e, '/categories')}
              className={
                currentPath.startsWith('/categor')
                  ? 'text-[#2563EB] dark:text-[#60A5FA]'
                  : 'text-[#334155] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white transition-colors'
              }
            >
              {copy.explore}
            </a>
            <a
              href="/docs"
              onClick={(e) => handleNav(e, '/docs')}
              className={
                currentPath.startsWith('/docs')
                  ? 'text-[#2563EB] dark:text-[#60A5FA]'
                  : 'text-[#334155] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white transition-colors'
              }
            >
              {copy.docs}
            </a>
          </nav>
        </div>

        {/* Region 3: Centered Unified Search + Smart Assist Bar */}
        <div className="flex-1 min-w-0 max-w-xl">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-haspopup="dialog"
            className="w-full h-10 px-3 sm:px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#F8FAFC] dark:bg-[#0A1728] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-start flex items-center justify-between gap-2 sm:gap-3 text-sm text-[#64748B] dark:text-[#94A3B8] transition-colors"
          >
            <span className="flex items-center gap-2 min-w-0 flex-1">
              <Search className="w-4 h-4 shrink-0 text-[#64748B] dark:text-[#60A5FA]" aria-hidden="true" />
              <span className="truncate">{copy.search}</span>
            </span>
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[11px] font-mono border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] rounded shrink-0 text-[#64748B] dark:text-[#94A3B8]">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Region 4: End-Edge Settings Popover */}
        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={copy.settings}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="h-10 px-2.5 sm:px-3.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#FFFFFF] dark:bg-[#0A1728] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] flex items-center gap-2 transition-colors"
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">{copy.settings}</span>
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute end-0 mt-2 w-72 rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] bg-[#FFFFFF] dark:bg-[#0A1728] shadow-2xl p-4 space-y-4 z-50"
            >
              <div className="flex md:hidden items-center gap-4 pb-3 border-b border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] text-sm font-medium">
                <a href="/categories" onClick={(e) => handleNav(e, '/categories')} className="text-[#0F172A] dark:text-[#F8FAFC]">
                  {copy.explore}
                </a>
                <a href="/docs" onClick={(e) => handleNav(e, '/docs')} className="text-[#0F172A] dark:text-[#F8FAFC]">
                  {copy.docs}
                </a>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">Theme</span>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="h-8 px-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#F8FAFC] dark:bg-[#0F1D32] text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#2563EB] dark:hover:border-[#60A5FA] inline-flex items-center gap-1.5 transition-colors"
                >
                  {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="react-lang-select" className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                  Language
                </label>
                <select
                  id="react-lang-select"
                  value={lang}
                  onChange={(e) => onChangeLang(e.target.value as SupportedLang)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#F8FAFC] dark:bg-[#0F1D32] text-sm text-[#0F172A] dark:text-[#F8FAFC]"
                >
                  <option value="en">English</option>
                  <option value="ar">العربية (RTL)</option>
                  <option value="ur">اردو (RTL)</option>
                  <option value="es">Español</option>
                  <option value="fr">Français</option>
                </select>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] space-y-1.5">
                <div className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">Pinned Studios</div>
                {pinned.length === 0 ? (
                  <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">No pinned studios yet.</div>
                ) : (
                  pinned.slice(0, 5).map((p) => (
                    <a
                      key={p.slug}
                      href={`/tool/${p.slug}`}
                      onClick={(e) => handleNav(e, `/tool/${p.slug}`)}
                      className="block py-1 text-xs text-[#0F172A] dark:text-[#F8FAFC] hover:text-[#2563EB] dark:hover:text-[#60A5FA] truncate"
                    >
                      {p.name}
                    </a>
                  ))
                )}
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] space-y-1.5">
                <div className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">Recent Downloads</div>
                {recent.length === 0 ? (
                  <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">No recent items yet.</div>
                ) : (
                  recent.slice(0, 5).map((r) => (
                    <a
                      key={r.url}
                      href={r.url}
                      onClick={(e) => handleNav(e, r.url)}
                      className="block py-1 text-xs text-[#0F172A] dark:text-[#F8FAFC] hover:text-[#2563EB] dark:hover:text-[#60A5FA] truncate"
                    >
                      {r.title}
                    </a>
                  ))
                )}
              </div>

              {isInstallable && (
                <button
                  type="button"
                  onClick={() => install()}
                  className="w-full h-9 rounded-lg sq-btn-primary text-sm font-medium inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Install App</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
