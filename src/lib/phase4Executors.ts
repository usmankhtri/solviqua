import { ToolEngineError, escapeHtml, validatePublicUrl } from './engine';
import type { ArtifactSpec, Phase1ExecutionOutput, StageReporter } from './phase1Executors';
import { fetchPublicUrlSafe, type PublicFetchResult, type PublicFetcher } from './phase2Executors';

const STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'your', 'are', 'was', 'were', 'have',
  'has', 'had', 'not', 'but', 'what', 'when', 'where', 'which', 'who', 'will', 'can', 'into',
  'about', 'more', 'than', 'then', 'also', 'been', 'they', 'their', 'them', 'its', 'you', 'our',
]);

async function guardFetch(rawUrl: string, fetcher?: PublicFetcher): Promise<PublicFetchResult> {
  const safeUrl = validatePublicUrl(rawUrl);
  if (fetcher) {
    return fetcher(safeUrl);
  }
  return fetchPublicUrlSafe(safeUrl);
}

function getTextParamOrUpload(params: Record<string, unknown>, fieldName: string): string {
  if (typeof params.file_base64 === 'string' && params.file_base64.trim().length > 0) {
    try {
      const decoded = Buffer.from(params.file_base64, 'base64').toString('utf-8').trim();
      if (decoded) return decoded;
    } catch {
      // fall through to parameter value
    }
  }
  return String(params[fieldName] ?? '').trim();
}

function countSyllables(word: string): number {
  let w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = w.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function unescapeXml(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

// Abramowitz & Stegun 7.1.26 approximation for erf(x), max error 1.5e-7
function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) *
      Math.exp(-ax * ax);
  return sign * y;
}

function mdOut(
  filename: string,
  md: string,
  summary: string,
  metrics: Array<{ label: string; value: string }>,
  code?: string,
  codeLang = 'json',
  extra: ArtifactSpec[] = []
): Phase1ExecutionOutput {
  const artifacts: ArtifactSpec[] = [
    { filename, content: md, mimeType: 'text/markdown', previewKind: 'markdown', label: `Report (${filename})` },
    ...extra,
  ];
  const result: Record<string, unknown> = {
    summary,
    preview_kind: 'markdown',
    markdown: md,
    metrics,
  };
  if (code !== undefined) {
    result.code = code;
    result.code_language = codeLang;
  }
  return {
    stages: [
      { key: 'analyze', label: 'Running deterministic pipeline' },
      { key: 'package', label: 'Compiling report & downloadable artifacts' },
    ],
    result,
    artifacts,
  };
}

