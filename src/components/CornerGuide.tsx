import React, { useEffect, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import type { StudioGuidePage } from '../lib/platformTypes';

interface CornerGuideProps {
  studioName: string;
  pages: StudioGuidePage[];
  onLoadSample: () => void;
}

const GUIDE_SEEN_KEY = 'solviqua_guide_seen';

export const CornerGuide: React.FC<CornerGuideProps> = ({ studioName, pages, onLoadSample }) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState(0);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(GUIDE_SEEN_KEY)) {
        setPulse(true);
      }
    } catch {
      // Ignore
    }
  }, []);

  const toggleOpen = (next?: boolean) => {
    setOpen((prev) => {
      const value = typeof next === 'boolean' ? next : !prev;
      if (value) {
        setPulse(false);
        try {
          localStorage.setItem(GUIDE_SEEN_KEY, '1');
        } catch {
          // Ignore
        }
      }
      return value;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
      if (!typing && e.key === '?') {
        e.preventDefault();
        toggleOpen();
      } else if (e.key === 'Escape' && open) {
        toggleOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const safePages: StudioGuidePage[] =
    pages.length >= 3
      ? pages.slice(0, 3)
      : [
          { title: 'Overview', summary: `${studioName} keeps related tasks inside one calm workspace.`, bullets: ['Switch tabs without re-uploading files.'] },
          { title: 'Steps & Presets', summary: 'Drop files or click Load Sample, pick a preset, and run.', bullets: ['Expand quality options only when you need custom controls.'] },
          { title: 'How It Works & Privacy', summary: 'Designed for on-device privacy with zero accounts or watermarks.', bullets: ['Your files stay under your control.'] },
        ];

  const active = safePages[tab] || safePages[0];

  return (
    <div className="fixed bottom-5 end-5 z-40">
      <button
        type="button"
        onClick={() => toggleOpen()}
        aria-expanded={open}
        className={`h-10 px-4 rounded-full border border-[#CBD5E1] dark:border-[rgba(148,163,184,0.24)] bg-[#FFFFFF] dark:bg-[#0A1728] text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] shadow-lg hover:border-[#2563EB] dark:hover:border-[#60A5FA] inline-flex items-center gap-2 transition-colors ${
          pulse ? 'sq-guide-pulse' : ''
        }`}
      >
        <HelpCircle className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
        <span>Guide</span>
      </button>

      {open && (
        <section
          aria-label={`${studioName} Guide`}
          className="fixed inset-x-0 bottom-0 sm:inset-auto sm:bottom-16 sm:end-5 sm:w-96 rounded-t-2xl sm:rounded-xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.2)] bg-[#FFFFFF] dark:bg-[#0A1728] shadow-2xl overflow-hidden"
        >
          <div className="px-4 py-3.5 border-b border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] flex items-center justify-between">
            <span className="font-display font-semibold text-sm text-[#0F172A] dark:text-[#F8FAFC]">
              {studioName} Guide
            </span>
            <button
              type="button"
              onClick={() => toggleOpen(false)}
              aria-label="Close guide"
              className="p-1 text-[#64748B] hover:text-[#0F172A] dark:hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div role="tablist" className="grid grid-cols-3 border-b border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] text-xs font-medium">
            {['1. Overview', '2. Steps', '3. Privacy'].map((label, idx) => (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={tab === idx}
                onClick={() => setTab(idx)}
                className={`py-2.5 border-b-2 transition-colors ${
                  tab === idx
                    ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#93C5FD]'
                    : 'border-transparent text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-4 text-sm space-y-3 max-h-80 overflow-y-auto">
            <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]">{active.title}</h3>
            <p className="text-[#334155] dark:text-[#CBD5E1]">{active.summary}</p>
            {active.bullets && active.bullets.length > 0 && (
              <ul className="list-disc ps-5 space-y-1 text-xs text-[#334155] dark:text-[#CBD5E1]">
                {active.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
            {tab === 1 && (
              <button
                type="button"
                onClick={() => {
                  onLoadSample();
                  toggleOpen(false);
                }}
                className="mt-2 h-8 px-3.5 rounded-lg sq-btn-primary text-xs font-medium"
              >
                Load Sample Now
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
