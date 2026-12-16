import React from 'react';
import type { StudioManifest } from '../lib/platformTypes';

interface FooterProps {
  liveCount: number;
  subToolCount: number;
  popularStudios: StudioManifest[];
  onNavigate: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({
  liveCount,
  subToolCount,
  popularStudios,
  onNavigate,
}) => {
  const go = (e: React.MouseEvent, target: string) => {
    e.preventDefault();
    onNavigate(target);
  };

  return (
    <footer className="border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] bg-[#FFFFFF] dark:bg-[#0A1728]/60 mt-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 text-sm">
        {/* Column 1: Brand + 1-sentence human mission + live dynamic count (omitted cleanly if 0) */}
        <div className="space-y-3">
          <a
            href="/"
            onClick={(e) => go(e, '/')}
            className="inline-flex items-center gap-2.5 font-display font-bold text-base text-[#0F172A] dark:text-[#F8FAFC]"
          >
            <img src="/logo.svg" alt="Solviqua" className="w-6 h-6" />
            <span>Solviqua</span>
          </a>
          <p className="text-[#334155] dark:text-[#94A3B8] leading-relaxed">
            Calm, private, all-in-one studios that keep your files together from first drop to final export.
          </p>
          {liveCount > 0 && (
            <p className="font-mono text-xs text-[#64748B] dark:text-[#93C5FD] tabular-nums pt-1">
              {liveCount === 1 ? '1 live studio' : `${liveCount} live studios`}
              {subToolCount > 0 ? ` · ${subToolCount} built-in tools` : ''}
            </p>
          )}
        </div>

        {/* Column 2: Popular Studios (dynamic, graceful user-facing fallbacks before Pass 1) */}
        <div className="space-y-3">
          <h2 className="font-display font-semibold text-sm text-[#0F172A] dark:text-[#F8FAFC]">Popular Studios</h2>
          <ul className="space-y-2.5 text-[#334155] dark:text-[#94A3B8]">
            {popularStudios.length > 0 ? (
              popularStudios.slice(0, 6).map((studio) => (
                <li key={studio.slug}>
                  <a
                    href={studio.url}
                    onClick={(e) => go(e, studio.url)}
                    className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors"
                  >
                    {studio.name}
                  </a>
                </li>
              ))
            ) : (
              <>
                <li>
                  <a href="/categories" onClick={(e) => go(e, '/categories')} className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                    Explore All Studios
                  </a>
                </li>
                <li>
                  <a href="/docs#quick-start" onClick={(e) => go(e, '/docs#quick-start')} className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                    How Studios Work
                  </a>
                </li>
                <li>
                  <a href="/docs#directory-faq" onClick={(e) => go(e, '/docs#directory-faq')} className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                    Studio Directory &amp; FAQ
                  </a>
                </li>
              </>
            )}
          </ul>
        </div>

        {/* Column 3: Help & Guides (100% end-user) */}
        <div className="space-y-3">
          <h2 className="font-display font-semibold text-sm text-[#0F172A] dark:text-[#F8FAFC]">Help &amp; Guides</h2>
          <ul className="space-y-2.5 text-[#334155] dark:text-[#94A3B8]">
            <li>
              <a href="/docs#quick-start" onClick={(e) => go(e, '/docs#quick-start')} className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                Quick Start Guide
              </a>
            </li>
            <li>
              <a href="/docs#smart-search" onClick={(e) => go(e, '/docs#smart-search')} className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                Search &amp; Smart Suggestions
              </a>
            </li>
            <li>
              <a href="/docs#privacy-safety" onClick={(e) => go(e, '/docs#privacy-safety')} className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                Privacy &amp; File Safety
              </a>
            </li>
            <li>
              <a href="/docs#guide-shortcuts" onClick={(e) => go(e, '/docs#guide-shortcuts')} className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                Corner Guide &amp; Shortcuts
              </a>
            </li>
            <li>
              <a href="/docs#install-offline" onClick={(e) => go(e, '/docs#install-offline')} className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                Offline Use &amp; Install
              </a>
            </li>
          </ul>
        </div>

        {/* Column 4: Legal & Trust (zero raw URLs, top-level legal routes) */}
        <div className="space-y-3">
          <h2 className="font-display font-semibold text-sm text-[#0F172A] dark:text-[#F8FAFC]">Legal &amp; Trust</h2>
          <ul className="space-y-2.5 text-[#334155] dark:text-[#94A3B8]">
            <li>
              <a href="/privacy" onClick={(e) => go(e, '/privacy')} className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                Privacy Policy
              </a>
            </li>
            <li>
              <a href="/terms" onClick={(e) => go(e, '/terms')} className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                Terms of Use
              </a>
            </li>
            <li>
              <a href="/cookies" onClick={(e) => go(e, '/cookies')} className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                Cookies &amp; Local Storage
              </a>
            </li>
            <li>
              <a href="/dmca" onClick={(e) => go(e, '/dmca')} className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                Copyright &amp; DMCA
              </a>
            </li>
            <li>
              <a href="/accessibility" onClick={(e) => go(e, '/accessibility')} className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                Accessibility
              </a>
            </li>
            <li>
              <a href="/sitemap.xml" className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors">
                Sitemap
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
};
