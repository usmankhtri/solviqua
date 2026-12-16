import assert from 'node:assert/strict';
import test from 'node:test';
import {
  UnifiedSearchController,
  detectPastedPayload,
  highlightSegments,
  type FrecencyStore,
} from './searchAssist';
import type { SearchIndexItem } from './platformTypes';

const SAMPLE_ITEMS: SearchIndexItem[] = [
  {
    id: 'studio:pdf_workbench',
    kind: 'studio',
    title: 'PDF Workbench',
    studio_name: 'PDF Workbench',
    studio_slug: 'pdf_workbench',
    summary: 'Combine, split, compress, and sign PDF files locally.',
    url: '/tool/pdf_workbench',
    category: 'Documents & Publishing',
    execution_tier: 'browser',
    local_only: true,
    intent_phrases: ['pdf', 'documents', 'pages'],
    aliases: ['دمج ملفات pdf', 'unir pdf'],
  },
  {
    id: 'action:pdf_workbench:compress',
    kind: 'action',
    title: 'Compress PDF',
    studio_name: 'PDF Workbench',
    studio_slug: 'pdf_workbench',
    tab_id: 'compress',
    summary: 'Shrink large PDF documents without losing sharp text.',
    url: '/tool/pdf_workbench?tab=compress',
    category: 'Documents & Publishing',
    execution_tier: 'browser',
    local_only: true,
    intent_phrases: ['reduce pdf size', 'shrink pdf under 2mb'],
    aliases: ['ضغط pdf', 'comprimir pdf'],
  },
  {
    id: 'action:dev_workbench:jwt',
    kind: 'action',
    title: 'JWT Inspector',
    studio_name: 'Dev Workbench',
    studio_slug: 'dev_workbench',
    tab_id: 'jwt',
    summary: 'Decode and verify JSON Web Token headers and claims locally.',
    url: '/tool/dev_workbench?tab=jwt',
    category: 'Software Dev, Frontend & API',
    execution_tier: 'browser',
    local_only: true,
    intent_phrases: ['decode jwt token', 'inspect json web token'],
    aliases: [],
  },
  {
    id: 'action:design_studio:palette',
    kind: 'action',
    title: 'Color Contrast & Palette',
    studio_name: 'Design Studio',
    studio_slug: 'design_studio',
    tab_id: 'palette',
    summary: 'Check WCAG contrast and generate hex color ramps.',
    url: '/tool/design_studio?tab=palette',
    category: 'Imaging & Visual Design',
    execution_tier: 'browser',
    local_only: true,
    intent_phrases: ['hex color contrast', 'color palette'],
    aliases: [],
  },
  {
    id: 'doc:privacy',
    kind: 'guide',
    title: 'How Local & Temporary Cloud Privacy Works',
    studio_name: 'Documentation',
    studio_slug: '',
    summary: 'Plain-English privacy guarantees for browser and temporary cloud processing.',
    url: '/docs#explanations',
    category: 'Documentation',
    intent_phrases: ['privacy', 'security', 'local processing'],
    aliases: [],
  },
];

test('Two-stage MiniSearch + scoped Fuse.js recovers typos and preserves group order', () => {
  const ctrl = new UnifiedSearchController(SAMPLE_ITEMS);
  const groups = ctrl.search('compres pdf');
  const keys = groups.map((g) => g.key);
  assert.ok(keys.includes('actions'), 'Should return Direct Actions for misspelled query');
  assert.equal(groups.find((g) => g.key === 'actions')?.items[0]?.url, '/tool/pdf_workbench?tab=compress');
});

test('Multilingual alias retrieval works across Arabic and Spanish', () => {
  const ctrl = new UnifiedSearchController(SAMPLE_ITEMS);
  const groups = ctrl.search('comprimir pdf');
  const actionUrls = groups.flatMap((g) => g.items.map((i) => i.url));
  assert.ok(actionUrls.includes('/tool/pdf_workbench?tab=compress'));
});

test('Inline Smart Assist activates on 3+ words, ? prefix, and file-size hints', () => {
  const ctrl = new UnifiedSearchController(SAMPLE_ITEMS);
  const groups = ctrl.search('shrink a 400mb pdf document for email');
  assert.equal(groups[0]?.key, 'smart', 'Smart Suggestion must appear first in stable group order');
  const smart = groups[0]?.items[0]?._smart;
  assert.ok(smart?.explanation.includes('400 MB'));
});

test('Paste detection recognizes JWT, JSON, DOI, Hex Color, and URL', () => {
  const jwt = detectPastedPayload('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc123signature', SAMPLE_ITEMS);
  assert.equal(jwt?.type, 'jwt');
  assert.ok(jwt?.suggestedUrl.includes('/tool/dev_workbench?tab=jwt&prefill='));

  const hex = detectPastedPayload('#2563EB', SAMPLE_ITEMS);
  assert.equal(hex?.type, 'hex_color');
  assert.equal(hex?.previewColor, '#2563EB');

  const json = detectPastedPayload('{"brand":"Solviqua","live":true}', SAMPLE_ITEMS);
  assert.equal(json?.type, 'json');

  const doi = detectPastedPayload('10.1038/nphys1170', SAMPLE_ITEMS);
  assert.equal(doi?.type, 'doi');

  const url = detectPastedPayload('https://example.org/report', SAMPLE_ITEMS);
  assert.equal(url?.type, 'url');
});

test('Frecency boosts frequently used items and highlightSegments preserves safe text', () => {
  const ctrl = new UnifiedSearchController(SAMPLE_ITEMS);
  const frecency: FrecencyStore = {
    'action:design_studio:palette': { count: 12, lastUsed: Date.now() },
  };
  const groups = ctrl.search('', frecency);
  const actions = groups.find((g) => g.key === 'actions')?.items || [];
  assert.equal(actions[0]?.id, 'action:design_studio:palette');

  const segs = highlightSegments('Compress PDF', 'pdf');
  assert.deepEqual(segs, [
    { text: 'Compress ', match: false },
    { text: 'PDF', match: true },
  ]);
});