function csvEscapeCell(val: string): string {
  if (/[",\n\r]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export async function executePhase4Tool(
  toolId: string,
  params: Record<string, unknown>,
  reportStage?: StageReporter,
  fetcher?: PublicFetcher
): Promise<Phase1ExecutionOutput | null> {
  const step = (key: string, pct: number, label: string, tip?: string) => {
    reportStage?.(key, pct, label, tip);
  };

  switch (toolId) {
    // =========================================================================
    // CATEGORY 10: SEO RESEARCH & GROWTH INTELLIGENCE (20 TOOLS)
    // =========================================================================
    case 'jsonld_rich_snippet_studio': {
      step('analyze', 40, 'Building schema.org JSON-LD graph');
      const stype = String(params.schema_type || 'Article');
      const title = String(params.title || 'Self-Hosted Telemetry Guide').trim().slice(0, 110);
      const org = String(params.org_name || 'Acme Studio').trim().slice(0, 80);
      const url = String(params.url || 'https://example.com/guide').trim();

      let payload: Record<string, unknown>;
      if (stype === 'Product') {
        payload = {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: title,
          brand: { '@type': 'Brand', name: org },
          offers: {
            '@type': 'Offer',
            url,
            priceCurrency: 'USD',
            price: '49.00',
            availability: 'https://schema.org/InStock',
          },
        };
      } else if (stype === 'Organization') {
        payload = { '@context': 'https://schema.org', '@type': 'Organization', name: org, url };
      } else {
        payload = {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: title,
          mainEntityOfPage: { '@type': 'WebPage', '@id': url },
          publisher: { '@type': 'Organization', name: org },
        };
      }
      const jsonStr = JSON.stringify(payload, null, 2);
      const scriptTag = `<script type="application/ld+json">\n${jsonStr}\n</script>`;
      const md = `# ${stype} JSON-LD Rich Snippet\n\n\`\`\`html\n${scriptTag}\n\`\`\``;
      return mdOut(
        'rich-snippet.md',
        md,
        `Compiled valid ${stype} JSON-LD snippet for '${title}'.`,
        [
          { label: 'Schema Type', value: stype },
          { label: 'Brand', value: org },
        ],
        scriptTag,
        'html',
        [{ filename: 'schema.json', content: jsonStr, mimeType: 'application/json', previewKind: 'text', label: 'JSON-LD File' }]
      );
    }

    case 'ngram_flesch_readability_analyzer': {
      step('analyze', 45, 'Tokenizing syllables and n-grams');
      const text = String(params.text || '').trim();
      if (!text) throw new ToolEngineError('Provide copy text to analyze.', 'EMPTY_INPUT', 'Paste at least one paragraph.');
      const sentences = Math.max(1, text.split(/[.!?]+/).filter((s) => s.trim().length > 0).length);
      const words = text.match(/[A-Za-z0-9']+/g) || [];
      if (!words.length) throw new ToolEngineError('No analyzable words found.', 'EMPTY_INPUT', 'Include alphabetic words.');
      const syllables = words.reduce((acc, w) => acc + countSyllables(w), 0);
      const flesch = Number((206.835 - 1.015 * (words.length / sentences) - 84.6 * (syllables / words.length)).toFixed(1));
      const grade = Number((0.39 * (words.length / sentences) + 11.8 * (syllables / words.length) - 15.59).toFixed(1));

      const tokens = words.map((w) => w.toLowerCase()).filter((w) => !STOPWORDS.has(w) && w.length > 2);
      const uniCounts = new Map<string, number>();
      const biCounts = new Map<string, number>();
      tokens.forEach((t, i) => {
        uniCounts.set(t, (uniCounts.get(t) || 0) + 1);
        if (i + 1 < tokens.length) {
          const bg = `${t} ${tokens[i + 1]}`;
          biCounts.set(bg, (biCounts.get(bg) || 0) + 1);
        }
      });
      const unigrams = [...uniCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
      const bigrams = [...biCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

      const md = [
        '# SEO Readability & N-Gram Analysis',
        '',
        `- **Words:** ${words.length} across ${sentences} sentence(s)`,
        `- **Flesch Reading Ease:** ${flesch} (FK Grade ${grade})`,
        '',
        '## Top Unigrams',
        ...unigrams.map(([k, v]) => `- \`${k}\` (${v}x)`),
        '',
        '## Top Bigrams',
        ...bigrams.map(([k, v]) => `- \`${k}\` (${v}x)`),
      ].join('\n');

      return mdOut('ngram-readability.md', md, `Flesch ${flesch} (Grade ${grade}) across ${words.length} word(s).`, [
        { label: 'Flesch Score', value: String(flesch) },
        { label: 'Grade Level', value: String(grade) },
        { label: 'Words', value: String(words.length) },
      ]);
    }

    case 'serp_snippet_pixel_previewer': {
      step('analyze', 50, 'Measuring title & description pixel width');
      const title = String(params.title || 'Acme Studio Guide').trim();
      const desc = String(params.description || 'Technical reference guide.').trim();
      const url = String(params.url || 'https://example.com/guide').trim();
      const titlePx = Math.round(title.length * 8.4);
      const descPx = Math.round(desc.length * 6.5);
      const tEsc = escapeHtml(title.slice(0, 62) + (title.length > 62 ? '...' : ''));
      const dRaw = desc.slice(0, 155) + (desc.length > 155 ? '...' : '');
      const dLine1 = escapeHtml(dRaw.slice(0, 78));
      const dLine2 = escapeHtml(dRaw.slice(78, 156));
      const uEsc = escapeHtml(url.slice(0, 72));

      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 740 190">
  <rect width="740" height="190" rx="14" fill="#FFFFFF" stroke="#E2E8F0"/>
  <text x="28" y="42" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="#475569">${uEsc}</text>
  <text x="28" y="76" font-family="Outfit, sans-serif" font-size="21" font-weight="600" fill="#1D4ED8">${tEsc}</text>
  <text x="28" y="112" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#334155">${dLine1}</text>
  <text x="28" y="134" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#334155">${dLine2}</text>
  <text x="28" y="168" font-family="monospace" font-size="12" fill="#64748B">Title ~${titlePx}px / 580px · Desc ~${descPx}px / 920px</text>
</svg>`;
      return {
        stages: [
          { key: 'measure', label: 'Estimating SERP character widths' },
          { key: 'render', label: 'Rendering SVG snippet card' },
        ],
        result: {
          summary: `Rendered SERP card: Title ~${titlePx}px (${titlePx <= 580 ? 'OK' : 'May Truncate'}), Desc ~${descPx}px.`,
          preview_kind: 'svg',
          preview_svg: svg,
          metrics: [
            { label: 'Title Width', value: `~${titlePx} px` },
            { label: 'Desc Width', value: `~${descPx} px` },
            { label: 'Truncation Risk', value: titlePx <= 580 && descPx <= 920 ? 'Low' : 'High' },
          ],
        },
        artifacts: [{ filename: 'serp-preview.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'SERP SVG Card' }],
      };
    }

    case 'utm_campaign_builder': {
      step('analyze', 45, 'Normalizing UTM tags across channels');
      const rawUrl = String(params.base_url || 'https://example.com/launch').trim();
      const camp =
        String(params.campaign || 'launch')
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'launch';
      const src =
        String(params.source || 'newsletter')
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'newsletter';
      const normalizedInput = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      let parsed: URL;
      try {
        parsed = new URL(normalizedInput);
      } catch {
        throw new ToolEngineError('Malformed landing URL.', 'INVALID_URL', 'Enter a URL such as https://example.com/launch.');
      }

      const channels: Array<[string, string]> = [
        [src, 'email'],
        ['linkedin', 'social'],
        ['docs', 'referral'],
        ['search', 'cpc'],
      ];
      const rows = channels.map(([s, med]) => {
        const u = new URL(parsed.toString());
        u.searchParams.set('utm_source', s);
        u.searchParams.set('utm_medium', med);
        u.searchParams.set('utm_campaign', camp);
        return [s, med, camp, u.toString()] as const;
      });
      const csvLines = ['utm_source,utm_medium,utm_campaign,url', ...rows.map((r) => r.map(csvEscapeCell).join(','))];
      const csvText = `${csvLines.join('\n')}\n`;
      const md = `# Generated UTM Campaign Matrix\n\n${rows.map(([s, m, _c, u]) => `- **${s} / ${m}:** \`${u}\``).join('\n')}`;
      return mdOut(
        'utm-matrix.md',
        md,
        `Built ${rows.length} normalized UTM campaign URL(s) for '${camp}'.`,
        [
          { label: 'Campaign', value: camp },
          { label: 'Links', value: String(rows.length) },
        ],
        csvText,
        'csv',
        [{ filename: 'utm-links.csv', content: csvText, mimeType: 'text/csv', previewKind: 'text', label: 'UTM CSV Export' }]
      );
    }

    case 'faq_schema_accordion_builder': {
      step('analyze', 45, 'Parsing FAQ pairs and building JSON-LD');
      const lines = String(params.pairs || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.includes('|'));
      if (!lines.length) throw new ToolEngineError("Use 'Question | Answer' format on each line.", 'INVALID_QA', 'Separate each question and answer with |.');

      const entities: Array<Record<string, unknown>> = [];
      const htmlItems: string[] = [];
      for (const ln of lines.slice(0, 20)) {
        const idx = ln.indexOf('|');
        const q = ln.slice(0, idx).trim();
        const a = ln.slice(idx + 1).trim();
        entities.push({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } });
        htmlItems.push(`<details><summary>${escapeHtml(q)}</summary><p>${escapeHtml(a)}</p></details>`);
      }
      const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: entities }, null, 2);
      const bundle = `<section class="faq">\n${htmlItems.join('\n')}\n</section>\n<script type="application/ld+json">\n${ld}\n</script>`;
      return mdOut(
        'faq-schema.md',
        `# FAQPage Schema (${entities.length} items)\n\n\`\`\`html\n${bundle}\n\`\`\``,
        `Built FAQPage JSON-LD + semantic HTML for ${entities.length} question(s).`,
        [{ label: 'FAQ Items', value: String(entities.length) }],
        bundle,
        'html'
      );
    }

    case 'search_intent_classifier': {
      step('analyze', 45, 'Classifying search intent buckets');
      const lines = String(params.keywords_text || '')
        .split(/\r?\n/)
        .map((k) => k.trim())
        .filter(Boolean);
      if (!lines.length) throw new ToolEngineError('Enter at least one keyword.', 'EMPTY_INPUT');

      const counts: Record<string, number> = {};
      const rows: string[] = [];
      for (const kw of lines.slice(0, 50)) {
        const low = kw.toLowerCase();
        let intent = 'Informational';
        if (['buy', 'price', 'pricing', 'discount', 'order', 'download', 'trial'].some((w) => low.includes(w))) {
          intent = 'Transactional';
        } else if (['best', 'vs', 'review', 'compare', 'alternative', 'top'].some((w) => low.includes(w))) {
          intent = 'Commercial';
        } else if (['login', 'sign in', 'dashboard', 'docs', 'support'].some((w) => low.includes(w))) {
          intent = 'Navigational';
        }
        counts[intent] = (counts[intent] || 0) + 1;
        rows.push(`- **${intent}:** \`${kw}\``);
      }
      return mdOut(
        'intent-matrix.md',
        `# Keyword Search Intent Matrix\n\n${rows.join('\n')}`,
        `Classified ${lines.length} keyword(s) across ${Object.keys(counts).length} intent bucket(s).`,
        Object.entries(counts).map(([k, v]) => ({ label: k, value: String(v) }))
      );
    }

    case 'keyword_cluster_semantic_grouper': {
      step('analyze', 45, 'Clustering keywords by Jaccard similarity');
      const lines = String(params.keywords_text || '')
        .split(/\r?\n/)
        .map((k) => k.trim())
        .filter(Boolean);
      if (!lines.length) throw new ToolEngineError('Provide keywords to cluster.', 'EMPTY_INPUT');

      const clusters: Array<{ roots: Set<string>; items: string[] }> = [];
      for (const kw of lines.slice(0, 80)) {
        const toks = new Set((kw.toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => !STOPWORDS.has(w) && w.length > 2));
        let placed = false;
        for (const cl of clusters) {
          if (toks.size > 0 && cl.roots.size > 0) {
            let inter = 0;
            for (const t of toks) if (cl.roots.has(t)) inter += 1;
            const union = new Set([...toks, ...cl.roots]).size;
            if (inter / union >= 0.3) {
              cl.items.push(kw);
              for (const t of toks) cl.roots.add(t);
              placed = true;
              break;
            }
          }
        }
        if (!placed) clusters.push({ roots: toks, items: [kw] });
      }
      const mdLines = [`# Topic Clusters (${clusters.length} Groups)`, ''];
      clusters.forEach((cl, i) => {
        mdLines.push(`## Cluster ${i + 1}: ${cl.items[0]}`);
        cl.items.forEach((it) => mdLines.push(`- ${it}`));
      });
      return mdOut(
        'keyword-clusters.md',
        mdLines.join('\n'),
        `Grouped ${lines.length} keyword(s) into ${clusters.length} non-cannibalizing topic cluster(s).`,
        [
          { label: 'Keywords', value: String(lines.length) },
          { label: 'Clusters', value: String(clusters.length) },
        ]
      );
    }

    case 'pillar_cluster_content_brief': {
      step('analyze', 45, 'Assembling editorial content brief');
      const topic = String(params.topic || 'Self-Hosted PWA Telemetry').trim();
      const words = Math.max(300, Math.round(Number(params.word_goal || 1600)));
      const slug = topic.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'guide';
      const md = `# Content Brief: ${topic}

- **Target Slug:** \`/${slug}\`
- **Target Depth:** ${words.toLocaleString()} words
- **Recommended Schema:** \`Article\` + \`FAQPage\`

## Recommended Section Structure
1. **H1:** ${topic}: Architecture & Practical Implementation
2. **H2:** Core Problem & Operational Constraints
3. **H2:** Step-by-Step Reference Implementation
4. **H2:** Security Guardrails & Verification Checklist
5. **H2:** Frequently Asked Questions`;
      return mdOut(`${slug}-brief.md`, md, `Generated ${words.toLocaleString()}-word SEO content brief for '${topic}'.`, [
        { label: 'Target Words', value: words.toLocaleString() },
        { label: 'Slug', value: `/${slug}` },
      ]);
    }

    case 'heading_outline_gap_mapper': {
      step('analyze', 40, 'Fetching page headings safely');
      const diag = await guardFetch(String(params.url || ''), fetcher);
      const matches = [...diag.bodyText.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)];
      let skips = 0;
      let prev = 0;
      let h1s = 0;
      const lines = [`# Heading Outline: ${diag.finalUrl}`, ''];
      for (const m of matches.slice(0, 40)) {
        const lvl = Number(m[1]);
        if (lvl === 1) h1s += 1;
        if (prev > 0 && lvl > prev + 1) skips += 1;
        prev = lvl;
        const clean = unescapeXml(m[2].replace(/<[^>]+>/g, '')).trim();
        lines.push(`${'  '.repeat(lvl - 1)}- **H${lvl}:** ${clean}`);
      }
      return mdOut(
        'heading-outline.md',
        lines.join('\n'),
        `Mapped ${matches.length} heading(s) (${h1s} H1, ${skips} hierarchy skip(s)).`,
        [
          { label: 'Total Headings', value: String(matches.length) },
          { label: 'H1 Count', value: String(h1s) },
          { label: 'Skips', value: String(skips) },
        ]
      );
    }

    case 'local_business_schema_kit': {
      step('analyze', 45, 'Compiling LocalBusiness JSON-LD');
      const name = String(params.biz_name || 'Acme Studio Workshop').trim();
      const city = String(params.city || 'Austin').trim();
      const phone = String(params.phone || '+1-555-0100').trim();
      const ld = JSON.stringify(
        {
          '@context': 'https://schema.org',
          '@type': 'LocalBusiness',
          name,
          telephone: phone,
          url: 'https://example.com',
          address: { '@type': 'PostalAddress', addressLocality: city, addressCountry: 'US' },
        },
        null,
        2
      );
      return mdOut('local-business.md', `# LocalBusiness Schema\n\n\`\`\`json\n${ld}\n\`\`\``, `Compiled LocalBusiness JSON-LD for '${name}' (${city}).`, [{ label: 'City', value: city }], ld, 'json');
    }

    case 'breadcrumb_schema_builder': {
      step('analyze', 45, 'Parsing URL segments into BreadcrumbList');
      const raw = String(params.url || 'https://example.com/docs/seo').trim();
      const norm = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw) ? raw : `https://${raw}`;
      let p: URL;
      try {
        p = new URL(norm);
      } catch {
        throw new ToolEngineError('Invalid URL syntax.', 'INVALID_URL');
      }
      const segs = p.pathname.split('/').filter(Boolean);
      const items: Array<Record<string, unknown>> = [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${p.protocol}//${p.host}/` }];
      let acc = '';
      segs.forEach((seg, idx) => {
        acc += `/${seg}`;
        const label = seg.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
        items.push({ '@type': 'ListItem', position: idx + 2, name: label, item: `${p.protocol}//${p.host}${acc}` });
      });
      const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items }, null, 2);
      return mdOut('breadcrumbs.md', `# BreadcrumbList (${items.length} Steps)\n\n\`\`\`json\n${ld}\n\`\`\``, `Built ${items.length}-step BreadcrumbList schema.`, [{ label: 'Depth', value: String(items.length) }], ld, 'json');
    }

    case 'ctr_headline_power_scorer': {
      step('analyze', 45, 'Scoring headline specificity & truncation balance');
      const hl = String(params.headline || '').trim();
      if (!hl) throw new ToolEngineError('Enter a headline to score.', 'EMPTY_INPUT');
      let score = 45;
      const notes: string[] = [];
      if (hl.length >= 38 && hl.length <= 62) {
        score += 20;
        notes.push('[PASS] Optimal 38–62 character SERP length.');
      } else {
        notes.push(`[NOTE] Length is ${hl.length} chars (ideal 38–62).`);
      }
      if (/\d+/.test(hl)) {
        score += 15;
        notes.push('[PASS] Contains concrete numeric proof.');
      }
      if (['guide', 'proven', 'fast', 'checklist', 'benchmark', 'architecture', 'step-by-step'].some((w) => hl.toLowerCase().includes(w))) {
        score += 20;
        notes.push('[PASS] Clear value-signaling framing words.');
      }
      const finalScore = Math.min(100, score);
      const md = `# CTR Headline Score: ${finalScore}/100\n\n> ${hl}\n\n${notes.map((n) => `- ${n}`).join('\n')}`;
      return mdOut('headline-score.md', md, `Headline scored ${finalScore}/100 (${hl.length} chars).`, [
        { label: 'Score', value: `${finalScore}/100` },
        { label: 'Chars', value: String(hl.length) },
      ]);
    }

    case 'hreflang_xml_sitemap_builder': {
      step('analyze', 45, 'Generating multilingual xhtml:link sitemap');
      const orig = String(params.origin || 'https://example.com').trim().replace(/\/+$/, '');
      const slug = `/${String(params.slug || '/guide').replace(/^\/+/, '')}`;
      const locales = ['en', 'ar', 'ur', 'es', 'fr'];
      const blocks = locales.map((loc) => {
        const links = locales
          .map((alt) => `<xhtml:link rel="alternate" hreflang="${alt}" href="${orig}/${alt}${slug}"/>`)
          .join('\n    ');
        return `  <url>\n    <loc>${orig}/${loc}${slug}</loc>\n    ${links}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${orig}/en${slug}"/>\n  </url>`;
      });
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${blocks.join('\n')}\n</urlset>\n`;
      return mdOut(
        'hreflang-sitemap.md',
        `# Hreflang Sitemap (${locales.length} Locales)\n\n\`\`\`xml\n${xml}\n\`\`\``,
        `Generated reciprocal hreflang XML sitemap for ${locales.length} locales.`,
        [{ label: 'Locales', value: locales.join(', ') }],
        xml,
        'xml',
        [{ filename: 'sitemap-hreflang.xml', content: xml, mimeType: 'application/xml', previewKind: 'text', label: 'Hreflang Sitemap XML' }]
      );
    }

    case 'internal_link_anchor_planner': {
      step('analyze', 45, 'Inspecting outbound & internal anchor distribution');
      const diag = await guardFetch(String(params.url || ''), fetcher);
      const rawAnchors = [...diag.bodyText.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)]
        .map((m) => unescapeXml(m[1].replace(/<[^>]+>/g, '')).trim())
        .filter(Boolean);
      const vague = new Set(['click here', 'read more', 'learn more', 'here', 'more']);
      const generic = rawAnchors.filter((a) => vague.has(a.toLowerCase())).length;
      const counts = new Map<string, number>();
      rawAnchors.forEach((a) => counts.set(a.toLowerCase(), (counts.get(a.toLowerCase()) || 0) + 1));
      const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
      const md = `# Anchor Text Distribution: ${diag.finalUrl}\n\n- **Total Non-Empty Anchors:** ${rawAnchors.length}\n- **Generic Vague Anchors:** ${generic}\n\n${top.map(([k, v]) => `- \`${k}\` (${v}x)`).join('\n')}`;
      return mdOut('anchor-distribution.md', md, `Audited ${rawAnchors.length} anchor(s) (${generic} generic) on ${diag.finalUrl}.`, [
        { label: 'Anchors', value: String(rawAnchors.length) },
        { label: 'Generic', value: String(generic) },
      ]);
    }

    case 'keyword_cannibalization_detector': {
      step('analyze', 45, 'Computing keyword overlap between pages');
      const a = new Set((String(params.page_a || '').toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => !STOPWORDS.has(w)));
      const b = new Set((String(params.page_b || '').toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => !STOPWORDS.has(w)));
      if (!a.size || !b.size) throw new ToolEngineError('Provide both Page A and Page B text.', 'EMPTY_INPUT');
      const shared = [...a].filter((w) => b.has(w)).sort();
      const unionSize = new Set([...a, ...b]).size;
      const overlap = Number(((shared.length / unionSize) * 100).toFixed(1));
      const risk = overlap >= 60 ? 'High (Consolidate or 301)' : overlap >= 35 ? 'Moderate (Differentiate Intent)' : 'Low (Distinct Topics)';
      const md = `# Cannibalization Overlap: ${overlap}%\n\n- **Shared Core Terms:** ${shared.join(', ') || 'None'}\n- **Verdict:** ${risk}`;
      return mdOut('cannibalization.md', md, `${overlap}% semantic overlap — ${risk}.`, [
        { label: 'Overlap', value: `${overlap}%` },
        { label: 'Risk', value: risk.split(' ')[0] },
      ]);
    }

    case 'howto_schema_builder': {
      step('analyze', 45, 'Compiling HowTo JSON-LD step list');
      const name = String(params.name || 'Deploy a Self-Hosted PWA').trim();
      const steps = String(params.steps_text || '')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (!steps.length) throw new ToolEngineError('Provide at least one step.', 'EMPTY_INPUT');
      const ld = JSON.stringify(
        {
          '@context': 'https://schema.org',
          '@type': 'HowTo',
          name,
          step: steps.map((txt, idx) => ({ '@type': 'HowToStep', position: idx + 1, text: txt })),
        },
        null,
        2
      );
      return mdOut('howto-schema.md', `# HowTo Schema (${steps.length} Steps)\n\n\`\`\`json\n${ld}\n\`\`\``, `Built HowTo JSON-LD with ${steps.length} step(s).`, [{ label: 'Steps', value: String(steps.length) }], ld, 'json');
    }

    case 'organic_traffic_roi_forecaster': {
      step('analyze', 45, 'Modeling search funnel conversions');
      const vol = Math.round(Number(params.monthly_impressions || 25000));
      const ctr = Number(params.ctr_pct || 6) / 100;
      const cvr = Number(params.cvr_pct || 3) / 100;
      const visits = Math.round(vol * ctr);
      const leads = Number((visits * cvr).toFixed(1));
      const annual = visits * 12;
      const md = `# Organic Funnel Forecast\n\n- **Monthly Search Impressions:** ${vol.toLocaleString()}\n- **Projected Monthly Visits (${(ctr * 100).toFixed(0)}% CTR):** ${visits.toLocaleString()}\n- **Projected Monthly Conversions (${(cvr * 100).toFixed(0)}% CVR):** ${leads}\n- **Annualized Organic Visits:** ${annual.toLocaleString()}`;
      return mdOut('seo-forecast.md', md, `Projected ${visits.toLocaleString()} monthly visits and ${leads} conversions/mo.`, [
        { label: 'Monthly Visits', value: visits.toLocaleString() },
        { label: 'Monthly Leads', value: String(leads) },
        { label: 'Annual Visits', value: annual.toLocaleString() },
      ]);
    }

    case 'reading_time_word_budget_audit': {
      step('analyze', 45, 'Measuring clean editorial word count');
      const diag = await guardFetch(String(params.url || ''), fetcher);
      const stripped = diag.bodyText
        .replace(/<(script|style|nav|footer)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<[^>]+>/g, ' ');
      const words = stripped.match(/[A-Za-z0-9']+/g) || [];
      const mins = Math.max(1, Math.round(words.length / 220));
      const md = `# Editorial Depth: ${diag.finalUrl}\n\n- **Editorial Words:** ${words.length.toLocaleString()}\n- **Estimated Reading Time (220 WPM):** ${mins} min\n- **Confidence:** ${diag.confidence}`;
      return mdOut('reading-depth.md', md, `Measured ${words.length.toLocaleString()} editorial words (~${mins} min read) on ${diag.finalUrl}.`, [
        { label: 'Words', value: words.length.toLocaleString() },
        { label: 'Read Time', value: `${mins} min` },
      ]);
    }

    case 'seo_slug_hygiene_optimizer': {
      step('analyze', 45, 'Normalizing SEO slugs');
      const lines = String(params.titles || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (!lines.length) throw new ToolEngineError('Provide at least one title.', 'EMPTY_INPUT');
      const slugs = lines.slice(0, 30).map((ln) => {
        const toks = (ln.toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => !STOPWORDS.has(w));
        const slug = toks.slice(0, 8).join('-') || 'guide';
        return [ln, slug] as const;
      });
      const md = `# SEO Slug Recommendations\n\n${slugs.map(([t, s]) => `- \`${t}\` -> \`/${s}\``).join('\n')}`;
      return mdOut('slugs.md', md, `Generated ${slugs.length} concise SEO slug(s).`, [{ label: 'Slugs', value: String(slugs.length) }], slugs.map(([, s]) => `/${s}`).join('\n'), 'text');
    }

    case 'growth_ice_experiment_scorer': {
      step('analyze', 45, 'Ranking ICE growth experiments');
      const scored: Array<{ ice: number; name: string; i: number; c: number; e: number }> = [];
      for (const ln of String(params.rows || '').split(/\r?\n/)) {
        const parts = ln.split('|').map((p) => p.trim());
        if (parts.length >= 4) {
          const i = Number(parts[1]);
          const c = Number(parts[2]);
          const e = Number(parts[3]);
          if (Number.isFinite(i) && Number.isFinite(c) && Number.isFinite(e)) {
            scored.push({ ice: Number(((i + c + e) / 3).toFixed(2)), name: parts[0], i, c, e });
          }
        }
      }
      if (!scored.length) throw new ToolEngineError("Use 'Name | Impact | Confidence | Ease' lines.", 'INVALID_FORMAT');
      scored.sort((a, b) => b.ice - a.ice);
      const md = `# ICE Growth Backlog Ranking\n\n${scored.map((s, idx) => `${idx + 1}. **${s.name}** — ICE **${s.ice}** (I:${s.i}, C:${s.c}, E:${s.e})`).join('\n')}`;
      return mdOut('ice-ranking.md', md, `Ranked ${scored.length} experiment(s); top pick '${scored[0].name}' (ICE ${scored[0].ice}).`, [
        { label: 'Top Pick', value: scored[0].name.slice(0, 24) },
        { label: 'Top ICE', value: String(scored[0].ice) },
      ]);
    }

    // =========================================================================
    // CATEGORY 11: DEEP RESEARCH & ACADEMIC DISCOVERY (20 TOOLS)
    // =========================================================================
    case 'crossref_doi_citation_builder': {
      step('analyze', 45, 'Querying Crossref DOI metadata');
      const raw = String(params.doi || '').trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '');
      if (!raw || !raw.includes('/')) {
        throw new ToolEngineError('Enter a valid DOI such as 10.1145/361002.361007.', 'INVALID_DOI');
      }
      const diag = await guardFetch(`https://api.crossref.org/works/${encodeURIComponent(raw).replace(/%2F/gi, '/')}`, fetcher);
      if (diag.statusCode >= 400) {
        throw new ToolEngineError(`Crossref returned HTTP ${diag.statusCode} for DOI '${raw}'.`, 'DOI_NOT_FOUND');
      }
      let msg: Record<string, unknown> = {};
      try {
        msg = (JSON.parse(diag.bodyText).message as Record<string, unknown>) || {};
      } catch {
        throw new ToolEngineError('Invalid JSON response from Crossref.', 'INVALID_JSON');
      }
      const title = Array.isArray(msg.title) && msg.title[0] ? String(msg.title[0]) : 'Untitled Work';
      const authorList = Array.isArray(msg.author)
        ? (msg.author as Array<{ family?: string; given?: string }>)
            .filter((a) => a.family)
            .map((a) => `${a.family}, ${(a.given || '').slice(0, 1)}.`)
        : [];
      const authors = authorList.length ? authorList : ['Unknown Author'];
      const pubPrint = msg['published-print'] as { 'date-parts'?: number[][] } | undefined;
      const created = msg.created as { 'date-parts'?: number[][] } | undefined;
      const year = String(pubPrint?.['date-parts']?.[0]?.[0] ?? created?.['date-parts']?.[0]?.[0] ?? 2024);
      const journal = Array.isArray(msg['container-title']) && msg['container-title'][0] ? String(msg['container-title'][0]) : 'Preprint Archive';
      const apa = `${authors.slice(0, 3).join(', ')} (${year}). ${title}. ${journal}. https://doi.org/${raw}`;
      const bibKey = authors[0].split(',')[0].toLowerCase().replace(/[^a-z0-9]/g, '') + year;
      const bibtex = `@article{${bibKey},\n  title={${title}},\n  author={${authors.join(' and ')}},\n  journal={${journal}},\n  year={${year}},\n  doi={${raw}}\n}`;
      const md = `# Verified Citation (${raw})\n\n- **APA 7th:** ${apa}\n- **Chicago:** ${authors[0]} ${year}. "${title}." *${journal}*. https://doi.org/${raw}\n\n\`\`\`bibtex\n${bibtex}\n\`\`\``;
      return mdOut('doi-citation.md', md, `Resolved DOI ${raw} (${year}) — ${title.slice(0, 60)}.`, [{ label: 'Year', value: year }, { label: 'Authors', value: String(authors.length) }], bibtex, 'bibtex');
    }

    case 'wikipedia_topic_brief': {
      step('analyze', 45, 'Fetching Wikipedia REST summary');
      const topic = String(params.topic || '').trim().replace(/\s+/g, '_');
      if (!topic) throw new ToolEngineError('Enter a topic name.', 'EMPTY_INPUT');
      const diag = await guardFetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`, fetcher);
      if (diag.statusCode >= 400) {
        throw new ToolEngineError(`Wikipedia summary unavailable for '${topic}' (HTTP ${diag.statusCode}).`, 'TOPIC_NOT_FOUND');
      }
      const data = JSON.parse(diag.bodyText) as {
        title?: string;
        extract?: string;
        description?: string;
        type?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      const title = data.title || topic;
      const extract = data.extract || 'No extract available.';
      const pageUrl = data.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${topic}`;
      const md = `# ${title}\n\n${extract}\n\n- **Source:** ${pageUrl}\n- **Description:** ${data.description || 'N/A'}`;
      return mdOut('wikipedia-brief.md', md, `Retrieved Wikipedia reference brief for '${title}'.`, [
        { label: 'Words', value: String(extract.split(/\s+/).filter(Boolean).length) },
        { label: 'Type', value: data.type || 'standard' },
      ]);
    }

    case 'arxiv_paper_radar': {
      step('analyze', 45, 'Querying arXiv Atom preprint feed');
      const q = String(params.query || '').trim();
      if (!q) throw new ToolEngineError('Enter an arXiv search query.', 'EMPTY_INPUT');
      const diag = await guardFetch(`https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(q)}&start=0&max_results=5`, fetcher);
      const entries = [...diag.bodyText.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)];
      const md = [`# arXiv Literature Radar: ${q}`, ''];
      for (const ent of entries) {
        const block = ent[1];
        const title = unescapeXml((block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/\s+/g, ' ').trim());
        const pub = (block.match(/<published>([\s\S]*?)<\/published>/i)?.[1] || '').slice(0, 10);
        const href = (block.match(/<id>([\s\S]*?)<\/id>/i)?.[1] || '').trim();
        const summ = unescapeXml((block.match(/<summary>([\s\S]*?)<\/summary>/i)?.[1] || '').replace(/\s+/g, ' ').trim().slice(0, 220));
        md.push(`### ${title}\n- **Published:** ${pub} · **Link:** ${href}\n- ${summ}...\n`);
      }
      return mdOut('arxiv-radar.md', md.join('\n'), `Retrieved ${entries.length} arXiv preprint(s) for '${q}'.`, [{ label: 'Results', value: String(entries.length) }]);
    }

    case 'openalex_scholar_explorer': {
      step('analyze', 45, 'Querying OpenAlex scholarly works graph');
      const q = String(params.query || '').trim();
      if (!q) throw new ToolEngineError('Enter a topic query.', 'EMPTY_INPUT');
      const diag = await guardFetch(`https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=5&sort=cited_by_count:desc`, fetcher);
      const results = (JSON.parse(diag.bodyText).results || []) as Array<{
        title?: string;
        publication_year?: number;
        cited_by_count?: number;
        doi?: string;
        id?: string;
      }>;
      const md = [`# OpenAlex High-Impact Works: ${q}`, ''];
      for (const w of results) {
        md.push(`- **${w.title || 'Untitled'}** (${w.publication_year ?? 'N/A'}) — Citations: **${Number(w.cited_by_count || 0).toLocaleString()}** · ${w.doi || w.id || ''}`);
      }
      return mdOut('openalex-works.md', md.join('\n'), `Found ${results.length} scholarly work(s) in OpenAlex for '${q}'.`, [{ label: 'Works', value: String(results.length) }]);
    }

    case 'multi_source_research_dossier': {
      step('analyze', 45, 'Synthesizing Wikipedia context + arXiv papers');
      const topic = String(params.topic || '').trim();
      if (!topic) throw new ToolEngineError('Provide a dossier topic.', 'EMPTY_INPUT');
      let wikiExtract = 'Background lookup unavailable.';
      try {
        const wdiag = await guardFetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic.replace(/\s+/g, '_'))}`, fetcher);
        if (wdiag.statusCode === 200) {
          wikiExtract = (JSON.parse(wdiag.bodyText) as { extract?: string }).extract || wikiExtract;
        }
      } catch {
        // non-fatal fallback if encyclopedia fails
      }
      const adiag = await guardFetch(`https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(topic)}&max_results=3`, fetcher);
      const entries = [...adiag.bodyText.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)];
      const papers = entries.map((e) => {
        const t = unescapeXml((e[1].match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/\s+/g, ' ').trim());
        const yr = (e[1].match(/<published>([\s\S]*?)<\/published>/i)?.[1] || '').slice(0, 4);
        return `- ${t} (${yr})`;
      });
      const md = `# Multi-Source Dossier: ${topic}\n\n## Encyclopedic Overview\n${wikiExtract}\n\n## Recent arXiv Preprints\n${papers.length ? papers.join('\n') : '- No matching arXiv entries.'}`;
      return mdOut('research-dossier.md', md, `Compiled multi-source dossier for '${topic}' (${papers.length} arXiv citations).`, [{ label: 'arXiv Papers', value: String(papers.length) }]);
    }

    case 'bibtex_reference_normalizer': {
      step('analyze', 45, 'Checking BibTeX braces & citation key uniqueness');
      const raw = getTextParamOrUpload(params, 'bibtex');
      if (!raw || !raw.includes('@')) {
        throw new ToolEngineError('Provide valid BibTeX entries starting with @type{key,...}.', 'INVALID_BIBTEX');
      }
      const keys = [...raw.matchAll(/@\w+\s*\{\s*([^,\s]+)/g)].map((m) => m[1]);
      const dups = Math.max(0, keys.length - new Set(keys).size);
      const openCount = (raw.match(/\{/g) || []).length;
      const closeCount = (raw.match(/\}/g) || []).length;
      const balanced = openCount === closeCount;
      const md = `# BibTeX Validation Report\n\n- **Entries Found:** ${keys.length}\n- **Balanced Braces:** ${balanced ? 'Yes' : 'NO (Syntax Warning)'}\n- **Duplicate Keys:** ${dups}`;
      return mdOut(
        'bibtex-lint.md',
        md,
        `Validated ${keys.length} BibTeX entry(ies); braces ${balanced ? 'balanced' : 'unbalanced'}.`,
        [
          { label: 'Entries', value: String(keys.length) },
          { label: 'Duplicates', value: String(dups) },
        ],
        raw,
        'bibtex'
      );
    }

    case 'statistical_sample_size_calc': {
      step('analyze', 45, 'Computing Cochran finite-population sample size');
      const pop = Math.max(1, Math.round(Number(params.population || 10000)));
      const conf = String(params.confidence || '95');
      const z = ({ '90': 1.645, '95': 1.96, '99': 2.576 } as Record<string, number>)[conf] ?? 1.96;
      const e = Math.max(0.005, Number(params.margin || 5) / 100);
      const n0 = (z ** 2 * 0.25) / e ** 2;
      const nAdj = Math.ceil(n0 / (1 + (n0 - 1) / pop));
      const md = `# Required Sample Size: n = ${nAdj.toLocaleString()}\n\n- **Population (N):** ${pop.toLocaleString()}\n- **Confidence:** ${conf}% (Z = ${z})\n- **Margin of Error:** ±${(e * 100).toFixed(0)}%`;
      return mdOut('sample-size.md', md, `Required sample size: ${nAdj.toLocaleString()} respondents (${conf}% confidence, ±${(e * 100).toFixed(0)}%).`, [
        { label: 'Sample (n)', value: nAdj.toLocaleString() },
        { label: 'Confidence', value: `${conf}%` },
      ]);
    }

    case 'cohens_d_effect_size_calc': {
      step('analyze', 45, "Computing standardized Cohen's d difference");
      const ma = Number(params.mean_a ?? 84);
      const mb = Number(params.mean_b ?? 72);
      const sd = Math.max(0.01, Number(params.sd ?? 15));
      const d = Number(((ma - mb) / sd).toFixed(3));
      const ad = Math.abs(d);
      const mag = ad >= 0.8 ? 'Large' : ad >= 0.5 ? 'Medium' : ad >= 0.2 ? 'Small' : 'Negligible';
      const md = `# Effect Size: Cohen's d = ${d}\n\n- **Magnitude:** ${mag}\n- **Mean Delta:** ${(ma - mb).toFixed(2)} · **Pooled SD:** ${sd.toFixed(2)}`;
      return mdOut('cohens-d.md', md, `Computed Cohen's d = ${d} (${mag} effect).`, [
        { label: "Cohen's d", value: String(d) },
        { label: 'Magnitude', value: mag },
      ]);
    }

    case 'pico_research_question_builder': {
      step('analyze', 45, 'Synthesizing PICO criteria & Boolean query');
      const p = String(params.p || 'software engineering teams').trim();
      const i = String(params.i || 'automated static analysis').trim();
      const c = String(params.c || 'manual code review').trim();
      const o = String(params.o || 'defect density reduction').trim();
      const booleanQ = `("${p}") AND ("${i}" OR "${c}") AND ("${o}")`;
      const md = `# PICO Research Protocol\n\n- **Question:** Among *${p}*, how does *${i}* compared with *${c}* affect *${o}*?\n\n## Boolean Search String\n\`\`\`text\n${booleanQ}\n\`\`\``;
      return mdOut('pico-protocol.md', md, 'Generated structured PICO question and Boolean search query.', [{ label: 'Framework', value: 'PICO' }], booleanQ, 'text');
    }

    case 'prisma_flow_diagram_svg': {
      step('analyze', 50, 'Rendering PRISMA screening SVG diagram');
      const ident = Math.max(1, Math.round(Number(params.identified || 420)));
      const scr = Math.min(ident, Math.round(Number(params.screened || 310)));
      const inc = Math.min(scr, Math.round(Number(params.included || 28)));
      const dups = ident - scr;
      const excl = scr - inc;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 310">
  <rect width="640" height="310" rx="16" fill="#060C1A"/>
  <rect x="40" y="26" width="260" height="58" rx="10" fill="#0B1326" stroke="#2563EB" stroke-width="2"/>
  <text x="170" y="60" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#F8FAFC">Identified (n = ${ident})</text>
  <rect x="350" y="26" width="250" height="58" rx="10" fill="#0B1326" stroke="#475569"/>
  <text x="475" y="60" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="#93C5FD">Duplicates Removed (n = ${dups})</text>
  <rect x="40" y="122" width="260" height="58" rx="10" fill="#0B1326" stroke="#2563EB" stroke-width="2"/>
  <text x="170" y="156" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#F8FAFC">Screened (n = ${scr})</text>
  <rect x="350" y="122" width="250" height="58" rx="10" fill="#0B1326" stroke="#475569"/>
  <text x="475" y="156" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="#93C5FD">Excluded (n = ${excl})</text>
  <rect x="40" y="218" width="260" height="58" rx="10" fill="#2563EB"/>
  <text x="170" y="252" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">Studies Included (n = ${inc})</text>
</svg>`;
      return {
        stages: [
          { key: 'compute', label: 'Computing screening attrition' },
          { key: 'svg', label: 'Rendering PRISMA flowchart' },
        ],
        result: {
          summary: `Rendered PRISMA SVG diagram: ${ident} identified -> ${scr} screened -> ${inc} included.`,
          preview_kind: 'svg',
          preview_svg: svg,
          metrics: [
            { label: 'Identified', value: String(ident) },
            { label: 'Duplicates', value: String(dups) },
            { label: 'Included', value: String(inc) },
          ],
        },
        artifacts: [{ filename: 'prisma-flow.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'PRISMA Flowchart SVG' }],
      };
    }

    case 'research_evidence_matrix': {
      step('analyze', 45, 'Building Markdown evidence matrix');
      const lines = String(params.rows || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.includes('|'));
      if (!lines.length) throw new ToolEngineError("Use 'Study | Method | N | Finding' format.", 'INVALID_FORMAT');
      const table = ['| Study | Methodology | Sample N | Key Finding |', '|---|---|---|---|'];
      for (const ln of lines) {
        const cols = ln.split('|').map((c) => c.trim());
        while (cols.length < 4) cols.push('—');
        table.push(`| ${cols[0]} | ${cols[1]} | ${cols[2]} | ${cols[3]} |`);
      }
      return mdOut('evidence-matrix.md', `# Literature Evidence Matrix\n\n${table.join('\n')}`, `Compiled evidence synthesis matrix across ${lines.length} study(ies).`, [{ label: 'Studies', value: String(lines.length) }]);
    }

    case 'confidence_interval_explorer': {
      step('analyze', 45, 'Calculating 95% confidence bounds');
      const n = Math.max(1, Math.round(Number(params.trials || 100)));
      const k = Math.min(n, Math.max(0, Math.round(Number(params.successes ?? 68))));
      const p = k / n;
      const se = Math.sqrt((p * (1 - p)) / n);
      const lo = Math.max(0, (p - 1.96 * se) * 100);
      const hi = Math.min(100, (p + 1.96 * se) * 100);
      const md = `# 95% Confidence Interval\n\n- **Observed Rate:** ${(p * 100).toFixed(1)}% (${k}/${n})\n- **95% CI:** [${lo.toFixed(2)}%, ${hi.toFixed(2)}%]`;
      return mdOut('confidence-interval.md', md, `95% CI: ${(p * 100).toFixed(1)}% [${lo.toFixed(2)}%, ${hi.toFixed(2)}%].`, [
        { label: 'Mean', value: `${(p * 100).toFixed(1)}%` },
        { label: '95% Lower', value: `${lo.toFixed(2)}%` },
        { label: '95% Upper', value: `${hi.toFixed(2)}%` },
      ]);
    }

    case 'bayesian_odds_updater': {
      step('analyze', 45, 'Updating posterior odds via Bayes rule');
      const prior = Number(params.prior_pct || 20) / 100;
      const tpr = Number(params.tpr_pct || 90) / 100;
      const fpr = Math.max(0.001, Number(params.fpr_pct || 10) / 100);
      const ev = tpr * prior + fpr * (1 - prior);
      const post = Number(((tpr * prior / ev) * 100).toFixed(2));
      const md = `# Bayesian Posterior Update\n\n- **Prior:** ${(prior * 100).toFixed(1)}%\n- **Posterior P(H|E):** **${post}%**\n- **Likelihood Ratio:** ${(tpr / fpr).toFixed(2)}x`;
      return mdOut('bayes-posterior.md', md, `Posterior probability updated from ${(prior * 100).toFixed(1)}% to ${post}%.`, [
        { label: 'Prior', value: `${(prior * 100).toFixed(1)}%` },
        { label: 'Posterior', value: `${post}%` },
      ]);
    }

    case 'peer_review_bias_checklist': {
      step('analyze', 45, 'Scanning abstract & methods for rigor signals');
      const txt = getTextParamOrUpload(params, 'abstract').toLowerCase();
      if (!txt) throw new ToolEngineError('Provide study methods or abstract text.', 'EMPTY_INPUT');
      const checks: Array<[string, boolean]> = [
        ['Control / Baseline Mentioned', ['control', 'placebo', 'baseline', 'randomized'].some((w) => txt.includes(w)) && !txt.includes('no control')],
        ['Blinding / Masking Stated', txt.includes('blind') || txt.includes('masked')],
        ['Limitation / Confidence Bounds Stated', ['limitation', 'confidence interval', 'margin', 'p-value', 'effect size'].some((w) => txt.includes(w))],
      ];
      const passed = checks.filter(([, ok]) => ok).length;
      const md = `# Peer-Review Rigor Check (${passed}/${checks.length})\n\n${checks.map(([lbl, ok]) => `- [${ok ? 'PASS' : 'GAP'}] ${lbl}`).join('\n')}`;
      return mdOut('rigor-audit.md', md, `Methodology audit scored ${passed}/${checks.length} rigor indicators.`, [{ label: 'Indicators', value: `${passed}/${checks.length}` }]);
    }

    case 'literature_deduplicator': {
      step('analyze', 45, 'Deduplicating reference entries');
      const raw = getTextParamOrUpload(params, 'refs');
      const lines = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (!lines.length) throw new ToolEngineError('Paste at least one citation line.', 'EMPTY_INPUT');
      const seen = new Set<string>();
      const unique: string[] = [];
      for (const ln of lines) {
        const norm = ln.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (!seen.has(norm)) {
          seen.add(norm);
          unique.push(ln);
        }
      }
      const removed = lines.length - unique.length;
      const md = `# Reference Deduplication\n\n- **Input Lines:** ${lines.length}\n- **Unique References:** ${unique.length}\n- **Duplicates Removed:** ${removed}\n\n${unique.map((u) => `- ${u}`).join('\n')}`;
      return mdOut('dedup-refs.md', md, `Kept ${unique.length} unique reference(s); removed ${removed} duplicate(s).`, [
        { label: 'Unique', value: String(unique.length) },
        { label: 'Removed', value: String(removed) },
      ]);
    }

    case 'academic_abstract_structurer': {
      step('analyze', 45, 'Assembling structured IMRaD abstract');
      const bg = String(params.bg || '').trim();
      const m = String(params.methods || '').trim();
      const r = String(params.results || '').trim();
      const c = String(params.conclusion || '').trim();
      const md = `# Structured Abstract (IMRaD)\n\n**Background:** ${bg}\n\n**Methods:** ${m}\n\n**Results:** ${r}\n\n**Conclusion:** ${c}`;
      const wc = `${bg} ${m} ${r} ${c}`.split(/\s+/).filter(Boolean).length;
      return mdOut('abstract-imrad.md', md, `Compiled ${wc}-word IMRaD structured abstract.`, [
        { label: 'Words', value: String(wc) },
        { label: 'Budget', value: wc <= 250 ? 'OK' : 'Trim >250' },
      ]);
    }

    case 'hypothesis_falsification_tester': {
      step('analyze', 45, 'Formalizing H0 / H1 falsification criteria');
      const claim = String(params.claim || '').trim();
      const metric = String(params.metric || 'measured score').trim();
      const md = `# Falsification Specification\n\n- **H1 (Research):** ${claim} (detectable change in \`${metric}\`).\n- **H0 (Null):** No statistically significant difference in \`${metric}\` between treatment and control groups.\n- **Falsification Criterion:** Fail to reject H0 if two-tailed p >= 0.05 or 95% confidence interval spans zero.`;
      return mdOut('hypothesis-spec.md', md, `Formalized H0/H1 falsification spec for '${metric}'.`, [{ label: 'Alpha', value: '0.05' }]);
    }

    case 'qualitative_thematic_coder': {
      step('analyze', 45, 'Tagging transcript lines across themes');
      const raw = getTextParamOrUpload(params, 'transcript');
      const lines = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (!lines.length) throw new ToolEngineError('Provide interview excerpts.', 'EMPTY_INPUT');
      const themes: Record<string, string[]> = {
        Speed: ['fast', 'quick', 'latency', 'instant'],
        Trust: ['security', 'safe', 'privacy', 'blocked'],
        Cost: ['cost', 'money', 'free', 'price'],
      };
      const counts: Record<string, number> = { Speed: 0, Trust: 0, Cost: 0 };
      const tagged = lines.map((ln) => {
        const low = ln.toLowerCase();
        const hits = Object.entries(themes)
          .filter(([, kws]) => kws.some((w) => low.includes(w)))
          .map(([k]) => k);
        hits.forEach((h) => (counts[h] += 1));
        return `- **[${hits.join(', ') || 'General'}]** ${ln}`;
      });
      return mdOut(
        'thematic-codes.md',
        `# Thematic Codebook Summary\n\n${tagged.join('\n')}`,
        `Coded ${lines.length} excerpt(s) across ${Object.keys(themes).length} qualitative themes.`,
        Object.entries(counts).map(([k, v]) => ({ label: k, value: String(v) }))
      );
    }

    case 'reading_list_syllabus_packager': {
      step('analyze', 45, 'Ordering annotated bibliography chronologically');
      const parsed: Array<[string, string, string]> = [];
      for (const ln of String(params.entries || '').split(/\r?\n/)) {
        const parts = ln.split('|').map((p) => p.trim());
        if (parts.length >= 3) parsed.push([parts[0], parts[1], parts[2]]);
      }
      if (!parsed.length) throw new ToolEngineError("Use 'Year | Title | Annotation' format.", 'INVALID_FORMAT');
      parsed.sort((a, b) => b[0].localeCompare(a[0]));
      const md = `# Annotated Bibliography\n\n${parsed.map(([yr, title, note]) => `### ${title} (${yr})\n${note}`).join('\n\n')}`;
      return mdOut('annotated-bibliography.md', md, `Packaged ${parsed.length} annotated reference(s).`, [{ label: 'References', value: String(parsed.length) }]);
    }

    case 'zscore_percentile_calculator': {
      step('analyze', 45, 'Evaluating normal distribution CDF');
      const x = Number(params.score ?? 88);
      const mu = Number(params.mean ?? 75);
      const sd = Math.max(0.01, Number(params.sd ?? 10));
      const z = Number(((x - mu) / sd).toFixed(3));
      const pct = Number((0.5 * (1 + erf(z / Math.SQRT2)) * 100).toFixed(2));
      const md = `# Normal Distribution Placement\n\n- **Z-Score:** ${z}\n- **Percentile:** **${pct}th**`;
      return mdOut('zscore.md', md, `Z = ${z} (${pct}th percentile).`, [
        { label: 'Z-Score', value: String(z) },
        { label: 'Percentile', value: `${pct}%` },
      ]);
    }

    // =========================================================================
    // CATEGORY 12: STUDY, LEARNING & MEMORY LAB (20 TOOLS)
    // =========================================================================
    case 'interactive_flip_card_deck': {
      step('analyze', 45, 'Composing zero-JS CSS 3D flip-card deck');
      const pairs: Array<[string, string]> = [];
      for (const ln of String(params.cards_text || '').split(/\r?\n/)) {
        const idx = ln.indexOf('|');
        if (idx > 0) {
          const f = ln.slice(0, idx).trim();
          const b = ln.slice(idx + 1).trim();
          if (f && b) pairs.push([f, b]);
        }
      }
      if (!pairs.length) throw new ToolEngineError("Provide at least one 'Front | Back' card line.", 'EMPTY_CARDS');

      const cardsHtml = pairs
        .slice(0, 24)
        .map(
          ([front, back], idx) => `<label class="card">
  <input type="checkbox" />
  <div class="inner">
    <div class="face front"><span class="num">Card ${idx + 1}</span><strong>${escapeHtml(front)}</strong><small>Click to flip</small></div>
    <div class="face back"><span>${escapeHtml(back)}</span></div>
  </div>
</label>`
        )
        .join('');

      const doc = `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;padding:24px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;background:#060C1A;color:#F8FAFC}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}
.card{perspective:900px;height:180px;cursor:pointer;display:block}
.card input{display:none}
.inner{position:relative;width:100%;height:100%;transition:transform .5s;transform-style:preserve-3d}
.card input:checked + .inner{transform:rotateY(180deg)}
.face{position:absolute;inset:0;backface-visibility:hidden;border-radius:14px;padding:18px;display:flex;flex-direction:column;justify-content:center;gap:8px;border:1px solid rgba(147,197,253,.24)}
.front{background:#0B1326}.back{background:#1E3A8A;transform:rotateY(180deg)}
.num{font-size:11px;color:#60A5FA;text-transform:uppercase;letter-spacing:.08em}small{color:#94A3B8}
</style></head><body><div class="grid">${cardsHtml}</div></body></html>`;

      return {
        stages: [
          { key: 'parse', label: 'Parsing flashcard pairs' },
          { key: 'render', label: 'Building pure-CSS 3D flip deck' },
        ],
        result: {
          summary: `Built interactive HTML5 flip-card deck (${pairs.length} card(s)).`,
          preview_kind: 'html',
          preview_html: doc,
          code: doc,
          code_language: 'html',
          metrics: [
            { label: 'Cards', value: String(pairs.length) },
            { label: 'Interaction', value: 'Pure CSS Flip' },
          ],
        },
        artifacts: [{ filename: 'flip-cards.html', content: doc, mimeType: 'text/html', previewKind: 'html', label: 'Interactive Flip-Cards' }],
      };
    }

    case 'anki_tsv_deck_builder': {
      step('analyze', 45, 'Formatting UTF-8 Anki #separator:tab deck');
      const tag = String(params.tag || 'study').replace(/[^a-zA-Z0-9_-]/g, '_') || 'study';
      const raw = getTextParamOrUpload(params, 'notes');
      const rows: string[] = [];
      for (const ln of raw.split(/\r?\n/)) {
        const idx = ln.indexOf('|');
        if (idx > 0) {
          const f = ln.slice(0, idx).trim().replace(/\t/g, ' ');
          const b = ln.slice(idx + 1).trim().replace(/\t/g, ' ');
          if (f && b) rows.push(`${f}\t${b}\t${tag}`);
        }
      }
      if (!rows.length) throw new ToolEngineError("Provide 'Front | Back' lines.", 'EMPTY_INPUT');
      const tsv = `#separator:tab\n#html:false\n${rows.join('\n')}\n`;
      return {
        stages: [
          { key: 'parse', label: 'Sanitizing fields and deck tags' },
          { key: 'export', label: 'Packaging Anki TSV file' },
        ],
        result: {
          summary: `Exported ${rows.length} Anki TSV card(s) tagged '${tag}'.`,
          preview_kind: 'markdown',
          markdown: `# Anki TSV Deck (${rows.length} Cards)\n\n\`\`\`text\n${tsv}\n\`\`\``,
          code: tsv,
          code_language: 'text',
          metrics: [
            { label: 'Cards', value: String(rows.length) },
            { label: 'Tag', value: tag },
          ],
        },
        artifacts: [{ filename: 'anki-deck.tsv', content: tsv, mimeType: 'text/tab-separated-values', previewKind: 'text', label: 'Anki TSV File' }],
      };
    }

    case 'tfidf_extractive_summarizer': {
      step('analyze', 45, 'Ranking highest-information sentences');
      const txt = getTextParamOrUpload(params, 'text');
      const sents = txt
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 10);
      if (!sents.length) throw new ToolEngineError('Provide multi-sentence study text.', 'EMPTY_INPUT');
      const k = Math.min(sents.length, Math.max(1, Math.round(Number(params.top_k || 2))));
      const tf = new Map<string, number>();
      for (const w of txt.toLowerCase().match(/[a-z]+/g) || []) {
        if (w.length > 3) tf.set(w, (tf.get(w) || 0) + 1);
      }
      const scored = sents.map((s, idx) => {
        const ws = s.toLowerCase().match(/[a-z]+/g) || [];
        const sc = ws.reduce((sum, w) => sum + (tf.get(w) || 0), 0) / Math.max(1, ws.length);
        return { sc, idx, s };
      });
      const top = scored
        .sort((a, b) => b.sc - a.sc)
        .slice(0, k)
        .sort((a, b) => a.idx - b.idx);
      const md = `# Extractive Key Points\n\n${top.map((item) => `- ${item.s}`).join('\n')}`;
      return mdOut('summary-notes.md', md, `Extracted ${top.length} key sentence(s) from ${sents.length} source sentence(s).`, [
        { label: 'Source Sents', value: String(sents.length) },
        { label: 'Extracted', value: String(top.length) },
      ]);
    }

    case 'visual_svg_mind_map': {
      step('analyze', 45, 'Computing radial coordinates for vector mind map');
      const center = escapeHtml(String(params.center || 'Core Topic').trim().slice(0, 32));
      const branches = String(params.branches || '')
        .split(',')
        .map((b) => escapeHtml(b.trim().slice(0, 26)))
        .filter(Boolean)
        .slice(0, 8);
      if (!branches.length) throw new ToolEngineError('Provide comma-separated branches.', 'EMPTY_INPUT');
      const cx = 360;
      const cy = 210;
      const r = 145;
      const lines: string[] = [];
      const nodes: string[] = [];
      branches.forEach((lbl, i) => {
        const ang = (2 * Math.PI * i) / branches.length - Math.PI / 2;
        const nx = Number((cx + r * Math.cos(ang)).toFixed(1));
        const ny = Number((cy + r * Math.sin(ang)).toFixed(1));
        lines.push(`<line x1="${cx}" y1="${cy}" x2="${nx}" y2="${ny}" stroke="#3B82F6" stroke-opacity="0.55" stroke-width="2"/>`);
        nodes.push(`<rect x="${nx - 66}" y="${ny - 18}" width="132" height="36" rx="10" fill="#0B1326" stroke="#60A5FA"/><text x="${nx}" y="${ny + 5}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#F8FAFC">${lbl}</text>`);
      });
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 420"><rect width="720" height="420" rx="18" fill="#060C1A"/>${lines.join('')}<circle cx="${cx}" cy="${cy}" r="56" fill="#2563EB"/><text x="${cx}" y="${cy + 5}" text-anchor="middle" font-family="Outfit, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">${center}</text>${nodes.join('')}</svg>`;
      return {
        stages: [
          { key: 'layout', label: 'Calculating radial geometry' },
          { key: 'svg', label: 'Rendering SVG mind map' },
        ],
        result: {
          summary: `Rendered vector mind map for '${center}' with ${branches.length} branch(es).`,
          preview_kind: 'svg',
          preview_svg: svg,
          metrics: [{ label: 'Branches', value: String(branches.length) }],
        },
        artifacts: [{ filename: 'mind-map.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Mind Map SVG' }],
      };
    }

    case 'spaced_repetition_sm2_planner': {
      step('analyze', 45, 'Scheduling SM-2 retrieval intervals');
      const topic = String(params.topic || 'Study Topic').trim();
      const q = Math.round(Number(params.ease || 4));
      const ef = Math.max(1.3, 2.5 + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
      const intervals = [1, 6];
      for (let i = 0; i < 4; i++) {
        intervals.push(Math.round(intervals[intervals.length - 1] * ef));
      }
      const todayMs = Date.now();
      const dates = intervals.map((d) => new Date(todayMs + d * 86400_000).toISOString().slice(0, 10));
      const md = `# SM-2 Spaced Schedule: ${topic}\n\n- **Ease Factor:** ${ef.toFixed(2)}\n\n${intervals.map((d, i) => `- Review ${i + 1} (+${d}d): **${dates[i]}**`).join('\n')}`;
      return mdOut('sm2-schedule.md', md, `Planned ${intervals.length} SM-2 reviews (EF ${ef.toFixed(2)}) for '${topic}'.`, [
        { label: 'Ease Factor', value: ef.toFixed(2) },
        { label: 'Reviews', value: String(intervals.length) },
      ]);
    }

    case 'cloze_deletion_generator': {
      step('analyze', 45, 'Extracting cloze target keywords');
      const raw = getTextParamOrUpload(params, 'lines');
      const lines = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (!lines.length) throw new ToolEngineError('Provide study sentences.', 'EMPTY_INPUT');
      const quizzes: string[] = [];
      const answers: string[] = [];
      lines.forEach((ln, i) => {
        const m = ln.match(/\*([^*]+)\*/);
        let target: string;
        let q: string;
        if (m) {
          target = m[1];
          q = ln.replace(m[0], '______');
        } else {
          const longWords = (ln.match(/[A-Za-z]{5,}/g) || []).sort((a, b) => b.length - a.length);
          target = longWords[0] || 'concept';
          q = ln.replace(target, '______');
        }
        quizzes.push(`${i + 1}. ${q}`);
        answers.push(`${i + 1}. **${target}**`);
      });
      const md = `# Cloze Active-Recall Quiz\n\n${quizzes.join('\n')}\n\n## Answer Key\n${answers.join('\n')}`;
      return mdOut('cloze-quiz.md', md, `Generated ${quizzes.length} cloze deletion prompt(s).`, [{ label: 'Prompts', value: String(quizzes.length) }]);
    }

    case 'cornell_notes_architect': {
      step('analyze', 45, 'Formatting Cornell two-column notes');
      const topic = String(params.topic || 'Lecture Notes').trim();
      const rows = String(params.notes || '')
        .split(/\r?\n/)
        .filter((l) => l.includes('|'))
        .map((l) => {
          const idx = l.indexOf('|');
          return [l.slice(0, idx).trim(), l.slice(idx + 1).trim()] as const;
        });
      if (!rows.length) throw new ToolEngineError("Use 'Cue | Explanation' lines.", 'EMPTY_INPUT');
      const table = ['| Recall Cue | Detailed Notes |', '|---|---|', ...rows.map(([c, n]) => `| **${c}** | ${n} |`)];
      const md = `# Cornell Notes: ${topic}\n\n${table.join('\n')}\n\n## Bottom Summary\nSynthesizes ${rows.length} core concept(s) for ${topic}.`;
      return mdOut('cornell-notes.md', md, `Formatted Cornell notes for '${topic}' (${rows.length} cues).`, [{ label: 'Cues', value: String(rows.length) }]);
    }

    case 'feynman_clarity_checker': {
      step('analyze', 45, 'Auditing plain-language clarity');
      const txt = getTextParamOrUpload(params, 'explanation');
      const words = txt.match(/[A-Za-z]+/g) || [];
      if (!words.length) throw new ToolEngineError('Enter an explanation.', 'EMPTY_INPUT');
      const longWords = words.filter((w) => w.length >= 12);
      const clarity = Math.max(10, 100 - longWords.length * 8);
      const md = `# Feynman Clarity Score: ${clarity}/100\n\n- **Words:** ${words.length}\n- **Complex 12+ Char Words:** ${longWords.join(', ') || 'None (Crystal Clear)'}`;
      return mdOut('feynman-clarity.md', md, `Feynman clarity score: ${clarity}/100 (${longWords.length} dense term(s)).`, [
        { label: 'Clarity', value: `${clarity}/100` },
        { label: 'Dense Terms', value: String(longWords.length) },
      ]);
    }

    case 'gpa_weighted_grade_planner': {
      step('analyze', 45, 'Solving required final exam score');
      const cur = Number(params.current_pct ?? 84);
      const w = Math.max(0.01, Number(params.final_weight ?? 30) / 100);
      const tgt = Number(params.target_pct ?? 90);
      const needed = Number(((tgt - cur * (1 - w)) / w).toFixed(1));
      const gpaEst = Number(Math.min(4.0, Math.max(0.0, (tgt - 50) / 12.5)).toFixed(2));
      const md = `# Grade Target Plan\n\n- **Required Final Exam Score:** **${needed}%**\n- **Feasibility:** ${needed <= 100 ? 'Achievable' : 'Exceeds 100% (Check Extra Credit)'}\n- **Target 4.0 Scale Equivalent:** ~${gpaEst}`;
      return mdOut('grade-plan.md', md, `Need ${needed}% on final exam (${(w * 100).toFixed(0)}% weight) to reach ${tgt.toFixed(0)}%.`, [
        { label: 'Needed Final', value: `${needed}%` },
        { label: 'Est GPA', value: String(gpaEst) },
      ]);
    }

    case 'pomodoro_focus_architect': {
      step('analyze', 45, 'Scheduling Pomodoro focus blocks');
      const hrs = Math.max(1, Math.round(Number(params.hours || 3)));
      const sprint = String(params.sprint_min || '50') === '50' ? 50 : 25;
      const brk = sprint === 50 ? 10 : 5;
      const blocks = Math.floor((hrs * 60) / (sprint + brk));
      const lines = [`# Deep-Work Schedule (${hrs}h · ${sprint}/${brk} min)`, ''];
      let t = 0;
      for (let b = 1; b <= blocks; b++) {
        lines.push(`- **Block ${b} (${t}–${t + sprint}m):** Focus Sprint -> *${brk}m break*`);
        t += sprint + brk;
      }
      return mdOut('study-blocks.md', lines.join('\n'), `Built ${blocks} ${sprint}/${brk}-min study blocks across ${hrs}h.`, [
        { label: 'Blocks', value: String(blocks) },
        { label: 'Focus Min', value: String(blocks * sprint) },
      ]);
    }

    case 'multiple_choice_quiz_builder': {
      step('analyze', 45, 'Generating zero-JS interactive self-test HTML5 quiz');
      const rows = String(params.items || '')
        .split(/\r?\n/)
        .map((ln) => ln.split('|'))
        .filter((parts) => parts.length >= 3);
      if (!rows.length) throw new ToolEngineError("Use 'Question | Correct | Distractor' per line.", 'INVALID_QUIZ');
      const cards = rows.slice(0, 15).map((parts, idx) => {
        const q = parts[0].trim();
        const ans = parts[1].trim();
        const dist = parts[2].trim();
        return `<div class='q'><h3>${idx + 1}. ${escapeHtml(q)}</h3><p>A) ${escapeHtml(ans)} &nbsp;&nbsp; B) ${escapeHtml(dist)}</p><details><summary>Reveal Verified Answer</summary><strong>${escapeHtml(ans)}</strong></details></div>`;
      });
      const doc = `<!doctype html><html><head><meta charset='utf-8'><style>body{margin:0;padding:24px;font-family:'Plus Jakarta Sans',sans-serif;background:#060C1A;color:#F8FAFC}.q{background:#0B1326;border:1px solid rgba(147,197,253,.2);border-radius:12px;padding:18px;margin-bottom:14px}summary{color:#60A5FA;cursor:pointer;font-weight:600}</style></head><body>${cards.join('')}</body></html>`;
      return {
        stages: [
          { key: 'parse', label: 'Parsing quiz prompts' },
          { key: 'render', label: 'Rendering CSS interactive quiz' },
        ],
        result: {
          summary: `Built interactive ${rows.length}-question practice quiz.`,
          preview_kind: 'html',
          preview_html: doc,
          code: doc,
          code_language: 'html',
          metrics: [{ label: 'Questions', value: String(rows.length) }],
        },
        artifacts: [{ filename: 'practice-quiz.html', content: doc, mimeType: 'text/html', previewKind: 'html', label: 'Interactive Quiz HTML' }],
      };
    }

    case 'mnemonic_acrostic_builder': {
      step('analyze', 45, 'Chunking terms & building acrostic signature');
      const terms = String(params.terms || '')
        .split(/\r?\n/)
        .map((t) => t.trim())
        .filter(Boolean);
      if (!terms.length) throw new ToolEngineError('Enter at least 2 terms.', 'EMPTY_INPUT');
      const acronym = terms.map((t) => t[0].toUpperCase()).join('');
      const chunks: string[] = [];
      for (let i = 0; i < terms.length; i += 3) chunks.push(terms.slice(i, i + 3).join(' · '));
      const md = `# Mnemonic Memory Chunking\n\n- **Acronym Signature:** \`${acronym}\`\n\n## Cognitive Chunks\n${chunks.map((ch, idx) => `- Chunk ${idx + 1}: ${ch}`).join('\n')}`;
      return mdOut('mnemonics.md', md, `Built acronym '${acronym}' and ${chunks.length} memory chunk(s).`, [
        { label: 'Acronym', value: acronym },
        { label: 'Chunks', value: String(chunks.length) },
      ]);
    }

    case 'reading_speed_exam_pacer': {
      step('analyze', 45, 'Calculating textbook completion time');
      const pages = Math.max(1, Math.round(Number(params.pages || 45)));
      const wpm = Math.max(50, Math.round(Number(params.wpm || 200)));
      const totalMins = Math.round((pages * 300) / wpm);
      const md = `# Reading Pacing Plan\n\n- **Total Pages:** ${pages} (~${(pages * 300).toLocaleString()} words)\n- **Estimated Time (${wpm} WPM):** ${totalMins} min (${(totalMins / 60).toFixed(1)} hrs)\n- **With 20% Note Buffer:** ${Math.round(totalMins * 1.2)} min`;
      return mdOut('reading-pace.md', md, `${pages} pages at ${wpm} WPM takes ~${totalMins} min.`, [
        { label: 'Est Minutes', value: String(totalMins) },
        { label: 'With Notes', value: `${Math.round(totalMins * 1.2)} min` },
      ]);
    }

    case 'essay_thesis_outline_critic': {
      step('analyze', 45, 'Checking paragraph structure & transitions');
      const draft = getTextParamOrUpload(params, 'draft');
      const paras = draft
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean);
      if (!paras.length) throw new ToolEngineError('Provide essay paragraphs.', 'EMPTY_INPUT');
      const transitions = paras.filter((p) => /\b(however|therefore|moreover|consequently|because|although)\b/i.test(p)).length;
      const wordCount = paras.reduce((sum, p) => sum + p.split(/\s+/).filter(Boolean).length, 0);
      const md = `# Essay Structural Audit\n\n- **Paragraphs:** ${paras.length}\n- **Logical Transitions Used:** ${transitions}\n- **Word Count:** ${wordCount}`;
      return mdOut('essay-audit.md', md, `Audited ${paras.length} paragraph(s) with ${transitions} logical transition(s).`, [
        { label: 'Paragraphs', value: String(paras.length) },
        { label: 'Transitions', value: String(transitions) },
      ]);
    }

    case 'etymology_affix_analyzer': {
      step('analyze', 45, 'Deconstructing prefixes and suffixes');
      const items = String(params.words || '')
        .split(',')
        .map((w) => w.trim().toLowerCase())
        .filter(Boolean);
      if (!items.length) throw new ToolEngineError('Enter comma-separated words.', 'EMPTY_INPUT');
      const prefixes: Record<string, string> = { a: 'not/without', poly: 'many', tele: 'distant', hyper: 'excessive', sub: 'under', trans: 'across', anti: 'against', syn: 'together' };
      const suffixes: Record<string, string> = { ous: 'characterized by', ic: 'pertaining to', logy: 'study of', metry: 'measurement', tion: 'act/state of', able: 'capable of' };
      const outLines = ['# Morpheme Breakdown', ''];
      for (const w of items.slice(0, 25)) {
        const preHit = Object.entries(prefixes).find(([p]) => w.startsWith(p));
        const sufHit = Object.entries(suffixes).find(([s]) => w.endsWith(s));
        outLines.push(`- **${w}** -> Prefix: ${preHit ? `\`${preHit[0]}-\` (${preHit[1]})` : 'None'} · Suffix: ${sufHit ? `\`-${sufHit[0]}\` (${sufHit[1]})` : 'None'}`);
      }
      return mdOut('morphemes.md', outLines.join('\n'), `Deconstructed morphemes for ${items.length} term(s).`, [{ label: 'Terms', value: String(items.length) }]);
    }

    case 'concept_comparison_svg': {
      step('analyze', 45, 'Rendering side-by-side comparison SVG card');
      const a = escapeHtml(String(params.a_title || 'Concept A').trim().slice(0, 28));
      const b = escapeHtml(String(params.b_title || 'Concept B').trim().slice(0, 28));
      const s = escapeHtml(String(params.shared || 'Shared architecture traits').trim().slice(0, 48));
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 260">
  <rect width="720" height="260" rx="18" fill="#060C1A"/>
  <rect x="28" y="34" width="210" height="192" rx="14" fill="#0B1326" stroke="#2563EB"/>
  <text x="133" y="84" text-anchor="middle" font-family="Outfit, sans-serif" font-size="18" font-weight="700" fill="#93C5FD">${a}</text>
  <rect x="255" y="54" width="210" height="152" rx="14" fill="#1E3A8A" stroke="#60A5FA"/>
  <text x="360" y="106" text-anchor="middle" font-family="Outfit, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">Shared Ground</text>
  <text x="360" y="138" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="12" fill="#E2E8F0">${s.slice(0, 28)}</text>
  <rect x="482" y="34" width="210" height="192" rx="14" fill="#0B1326" stroke="#2563EB"/>
  <text x="587" y="84" text-anchor="middle" font-family="Outfit, sans-serif" font-size="18" font-weight="700" fill="#93C5FD">${b}</text>
</svg>`;
      return {
        stages: [
          { key: 'compose', label: 'Aligning concept columns' },
          { key: 'svg', label: 'Rendering vector card' },
        ],
        result: {
          summary: `Rendered SVG comparison card for '${a}' vs '${b}'.`,
          preview_kind: 'svg',
          preview_svg: svg,
          metrics: [
            { label: 'Left', value: a },
            { label: 'Right', value: b },
          ],
        },
        artifacts: [{ filename: 'concept-compare.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Comparison SVG' }],
      };
    }

    case 'syllabus_milestone_tracker': {
      step('analyze', 45, 'Balancing chapter coverage & recall buffer');
      const chaps = Math.max(1, Math.round(Number(params.chapters || 12)));
      const days = Math.max(2, Math.round(Number(params.days || 20)));
      const studyDays = Math.max(1, Math.round(days * 0.8));
      const reviewDays = Math.max(1, days - studyDays);
      const pace = Number((chaps / studyDays).toFixed(2));
      const md = `# Syllabus Milestone Plan\n\n- **Content Coverage Phase:** ${studyDays} day(s) (${pace} chapter(s)/day)\n- **Pure Mock Exam & Recall Buffer:** ${reviewDays} day(s)`;
      return mdOut('syllabus-plan.md', md, `Cover ${chaps} chapter(s) over ${studyDays} days (${pace}/day) + ${reviewDays}d recall buffer.`, [
        { label: 'Chapters/Day', value: String(pace) },
        { label: 'Recall Buffer', value: `${reviewDays} days` },
      ]);
    }

    case 'formula_reference_card_svg': {
      step('analyze', 45, 'Rendering formula cheat-sheet SVG');
      const pack = params.pack === 'cs' ? 'cs' : 'probability';
      const title = pack === 'cs' ? 'CS &amp; Systems Reference' : 'Probability &amp; Statistics';
      const rows =
        pack === 'cs'
          ? [
              ['Shannon Entropy', 'H(X) = -SUM p(x) log2 p(x)'],
              ["Little's Law", 'L = lambda * W'],
              ['Amdahl Speedup', 'S = 1 / ((1 - P) + P/N)'],
            ]
          : [
              ['Bayes Rule', 'P(A|B) = P(B|A)P(A) / P(B)'],
              ['Standard Error', 'SE = sigma / sqrt(n)'],
              ['Z-Score', 'Z = (x - mu) / sigma'],
            ];
      const txt = rows
        .map(([k, v], i) => `<text x="48" y="${105 + i * 46}" font-family="monospace" font-size="16" fill="#93C5FD">${escapeHtml(k)}: <tspan fill="#F8FAFC">${escapeHtml(v)}</tspan></text>`)
        .join('');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 250"><rect width="680" height="250" rx="18" fill="#060C1A"/><text x="48" y="54" font-family="Outfit, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">${title}</text>${txt}</svg>`;
      return {
        stages: [
          { key: 'select', label: 'Loading domain formula set' },
          { key: 'svg', label: 'Rendering SVG reference card' },
        ],
        result: {
          summary: `Rendered ${pack === 'cs' ? 'CS & Systems Reference' : 'Probability & Statistics'} formula cheat-sheet SVG.`,
          preview_kind: 'svg',
          preview_svg: svg,
          metrics: [{ label: 'Formulas', value: String(rows.length) }],
        },
        artifacts: [{ filename: 'formula-card.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Formula Sheet SVG' }],
      };
    }

    case 'bilingual_vocab_flash_table': {
      step('analyze', 45, 'Formatting bilingual study table');
      const rows = String(params.rows || '')
        .split(/\r?\n/)
        .filter((l) => l.includes('|'))
        .map((l) => l.split('|').map((c) => c.trim()));
      if (!rows.length) throw new ToolEngineError("Use 'Term | Translation | Example' format.", 'EMPTY_INPUT');
      const tbl = ['| Term | Translation | Example Context |', '|---|---|---|'];
      for (const r of rows) {
        while (r.length < 3) r.push('—');
        tbl.push(`| **${r[0]}** | ${r[1]} | ${r[2]} |`);
      }
      return mdOut('vocab-sheet.md', `# Bilingual Vocabulary Sheet\n\n${tbl.join('\n')}`, `Compiled bilingual study table (${rows.length} entries).`, [{ label: 'Entries', value: String(rows.length) }]);
    }

    case 'interleaved_study_rotator': {
      step('analyze', 45, 'Building interleaved subject rotation');
      const subs = String(params.subjects || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (subs.length < 2) throw new ToolEngineError('Enter at least 2 comma-separated subjects to interleave.', 'NEED_MULTIPLE_SUBJECTS');
      const n = Math.max(2, Math.round(Number(params.slots || 8)));
      const plan = Array.from({ length: n }, (_, i) => `- Slot ${i + 1}: **${subs[i % subs.length]}** (Active Problem Set)`);
      return mdOut('interleaved-plan.md', `# Interleaved Practice Schedule\n\n${plan.join('\n')}`, `Interleaved ${subs.length} subjects across ${n} practice slot(s).`, [
        { label: 'Subjects', value: String(subs.length) },
        { label: 'Slots', value: String(n) },
      ]);
    }

    default:
      return null;
  }
}
