import MiniSearch from 'minisearch';
import Fuse from 'fuse.js';
import type { SearchIndexItem } from './platformTypes';

export interface PastedPayloadMatch {
  type: 'jwt' | 'json' | 'doi' | 'hex_color' | 'url';
  label: string;
  detail: string;
  previewColor?: string;
  suggestedUrl: string;
  suggestedActionLabel: string;
  matchedItem?: SearchIndexItem;
}

export interface SmartSuggestion {
  id: string;
  headline: string;
  explanation: string;
  url: string;
  badge: string;
  steps: Array<{ label: string; url: string }>;
  detectedPayload?: PastedPayloadMatch;
}

export interface SearchGroup {
  key: 'smart' | 'actions' | 'studios' | 'guides';
  label: 'Smart Suggestion' | 'Direct Actions' | 'Studios' | 'Guides';
  items: Array<SearchIndexItem & { _smart?: SmartSuggestion }>;
}

export interface FrecencyEntry {
  count: number;
  lastUsed: number;
}

export type FrecencyStore = Record<string, FrecencyEntry>;

const FRECENCY_KEY = 'solviqua_frecency_v1';

export function readFrecency(): FrecencyStore {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(FRECENCY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordFrecency(id: string): void {
  try {
    if (typeof localStorage === 'undefined' || !id) return;
    const store = readFrecency();
    const prev = store[id] || { count: 0, lastUsed: 0 };
    store[id] = { count: prev.count + 1, lastUsed: Date.now() };
    localStorage.setItem(FRECENCY_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage errors in restricted modes
  }
}

export function frecencyBoost(id: string, store: FrecencyStore, now = Date.now()): number {
  const entry = store[id];
  if (!entry) return 0;
  const ageHours = Math.max(0, (now - entry.lastUsed) / (1000 * 60 * 60));
  const recencyDecay = 1 / (1 + ageHours / 48);
  return Math.min(2.5, Math.log1p(entry.count) * 0.75 * recencyDecay);
}

/**
 * Detect raw pasted data (JWT, JSON, DOI, Hex Color, or URL) and pair it
 * with the best matching live studio (or documentation fallback when 0 studios exist).
 */
export function detectPastedPayload(
  rawInput: string,
  items: SearchIndexItem[],
): PastedPayloadMatch | null {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length < 4) return null;

  const findBestStudio = (keywords: string[]): SearchIndexItem | undefined => {
    const scored = items
      .filter((it) => it.kind === 'action' || it.kind === 'studio')
      .map((it) => {
        const hay = `${it.title} ${it.studio_name} ${it.summary} ${it.intent_phrases.join(' ')}`.toLowerCase();
        const hits = keywords.reduce((acc, kw) => (hay.includes(kw) ? acc + 1 : acc), 0);
        return { it, hits };
      })
      .filter((x) => x.hits > 0)
      .sort((a, b) => b.hits - a.hits);
    return scored[0]?.it;
  };

  // 1. JWT detection (eyJ...header.payload.sig)
  if (/^eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*$/.test(trimmed)) {
    const match = findBestStudio(['jwt', 'token', 'decode', 'json', 'security']);
    const prefill = encodeURIComponent(trimmed.slice(0, 1200));
    return {
      type: 'jwt',
      label: 'JWT Token Detected',
      detail: 'Inspect header, payload claims, and expiration privately on your device without uploading tokens.',
      suggestedUrl: match ? `${match.url}${match.url.includes('?') ? '&' : '?'}prefill=${prefill}` : '/docs#smart-search',
      suggestedActionLabel: match ? `Open ${match.title} pre-filled` : 'See Smart Search & Paste Guide',
      matchedItem: match,
    };
  }

  // 2. Hex color detection (#RGB, #RRGGBB, #RRGGBBAA)
  if (/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) {
    const match = findBestStudio(['color', 'palette', 'contrast', 'hex', 'image', 'design']);
    const prefill = encodeURIComponent(trimmed);
    return {
      type: 'hex_color',
      label: `Hex Color ${trimmed.toUpperCase()}`,
      detail: 'Inspect contrast ratios, accessible shades, and color formats directly in your browser.',
      previewColor: trimmed,
      suggestedUrl: match ? `${match.url}${match.url.includes('?') ? '&' : '?'}prefill=${prefill}` : '/docs#smart-search',
      suggestedActionLabel: match ? `Open ${match.title} with ${trimmed.toUpperCase()}` : 'See Color & Smart Paste Tips',
      matchedItem: match,
    };
  }

  // 3. Academic DOI detection (10.xxxx/...)
  if (/^(?:https?:\/\/(?:dx\.)?doi\.org\/)?10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+$/i.test(trimmed)) {
    const match = findBestStudio(['doi', 'citation', 'bibtex', 'academic', 'apa', 'reference']);
    const prefill = encodeURIComponent(trimmed);
    return {
      type: 'doi',
      label: 'Academic DOI Detected',
      detail: 'Format into BibTeX, APA, MLA, or Chicago citations inside one studio.',
      suggestedUrl: match ? `${match.url}${match.url.includes('?') ? '&' : '?'}prefill=${prefill}` : '/docs#smart-search',
      suggestedActionLabel: match ? `Cite in ${match.title}` : 'See Smart Search Guide',
      matchedItem: match,
    };
  }

  // 4. Valid JSON object/array detection
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      const parsed = JSON.parse(trimmed);
      const summary = Array.isArray(parsed)
        ? `JSON array with ${parsed.length} item${parsed.length === 1 ? '' : 's'}.`
        : `JSON object with ${Object.keys(parsed).length} top-level key${Object.keys(parsed).length === 1 ? '' : 's'}.`;
      const match = findBestStudio(['json', 'format', 'validate', 'diff', 'csv', 'yaml']);
      const prefill = encodeURIComponent(trimmed.slice(0, 1200));
      return {
        type: 'json',
        label: 'JSON Data Detected',
        detail: `${summary} Format, validate, compare, or convert privately on your device.`,
        suggestedUrl: match ? `${match.url}${match.url.includes('?') ? '&' : '?'}prefill=${prefill}` : '/docs#smart-search',
        suggestedActionLabel: match ? `Open ${match.title} pre-filled` : 'See Smart Search & Paste Guide',
        matchedItem: match,
      };
    } catch {
      // Not valid JSON; continue
    }
  }

  // 5. Public HTTP/HTTPS URL detection
  if (/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmed)) {
    const match = findBestStudio(['url', 'seo', 'meta', 'extract', 'qr', 'link', 'http']);
    const prefill = encodeURIComponent(trimmed.slice(0, 1200));
    return {
      type: 'url',
      label: 'Web Link Detected',
      detail: 'Inspect link metadata, check page SEO, or create a clean QR code.',
      suggestedUrl: match ? `${match.url}${match.url.includes('?') ? '&' : '?'}prefill=${prefill}` : '/docs#smart-search',
      suggestedActionLabel: match ? `Inspect in ${match.title}` : 'See Smart Search & Link Tips',
      matchedItem: match,
    };
  }

  return null;
}

