import crypto from 'node:crypto';
import { ToolEngineError, escapeHtml, hexToRgb } from './engine';
import type { ArtifactSpec, Phase1ExecutionOutput, StageReporter } from './phase1Executors';

function mdResult(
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
      { key: 'process', label: 'Executing deterministic workflow engine' },
      { key: 'package', label: 'Packaging output artifacts' },
    ],
    result,
    artifacts,
  };
}

function getUploadedOrText(params: Record<string, unknown>, field: string): string {
  if (typeof params.file_base64 === 'string' && params.file_base64.trim()) {
    try {
      const dec = Buffer.from(params.file_base64, 'base64').toString('utf-8').trim();
      if (dec) return dec;
    } catch {
      // fallback
    }
  }
  return String(params[field] ?? '').trim();
}

function parseTimestampSec(ts: string): number {
  const parts = ts.trim().split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return -1;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return -1;
}

function formatMsTimestamp(ms: number, vtt: boolean): string {
  const clamped = Math.max(0, Math.round(ms));
  const h = Math.floor(clamped / 3_600_000);
  const m = Math.floor((clamped % 3_600_000) / 60_000);
  const s = Math.floor((clamped % 60_000) / 1000);
  const rem = clamped % 1000;
  const sep = vtt ? '.' : ',';
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${sep}${String(rem).padStart(3, '0')}`;
}

function parseCueMs(raw: string): number {
  const m = raw.trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[.,](\d{3})$/);
  if (!m) return -1;
  return Number(m[1]) * 3_600_000 + Number(m[2]) * 60_000 + Number(m[3]) * 1000 + Number(m[4]);
}

function wrapTextLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars) {
      if (cur) lines.push(cur);
      cur = w;
    } else {
      cur = (cur + ' ' + w).trim();
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export async function executePhase5Tool(
  toolId: string,
  params: Record<string, unknown>,
  report?: StageReporter
): Promise<Phase1ExecutionOutput | null> {
  report?.('process', 35, `Running ${toolId}`);

  // =========================================================================
  // CATEGORY 13: CONTENT AUTOMATION & SOCIAL GROWTH
  // =========================================================================
  if (toolId === 'social_1to5_repurposer') {
    const src = String(params.source_text || '').trim();
    if (!src) throw new ToolEngineError('Source content is required.', 'EMPTY_SOURCE');
    const tone = String(params.tone || 'analytical');
    const audience = String(params.audience || 'Product & Engineering Teams');
    const sentences = src.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
    const lead = sentences[0] || src.slice(0, 140);
    const body = sentences.slice(1, 4);
    const md = [
      `# 1-to-5 Multi-Platform Content Pack (${tone})`,
      `- **Audience:** ${audience}`,
      '',
      '## 1. LinkedIn Post',
      `${lead}\n\n${body.map((b) => `• ${b}`).join('\n')}\n\nWhat is the first friction point your team removed this quarter?`,
      '',
      '## 2. X / Mastodon Thread (3 Posts)',
      `1/3 ${lead.slice(0, 240)}`,
      `2/3 ${(body[0] || lead).slice(0, 240)}`,
      `3/3 ${(body[1] || 'Ship smaller loops, measure outcomes, and keep documentation sharp.').slice(0, 240)}`,
      '',
      '## 3. Newsletter Blurb',
      `**Key Takeaway:** ${lead} ${body.join(' ')}`,
      '',
      '## 4. 45-Second Short Video Script',
      `[HOOK 0–5s] ${lead}\n[CORE 5–35s] ${body.join(' ')}\n[CTA 35–45s] Save this workflow and test one change in your next sprint.`,
      '',
      '## 5. Carousel Outline',
      `- Slide 1 (Cover): ${lead.slice(0, 72)}`,
      ...body.map((b, i) => `- Slide ${i + 2}: ${b}`),
      `- Slide ${body.length + 2} (Action): Implement step one today.`,
    ].join('\n');
    return mdResult('repurposed-5channel-pack.md', md, `Repurposed source draft into 5 tailored channels (${sentences.length} core sentences).`, [
      { label: 'Channels', value: '5' },
      { label: 'Voice', value: tone },
      { label: 'Source Words', value: String(src.split(/\s+/).length) },
    ]);
  }

  if (toolId === 'youtube_chapter_validator') {
    const raw = String(params.chapters_text || '').trim();
    if (!raw) throw new ToolEngineError('Provide at least 3 chapter lines.', 'EMPTY_CHAPTERS');
    const totalSec = parseTimestampSec(String(params.total_duration || '10:00'));
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const parsed: Array<{ ts: string; sec: number; title: string }> = [];
    const issues: string[] = [];

    for (const line of lines) {
      const m = line.match(/^(\d{1,2}:\d{2}(?::\d{2})?)\s+(.+)$/);
      if (!m) {
        issues.push(`Malformed line: "${line}" (expected MM:SS Title)`);
        continue;
      }
      const sec = parseTimestampSec(m[1]);
      parsed.push({ ts: m[1], sec, title: m[2].trim() });
    }
    if (parsed.length < 3) issues.push('YouTube requires at least 3 timestamps for chapters to activate.');
    if (parsed[0] && parsed[0].sec !== 0) issues.push(`First chapter must start at 00:00 (found ${parsed[0].ts}).`);
    for (let i = 1; i < parsed.length; i++) {
      const diff = parsed[i].sec - parsed[i - 1].sec;
      if (diff <= 0) issues.push(`Non-ascending timestamp at "${parsed[i].ts} ${parsed[i].title}".`);
      else if (diff < 10) issues.push(`Chapter "${parsed[i - 1].title}" is only ${diff}s long (YouTube minimum is 10s).`);
    }
    if (totalSec > 0 && parsed.length > 0 && parsed[parsed.length - 1].sec >= totalSec) {
      issues.push('Final chapter timestamp exceeds or equals video duration.');
    }

    const cleanBlock = parsed.map((p) => `${p.ts} ${p.title}`).join('\n');
    const md = [
      '# YouTube Chapters Validation Report',
      `- **Status:** ${issues.length === 0 ? 'PASS — Ready for YouTube Description' : `NEEDS FIX (${issues.length} issue(s))`}`,
      `- **Chapters Parsed:** ${parsed.length}`,
      '',
      ...(issues.length ? ['## Validation Issues', ...issues.map((i) => `- ${i}`), ''] : []),
      '## Normalized Description Block',
      '```text',
      cleanBlock,
      '```',
    ].join('\n');
    return mdResult('youtube-chapters.md', md, issues.length === 0 ? `All ${parsed.length} YouTube chapters passed validation.` : `Found ${issues.length} chapter validation issue(s).`, [
      { label: 'Chapters', value: String(parsed.length) },
      { label: 'Issues', value: String(issues.length) },
      { label: 'Status', value: issues.length === 0 ? 'Pass' : 'Needs Fix' },
    ], cleanBlock, 'text');
  }

  if (toolId === 'srt_vtt_caption_shifter') {
    const raw = getUploadedOrText(params, 'captions_text');
    if (!raw) throw new ToolEngineError('Provide SRT/VTT caption text or upload a subtitle file.', 'EMPTY_CAPTIONS');
    const offsetMs = Number(params.offset_ms ?? 0);
    const toVtt = String(params.output_format || 'vtt').toLowerCase() === 'vtt';
    const timeRe = /(\d{1,2}:\d{2}:\d{2}[.,]\d{3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[.,]\d{3})/g;
    let cueCount = 0;
    const body = raw.replace(/^WEBVTT[^\n]*\n*/i, '').replace(timeRe, (_m, startStr: string, endStr: string) => {
      cueCount += 1;
      const sMs = parseCueMs(startStr) + offsetMs;
      const eMs = Math.max(sMs + 200, parseCueMs(endStr) + offsetMs);
      return `${formatMsTimestamp(sMs, toVtt)} --> ${formatMsTimestamp(eMs, toVtt)}`;
    });
    if (cueCount === 0) {
      throw new ToolEngineError('No valid SRT/VTT timestamp cues detected.', 'INVALID_CAPTIONS', 'Use HH:MM:SS,mmm --> HH:MM:SS,mmm lines.');
    }
    const output = toVtt ? `WEBVTT\n\n${body.trim()}\n` : `${body.trim()}\n`;
    const ext = toVtt ? 'vtt' : 'srt';
    return mdResult(
      `shifted-captions.${ext}.md`,
      `# Shifted Captions (${ext.toUpperCase()})\n\nApplied **${offsetMs >= 0 ? '+' : ''}${offsetMs} ms** offset across **${cueCount}** caption cues.\n\n\`\`\`text\n${output}\`\`\``,
      `Shifted ${cueCount} cues by ${offsetMs} ms and exported as ${ext.toUpperCase()}.`,
      [
        { label: 'Cues Shifted', value: String(cueCount) },
        { label: 'Offset', value: `${offsetMs} ms` },
        { label: 'Format', value: ext.toUpperCase() },
      ],
      output,
      'text',
      [{ filename: `captions-shifted.${ext}`, content: output, mimeType: toVtt ? 'text/vtt' : 'application/x-subrip', previewKind: 'text', label: `Download .${ext.toUpperCase()}` }]
    );
  }

  if (toolId === 'social_carousel_architect') {
    const title = String(params.deck_title || '4 Habits of High-Output Teams').trim();
    const accent = String(params.accent || '#2563EB');
    hexToRgb(accent);
    const points = String(params.slides_text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 4);
    const cards = [
      { idx: '01', head: title, body: 'Swipe through this structured playbook.' },
      ...points.slice(0, 3).map((p, i) => ({ idx: `0${i + 2}`, head: `Principle 0${i + 1}`, body: p })),
    ];
    const cardSvgs = cards.map((c, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 32 + col * 416;
      const y = 32 + row * 280;
      const lines = wrapTextLines(c.body, 34).slice(0, 4);
      const headLines = wrapTextLines(c.head, 24).slice(0, 2);
      return `<g transform="translate(${x},${y})">
        <rect width="388" height="248" rx="16" fill="#0B1326" stroke="${accent}" stroke-opacity="0.45"/>
        <rect x="24" y="24" width="44" height="24" rx="6" fill="${accent}"/>
        <text x="46" y="40" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">${c.idx}</text>
        ${headLines.map((l, i) => `<text x="24" y="${84 + i * 24}" font-family="Outfit,sans-serif" font-size="19" font-weight="700" fill="#F8FAFC">${escapeHtml(l)}</text>`).join('')}
        ${lines.map((l, i) => `<text x="24" y="${142 + i * 20}" font-family="Plus Jakarta Sans,sans-serif" font-size="13" fill="#CBD5E1">${escapeHtml(l)}</text>`).join('')}
      </g>`;
    }).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 868 592"><rect width="868" height="592" fill="#060C1A"/>${cardSvgs}</svg>`;
    return {
      stages: [{ key: 'compose', label: 'Laying out carousel slides' }, { key: 'export', label: 'Rendering SVG storyboard' }],
      result: {
        summary: `Rendered ${cards.length}-slide carousel storyboard sheet (${accent}).`,
        preview_kind: 'svg',
        preview_svg: svg,
        code: svg,
        code_language: 'xml',
        metrics: [{ label: 'Slides', value: String(cards.length) }, { label: 'Accent', value: accent }, { label: 'Format', value: 'SVG Sheet' }],
      },
      artifacts: [{ filename: 'carousel-storyboard.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Carousel SVG' }],
    };
  }

  if (toolId === 'x_thread_splitter_workbench') {
    const draft = String(params.draft_text || '').trim();
    if (!draft) throw new ToolEngineError('Draft text is required.', 'EMPTY_DRAFT');
    const limit = Math.max(120, Number(params.limit || 280));
    const sentences = draft.split(/(?<=[.!?])\s+/).filter(Boolean);
    const chunks: string[] = [];
    let cur = '';
    const budget = limit - 8;
    for (const s of sentences) {
      if ((cur + ' ' + s).trim().length > budget) {
        if (cur) chunks.push(cur.trim());
        cur = s.length > budget ? s.slice(0, budget) : s;
      } else {
        cur = (cur + ' ' + s).trim();
      }
    }
    if (cur) chunks.push(cur.trim());
    const formatted = chunks.map((c, i) => `${i + 1}/${chunks.length} ${c}`);
    const md = `# Thread Split (${chunks.length} posts · max ${limit} chars)\n\n${formatted.map((p, i) => `### Post ${i + 1} (${p.length}/${limit} chars)\n${p}`).join('\n\n')}`;
    return mdResult('thread-posts.md', md, `Split draft into ${chunks.length} character-safe posts (limit ${limit}).`, [
      { label: 'Total Posts', value: String(chunks.length) },
      { label: 'Char Limit', value: String(limit) },
      { label: 'Longest Post', value: `${Math.max(...formatted.map((p) => p.length))} chars` },
    ], formatted.join('\n\n---\n\n'), 'text');
  }

  if (toolId === 'newsletter_issue_html_builder') {
    const pub = escapeHtml(String(params.pub_name || 'Acme Weekly Dispatch'));
    const subject = escapeHtml(String(params.issue_title || 'Weekly Systems Dispatch'));
    const accent = String(params.accent || '#2563EB');
    hexToRgb(accent);
    const sections = String(params.body_points || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
      const [h, b] = line.split('|').map((x) => x.trim());
      return { h: escapeHtml(h || 'Highlight'), b: escapeHtml(b || line) };
    });
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${subject}</title></head><body style="margin:0;padding:24px;background:#F1F5F9;font-family:Arial,Helvetica,sans-serif;color:#0F172A;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#FFFFFF;border-radius:12px;overflow:hidden;border:1px solid #E2E8F0;">
<tr><td style="background:${accent};color:#FFFFFF;padding:24px 28px;"><div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">${pub}</div><h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;">${subject}</h1></td></tr>
<tr><td style="padding:24px 28px;">${sections.map((s) => `<div style="margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid #E2E8F0;"><h2 style="margin:0 0 6px;font-size:16px;color:#0F172A;">${s.h}</h2><p style="margin:0;font-size:14px;line-height:1.6;color:#475569;">${s.b}</p></div>`).join('')}</td></tr>
<tr><td style="padding:16px 28px;background:#F8FAFC;font-size:12px;color:#64748B;">Sent by ${pub} · Unsubscribe anytime</td></tr>
</table></body></html>`;
    return {
      stages: [{ key: 'compose', label: 'Compiling inline-CSS newsletter' }, { key: 'export', label: 'Packaging HTML issue' }],
      result: {
        summary: `Built responsive email-safe newsletter issue with ${sections.length} section(s).`,
        preview_kind: 'html',
        preview_html: html,
        code: html,
        code_language: 'html',
        metrics: [{ label: 'Sections', value: String(sections.length) }, { label: 'Max Width', value: '600px' }, { label: 'Payload', value: `${html.length} B` }],
      },
      artifacts: [{ filename: 'newsletter-issue.html', content: html, mimeType: 'text/html', previewKind: 'html', label: 'Newsletter HTML' }],
    };
  }

  if (toolId === 'hook_angle_variant_lab') {
    const topic = String(params.topic || 'Workflow automation').trim();
    const metric = String(params.metric || '34% faster delivery').trim();
    const variants = [
      ['Metric Lead', `How ${topic.toLowerCase()} drove ${metric} without adding headcount.`],
      ['Contrarian', `Stop treating ${topic.toLowerCase()} as a side project — here is what actually moves the needle.`],
      ['Blueprint', `The 3-step checklist we use for ${topic.toLowerCase()} (${metric}).`],
      ['Mistake Audit', `3 silent mistakes that stall ${topic.toLowerCase()} — and the 10-minute fix for each.`],
      ['Before / After', `Before: manual guesswork. After ${topic.toLowerCase()}: ${metric}.`],
      ['Question', `What changes when ${topic.toLowerCase()} becomes your default team habit?`],
    ];
    const md = `# 6 Opening Hook Angles\n\n${variants.map(([k, v]) => `- **${k}:** ${v}`).join('\n')}`;
    return mdResult('hook-variants.md', md, `Generated 6 structured hook variants for "${topic}".`, [
      { label: 'Variants', value: '6' },
      { label: 'Proof Metric', value: metric.slice(0, 24) },
    ]);
  }

  if (toolId === 'hashtag_cluster_optimizer') {
    const seeds = String(params.keywords || '').split(',').map((s) => s.trim()).filter(Boolean);
    const platform = String(params.platform || 'linkedin');
    const maxTags = platform === 'instagram' ? 12 : platform === 'youtube' ? 6 : 5;
    const camel = (s: string) => '#' + s.split(/\s+/).map((w) => w.replace(/[^a-zA-Z0-9]/g, '')).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join('');
    const unique = Array.from(new Set(seeds.map(camel).filter((t) => t.length > 1))).slice(0, maxTags);
    const md = `# Accessible CamelCase Hashtag Set (${platform})\n\n${unique.join(' ')}\n\n- **Recommended Cap:** ${maxTags} tags\n- **Accessibility:** CamelCase ensures screen readers pronounce multi-word hashtags clearly.`;
    return mdResult('hashtags.md', md, `Formatted ${unique.length} accessible CamelCase hashtags for ${platform}.`, [
      { label: 'Platform', value: platform },
      { label: 'Tags', value: `${unique.length}/${maxTags}` },
    ], unique.join(' '), 'text');
  }

  if (toolId === 'linkedin_post_formatter') {
    const text = String(params.post_text || '').trim();
    if (!text) throw new ToolEngineError('Post draft is required.', 'EMPTY_POST');
    const fold = text.slice(0, 210);
    const paras = text.split(/\n\s*\n/).filter(Boolean);
    const md = `# LinkedIn Fold & Readability Audit\n\n## Above-the-Fold Preview (First 210 Characters)\n> ${fold}${text.length > 210 ? ' ...see more' : ''}\n\n- **Total Characters:** ${text.length} / 3,000\n- **Paragraph Blocks:** ${paras.length}\n- **Readability Verdict:** ${paras.length >= 3 ? 'Clean scannable rhythm' : 'Add line breaks every 2–3 sentences for mobile readers'}`;
    return mdResult('linkedin-audit.md', md, `Audited LinkedIn draft (${text.length} chars, ${paras.length} blocks).`, [
      { label: 'Characters', value: `${text.length}/3000` },
      { label: 'Fold Cutoff', value: text.length > 210 ? 'Truncated at 210' : 'Fully Visible' },
      { label: 'Blocks', value: String(paras.length) },
    ]);
  }

  if (toolId === 'podcast_show_notes_compiler') {
    const text = getUploadedOrText(params, 'outline_text');
    const title = String(params.episode_title || 'Podcast Episode');
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const chapters = lines.filter((l) => /^\d{1,2}:\d{2}/.test(l));
    const md = `# ${title}\n\n## Episode Overview\n${lines.slice(0, 3).join(' ')}\n\n## Timestamped Chapters\n${(chapters.length ? chapters : ['00:00 Episode Introduction']).map((c) => `- ${c}`).join('\n')}\n\n## Listener Takeaways\n${lines.map((l) => `- ${l.replace(/^\d{1,2}:\d{2}\s*/, '')}`).join('\n')}`;
    return mdResult('show-notes.md', md, `Compiled show notes with ${chapters.length} timestamped chapter(s).`, [
      { label: 'Chapters', value: String(chapters.length) },
      { label: 'Notes Lines', value: String(lines.length) },
    ]);
  }

  if (toolId === 'editorial_content_calendar_csv') {
    const pillars = String(params.pillars || 'Tutorials, Benchmarks').split(',').map((s) => s.trim()).filter(Boolean);
    const perWeek = Math.max(1, Math.min(7, Number(params.cadence || 3)));
    const start = new Date(String(params.start_date || '2026-01-05') + 'T00:00:00Z');
    const baseTime = Number.isNaN(start.getTime()) ? Date.UTC(2026, 0, 5) : start.getTime();
    const channels = ['LinkedIn', 'Newsletter', 'Blog + X', 'Short Video'];
    const rows: string[][] = [['Date', 'Pillar', 'Channel', 'Status']];
    const stepDays = Math.max(1, Math.floor(7 / perWeek));
    for (let i = 0; i < perWeek * 4; i++) {
      const dt = new Date(baseTime + i * stepDays * 86_400_000).toISOString().slice(0, 10);
      rows.push([dt, pillars[i % pillars.length], channels[i % channels.length], 'Planned']);
    }
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const md = `# 30-Day Editorial Calendar (${rows.length - 1} Slots)\n\n| Date | Pillar | Channel | Status |\n|---|---|---|---|\n${rows.slice(1).map((r) => `| ${r.join(' | ')} |`).join('\n')}`;
    return mdResult('editorial-calendar.md', md, `Generated ${rows.length - 1} publishing slots across ${pillars.length} pillars.`, [
      { label: 'Total Slots', value: String(rows.length - 1) },
      { label: 'Cadence', value: `${perWeek}x / week` },
    ], csv, 'csv', [{ filename: 'editorial-calendar.csv', content: csv, mimeType: 'text/csv', previewKind: 'text', label: 'Calendar CSV' }]);
  }

  if (toolId === 'cta_microcopy_ab_matrix') {
    const product = String(params.product || 'Workspace Kit');
    const goal = String(params.goal || 'trial');
    const pairs: Array<[string, string]> = goal === 'download'
      ? [[`Download ${product}`, 'Instant PDF & templates · No spam'], ['Get the Free Kit', 'Ready to customize in 2 minutes'], ['Send Me the Guide', 'Includes full worked examples']]
      : goal === 'demo'
        ? [['Book 15-Min Walkthrough', 'Live technical Q&A · Zero sales deck'], ['Schedule Strategy Call', 'Pick a slot that fits your timezone'], ['See Live Architecture', 'Tailored to your current stack']]
        : [[`Start ${product} Free`, 'No credit card required · Ready in 30s'], ['Launch Interactive Sandbox', 'Run real datasets immediately'], ['Try It Live Now', 'Export clean code on day one']];
    const md = `# CTA A/B Variant Matrix (${goal})\n\n| Variant | Primary Button | Friction-Reducer Subline | Button Chars |\n|---|---|---|---|\n${pairs.map(([b, s], i) => `| V${i + 1} | **${b}** | ${s} | ${b.length} |`).join('\n')}`;
    return mdResult('cta-matrix.md', md, `Generated ${pairs.length} high-clarity CTA button & subline pairs.`, [
      { label: 'Variants', value: String(pairs.length) },
      { label: 'Goal', value: goal },
    ]);
  }

  if (toolId === 'social_bio_character_studio') {
    const role = String(params.role || 'Acme Studio').trim();
    const proof = String(params.proof || 'Privacy-first web tools').trim();
    const url = String(params.cta_url || 'example.com').trim();
    const full = `${role} — ${proof}. ${url}`;
    const platforms = [
      ['Instagram', 150],
      ['X / Twitter', 160],
      ['GitHub', 160],
      ['LinkedIn Headline', 220],
    ] as const;
    const md = `# Synchronized Cross-Platform Bios\n\n${platforms.map(([p, lim]) => {
      const bio = full.length <= lim ? full : `${full.slice(0, lim - 1)}…`;
      return `### ${p} (${bio.length}/${lim} chars)\n\`${bio}\``;
    }).join('\n\n')}`;
    return mdResult('social-bios.md', md, `Compiled profile bios across 4 channels within exact limits.`, [
      { label: 'Channels', value: '4' },
      { label: 'Base Length', value: `${full.length} chars` },
    ]);
  }

  if (toolId === 'utm_social_campaign_matrix') {
    const base = String(params.base_url || 'https://example.com/launch').trim();
    const camp = String(params.campaign || 'launch').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
    const content = String(params.content_tag || 'hero').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
    const sources = [
      ['linkedin', 'social'],
      ['x', 'social'],
      ['youtube', 'video'],
      ['newsletter', 'email'],
    ];
    const rows = sources.map(([src, med]) => {
      const u = new URL(base.startsWith('http') ? base : `https://${base}`);
      u.searchParams.set('utm_source', src);
      u.searchParams.set('utm_medium', med);
      u.searchParams.set('utm_campaign', camp);
      u.searchParams.set('utm_content', content);
      return { src, med, url: u.toString() };
    });
    const csv = ['source,medium,campaign,url', ...rows.map((r) => `${r.src},${r.med},${camp},${r.url}`)].join('\n');
    const md = `# Social Campaign UTM Matrix\n\n${rows.map((r) => `- **${r.src} (${r.med}):** ${r.url}`).join('\n')}`;
    return mdResult('utm-matrix.md', md, `Built ${rows.length} normalized UTM URLs for campaign "${camp}".`, [
      { label: 'Links', value: String(rows.length) },
      { label: 'Campaign', value: camp },
    ], csv, 'csv', [{ filename: 'utm-links.csv', content: csv, mimeType: 'text/csv', previewKind: 'text', label: 'UTM CSV' }]);
  }

  if (toolId === 'video_script_pacing_estimator') {
    const text = String(params.script_text || '').trim();
    if (!text) throw new ToolEngineError('Script copy is required.', 'EMPTY_SCRIPT');
    const words = text.split(/\s+/).filter(Boolean).length;
    const wpm = Math.max(80, Number(params.wpm || 145));
    const sec = Math.round((words / wpm) * 60);
    const fmt = (s: number) => `${Math.floor(s / 60)}m ${s % 60}s`;
    const md = `# Spoken Script Timing Report\n\n- **Word Count:** ${words}\n- **At ${wpm} WPM (Selected):** ${fmt(sec)} (${sec}s)\n- **Measured Pace (120 WPM):** ${fmt(Math.round((words / 120) * 60))}\n- **Energetic Pace (170 WPM):** ${fmt(Math.round((words / 170) * 60))}\n- **60s Shorts/Reels Fit:** ${sec <= 60 ? 'Fits comfortably inside 60 seconds' : `Trim ~${Math.ceil(((sec - 60) / 60) * wpm)} words to fit under 60s`}`;
    return mdResult('script-pacing.md', md, `Estimated ${fmt(sec)} runtime for ${words} words at ${wpm} WPM.`, [
      { label: 'Words', value: String(words) },
      { label: 'Runtime', value: fmt(sec) },
      { label: 'Shorts Fit', value: sec <= 60 ? 'Under 60s' : 'Over 60s' },
    ]);
  }

  if (toolId === 'sponsor_media_kit_builder') {
    const ch = escapeHtml(String(params.channel_name || 'Acme Brief'));
    const subs = escapeHtml(String(params.subscribers || '48,000 Subscribers'));
    const eng = escapeHtml(String(params.open_rate || '46% Open Rate'));
    const rate = escapeHtml(String(params.rate_primary || '$1,250 / issue'));
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${ch} — Media Kit</title><style>body{font-family:system-ui,sans-serif;background:#060C1A;color:#F8FAFC;margin:0;padding:40px 24px}.wrap{max-width:780px;margin:0 auto}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin:28px 0}.card{background:#0B1326;border:1px solid #1E293B;border-radius:12px;padding:20px}.lbl{font-size:12px;color:#94A3B8;text-transform:uppercase}.val{font-size:22px;font-weight:700;margin-top:6px;color:#60A5FA}</style></head><body><div class="wrap"><p style="color:#60A5FA;font-size:13px;font-weight:600">SPONSORSHIP MEDIA KIT</p><h1 style="margin:6px 0 10px">${ch}</h1><p style="color:#CBD5E1">Reach technical decision-makers and builders with crisp native sponsorship placements.</p><div class="grid"><div class="card"><div class="lbl">Audience</div><div class="val">${subs}</div></div><div class="card"><div class="lbl">Engagement</div><div class="val">${eng}</div></div><div class="card"><div class="lbl">Primary Slot</div><div class="val">${rate}</div></div></div></div></body></html>`;
    return {
      stages: [{ key: 'compose', label: 'Building sponsor media kit' }, { key: 'export', label: 'Exporting HTML5 deck' }],
      result: { summary: `Generated print-ready HTML5 sponsor media kit for ${ch}.`, preview_kind: 'html', preview_html: html, code: html, code_language: 'html', metrics: [{ label: 'Audience', value: subs }, { label: 'Primary Rate', value: rate }] },
      artifacts: [{ filename: 'sponsor-media-kit.html', content: html, mimeType: 'text/html', previewKind: 'html', label: 'Media Kit HTML' }],
    };
  }

  if (toolId === 'quote_card_svg_generator') {
    const q = String(params.quote_text || 'Clarity scales faster than complexity.').trim();
    const author = String(params.author || 'Acme Studio').trim();
    const theme = String(params.theme || 'midnight');
    const bg = theme === 'ivory' ? '#F8FAFC' : theme === 'slate' ? '#1E293B' : '#060C1A';
    const fg = theme === 'ivory' ? '#0F172A' : '#F8FAFC';
    const lines = wrapTextLines(q, 38).slice(0, 5);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 480"><rect width="900" height="480" rx="20" fill="${bg}"/><rect x="36" y="36" width="828" height="408" rx="14" fill="none" stroke="#2563EB" stroke-opacity="0.35"/><text x="72" y="112" font-family="Georgia,serif" font-size="64" fill="#2563EB">“</text>${lines.map((l, i) => `<text x="72" y="${172 + i * 44}" font-family="Outfit,system-ui,sans-serif" font-size="30" font-weight="600" fill="${fg}">${escapeHtml(l)}</text>`).join('')}<text x="72" y="404" font-family="Plus Jakarta Sans,sans-serif" font-size="16" font-weight="600" fill="#60A5FA">— ${escapeHtml(author)}</text></svg>`;
    return {
      stages: [{ key: 'render', label: 'Composing typographic quote card' }],
      result: { summary: `Rendered ${theme} quote card SVG (${lines.length} wrapped lines).`, preview_kind: 'svg', preview_svg: svg, code: svg, code_language: 'xml', metrics: [{ label: 'Theme', value: theme }, { label: 'Lines', value: String(lines.length) }] },
      artifacts: [{ filename: 'quote-card.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Quote Card SVG' }],
    };
  }

  if (toolId === 'community_poll_question_kit') {
    const topic = String(params.topic || 'Release bottlenecks').trim();
    const opts = String(params.options_csv || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 4);
    const md = `# Community Poll Kit\n\n**Question:** What is your biggest challenge with ${topic}?\n\n${opts.map((o, i) => `- Option ${i + 1}: **${o}** (${o.length}/30 chars ${o.length <= 30 ? 'OK' : 'Trim'})`).join('\n')}\n\n**Pinned Follow-Up Prompt:** Reply with the one tool or habit that improved this most for your team.`;
    return mdResult('community-poll.md', md, `Prepared ${opts.length}-option poll with 30-char limit checks.`, [{ label: 'Options', value: String(opts.length) }]);
  }

  if (toolId === 'content_decay_refresh_planner') {
    const rows = String(params.rows_text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
      const [title, ageS, visitsS, trendS] = line.split('|').map((s) => s.trim());
      const age = Number(ageS || 12);
      const visits = Number(visitsS || 1000);
      const trend = Number(trendS || 0);
      const priority = Math.round((visits / 100) * (trend < 0 ? Math.abs(trend) / 10 : 0.3) + age * 1.5);
      return { title, age, visits, trend, priority };
    }).sort((a, b) => b.priority - a.priority);
    const md = `# Evergreen Refresh Priority Queue\n\n| Rank | Article | Age (mo) | Monthly Visits | Trend | Priority Score |\n|---|---|---|---|---|---|\n${rows.map((r, i) => `| #${i + 1} | ${r.title} | ${r.age} | ${r.visits} | ${r.trend}% | **${r.priority}** |`).join('\n')}`;
    return mdResult('refresh-queue.md', md, `Ranked ${rows.length} articles; top candidate is "${rows[0]?.title || 'N/A'}".`, [
      { label: 'Articles Audited', value: String(rows.length) },
      { label: 'Top Priority', value: rows[0]?.title.slice(0, 24) || 'N/A' },
    ]);
  }

  if (toolId === 'press_release_wire_formatter') {
    const company = String(params.company || 'Acme Studio');
    const city = String(params.city || 'AUSTIN, TX');
    const head = String(params.headline || 'Major Release Announced');
    const quote = String(params.quote || 'Built for reliable everyday teams.');
    const md = `**FOR IMMEDIATE RELEASE**\n\n# ${head}\n\n**${city}** — ${company} today announced the availability of its latest platform milestone designed to streamline engineering and operations workflows.\n\n> "${quote}" — Leadership Team, ${company}\n\n## About ${company}\n${company} builds high-clarity, privacy-first software utilities for modern teams.\n\n**Media Contact:** press@example.com\n\n###`;
    return mdResult('press-release.md', md, `Formatted AP-style press release for ${company}.`, [{ label: 'Dateline', value: city }, { label: 'Wire End', value: '###' }]);
  }

  // =========================================================================
  // CATEGORY 14: WORKFLOW AUTOMATION & INTEGRATIONS
  // =========================================================================
  if (toolId === 'n8n_workflow_json_builder') {
    const tpl = String(params.template || 'webhook_slack');
    const name = String(params.workflow_name || 'Solviqua Workflow');
    const slug = String(params.webhook_path || 'events').replace(/[^a-zA-Z0-9_-]/g, '');
    const triggerNode = tpl === 'cron_rss_digest'
      ? { id: 'n1', name: 'Schedule Trigger', type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1, position: [240, 300], parameters: { rule: { interval: [{ field: 'hours', hoursInterval: 6 }] } } }
      : { id: 'n1', name: 'Webhook Trigger', type: 'n8n-nodes-base.webhook', typeVersion: 1, position: [240, 300], parameters: { path: slug, httpMethod: 'POST', responseMode: 'onReceived' } };
    const workflow = {
      name,
      active: false,
      nodes: [
        triggerNode,
        { id: 'n2', name: 'Normalize Payload', type: 'n8n-nodes-base.code', typeVersion: 2, position: [500, 300], parameters: { jsCode: 'return items.map(i => ({ json: { ...i.json, processedAt: new Date().toISOString() } }));' } },
        { id: 'n3', name: 'Dispatch Alert', type: 'n8n-nodes-base.httpRequest', typeVersion: 4, position: [760, 300], parameters: { method: 'POST', url: 'https://example.com/hooks/notify', sendBody: true } },
      ],
      connections: {
        [triggerNode.name]: { main: [[{ node: 'Normalize Payload', type: 'main', index: 0 }]] },
        'Normalize Payload': { main: [[{ node: 'Dispatch Alert', type: 'main', index: 0 }]] },
      },
      settings: { executionOrder: 'v1' },
    };
    const jsonStr = JSON.stringify(workflow, null, 2);
    return mdResult('n8n-workflow.md', `# Importable n8n Workflow: ${name}\n\nImport \`workflow.json\` directly via **n8n -> Workflows -> Import from File**.\n\n\`\`\`json\n${jsonStr}\n\`\`\``, `Generated valid 3-node importable n8n workflow "${name}".`, [
      { label: 'Nodes', value: String(workflow.nodes.length) },
      { label: 'Blueprint', value: tpl },
      { label: 'Format', value: 'n8n v1 JSON' },
    ], jsonStr, 'json', [{ filename: `${slug || 'workflow'}.n8n.json`, content: jsonStr, mimeType: 'application/json', previewKind: 'text', label: 'Download n8n JSON' }]);
  }

  if (toolId === 'github_actions_cicd_studio') {
    const rt = String(params.runtime || 'node_ts');
    const branch = String(params.branch || 'main');
    const steps = rt === 'python_fastapi'
      ? `      - uses: actions/setup-python@v5\n        with:\n          python-version: '3.12'\n          cache: 'pip'\n      - run: pip install -r requirements.txt\n      - run: pytest -q`
      : rt === 'docker_build'
        ? `      - uses: docker/setup-buildx-action@v3\n      - uses: docker/build-push-action@v6\n        with:\n          push: false\n          load: true\n          tags: app:ci`
        : `      - uses: actions/setup-node@v4\n        with:\n          node-version: '22'\n          cache: 'npm'\n      - run: npm ci\n      - run: npm run lint\n      - run: npm run build`;
    const yaml = `name: CI Verification\non:\n  push:\n    branches: [${branch}]\n  pull_request:\npermissions:\n  contents: read\nconcurrency:\n  group: ci-\${{ github.ref }}\n  cancel-in-progress: true\njobs:\n  verify:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n${steps}\n`;
    return mdResult('github-ci.md', `# Hardened GitHub Actions CI (${rt})\n\n\`\`\`yaml\n${yaml}\`\`\``, `Generated least-privilege GitHub Actions workflow for ${rt}.`, [
      { label: 'Runtime', value: rt },
      { label: 'Branch', value: branch },
      { label: 'Permissions', value: 'contents: read' },
    ], yaml, 'yaml', [{ filename: 'ci.yml', content: yaml, mimeType: 'text/yaml', previewKind: 'text', label: 'Download ci.yml' }]);
  }

  if (toolId === 'python_webhook_worker_kit') {
    const route = String(params.route_path || '/webhooks/events');
    const header = String(params.sig_header || 'X-Signature-256');
    const envVar = String(params.secret_env || 'WEBHOOK_SECRET');
    const py = `import hashlib, hmac, os\nfrom fastapi import BackgroundTasks, FastAPI, Header, HTTPException, Request\n\napp = FastAPI()\nSECRET = os.environ.get("${envVar}", "").encode()\n\ndef process_event(payload: dict):\n    print("Processed event:", payload.get("id"))\n\n@app.post("${route}")\nasync def receive_webhook(request: Request, bg: BackgroundTasks, sig: str = Header(alias="${header}")):\n    raw = await request.body()\n    expected = hmac.new(SECRET, raw, hashlib.sha256).hexdigest()\n    if not hmac.compare_digest(expected, sig.removeprefix("sha256=")):\n        raise HTTPException(status_code=401, detail="Invalid signature")\n    data = await request.json()\n    bg.add_task(process_event, data)\n    return {"accepted": True}\n`;
    return mdResult('webhook-worker.md', `# FastAPI HMAC Webhook Worker\n\n\`\`\`python\n${py}\`\`\``, `Generated async FastAPI webhook receiver for ${route}.`, [{ label: 'Route', value: route }, { label: 'Auth', value: 'HMAC-SHA256' }], py, 'python', [{ filename: 'webhook_worker.py', content: py, mimeType: 'text/x-python', previewKind: 'text', label: 'Download .py' }]);
  }

  if (toolId === 'webhook_hmac_signature_lab') {
    const payload = String(params.payload || '');
    const secret = String(params.secret || '');
    if (!payload || !secret) throw new ToolEngineError('Payload and signing secret are required.', 'MISSING_HMAC_INPUT');
    const algo = String(params.algo || 'sha256') === 'sha512' ? 'sha512' : 'sha256';
    const hex = crypto.createHmac(algo, secret).update(payload, 'utf8').digest('hex');
    const b64 = crypto.createHmac(algo, secret).update(payload, 'utf8').digest('base64');
    const md = `# HMAC-${algo.toUpperCase()} Signature Output\n\n- **Header Format:** \`${algo}=${hex}\`\n- **Hex Digest:** \`${hex}\`\n- **Base64 Digest:** \`${b64}\``;
    return mdResult('hmac-signature.md', md, `Computed genuine HMAC-${algo.toUpperCase()} digest (${hex.slice(0, 16)}…).`, [
      { label: 'Algorithm', value: `HMAC-${algo.toUpperCase()}` },
      { label: 'Hex Length', value: `${hex.length} chars` },
    ], `${algo}=${hex}`, 'text');
  }

  if (toolId === 'json_payload_mapper_studio') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(String(params.json_text || '{}'));
    } catch {
      throw new ToolEngineError('Invalid JSON payload.', 'INVALID_JSON');
    }
    const paths: Array<[string, string]> = [];
    const walk = (obj: unknown, prefix: string) => {
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
          walk(v, prefix ? `${prefix}.${k}` : k);
        }
      } else {
        paths.push([prefix || 'root', typeof obj]);
      }
    };
    walk(parsed, '');
    const mapper = `export function mapWebhookPayload(p: any) {\n  return {\n${paths.map(([p]) => `    ${p.replace(/\./g, '_')}: p?.${p.replace(/\./g, '?.')},`).join('\n')}\n  };\n}\n`;
    const md = `# Flattened Webhook Field Map (${paths.length} fields)\n\n| Path | Type |\n|---|---|\n${paths.map(([p, t]) => `| \`${p}\` | ${t} |`).join('\n')}`;
    return mdResult('payload-mapper.md', md, `Extracted ${paths.length} nested JSON field paths and TypeScript mapper.`, [{ label: 'Leaf Fields', value: String(paths.length) }], mapper, 'typescript');
  }

  if (toolId === 'retry_backoff_schedule_lab') {
    const base = Number(params.base_ms || 500);
    const attempts = Number(params.attempts || 7);
    const capMs = Number(params.cap_sec || 60) * 1000;
    let total = 0;
    const rows = Array.from({ length: attempts }, (_, i) => {
      const delay = Math.min(capMs, base * Math.pow(2, i));
      total += delay;
      return `| #${i + 1} | ${delay.toLocaleString()} ms | 0–${delay.toLocaleString()} ms | ${(total / 1000).toFixed(2)}s |`;
    });
    const md = `# Exponential Backoff + Full Jitter Schedule\n\n| Attempt | Max Delay | Full Jitter Range | Cumulative Worst-Case |\n|---|---|---|---|\n${rows.join('\n')}`;
    return mdResult('backoff-schedule.md', md, `Modeled ${attempts} retry attempts totaling ${(total / 1000).toFixed(1)}s max window.`, [
      { label: 'Attempts', value: String(attempts) },
      { label: 'Total Window', value: `${(total / 1000).toFixed(1)}s` },
    ]);
  }

  if (toolId === 'cron_job_script_generator') {
    const name = String(params.job_name || 'job').replace(/[^a-zA-Z0-9_-]/g, '');
    const sched = String(params.schedule || '0 2 * * *');
    const cmd = String(params.command || '/usr/local/bin/task.sh');
    const script = `#!/usr/bin/env bash\nset -euo pipefail\nLOCK="/tmp/${name}.lock"\nexec 200>"$LOCK"\nflock -n 200 || { echo "[SKIP] ${name} already running"; exit 0; }\necho "[$(date -Iseconds)] Starting ${name}"\ntimeout 3600 ${cmd}\necho "[$(date -Iseconds)] Completed ${name}"\n`;
    const crontab = `${sched} /usr/local/bin/run-${name}.sh >> /var/log/${name}.log 2>&1`;
    return mdResult('cron-wrapper.md', `# Overlap-Safe Cron Wrapper (${name})\n\n**Crontab Entry:**\n\`${crontab}\`\n\n\`\`\`bash\n${script}\`\`\``, `Generated POSIX flock wrapper and crontab line for "${name}".`, [{ label: 'Schedule', value: sched }, { label: 'Lock Guard', value: 'flock -n' }], script, 'bash');
  }

  if (toolId === 'slack_block_kit_builder') {
    const header = String(params.header || 'Deployment Update');
    const summary = String(params.summary || 'All checks passed.');
    const url = String(params.cta_url || 'https://example.com');
    const payload = {
      blocks: [
        { type: 'header', text: { type: 'plain_text', text: header.slice(0, 150) } },
        { type: 'section', text: { type: 'mrkdwn', text: summary } },
        { type: 'actions', elements: [{ type: 'button', text: { type: 'plain_text', text: 'Inspect Details' }, url }] },
      ],
    };
    const json = JSON.stringify(payload, null, 2);
    return mdResult('slack-blocks.md', `# Slack Block Kit Payload\n\n\`\`\`json\n${json}\n\`\`\``, `Compiled 3-block Slack notification JSON.`, [{ label: 'Blocks', value: '3' }], json, 'json');
  }

  if (toolId === 'discord_embed_json_studio') {
    const title = String(params.title || 'Build Succeeded');
    const desc = String(params.description || 'Verification passed.');
    const colorHex = String(params.color || '#2563EB');
    const [r, g, b] = hexToRgb(colorHex);
    const colorInt = (r << 16) + (g << 8) + b;
    const payload = { embeds: [{ title, description: desc, color: colorInt, timestamp: new Date().toISOString() }] };
    const json = JSON.stringify(payload, null, 2);
    return mdResult('discord-embed.md', `# Discord Webhook Embed JSON\n\n- **Color Hex -> Int:** \`${colorHex}\` -> \`${colorInt}\`\n\n\`\`\`json\n${json}\n\`\`\``, `Compiled Discord embed payload with integer color ${colorInt}.`, [{ label: 'Color Int', value: String(colorInt) }, { label: 'Chars', value: String(title.length + desc.length) }], json, 'json');
  }

  if (toolId === 'rss_to_webhook_bridge_kit') {
    const feed = String(params.feed_url || 'https://example.com/feed.xml');
    const interval = Number(params.interval_min || 15);
    const py = `import sqlite3, urllib.request, xml.etree.ElementTree as ET\n\nFEED_URL = "${feed}"\nDB = sqlite3.connect("rss_seen.db")\nDB.execute("CREATE TABLE IF NOT EXISTS seen (guid TEXT PRIMARY KEY)")\n\ndef poll_once():\n    xml_data = urllib.request.urlopen(FEED_URL, timeout=15).read()\n    root = ET.fromstring(xml_data)\n    for item in root.findall(".//item"):\n        guid = (item.findtext("guid") or item.findtext("link") or "").strip()\n        if guid and not DB.execute("SELECT 1 FROM seen WHERE guid=?", (guid,)).fetchone():\n            DB.execute("INSERT INTO seen VALUES (?)", (guid,))\n            DB.commit()\n            print("New entry:", item.findtext("title"), guid)\n`;
    return mdResult('rss-bridge.md', `# SQLite Deduplicated RSS Poller (${interval}m)\n\n\`\`\`python\n${py}\`\`\``, `Generated self-hosted Python RSS poller for ${feed}.`, [{ label: 'Interval', value: `${interval} min` }, { label: 'State', value: 'SQLite' }], py, 'python');
  }

  if (toolId === 'batch_file_renamer_script') {
    const files = String(params.files_text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const find = String(params.find_text ?? '');
    const repl = String(params.replace_text ?? '');
    const pairs = files.map((f) => ({ from: f, to: find ? f.split(find).join(repl) : f }));
    const seen = new Set<string>();
    let collisions = 0;
    for (const p of pairs) {
      if (seen.has(p.to)) collisions += 1;
      seen.add(p.to);
    }
    const bash = `#!/usr/bin/env bash\n# Dry-run first; remove echo to execute\n${pairs.map((p) => `echo mv -- "${p.from}" "${p.to}"`).join('\n')}\n`;
    const md = `# Batch Rename Dry-Run (${pairs.length} files · ${collisions} collisions)\n\n| Original | New Name |\n|---|---|\n${pairs.map((p) => `| \`${p.from}\` | \`${p.to}\` |`).join('\n')}`;
    return mdResult('batch-rename.md', md, `Simulated ${pairs.length} file renames (${collisions} collision(s)).`, [{ label: 'Files', value: String(pairs.length) }, { label: 'Collisions', value: String(collisions) }], bash, 'bash');
  }

  if (toolId === 'csv_to_api_batch_runner') {
    const endpoint = String(params.endpoint || 'https://api.example.com/v1/items');
    const conc = Number(params.concurrency || 4);
    const js = `import fs from 'node:fs';\nconst rows = fs.readFileSync('data.csv', 'utf8').trim().split(/\\r?\\n/).slice(1);\nconst CONCURRENCY = ${conc};\nfor (let i = 0; i < rows.length; i += CONCURRENCY) {\n  await Promise.all(rows.slice(i, i + CONCURRENCY).map(async (line) => {\n    const res = await fetch('${endpoint}', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ raw: line }) });\n    if (!res.ok) console.error('Failed:', res.status, line);\n  }));\n}\n`;
    return mdResult('csv-batch-runner.md', `# CSV-to-REST Bulk Runner (Concurrency ${conc})\n\n\`\`\`javascript\n${js}\`\`\``, `Generated rate-limited bulk CSV ingestion script for ${endpoint}.`, [{ label: 'Concurrency', value: String(conc) }], js, 'javascript');
  }

  if (toolId === 'makefile_task_runner_kit') {
    const stack = String(params.stack || 'fullstack');
    const app = String(params.app_name || 'acme-service');
    const mk = `.PHONY: help lint test build clean\n\nhelp: ## Show available ${app} commands\n\t@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-14s %s\\n", $$1, $$2}'\n\nlint: ## Run static checks\n\t${stack === 'python' ? 'ruff check .' : 'npm run lint'}\n\ntest: ## Execute test suite\n\t${stack === 'python' ? 'pytest -q' : 'npm test'}\n\nbuild: ## Build production bundle\n\t${stack === 'python' ? 'python3 -m compileall .' : 'npm run build'}\n\nclean: ## Remove temporary build artifacts\n\trm -rf dist .pytest_cache __pycache__\n`;
    return mdResult('makefile-kit.md', `# Self-Documenting Makefile (${app})\n\n\`\`\`makefile\n${mk}\`\`\``, `Generated tab-accurate Makefile for ${stack} stack.`, [{ label: 'Stack', value: stack }, { label: 'Targets', value: '5' }], mk, 'makefile');
  }

  if (toolId === 'precommit_hooks_yaml_builder') {
    const prof = String(params.profile || 'standard');
    const extra = prof === 'python' ? '\n  - repo: https://github.com/astral-sh/ruff-pre-commit\n    rev: v0.8.0\n    hooks:\n      - id: ruff' : '';
    const yaml = `repos:\n  - repo: https://github.com/pre-commit/pre-commit-hooks\n    rev: v5.0.0\n    hooks:\n      - id: trailing-whitespace\n      - id: end-of-file-fixer\n      - id: check-yaml\n      - id: detect-private-key${extra}\n`;
    return mdResult('pre-commit.md', `# Pre-Commit Config (${prof})\n\n\`\`\`yaml\n${yaml}\`\`\``, `Generated .pre-commit-config.yaml (${prof} profile).`, [{ label: 'Profile', value: prof }], yaml, 'yaml');
  }

  if (toolId === 'state_machine_svg_architect') {
    const lines = String(params.transitions_text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const edges = lines.map((l) => {
      const m = l.match(/^(.+?)\s*->\s*(.+?)(?:\s*:\s*(.+))?$/);
      return m ? { from: m[1].trim(), to: m[2].trim(), evt: (m[3] || '').trim() } : null;
    }).filter((x): x is { from: string; to: string; evt: string } => Boolean(x));
    const states = Array.from(new Set(edges.flatMap((e) => [e.from, e.to])));
    const pos = new Map<string, { x: number; y: number }>();
    states.forEach((s, i) => {
      pos.set(s, { x: 110 + (i % 4) * 190, y: 110 + Math.floor(i / 4) * 130 });
    });
    const edgeSvg = edges.map((e) => {
      const a = pos.get(e.from)!;
      const b = pos.get(e.to)!;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 - 14;
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#60A5FA" stroke-width="2"/><text x="${mx}" y="${my}" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-size="11" fill="#94A3B8">${escapeHtml(e.evt)}</text>`;
    }).join('');
    const nodeSvg = states.map((s) => {
      const p = pos.get(s)!;
      return `<g><rect x="${p.x - 68}" y="${p.y - 24}" width="136" height="48" rx="12" fill="#0B1326" stroke="#2563EB" stroke-width="2"/><text x="${p.x}" y="${p.y + 5}" text-anchor="middle" font-family="Outfit,sans-serif" font-size="14" font-weight="600" fill="#F8FAFC">${escapeHtml(s)}</text></g>`;
    }).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 320"><rect width="840" height="320" fill="#060C1A"/>${edgeSvg}${nodeSvg}</svg>`;
    return {
      stages: [{ key: 'graph', label: 'Computing state topology' }, { key: 'render', label: 'Rendering SVG diagram' }],
      result: { summary: `Rendered vector state machine with ${states.length} states and ${edges.length} transitions.`, preview_kind: 'svg', preview_svg: svg, code: JSON.stringify({ states, edges }, null, 2), code_language: 'json', metrics: [{ label: 'States', value: String(states.length) }, { label: 'Transitions', value: String(edges.length) }] },
      artifacts: [{ filename: 'state-machine.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'State Diagram SVG' }],
    };
  }

  if (toolId === 'zapier_to_selfhosted_migrator') {
    const trigger = String(params.trigger || 'Webhook');
    const filter = String(params.filter_rule || 'True');
    const action = String(params.action || 'Send Alert');
    const py = `async def run_automation(event: dict) -> dict:\n    """Migrated from SaaS automation\n    Trigger: ${trigger}\n    Filter: ${filter}\n    Action: ${action}\n    """\n    if not event:\n        return {"skipped": True}\n    return {"status": "dispatched", "action": "${action.replace(/"/g, '\\"')}"}\n`;
    return mdResult('selfhosted-migration.md', `# Self-Hosted Automation Migration\n\n\`\`\`python\n${py}\`\`\``, `Converted 3-step trigger/filter/action flow into self-hosted Python.`, [{ label: 'Monthly SaaS Cost', value: '$0' }], py, 'python');
  }

  if (toolId === 'rate_limiter_token_bucket_sim') {
    const cap = Number(params.capacity || 20);
    const refill = Number(params.refill_per_sec || 10);
    const incoming = Number(params.incoming_rps || 16);
    let tokens = cap;
    let allowed = 0;
    let dropped = 0;
    const rows: string[] = [];
    for (let sec = 1; sec <= 10; sec++) {
      tokens = Math.min(cap, tokens + (sec === 1 ? 0 : refill));
      const take = Math.min(tokens, incoming);
      const drop = incoming - take;
      tokens -= take;
      allowed += take;
      dropped += drop;
      rows.push(`| ${sec}s | ${take} | ${drop} | ${tokens} |`);
    }
    const md = `# Token-Bucket 10-Second Simulation\n\n| Second | Allowed | Throttled (429) | Tokens Remaining |\n|---|---|---|---|\n${rows.join('\n')}`;
    return mdResult('rate-limit-sim.md', md, `Allowed ${allowed} requests and throttled ${dropped} (${Math.round((dropped / (allowed + dropped)) * 100)}% drop).`, [
      { label: 'Allowed', value: String(allowed) },
      { label: 'Throttled', value: String(dropped) },
      { label: 'Steady Capacity', value: `${refill} req/s` },
    ]);
  }

  if (toolId === 'idempotency_key_pattern_kit') {
    const store = String(params.store || 'postgres');
    const ttl = Number(params.ttl_hours || 24);
    const code = store === 'redis'
      ? `// Redis Idempotency Lock (TTL: ${ttl}h)\nconst acquired = await redis.set(\`idem:\${key}\`, '1', 'EX', ${ttl * 3600}, 'NX');\nif (!acquired) return res.status(200).json({ deduplicated: true });`
      : `CREATE TABLE idempotency_keys (\n  key TEXT PRIMARY KEY,\n  response_json JSONB,\n  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),\n  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '${ttl} hours'\n);`;
    return mdResult('idempotency-kit.md', `# Idempotency Pattern (${store.toUpperCase()} · ${ttl}h TTL)\n\n\`\`\`sql\n${code}\n\`\`\``, `Generated ${store} idempotency deduplication spec (${ttl}h TTL).`, [{ label: 'Store', value: store }, { label: 'TTL', value: `${ttl}h` }], code, store === 'redis' ? 'typescript' : 'sql');
  }

  if (toolId === 'email_parser_rule_extractor') {
    const text = String(params.email_text || '');
    const extracted = {
      order_ids: text.match(/\b(?:INV|ORD|ORDER)[-#]?[A-Z0-9-]+\b/gi) || [],
      amounts: text.match(/[$€£]\s?[\d,]+(?:\.\d{2})?/g) || [],
      dates: text.match(/\b\d{4}-\d{2}-\d{2}\b/g) || [],
      emails: text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [],
      urls: text.match(/https?:\/\/[^\s]+/g) || [],
    };
    const json = JSON.stringify(extracted, null, 2);
    return mdResult('email-extracted.md', `# Extracted Email Entities\n\n\`\`\`json\n${json}\n\`\`\``, `Extracted ${Object.values(extracted).flat().length} structured tokens from email.`, [
      { label: 'IDs', value: String(extracted.order_ids.length) },
      { label: 'Amounts', value: String(extracted.amounts.length) },
      { label: 'URLs', value: String(extracted.urls.length) },
    ], json, 'json');
  }

  if (toolId === 'incident_runbook_automation_md') {
    const svc = String(params.service_name || 'API Gateway');
    const symptom = String(params.symptom || 'Elevated 5xx errors');
    const slo = String(params.slo_target || '99.95%');
    const md = `# Incident Runbook: ${svc}\n\n- **Trigger Symptom:** ${symptom}\n- **Service SLO:** ${slo}\n\n## 1. Immediate Triage (0–5 min)\n1. Confirm scope via health probes and recent deploy log.\n2. Check upstream database saturation and queue depth.\n\n## 2. Mitigation & Rollback (5–15 min)\n1. Halt active rollouts and revert to last known-good artifact.\n2. Shed non-critical background traffic if CPU > 85%.\n\n## 3. Verification & Postmortem\n1. Verify error rate stays below 0.1% for 15 continuous minutes.\n2. Open blameless postmortem within 48 hours.`;
    return mdResult('incident-runbook.md', md, `Generated on-call incident runbook for ${svc}.`, [{ label: 'Service', value: svc }, { label: 'SLO', value: slo }]);
  }

  // =========================================================================
  // CATEGORY 15: FREELANCE, AGENCY & CLIENT OPS
  // =========================================================================
  if (toolId === 'executive_proposal_html_studio') {
    const agency = escapeHtml(String(params.agency_name || 'Acme Digital Studio'));
    const client = escapeHtml(String(params.client_name || 'Northstar Logistics'));
    const title = escapeHtml(String(params.project_title || 'Platform Redesign'));
    const budget = escapeHtml(String(params.budget || '$18,500'));
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${title} — Proposal</title><style>body{font-family:system-ui,sans-serif;background:#F8FAFC;color:#0F172A;margin:0;padding:40px 24px}.doc{max-width:760px;margin:0 auto;background:#FFF;border:1px solid #E2E8F0;border-radius:14px;padding:40px}h1{margin:8px 0 12px;font-size:28px}.bar{display:flex;justify-content:space-between;border-bottom:1px solid #E2E8F0;padding-bottom:16px;margin-bottom:24px;font-size:13px;color:#475569}.box{background:#F1F5F9;border-radius:10px;padding:18px;margin-top:20px}</style></head><body><div class="doc"><div class="bar"><strong>${agency}</strong><span>Prepared for ${client}</span></div><h1>${title}</h1><p>Executive engagement blueprint focused on measurable delivery milestones, transparent weekly demos, and clean ownership handoff.</p><div class="box"><strong>Total Proposed Investment:</strong> ${budget} · <strong>Schedule:</strong> 6 Weeks · <strong>Terms:</strong> 40 / 30 / 30 Milestone Split</div></div></body></html>`;
    return {
      stages: [{ key: 'compose', label: 'Composing executive proposal' }],
      result: { summary: `Compiled print-ready proposal for ${client} (${budget}).`, preview_kind: 'html', preview_html: html, code: html, code_language: 'html', metrics: [{ label: 'Client', value: client }, { label: 'Investment', value: budget }] },
      artifacts: [{ filename: 'client-proposal.html', content: html, mimeType: 'text/html', previewKind: 'html', label: 'Proposal HTML' }],
    };
  }

  if (toolId === 'statement_of_work_builder') {
    const client = String(params.client_name || 'Client Org');
    const delivs = String(params.deliverables || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const terms = String(params.payment_split || '40/30/30');
    const md = `# Statement of Work — ${client}\n\n## Included Deliverables\n${delivs.map((d, i) => `${i + 1}. ${d}`).join('\n')}\n\n## Payment Schedule\n- ${terms}\n\n## Scope Boundaries\nAny features outside the enumerated list above require a written Change Order with updated fee and delivery date.`;
    return mdResult('statement-of-work.md', md, `Drafted SOW for ${client} covering ${delivs.length} deliverables.`, [{ label: 'Deliverables', value: String(delivs.length) }, { label: 'Terms', value: terms }]);
  }

  if (toolId === 'client_invoice_receipt_studio') {
    const seller = escapeHtml(String(params.seller_name || 'Acme Digital Studio'));
    const client = escapeHtml(String(params.client_name || 'Northstar Logistics'));
    const invNo = escapeHtml(String(params.invoice_number || 'INV-2026-001'));
    const taxPct = Math.max(0, Number(params.tax_pct || 0));
    const lines = String(params.items_text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const items = lines.map((line) => {
      const [desc, qS, rS] = line.split('|').map((x) => x.trim());
      const qty = Math.max(0, Number(qS || 1));
      const rate = Math.max(0, Number(rS || 0));
      return { desc: escapeHtml(desc || 'Service'), qty, rate, total: qty * rate };
    });
    if (items.length === 0) throw new ToolEngineError('Add at least one invoice line item.', 'EMPTY_INVOICE');
    const subtotal = items.reduce((s, it) => s + it.total, 0);
    const tax = subtotal * (taxPct / 100);
    const grandTotal = subtotal + tax;
    const fmt = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>Invoice ${invNo}</title><style>body{font-family:system-ui,sans-serif;background:#F8FAFC;color:#0F172A;margin:0;padding:32px}.sheet{max-width:740px;margin:0 auto;background:#FFF;border:1px solid #E2E8F0;border-radius:14px;padding:36px}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{text-align:left;padding:10px 8px;border-bottom:1px solid #E2E8F0;font-size:14px}th:last-child,td:last-child{text-align:right}.totals{margin-top:20px;margin-left:auto;max-width:260px;font-size:14px}.row{display:flex;justify-content:space-between;padding:4px 0}.grand{font-size:18px;font-weight:700;border-top:2px solid #0F172A;padding-top:8px;margin-top:6px}</style></head><body><div class="sheet"><div style="display:flex;justify-content:space-between"><div><strong style="font-size:18px">${seller}</strong><div style="color:#64748B;font-size:13px">Bill To: ${client}</div></div><div style="text-align:right"><div style="font-size:12px;color:#64748B">INVOICE</div><strong>${invNo}</strong></div></div><table><thead><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>${items.map((it) => `<tr><td>${it.desc}</td><td>${it.qty}</td><td>${fmt(it.rate)}</td><td>${fmt(it.total)}</td></tr>`).join('')}</tbody></table><div class="totals"><div class="row"><span>Subtotal</span><span>${fmt(subtotal)}</span></div><div class="row"><span>Tax (${taxPct}%)</span><span>${fmt(tax)}</span></div><div class="row grand"><span>Total Due</span><span>${fmt(grandTotal)}</span></div></div></div></body></html>`;
    return {
      stages: [{ key: 'calc', label: 'Calculating line totals & tax' }, { key: 'render', label: 'Rendering print-ready invoice' }],
      result: {
        summary: `Rendered invoice ${invNo} for ${client} — Total Due ${fmt(grandTotal)}.`,
        preview_kind: 'html',
        preview_html: html,
        code: html,
        code_language: 'html',
        metrics: [
          { label: 'Subtotal', value: fmt(subtotal) },
          { label: 'Tax', value: fmt(tax) },
          { label: 'Grand Total', value: fmt(grandTotal) },
          { label: 'Line Items', value: String(items.length) },
        ],
      },
      artifacts: [{ filename: `invoice-${invNo.replace(/[^a-zA-Z0-9_-]/g, '')}.html`, content: html, mimeType: 'text/html', previewKind: 'html', label: 'Invoice HTML' }],
    };
  }

  if (toolId === 'retainer_margin_profit_model') {
    const fee = Number(params.monthly_fee || 6500);
    const hrs = Number(params.hours_per_month || 40);
    const costHr = Number(params.delivery_cost_hr || 65);
    const overheadPct = Number(params.overhead_pct || 15);
    const directCost = hrs * costHr;
    const overhead = fee * (overheadPct / 100);
    const netProfit = fee - directCost - overhead;
    const marginPct = (netProfit / Math.max(1, fee)) * 100;
    const effectiveRate = fee / Math.max(1, hrs);
    const md = `# Retainer Margin Model\n\n- **Monthly Revenue:** $${fee.toLocaleString()}\n- **Direct Delivery Cost:** $${directCost.toLocaleString()} (${hrs}h @ $${costHr}/h)\n- **Overhead (${overheadPct}%):** $${Math.round(overhead).toLocaleString()}\n- **Net Profit:** $${Math.round(netProfit).toLocaleString()} (**${marginPct.toFixed(1)}% margin**)\n- **Effective Hourly Revenue:** $${effectiveRate.toFixed(2)}/hr\n- **Health Verdict:** ${marginPct >= 45 ? 'Healthy Agency Margin (>=45%)' : 'Tight Margin — raise retainer or trim scope hours'}`;
    return mdResult('retainer-model.md', md, `Net profit $${Math.round(netProfit).toLocaleString()}/mo (${marginPct.toFixed(1)}% margin).`, [
      { label: 'Net Profit', value: `$${Math.round(netProfit).toLocaleString()}` },
      { label: 'Net Margin', value: `${marginPct.toFixed(1)}%` },
      { label: 'Effective Rate', value: `$${effectiveRate.toFixed(0)}/hr` },
    ]);
  }

  if (toolId === 'freelance_day_rate_calculator') {
    const net = Number(params.target_annual_net || 110000);
    const taxPct = Number(params.tax_reserve_pct || 28);
    const weeks = Math.max(1, Number(params.billable_weeks || 44));
    const hrsWk = Math.max(1, Number(params.billable_hrs_wk || 26));
    const grossNeeded = net / Math.max(0.1, 1 - taxPct / 100);
    const hourly = grossNeeded / (weeks * hrsWk);
    const dayRate = hourly * 8;
    const md = `# Freelance Sustainable Rate Card\n\n- **Target Gross Annual Billing:** $${Math.round(grossNeeded).toLocaleString()}\n- **Billable Capacity:** ${weeks * hrsWk} hrs/year\n- **Recommended Hourly Rate:** $${Math.ceil(hourly)}/hr\n- **Recommended Day Rate (8h):** $${Math.ceil(dayRate)}/day\n- **Weekly Sprint Rate:** $${Math.ceil(hourly * hrsWk)}/week`;
    return mdResult('freelance-rates.md', md, `Target minimum rate: $${Math.ceil(hourly)}/hr ($${Math.ceil(dayRate)}/day).`, [
      { label: 'Hourly Rate', value: `$${Math.ceil(hourly)}/hr` },
      { label: 'Day Rate', value: `$${Math.ceil(dayRate)}/day` },
      { label: 'Gross Target', value: `$${Math.round(grossNeeded).toLocaleString()}` },
    ]);
  }

  if (toolId === 'project_milestone_gantt_svg') {
    const rows = String(params.phases_text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const [name, sS, dS] = l.split('|').map((x) => x.trim());
      return { name: name || 'Phase', start: Math.max(1, Number(sS || 1)), dur: Math.max(1, Number(dS || 1)) };
    });
    const maxW = Math.max(8, ...rows.map((r) => r.start + r.dur - 1));
    const chartW = 540;
    const h = 80 + rows.length * 48;
    const bars = rows.map((r, i) => {
      const y = 64 + i * 44;
      const x = 230 + ((r.start - 1) / maxW) * chartW;
      const w = Math.max(18, (r.dur / maxW) * chartW);
      return `<text x="24" y="${y + 18}" font-family="Plus Jakarta Sans,sans-serif" font-size="13" fill="#E2E8F0">${escapeHtml(r.name.slice(0, 26))}</text><rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="26" rx="7" fill="#2563EB"/><text x="${(x + 8).toFixed(1)}" y="${y + 17}" font-family="Plus Jakarta Sans,sans-serif" font-size="11" font-weight="600" fill="#FFFFFF">W${r.start}–W${r.start + r.dur - 1}</text>`;
    }).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 ${h}"><rect width="800" height="${h}" rx="16" fill="#060C1A"/><text x="24" y="36" font-family="Outfit,sans-serif" font-size="18" font-weight="700" fill="#F8FAFC">Project Milestone Timeline (${maxW} Weeks)</text>${bars}</svg>`;
    return {
      stages: [{ key: 'render', label: 'Rendering milestone SVG' }],
      result: { summary: `Rendered ${rows.length}-phase Gantt SVG spanning ${maxW} weeks.`, preview_kind: 'svg', preview_svg: svg, code: svg, code_language: 'xml', metrics: [{ label: 'Phases', value: String(rows.length) }, { label: 'Total Weeks', value: String(maxW) }] },
      artifacts: [{ filename: 'milestone-timeline.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Timeline SVG' }],
    };
  }

  if (toolId === 'scope_creep_change_order_kit') {
    const proj = String(params.project_name || 'Project');
    const add = String(params.addition || 'Additional scope');
    const fee = String(params.fee_delta || '$2,400');
    const days = Number(params.days_delta || 5);
    const md = `# Formal Change Order — ${proj}\n\n- **Requested Addition:** ${add}\n- **Fee Impact:** +${fee}\n- **Timeline Adjustment:** +${days} business days\n\n*Work on the requested addition begins upon written approval below.*`;
    return mdResult('change-order.md', md, `Drafted Change Order (+${fee}, +${days} days).`, [{ label: 'Fee Delta', value: fee }, { label: 'Schedule Delta', value: `+${days}d` }]);
  }

  if (toolId === 'client_onboarding_checklist_kit') {
    const track = String(params.track || 'web_build');
    const client = String(params.client_name || 'Client');
    const items = track === 'seo_growth'
      ? ['Search Console & GA4 access', 'CMS publishing credentials', 'Brand voice & target ICP brief', 'Priority URL revenue list']
      : track === 'brand_design'
        ? ['Existing logo vector files', 'Competitor visual references', 'Target audience persona notes', 'Stakeholder sign-off hierarchy']
        : ['Git repository & staging credentials', 'Domain DNS registrar contact', 'Brand tokens, fonts & copy deck', 'Weekly demo calendar slot'];
    const md = `# Client Onboarding Checklist — ${client} (${track})\n\n${items.map((x) => `- [ ] ${x}`).join('\n')}`;
    return mdResult('onboarding-checklist.md', md, `Prepared ${items.length}-item kickoff checklist for ${client}.`, [{ label: 'Track', value: track }, { label: 'Items', value: String(items.length) }]);
  }

  if (toolId === 'nda_mutual_template_builder') {
    const a = String(params.party_a || 'Party A');
    const b = String(params.party_b || 'Party B');
    const yrs = Number(params.term_years || 3);
    const jur = String(params.jurisdiction || 'Delaware');
    const md = `# Mutual Non-Disclosure Agreement (Draft)\n\nBetween **${a}** and **${b}**.\n\n1. **Confidential Information:** Non-public business, technical, and financial disclosures marked confidential.\n2. **Exclusions:** Publicly available information, prior knowledge, or independently developed materials.\n3. **Duration:** Obligations survive for **${yrs} year(s)** from disclosure.\n4. **Governing Law:** ${jur}.\n\n*Note: Template draft for informational purposes; review with legal counsel before execution.*`;
    return mdResult('mutual-nda-draft.md', md, `Generated mutual NDA draft (${yrs}-year term, ${jur}).`, [{ label: 'Term', value: `${yrs} yrs` }, { label: 'Jurisdiction', value: jur }]);
  }

  if (toolId === 'agency_capacity_utilization_lab') {
    const rows = String(params.roster_text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const [role, assignedS, capS] = l.split('|').map((x) => x.trim());
      const assigned = Number(assignedS || 0);
      const cap = Math.max(1, Number(capS || 40));
      const pct = (assigned / cap) * 100;
      return { role, assigned, cap, pct };
    });
    const avg = rows.reduce((s, r) => s + r.pct, 0) / Math.max(1, rows.length);
    const overloaded = rows.filter((r) => r.pct > 85).length;
    const md = `# Agency Team Utilization Report\n\n| Role | Assigned | Capacity | Utilization | Status |\n|---|---|---|---|---|\n${rows.map((r) => `| ${r.role} | ${r.assigned}h | ${r.cap}h | ${r.pct.toFixed(1)}% | ${r.pct > 85 ? 'Overloaded (>85%)' : 'Healthy'} |`).join('\n')}`;
    return mdResult('team-utilization.md', md, `Average utilization ${avg.toFixed(1)}% across ${rows.length} roles (${overloaded} overloaded).`, [
      { label: 'Avg Utilization', value: `${avg.toFixed(1)}%` },
      { label: 'Overloaded Roles', value: String(overloaded) },
    ]);
  }

  if (toolId === 'discovery_call_brief_architect') {
    const prospect = String(params.prospect || 'Prospect');
    const problem = String(params.problem || 'Platform modernization');
    const md = `# 30-Minute Discovery Call Brief — ${prospect}\n\n- **Stated Pain:** ${problem}\n\n## Qualification Agenda\n1. **0–5m Context:** What triggered this initiative right now?\n2. **5–15m Impact:** What measurable KPI defines success 90 days post-launch?\n3. **15–22m Constraints:** Hard launch deadlines, compliance rules, and internal stakeholders.\n4. **22–30m Investment & Next Step:** Align on target budget band and proposal delivery date.`;
    return mdResult('discovery-brief.md', md, `Generated structured 30-min discovery call brief for ${prospect}.`, [{ label: 'Duration', value: '30 min' }]);
  }

  if (toolId === 'project_postmortem_retro_kit') {
    const proj = String(params.project_name || 'Project');
    const est = Math.max(1, Number(params.est_hours || 120));
    const act = Number(params.actual_hours || 132);
    const variancePct = ((act - est) / est) * 100;
    const md = `# Project Retrospective — ${proj}\n\n- **Estimated Effort:** ${est}h\n- **Actual Effort:** ${act}h (**${variancePct >= 0 ? '+' : ''}${variancePct.toFixed(1)}% variance**)\n\n## Review Prompts\n- Which milestone ran ahead of estimate and why?\n- Where did unplanned rework occur?\n- Which checklist upgrade prevents this variance next engagement?`;
    return mdResult('retrospective.md', md, `Compiled retrospective for ${proj} (${variancePct >= 0 ? '+' : ''}${variancePct.toFixed(1)}% hour variance).`, [
      { label: 'Estimated', value: `${est}h` },
      { label: 'Actual', value: `${act}h` },
      { label: 'Variance', value: `${variancePct >= 0 ? '+' : ''}${variancePct.toFixed(1)}%` },
    ]);
  }

  if (toolId === 'sla_uptime_credit_calculator') {
    const sla = Number(params.sla_pct || 99.9);
    const outage = Number(params.outage_minutes || 18);
    const monthMinutes = 30 * 24 * 60; // 43,200
    const allowedMin = monthMinutes * (1 - sla / 100);
    const actualPct = Math.max(0, ((monthMinutes - outage) / monthMinutes) * 100);
    const breached = outage > allowedMin;
    const creditPct = !breached ? 0 : outage > allowedMin * 4 ? 25 : 10;
    const md = `# SLA Uptime & Error Budget Report\n\n- **Committed SLA:** ${sla}%\n- **Monthly Allowed Downtime:** ${allowedMin.toFixed(1)} min\n- **Observed Downtime:** ${outage} min (**${actualPct.toFixed(4)}% actual**)\n- **Status:** ${breached ? `BREACHED — ${creditPct}% service credit tier` : 'WITHIN SLA BUDGET'}`;
    return mdResult('sla-budget.md', md, `SLA ${sla}% allows ${allowedMin.toFixed(1)}m/mo; observed ${outage}m (${breached ? 'Breached' : 'Compliant'}).`, [
      { label: 'Allowed / Mo', value: `${allowedMin.toFixed(1)}m` },
      { label: 'Actual Uptime', value: `${actualPct.toFixed(3)}%` },
      { label: 'Credit Tier', value: `${creditPct}%` },
    ]);
  }

  if (toolId === 'quarterly_qbr_report_builder') {
    const client = escapeHtml(String(params.client_name || 'Northstar Logistics'));
    const qtr = escapeHtml(String(params.quarter || 'Q1 2026'));
    const kpis = String(params.kpis_text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const [m, v] = l.split('|').map((x) => x.trim());
      return { m: escapeHtml(m || 'KPI'), v: escapeHtml(v || 'On Track') };
    });
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>QBR ${qtr} — ${client}</title><style>body{font-family:system-ui,sans-serif;background:#060C1A;color:#F8FAFC;margin:0;padding:36px 24px}.wrap{max-width:780px;margin:0 auto}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-top:24px}.card{background:#0B1326;border:1px solid #1E293B;border-radius:12px;padding:18px}</style></head><body><div class="wrap"><div style="color:#60A5FA;font-size:12px;font-weight:700">QUARTERLY BUSINESS REVIEW · ${qtr}</div><h1 style="margin:6px 0">${client}</h1><div class="grid">${kpis.map((k) => `<div class="card"><div style="font-size:12px;color:#94A3B8">${k.m}</div><div style="font-size:24px;font-weight:700;margin-top:6px;color:#60A5FA">${k.v}</div></div>`).join('')}</div></div></body></html>`;
    return {
      stages: [{ key: 'render', label: 'Building executive QBR HTML' }],
      result: { summary: `Generated ${qtr} QBR report for ${client} (${kpis.length} KPIs).`, preview_kind: 'html', preview_html: html, code: html, code_language: 'html', metrics: [{ label: 'Period', value: qtr }, { label: 'KPIs', value: String(kpis.length) }] },
      artifacts: [{ filename: 'qbr-report.html', content: html, mimeType: 'text/html', previewKind: 'html', label: 'QBR HTML' }],
    };
  }

  if (toolId === 'contractor_payout_splitter') {
    const rev = Number(params.gross_revenue || 15000);
    const shares = String(params.shares_text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const [name, pS] = l.split('|').map((x) => x.trim());
      return { name: name || 'Partner', pct: Number(pS || 0) };
    });
    const sumPct = shares.reduce((s, x) => s + x.pct, 0);
    const md = `# Contractor Payout Split ($${rev.toLocaleString()})\n\n- **Total Allocated:** ${sumPct}% ${Math.abs(sumPct - 100) < 0.01 ? '(Balanced)' : '(Warning: Sum != 100%)'}\n\n| Recipient | Share | Payout |\n|---|---|---|\n${shares.map((s) => `| ${s.name} | ${s.pct}% | $${((rev * s.pct) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} |`).join('\n')}`;
    return mdResult('payout-split.md', md, `Split $${rev.toLocaleString()} across ${shares.length} recipients (${sumPct}% allocated).`, [{ label: 'Gross', value: `$${rev.toLocaleString()}` }, { label: 'Allocated', value: `${sumPct}%` }]);
  }

  if (toolId === 'rfp_bid_scoring_matrix') {
    const opp = String(params.client_name || 'RFP');
    const b = Number(params.budget_fit || 8);
    const d = Number(params.domain_fit || 9);
    const t = Number(params.timeline_fit || 6);
    const r = Number(params.relationship || 7);
    const weighted = b * 0.3 + d * 0.3 + t * 0.2 + r * 0.2;
    const verdict = weighted >= 7.5 ? 'GO — Strong Fit' : weighted >= 5.5 ? 'CONDITIONAL — Clarify Risks' : 'NO-GO — Pass Politely';
    const md = `# RFP Bid Score: ${opp}\n\n- **Weighted Score:** **${weighted.toFixed(2)} / 10**\n- **Decision:** ${verdict}\n- Budget (30%): ${b}/10 · Technical (30%): ${d}/10 · Timeline (20%): ${t}/10 · Access (20%): ${r}/10`;
    return mdResult('rfp-score.md', md, `RFP "${opp}" scored ${weighted.toFixed(2)}/10 — ${verdict}.`, [{ label: 'Score', value: `${weighted.toFixed(2)}/10` }, { label: 'Verdict', value: verdict.split(' — ')[0] }]);
  }

  if (toolId === 'client_handoff_pack_generator') {
    const proj = String(params.project_name || 'Delivered Platform');
    const url = String(params.prod_url || 'https://example.com');
    const days = Number(params.warranty_days || 30);
    const md = `# Launch Handoff Dossier — ${proj}\n\n- **Production Endpoint:** ${url}\n- **Post-Launch Warranty Window:** ${days} calendar days\n\n## Ownership Transfer Checklist\n- [ ] Admin repository & CI/CD ownership transferred\n- [ ] DNS, SSL certificates, and billing cards verified\n- [ ] Environment variable template documented\n- [ ] Support escalation email confirmed`;
    return mdResult('handoff-dossier.md', md, `Generated launch handoff dossier for ${proj} (${days}-day warranty).`, [{ label: 'Warranty', value: `${days} days` }]);
  }

  if (toolId === 'late_invoice_followup_kit') {
    const client = String(params.client_name || 'Jordan');
    const inv = String(params.invoice_no || 'INV-001');
    const amt = String(params.amount || '$4,800.00');
    const days = Number(params.days_overdue || 14);
    const md = `# 3-Stage Payment Follow-Up Sequence (${inv})\n\n## Stage 1: Friendly Check-In\nHi ${client}, quick note that invoice **${inv}** (${amt}) is now ${days} days past due. Could you confirm its scheduled payment date?\n\n## Stage 2: Direct Follow-Up\nHi ${client}, following up on **${inv}** (${amt}). Please let us know if your AP team needs a PO reference or updated W-9 to release payment this week.\n\n## Stage 3: Formal Account Hold Notice\nHi ${client}, invoice **${inv}** (${amt}) remains outstanding. Per our agreement, active sprint work pauses until the balance clears.`;
    return mdResult('payment-reminders.md', md, `Drafted 3 tactful follow-up templates for ${inv} (${amt}).`, [{ label: 'Invoice', value: inv }, { label: 'Past Due', value: `${days}d` }]);
  }

  if (toolId === 'tiered_package_pricing_builder') {
    const svc = escapeHtml(String(params.service_name || 'Web Performance Sprint'));
    const base = Number(params.base_price || 3500);
    const tiers = [
      { name: 'Essential', price: base, desc: 'Core audit, prioritized fixes, and written report.' },
      { name: 'Growth (Recommended)', price: Math.round(base * 1.8), desc: 'Full implementation, automated tests, and team walkthrough.' },
      { name: 'Flagship', price: Math.round(base * 3.0), desc: 'Dedicated partner sprint, architecture upgrade, and 60-day priority support.' },
    ];
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${svc} Pricing</title><style>body{font-family:system-ui,sans-serif;background:#060C1A;color:#F8FAFC;margin:0;padding:36px 24px}.grid{max-width:860px;margin:24px auto 0;display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.card{background:#0B1326;border:1px solid #1E293B;border-radius:14px;padding:24px}.hi{border-color:#2563EB}.price{font-size:28px;font-weight:700;color:#60A5FA;margin:12px 0}</style></head><body><h1 style="text-align:center;margin:0">${svc}</h1><div class="grid">${tiers.map((t, i) => `<div class="card ${i === 1 ? 'hi' : ''}"><h2 style="margin:0;font-size:18px">${t.name}</h2><div class="price">$${t.price.toLocaleString()}</div><p style="color:#CBD5E1;font-size:14px;line-height:1.5">${t.desc}</p></div>`).join('')}</div></body></html>`;
    return {
      stages: [{ key: 'render', label: 'Building 3-tier pricing matrix' }],
      result: { summary: `Generated 3-tier HTML pricing matrix anchored at $${base.toLocaleString()}.`, preview_kind: 'html', preview_html: html, code: html, code_language: 'html', metrics: [{ label: 'Essential', value: `$${base.toLocaleString()}` }, { label: 'Growth', value: `$${Math.round(base * 1.8).toLocaleString()}` }, { label: 'Flagship', value: `$${Math.round(base * 3).toLocaleString()}` }] },
      artifacts: [{ filename: 'pricing-tiers.html', content: html, mimeType: 'text/html', previewKind: 'html', label: 'Pricing Matrix HTML' }],
    };
  }

  if (toolId === 'meeting_minutes_action_extractor') {
    const raw = getUploadedOrText(params, 'notes_text');
    if (!raw) throw new ToolEngineError('Provide meeting notes or drop a text file.', 'EMPTY_NOTES');
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const decisions = lines.filter((l) => /^decision:/i.test(l));
    const actions = lines.filter((l) => /^(action|todo):/i.test(l) || /@\w+/.test(l));
    const md = `# Structured Meeting Minutes\n\n## Decisions (${decisions.length})\n${(decisions.length ? decisions : ['No explicit decisions tagged.']).map((d) => `- ${d}`).join('\n')}\n\n## Action Items (${actions.length})\n${(actions.length ? actions : ['No explicit action items tagged.']).map((a) => `- [ ] ${a}`).join('\n')}`;
    return mdResult('meeting-minutes.md', md, `Extracted ${decisions.length} decision(s) and ${actions.length} action item(s).`, [
      { label: 'Decisions', value: String(decisions.length) },
      { label: 'Actions', value: String(actions.length) },
    ]);
  }

  return null;
}
