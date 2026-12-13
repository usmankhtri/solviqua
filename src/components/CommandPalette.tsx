import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, FolderOpen, Pin, Search, Sparkles, X } from 'lucide-react';
import { ALL_TOOLS, CATEGORIES, type ToolSpec } from '../lib/catalog';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface CommandPaletteProps {
  open: boolean;
  initialQuery?: string;
  recentIds: string[];
  pinnedIds: string[];
  onClose: () => void;
  onNavigate: (path: string) => void;
  onTogglePin: (tool: ToolSpec) => void;
  onOpenAssist: (query: string) => void;
}

interface CompactSearchIndex {
  categories: Array<{ id: string; name: string; category: string; keywords: string[]; url: string }>;
  tools: Array<{ id: string; name: string; category: string; keywords: string[]; url: string }>;
}

let cachedRemoteIndex: CompactSearchIndex | null = null;
let indexFetchPromise: Promise<CompactSearchIndex | null> | null = null;

type PaletteEntry =
  | { kind: 'tool'; group: string; tool: ToolSpec }
  | { kind: 'category'; group: string; slug: string; name: string; tagline: string; index: number }
  | { kind: 'assist'; group: string; query: string };

function scoreTool(tool: ToolSpec, tokens: string[]): number {
  const nameLow = tool.name.toLowerCase();
  const hay = `${nameLow} ${tool.id.toLowerCase()} ${tool.category.toLowerCase()} ${tool.shortPitch.toLowerCase()} ${tool.keywords.join(' ').toLowerCase()}`;
  let score = 0;
  for (const tok of tokens) {
    if (!hay.includes(tok)) return 0;
    if (nameLow.startsWith(tok)) score += 8;
    else if (nameLow.includes(tok)) score += 5;
    else score += 2;
  }
  return score;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  initialQuery = '',
  recentIds,
  pinnedIds,
  onClose,
  onNavigate,
  onTogglePin,
  onOpenAssist,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState('all');
  const [activeIdx, setActiveIdx] = useState(0);
  const [remoteCount, setRemoteCount] = useState<number | null>(() => cachedRemoteIndex?.tools.length ?? null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const FILTER_CHIPS = [
    { key: 'all', label: 'All' },
    { key: 'pdf', label: 'Documents' },
    { key: 'seo', label: 'SEO & Web' },
    { key: 'design', label: 'Design' },
    { key: 'ai', label: 'AI & Media' },
    { key: 'dev', label: 'Code' },
  ];

  useFocusTrap(dialogRef, open, onClose);

  // Lazy-fetch compact /api/search-index.json on first open
  useEffect(() => {
    if (!open) return;
    setQuery(initialQuery);
    setActiveFilter('all');
    setActiveIdx(0);
    setTimeout(() => inputRef.current?.focus(), 10);

    if (!cachedRemoteIndex && !indexFetchPromise) {
      indexFetchPromise = fetch('/api/search-index.json', { credentials: 'same-origin' })
        .then((r) => (r.ok ? (r.json() as Promise<CompactSearchIndex>) : null))
        .then((data) => {
          if (data && Array.isArray(data.tools)) {
            cachedRemoteIndex = data;
            setRemoteCount(data.tools.length);
          }
          return data;
        })
        .catch(() => null);
    }
  }, [open, initialQuery]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteEntry[] = [];

    const matchesChip = (tool: ToolSpec) => {
      if (activeFilter === 'all') return true;
      const hay = `${tool.category} ${tool.name} ${tool.keywords.join(' ')}`.toLowerCase();
      if (activeFilter === 'pdf') return /\b(pdf|ocr|scan|office|spreadsheet|docx|csv)\b|pdf_document/.test(hay);
      if (activeFilter === 'seo') return /seo|technical_seo|web_intelligence|\b(audit|crawl|sitemap|schema|robots|serp)\b/.test(hay);
      if (activeFilter === 'design') return /design|ui_ux|\b(wcag|color|svg|css|typography|landing|wireframe)\b/.test(hay);
      if (activeFilter === 'ai') return /ai_|voice_audio|\b(prompt|synthesizer|reel|audio|video|research)\b/.test(hay);
      if (activeFilter === 'dev') return /developer_code|devops_cloud|cybersecurity|fullstack|\b(json|regex|api|sql|docker|git)\b/.test(hay);
      return true;
    };

    if (!q && activeFilter === 'all') {
      const seen = new Set<string>();
      for (const id of pinnedIds.slice(0, 4)) {
        const found = ALL_TOOLS.find((t) => t.id === id);
        if (found) {
          seen.add(found.id);
          list.push({ kind: 'tool', group: 'Pinned', tool: found });
        }
      }
      for (const id of recentIds.slice(0, 4)) {
        if (seen.has(id)) continue;
        const found = ALL_TOOLS.find((t) => t.id === id);
        if (found) {
          seen.add(found.id);
          list.push({ kind: 'tool', group: 'Recent', tool: found });
        }
      }
      for (const tool of ALL_TOOLS.slice(0, 12)) {
        if (seen.has(tool.id)) continue;
        seen.add(tool.id);
        list.push({ kind: 'tool', group: 'Featured Workspaces', tool });
        if (list.length >= 10) break;
      }
      list.push({ kind: 'assist', group: 'Solviqua Assist', query: '' });
      return list;
    }

    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

    if (tokens.length > 0 && activeFilter === 'all') {
      const matchedCats = CATEGORIES.filter((c) => {
        const hay = `${c.name} ${c.tagline} ${c.domainGroup} ${c.highlights.join(' ')}`.toLowerCase();
        return tokens.every((tok) => hay.includes(tok));
      }).slice(0, 3);

      for (const c of matchedCats) {
        list.push({
          kind: 'category',
          group: 'Categories',
          slug: c.slug,
          name: c.name,
          tagline: c.tagline,
          index: c.index,
        });
      }
    }

    const scoredTools: Array<{ score: number; tool: ToolSpec }> = [];
    for (const tool of ALL_TOOLS) {
      if (!matchesChip(tool)) continue;
      const s = tokens.length ? scoreTool(tool, tokens) : 1;
      if (s > 0) scoredTools.push({ score: s, tool });
    }
    scoredTools.sort((a, b) => b.score - a.score);

    for (const item of scoredTools.slice(0, 12)) {
      list.push({ kind: 'tool', group: 'Tools', tool: item.tool });
    }

    list.push({ kind: 'assist', group: 'Solviqua Assist', query: query.trim() });
    return list;
  }, [query, activeFilter, pinnedIds, recentIds]);

  useEffect(() => {
    setActiveIdx((idx) => Math.min(idx, Math.max(0, entries.length - 1)));
  }, [entries.length]);

  if (!open) return null;

  const activateEntry = (entry: PaletteEntry) => {
    onClose();
    if (entry.kind === 'tool') {
      onNavigate(`/tool/${entry.tool.id}`);
    } else if (entry.kind === 'category') {
      onNavigate(`/category/${entry.slug}`);
    } else {
      onOpenAssist(entry.query);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (entries.length ? (i + 1) % entries.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (entries.length ? (i - 1 + entries.length) % entries.length : 0));
    } else if (e.key === 'Enter' && entries[activeIdx]) {
      e.preventDefault();
      activateEntry(entries[activeIdx]);
    }
  };

  const matchCount = entries.filter((e) => e.kind !== 'assist').length;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-start justify-center pt-[10vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-2xl sq-glass-strong sq-specular-frame rounded-3xl overflow-hidden"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-900/12 dark:border-blue-300/18">
          <Search aria-hidden="true" className="w-4 h-4 text-[#1D4ED8] dark:text-[#93C5FD] shrink-0" />
          <label htmlFor="global-command-input" className="sr-only">
            Search 600 tools and 30 categories
          </label>
          <input
            ref={inputRef}
            id="global-command-input"
            type="text"
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            placeholder="Search 600 tools or categories…"
            className="flex-1 bg-transparent text-sm text-[#0B1326] dark:text-white placeholder:text-slate-600 dark:placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Command Palette"
            className="p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <X aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 border-b border-slate-900/8 dark:border-blue-300/12 flex flex-wrap items-center gap-1.5">
          {FILTER_CHIPS.map((chip) => {
            const on = activeFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setActiveFilter(chip.key);
                  setActiveIdx(0);
                }}
                className={`sq-pressable px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  on
                    ? 'sq-btn-primary'
                    : 'sq-well text-slate-700 dark:text-slate-300 hover:border-[#60A5FA]/60'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="max-h-[56vh] overflow-y-auto p-3 pb-4 space-y-1.5" role="listbox" aria-label="Search results">
          {entries.map((entry, idx) => {
            const active = idx === activeIdx;
            if (entry.kind === 'tool') {
              const isPinned = pinnedIds.includes(entry.tool.id);
              return (
                <div
                  key={`tool-${entry.group}-${entry.tool.id}`}
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setActiveIdx(idx)}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl transition-colors ${
                    active
                      ? 'bg-[#2563EB]/14 dark:bg-[#2563EB]/22 border border-[#1D4ED8]/50 dark:border-[#60A5FA]/50'
                      : 'border border-transparent hover:bg-slate-900/5 dark:hover:bg-white/5'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => activateEntry(entry)}
                    className="min-w-0 flex-1 text-start cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#0B1326] dark:text-white truncate">
                        {entry.tool.name}
                      </span>
                      <span className="text-[10px] font-mono text-slate-700 dark:text-slate-300 shrink-0">
                        {entry.group}
                      </span>
                    </div>
                    <div className="text-xs text-slate-700 dark:text-slate-300 truncate mt-0.5">
                      {entry.tool.shortPitch}
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-pressed={isPinned}
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePin(entry.tool);
                    }}
                    aria-label={isPinned ? `Unpin ${entry.tool.name}` : `Pin ${entry.tool.name}`}
                    className={`sq-pressable inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-medium border cursor-pointer shrink-0 ${
                      isPinned
                        ? 'border-[#1D4ED8] dark:border-[#60A5FA] bg-[#2563EB]/15 text-[#1D4ED8] dark:text-[#93C5FD]'
                        : 'border-slate-900/18 dark:border-blue-300/20 text-slate-700 dark:text-slate-300 hover:border-[#60A5FA]/60'
                    }`}
                  >
                    <Pin aria-hidden="true" className="w-3 h-3" />
                    <span>{isPinned ? 'Pinned' : 'Pin'}</span>
                  </button>
                </div>
              );
            }

            if (entry.kind === 'category') {
              return (
                <button
                  key={`cat-${entry.slug}`}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => activateEntry(entry)}
                  className={`w-full text-start flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2563EB]/14 dark:bg-[#2563EB]/22 border border-[#1D4ED8]/50 dark:border-[#60A5FA]/50'
                      : 'border border-transparent hover:bg-slate-900/5 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FolderOpen aria-hidden="true" className="w-4 h-4 text-[#1D4ED8] dark:text-[#93C5FD] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0B1326] dark:text-white truncate">
                        {entry.name}
                      </div>
                      <div className="text-xs text-slate-700 dark:text-slate-300 truncate">{entry.tagline}</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-slate-700 dark:text-slate-300 shrink-0">
                    Cat {String(entry.index).padStart(2, '0')}
                  </span>
                </button>
              );
            }

            return (
              <button
                key="assist-jump"
                type="button"
                role="option"
                aria-selected={active}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => activateEntry(entry)}
                className={`w-full text-start flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2563EB]/14 dark:bg-[#2563EB]/22 border border-[#1D4ED8]/50 dark:border-[#60A5FA]/50'
                    : 'border border-transparent hover:bg-slate-900/5 dark:hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Sparkles aria-hidden="true" className="w-4 h-4 text-[#1D4ED8] dark:text-[#93C5FD] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0B1326] dark:text-white truncate">
                      {entry.query ? `Ask Solviqua Assist about "${entry.query}"` : 'Open Solviqua Assist'}
                    </div>
                    <div className="text-xs text-slate-700 dark:text-slate-300 truncate">
                      Multilingual intent routing, error diagnostics &amp; multi-step workflows
                    </div>
                  </div>
                </div>
                <ArrowRight aria-hidden="true" className="w-4 h-4 text-[#1D4ED8] dark:text-[#93C5FD] shrink-0 rtl-flip" />
              </button>
            );
          })}
        </div>

        <div className="px-5 py-2.5 border-t border-slate-900/12 dark:border-blue-300/18 flex items-center justify-between text-[11px] font-mono text-slate-700 dark:text-slate-300">
          <span>
            {query.trim() || activeFilter !== 'all'
              ? `${matchCount} matches`
              : `${remoteCount ?? ALL_TOOLS.length} tools · ${CATEGORIES.length} categories`}
          </span>
          <span>↑↓ · ↵ · Esc</span>
        </div>
      </div>
    </div>
  );
};
