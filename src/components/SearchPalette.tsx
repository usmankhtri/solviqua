import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Sparkles, ArrowRight } from 'lucide-react';
import type { SearchIndexItem } from '../lib/platformTypes';
import {
  UnifiedSearchController,
  highlightSegments,
  recordFrecency,
  type SmartSuggestion,
} from '../lib/searchAssist';

interface SearchPaletteProps {
  open: boolean;
  initialQuery?: string;
  items: SearchIndexItem[];
  liveCount: number;
  subToolCount: number;
  onClose: () => void;
  onSelect: (url: string, title: string, id: string) => void;
}

const Highlighted: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const segments = highlightSegments(text, query);
  return (
    <>
      {segments.map((seg, i) =>
        seg.match ? (
          <mark
            key={i}
            className="bg-[#2563EB]/20 text-[#2563EB] dark:text-[#93C5FD] font-semibold rounded-[3px] px-[2px]"
          >
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={i}>{seg.text}</React.Fragment>
        ),
      )}
    </>
  );
};

export const SearchPalette: React.FC<SearchPaletteProps> = ({
  open,
  initialQuery = '',
  items,
  liveCount,
  subToolCount,
  onClose,
  onSelect,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const controller = useMemo(() => new UnifiedSearchController(items), [items]);
  const groups = useMemo(() => controller.search(query), [controller, query]);

  const flatItems = useMemo(() => {
    const list: Array<SearchIndexItem & { _smart?: SmartSuggestion }> = [];
    for (const group of groups) {
      for (const item of group.items) list.push(item);
    }
    return list;
  }, [groups]);

  useEffect(() => {
    if (open) {
      setQuery(initialQuery);
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open, initialQuery]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const activeItem = flatItems[activeIndex];
  const activeId = activeItem ? `palette-opt-${activeIndex}` : undefined;

  const choose = (item: SearchIndexItem & { _smart?: SmartSuggestion }) => {
    recordFrecency(item.id);
    onSelect(item.url, item.title, item.id);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatItems.length > 0) setActiveIndex((i) => (i + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatItems.length > 0) setActiveIndex((i) => (i - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === 'Enter' && activeItem) {
      e.preventDefault();
      choose(activeItem);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  let runningIndex = 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search studios and Smart Assist"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-start justify-center pt-[8vh] px-4 bg-[#060C1A]/65 backdrop-blur-sm"
    >
      <div className="w-full max-w-4xl rounded-2xl border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] bg-[#FFFFFF] dark:bg-[#0A1728] shadow-2xl overflow-hidden flex flex-col max-h-[78vh]">
        {/* Input Row */}
        <div className="flex items-center gap-3 px-4 h-14 border-b border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)]">
          <Search className="w-5 h-5 shrink-0 text-[#64748B] dark:text-[#60A5FA]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-listbox"
            aria-activedescendant={activeId}
            autoComplete="off"
            spellCheck={false}
            placeholder="Search studios, describe a goal, or paste a URL, JSON, JWT, DOI, or hex color…"
            className="flex-1 bg-transparent text-base text-[#0F172A] dark:text-[#F8FAFC] placeholder-[#64748B] dark:placeholder-[#94A3B8] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-mono px-2 py-1 rounded border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white transition-colors"
          >
            ESC
          </button>
        </div>

        {/* Split Results + Desktop Preview Pane (> 900px) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          <div id="palette-listbox" role="listbox" className="lg:col-span-7 overflow-y-auto p-2.5 space-y-3 max-h-[56vh]">
            {groups.map((group) => (
              <div key={group.key} className="space-y-1">
                <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#93C5FD] flex items-center gap-1.5">
                  {group.key === 'smart' && <Sparkles className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />}
                  <span>{group.label}</span>
                </div>

                {group.items.map((item) => {
                  const idx = runningIndex++;
                  const selected = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      id={`palette-opt-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => choose(item)}
                      className={`w-full text-start px-3 py-2.5 rounded-lg transition-colors ${
                        selected
                          ? 'bg-[#2563EB]/14 text-[#0F172A] dark:text-[#F8FAFC]'
                          : 'hover:bg-[#F1F5F9] dark:hover:bg-[#0F1D32] text-[#0F172A] dark:text-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-sm font-medium">
                        <span className="truncate">
                          <Highlighted text={item.title} query={query} />
                        </span>
                        <span className="text-xs text-[#64748B] dark:text-[#94A3B8] shrink-0">
                          {item.studio_name || item.category}
                        </span>
                      </div>
                      <div className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
                        <Highlighted text={item.summary} query={query} />
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}

            {flatItems.length === 0 && (
              <div className="p-6 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
                No matches yet. Describe what you need in 3+ words or prefix with <code className="font-mono">?</code> for Smart Suggestions.
              </div>
            )}
          </div>

          <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between border-s border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] bg-[#F8FAFC] dark:bg-[#0F1D32]/65 p-5 text-sm">
            {activeItem ? (
              <div className="space-y-4">
                <div className="text-xs font-medium uppercase tracking-wider text-[#64748B] dark:text-[#93C5FD]">
                  {activeItem._smart ? activeItem._smart.badge : activeItem.category}
                </div>
                <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]">
                  {activeItem.title}
                </h3>
                <p className="text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                  {activeItem.summary}
                </p>

                {activeItem._smart?.detectedPayload?.previewColor && (
                  <div className="flex items-center gap-3 p-3 rounded-lg border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.18)] bg-[#FFFFFF] dark:bg-[#0A1728]">
                    <span
                      className="w-8 h-8 rounded-md border border-[#CBD5E1] dark:border-[rgba(148,163,184,0.24)] shrink-0"
                      style={{ backgroundColor: activeItem._smart.detectedPayload.previewColor }}
                    />
                    <span className="font-mono text-xs text-[#0F172A] dark:text-[#F8FAFC]">
                      {activeItem._smart.detectedPayload.previewColor.toUpperCase()}
                    </span>
                  </div>
                )}

                {activeItem._smart?.steps && activeItem._smart.steps.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">Suggested Steps</div>
                    {activeItem._smart.steps.map((step, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          onSelect(step.url, step.label, activeItem.id);
                          onClose();
                        }}
                        className="w-full text-start text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline flex items-center gap-1.5 py-1"
                      >
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        <span>{step.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {activeItem.execution_tier && (
                  <div className="pt-3 border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {activeItem.local_only
                      ? 'Private · On your device — files never leave your browser.'
                      : 'Cloud assisted — encrypted in transit and deleted right after export.'}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-xs font-medium uppercase tracking-wider text-[#64748B] dark:text-[#93C5FD]">
                  Search &amp; Smart Suggestions
                </div>
                <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">
                  Search studios or nested tabs, describe a multi-step goal, or paste raw JSON, a JWT, DOI, URL, or hex color.
                </p>
              </div>
            )}

            {liveCount > 0 && (
              <div className="text-xs font-mono text-[#64748B] dark:text-[#93C5FD] tabular-nums pt-4 border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)]">
                {liveCount === 1 ? '1 live studio' : `${liveCount} live studios`} · {subToolCount} tabs
              </div>
            )}
          </aside>
        </div>

        {/* Slim Keyboard-Hint Footer */}
        <div className="px-4 py-2.5 border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] bg-[#F8FAFC] dark:bg-[#0F1D32]/80 flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
          <div className="flex items-center gap-4">
            <span>
              <kbd className="font-mono px-1 py-0.5 rounded border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)]">↑↓</kbd> Navigate
            </span>
            <span>
              <kbd className="font-mono px-1 py-0.5 rounded border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)]">↵</kbd> Open
            </span>
            <span>
              <kbd className="font-mono px-1 py-0.5 rounded border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)]">?</kbd> Smart Suggestions
            </span>
          </div>
          <span className="hidden sm:inline">Paste URL, JSON, JWT, DOI, or #hex</span>
        </div>
      </div>
    </div>
  );
};
