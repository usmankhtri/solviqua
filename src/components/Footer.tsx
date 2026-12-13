import React from 'react';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const nav = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <footer className="border-t border-slate-900/12 dark:border-blue-300/18 mt-20">
      <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-700 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="font-display font-bold text-sm text-[#0B1326] dark:text-white">Solviqua</span>
          <nav aria-label="Footer navigation and legal links" className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
            <a href="/categories" onClick={(e) => nav(e, '/categories')} className="hover:text-[#1D4ED8] dark:hover:text-[#93C5FD] transition-colors">
              Categories
            </a>
            <a href="/docs-guide" onClick={(e) => nav(e, '/docs-guide')} className="hover:text-[#1D4ED8] dark:hover:text-[#93C5FD] transition-colors">
              Docs
            </a>
            <a href="/legal/privacy" onClick={(e) => nav(e, '/legal/privacy')} className="hover:text-[#1D4ED8] dark:hover:text-[#93C5FD] transition-colors">
              Privacy
            </a>
            <a href="/legal/terms" onClick={(e) => nav(e, '/legal/terms')} className="hover:text-[#1D4ED8] dark:hover:text-[#93C5FD] transition-colors">
              Terms
            </a>
            <a href="/legal/cookies" onClick={(e) => nav(e, '/legal/cookies')} className="hover:text-[#1D4ED8] dark:hover:text-[#93C5FD] transition-colors">
              Cookies
            </a>
            <a href="/legal/dmca" onClick={(e) => nav(e, '/legal/dmca')} className="hover:text-[#1D4ED8] dark:hover:text-[#93C5FD] transition-colors">
              DMCA
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
};