const SIZE_HINT_RE = /\b(\d+(?:\.\d+)?)\s*(kb|mb|gb)\b/i;
const ERROR_HINT_RE = /\b(error|failed|invalid|corrupt|cannot|won't|broken|too large|rejected|fix)\b/i;

/**
 * Inline Smart Assist: triggered by `?` prefix, 3+ word goal descriptions,
 * file-size hints (e.g. "400mb"), error descriptions, or raw pasted payloads.
 */
export function buildSmartSuggestion(
  rawQuery: string,
  items: SearchIndexItem[],
  rankedMatches: SearchIndexItem[],
): SmartSuggestion | null {
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;

  const pasted = detectPastedPayload(trimmed, items);
  if (pasted) {
    return {
      id: `smart:paste:${pasted.type}`,
      headline: pasted.suggestedActionLabel,
      explanation: pasted.detail,
      url: pasted.suggestedUrl,
      badge: pasted.label,
      steps: [{ label: pasted.suggestedActionLabel, url: pasted.suggestedUrl }],
      detectedPayload: pasted,
    };
  }

  const isQuestionPrefix = trimmed.startsWith('?');
  const cleaned = isQuestionPrefix ? trimmed.slice(1).trim() : trimmed;
  const words = cleaned.split(/\s+/).filter(Boolean);
  const sizeMatch = cleaned.match(SIZE_HINT_RE);
  const isErrorQuery = ERROR_HINT_RE.test(cleaned);

  if (!isQuestionPrefix && words.length < 3 && !sizeMatch && !isErrorQuery) {
    return null;
  }

  const actionMatches = rankedMatches.filter((m) => m.kind === 'action' || m.kind === 'studio');
  const topSteps = actionMatches.slice(0, 3).map((m) => ({
    label: m.kind === 'action' ? `${m.title} (${m.studio_name})` : m.title,
    url: m.url,
  }));

  let explanation = '';
  if (sizeMatch) {
    const amount = `${sizeMatch[1]} ${sizeMatch[2].toUpperCase()}`;
    explanation = `Large file noted (${amount}). On-device studios process files right in your browser memory without network upload limits.`;
  } else if (isErrorQuery) {
    explanation = 'Smart Suggestions matched troubleshooting steps and privacy tips for your issue.';
  } else {
    explanation = topSteps.length > 1
      ? 'Suggested multi-step workflow assembled from live studio tabs so your files stay loaded across steps.'
      : 'Recommended starting point based on your goal.';
  }

  if (topSteps.length > 0) {
    return {
      id: `smart:goal:${topSteps[0].url}`,
      headline: topSteps.length > 1 ? `Workflow: ${topSteps.map((s) => s.label).join(' → ')}` : `Recommended: ${topSteps[0].label}`,
      explanation,
      url: topSteps[0].url,
      badge: sizeMatch ? 'On-Device Large-File Tip' : isErrorQuery ? 'Troubleshooting Tip' : 'Smart Workflow',
      steps: topSteps,
    };
  }

  return {
    id: 'smart:guides-fallback',
    headline: 'Explore Quick Start & Smart Search Guides',
    explanation: `${explanation} Studios for "${cleaned}" will appear here automatically as they launch—meanwhile explore our user guides and tips.`,
    url: '/docs#quick-start',
    badge: 'Smart Suggestion',
    steps: [
      { label: 'Quick Start Guide', url: '/docs#quick-start' },
      { label: 'Privacy & File Safety', url: '/docs#privacy-safety' },
      { label: 'Live Studio Directory & FAQ', url: '/docs#directory-faq' },
    ],
  };
}

export class UnifiedSearchController {
  private items: SearchIndexItem[] = [];
  private byId = new Map<string, SearchIndexItem>();
  private mini: MiniSearch<SearchIndexItem>;
  private fuse: Fuse<SearchIndexItem>;

  constructor(items: SearchIndexItem[] = []) {
    this.mini = this.createMiniSearch();
    this.fuse = this.createFuse([]);
    this.setItems(items);
  }

  private createMiniSearch(): MiniSearch<SearchIndexItem> {
    return new MiniSearch<SearchIndexItem>({
      idField: 'id',
      fields: ['title', 'studio_name', 'intent_phrases_text', 'aliases_text', 'summary', 'category'],
      storeFields: ['id'],
      extractField: (doc, fieldName) => {
        if (fieldName === 'intent_phrases_text') return (doc.intent_phrases || []).join(' ');
        if (fieldName === 'aliases_text') return (doc.aliases || []).join(' ');
        const val = (doc as unknown as Record<string, unknown>)[fieldName];
        return typeof val === 'string' ? val : '';
      },
      searchOptions: {
        boost: {
          title: 4.0,
          studio_name: 3.0,
          intent_phrases_text: 2.5,
          aliases_text: 2.2,
          summary: 1.2,
          category: 1.0,
        },
        prefix: true,
        fuzzy: 0.18,
      },
    });
  }

  private createFuse(subset: SearchIndexItem[]): Fuse<SearchIndexItem> {
    return new Fuse(subset, {
      includeScore: true,
      threshold: 0.44,
      ignoreLocation: true,
      keys: [
        { name: 'title', weight: 0.4 },
        { name: 'studio_name', weight: 0.25 },
        { name: 'intent_phrases', weight: 0.2 },
        { name: 'aliases', weight: 0.1 },
        { name: 'summary', weight: 0.05 },
      ],
    });
  }

  public setItems(items: SearchIndexItem[]): void {
    this.items = [...items];
    this.byId.clear();
    for (const item of this.items) {
      this.byId.set(item.id, item);
    }
    this.mini = this.createMiniSearch();
    if (this.items.length > 0) {
      this.mini.addAll(this.items);
    }
    this.fuse = this.createFuse(this.items);
  }

  /**
   * Two-stage search (MiniSearch inverted index + scoped Fuse.js typo re-ranker)
   * with frecency boosting and inline Smart Assist in spatially stable groups.
   */
  public search(rawQuery: string, frecency: FrecencyStore = readFrecency()): SearchGroup[] {
    const trimmed = rawQuery.trim();
    const cleaned = trimmed.startsWith('?') ? trimmed.slice(1).trim() : trimmed;

    let ranked: SearchIndexItem[];

    if (!cleaned) {
      ranked = [...this.items].sort((a, b) => frecencyBoost(b.id, frecency) - frecencyBoost(a.id, frecency));
    } else {
      // Stage 1: Fast MiniSearch inverted-index retrieval
      const miniHits = this.mini.search(cleaned, { combineWith: 'OR' });
      const candidateIds = miniHits.slice(0, 20).map((h) => String(h.id));
      const scoreMap = new Map<string, number>();
      for (const h of miniHits.slice(0, 20)) {
        scoreMap.set(String(h.id), h.score);
      }

      // Stage 2: Scoped Fuse.js re-ranking on top 20 (or full catalog when MiniSearch is sparse)
      const shouldBroadenFuse = miniHits.length < 5;
      const fuseRunner = shouldBroadenFuse
        ? this.fuse
        : this.createFuse(candidateIds.map((id) => this.byId.get(id)!).filter(Boolean));
      const fuseHits = fuseRunner.search(cleaned).slice(0, 20);

      for (const fh of fuseHits) {
        const prev = scoreMap.get(fh.item.id) || 0;
        const fuseStrength = (1 - (fh.score ?? 1)) * 6.0;
        scoreMap.set(fh.item.id, prev + fuseStrength);
      }

      ranked = Array.from(scoreMap.entries())
        .map(([id, baseScore]) => ({
          item: this.byId.get(id)!,
          total: baseScore + frecencyBoost(id, frecency),
        }))
        .filter((x) => Boolean(x.item))
        .sort((a, b) => b.total - a.total)
        .map((x) => x.item);
    }

    const smart = buildSmartSuggestion(trimmed, this.items, ranked);
    const groups: SearchGroup[] = [];

    if (smart) {
      groups.push({
        key: 'smart',
        label: 'Smart Suggestion',
        items: [
          {
            id: smart.id,
            kind: 'guide',
            title: smart.headline,
            studio_name: smart.badge,
            studio_slug: '',
            summary: smart.explanation,
            url: smart.url,
            category: 'Smart Assist',
            intent_phrases: [],
            aliases: [],
            _smart: smart,
          },
        ],
      });
    }

    const actions = ranked.filter((it) => it.kind === 'action').slice(0, 8);
    if (actions.length > 0) {
      groups.push({ key: 'actions', label: 'Direct Actions', items: actions });
    }

    const studios = ranked.filter((it) => it.kind === 'studio').slice(0, 6);
    if (studios.length > 0) {
      groups.push({ key: 'studios', label: 'Studios', items: studios });
    }

    const guides = ranked.filter((it) => it.kind === 'guide').slice(0, 5);
    if (guides.length > 0) {
      groups.push({ key: 'guides', label: 'Guides', items: guides });
    }

    return groups;
  }
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

/**
 * Safe character-highlight tokenizer for search result titles & summaries
 * (renders via text nodes / JSX spans without raw HTML injection).
 */
export function highlightSegments(text: string, query: string): HighlightSegment[] {
  const cleaned = query.replace(/^\?+/, '').trim();
  if (!cleaned || !text) return [{ text, match: false }];

  const tokens = cleaned
    .split(/\s+/)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return [{ text, match: false }];

  const re = new RegExp(`(${tokens.join('|')})`, 'gi');
  const parts = text.split(re).filter((p) => p.length > 0);
  const lowerTokens = new Set(cleaned.toLowerCase().split(/\s+/).filter((t) => t.length >= 2));

  return parts.map((part) => ({
    text: part,
    match: lowerTokens.has(part.toLowerCase()),
  }));
}
