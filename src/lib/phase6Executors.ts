import { ToolEngineError, computeContrastRatio, escapeHtml, hexToRgb } from './engine';
import type { ArtifactSpec, Phase1ExecutionOutput, StageReporter } from './phase1Executors';

function mdOut(
  filename: string,
  md: string,
  summary: string,
  metrics: Array<{ label: string; value: string }>,
  code?: string,
  codeLang = 'text',
  extra: ArtifactSpec[] = []
): Phase1ExecutionOutput {
  const result: Record<string, unknown> = { summary, preview_kind: 'markdown', markdown: md, metrics };
  if (code !== undefined) {
    result.code = code;
    result.code_language = codeLang;
  }
  return {
    stages: [
      { key: 'analyze', label: 'Running document & design engine' },
      { key: 'export', label: 'Packaging downloadable artifacts' },
    ],
    result,
    artifacts: [{ filename, content: md, mimeType: 'text/markdown', previewKind: 'markdown', label: `Report (${filename})` }, ...extra],
  };
}

function getUploadOrText(params: Record<string, unknown>, field: string): string {
  if (typeof params.file_base64 === 'string' && params.file_base64.trim()) {
    try {
      const dec = Buffer.from(params.file_base64, 'base64').toString('utf-8').trim();
      if (dec) return dec;
    } catch {
      // ignore
    }
  }
  return String(params[field] ?? '').trim();
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0').toUpperCase();
  return `#${c(r)}${c(g)}${c(b)}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn: h = (gn - bn) / d + (gn < bn ? 6 : 0); break;
      case gn: h = (bn - rn) / d + 2; break;
      default: h = (rn - gn) / d + 4; break;
    }
    h *= 60;
  }
  return [h, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let r = 0, g = 0, b = 0;
  if (hn < 60) [r, g, b] = [c, x, 0];
  else if (hn < 120) [r, g, b] = [x, c, 0];
  else if (hn < 180) [r, g, b] = [0, c, x];
  else if (hn < 240) [r, g, b] = [0, x, c];
  else if (hn < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a)), y = Math.abs(Math.round(b));
  while (y) { const t = y; y = x % y; x = t; }
  return x || 1;
}

export async function executePhase6Tool(
  toolId: string,
  params: Record<string, unknown>,
  report?: StageReporter
): Promise<Phase1ExecutionOutput | null> {
  report?.('analyze', 35, `Running ${toolId}`);

  // =========================================================================
  // CATEGORY 16: SMART DOCUMENT PUBLISHING & OCR
  // =========================================================================
  if (toolId === 'scan_5engine_pdf_compressor') {
    const pages = Math.max(1, Number(params.pages || 24));
    const targetMb = Math.max(1, Number(params.target_mb || 5));
    const profile = String(params.profile || 'ccitt_g4');
    let uploadedBytes = 0;
    if (typeof params.file_base64 === 'string' && params.file_base64.trim()) {
      const rawBuf = Buffer.from(params.file_base64, 'base64');
      uploadedBytes = rawBuf.length;
      if (uploadedBytes === 0) {
        throw new ToolEngineError('Uploaded PDF is empty (0 bytes).', 'EMPTY_FILE', 'Upload a valid non-empty PDF document.');
      }
      const headText = rawBuf.subarray(0, 1024).toString('latin1').trimStart();
      if (!headText.startsWith('%PDF-')) {
        throw new ToolEngineError(
          `Corrupt or non-PDF binary "${String(params.file_name || 'upload.pdf')}": missing %PDF- header.`,
          'CORRUPT_PDF',
          'Upload a valid PDF document (renamed text or image files are rejected).'
        );
      }
      const fullLatin = rawBuf.toString('latin1');
      if (/\/Encrypt\b/.test(fullLatin)) {
        throw new ToolEngineError(
          `PDF "${String(params.file_name || 'upload.pdf')}" is password-protected or encrypted (/Encrypt marker detected).`,
          'PASSWORD_LOCKED_PDF',
          'Unlock or decrypt the PDF before running automated compression.'
        );
      }
    }
    const budgetKbPerPage = Math.floor((targetMb * 1024) / pages);
    const dpi = profile === 'ccitt_g4' ? 300 : budgetKbPerPage < 120 ? 150 : 200;
    const gsCmd = `gs -sDEVICE=pdfwrite -dCompatibilityLevel=1.5 -dPDFSETTINGS=/${budgetKbPerPage < 150 ? 'ebook' : 'printer'} -dColorImageResolution=${dpi} -dNOPAUSE -dBATCH -sOutputFile=compressed.pdf input.pdf`;
    const md = `# 5-Engine Scan PDF Compression Plan\n\n- **Engine Profile:** ${profile}\n- **Pages:** ${pages} · **Target Ceiling:** ${targetMb} MB\n- **Per-Page Byte Budget:** **${budgetKbPerPage} KB / page**\n- **Recommended DPI:** ${dpi} DPI\n${uploadedBytes ? `- **Verified PDF Payload:** ${(uploadedBytes / 1024).toFixed(1)} KB (\`%PDF-\` valid, unlocked)\n` : ''}\n## Ghostscript / PyMuPDF Pipeline Command\n\`\`\`bash\n${gsCmd}\n\`\`\``;
    return mdOut('pdf-compression-plan.md', md, `Computed ${budgetKbPerPage} KB/page budget (${dpi} DPI, ${profile}) for ${pages} pages.`, [
      { label: 'Budget / Page', value: `${budgetKbPerPage} KB` },
      { label: 'Target DPI', value: `${dpi} DPI` },
      { label: 'Profile', value: profile },
    ], gsCmd, 'bash');
  }

  if (toolId === 'searchable_ocr_text_layer') {
    const raw = getUploadOrText(params, 'raw_ocr');
    if (!raw) throw new ToolEngineError('Provide raw OCR text or upload a file.', 'EMPTY_OCR');
    const cleaned = raw
      .replace(/-\r?\n\s*/g, '')
      .replace(/^Page\s+\d+\s*$/gim, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    const md = `# Cleaned Searchable OCR Document\n\n${cleaned}`;
    return mdOut('ocr-cleaned.md', md, `Repaired hyphenated wraps and stripped page markers (${cleaned.split(/\s+/).length} words).`, [
      { label: 'Original Chars', value: String(raw.length) },
      { label: 'Clean Words', value: String(cleaned.split(/\s+/).length) },
    ], cleaned, 'text');
  }

  if (toolId === 'markdown_to_executive_pdf_html') {
    const title = escapeHtml(String(params.doc_title || 'Executive Brief'));
    const paper = String(params.paper_size || 'A4');
    const bodyRaw = String(params.md_body || '').trim();
    const htmlBody = bodyRaw
      .split(/\r?\n/)
      .map((line) => {
        if (line.startsWith('## ')) return `<h2>${escapeHtml(line.slice(3))}</h2>`;
        if (line.startsWith('# ')) return `<h1>${escapeHtml(line.slice(2))}</h1>`;
        if (line.startsWith('- ')) return `<li>${escapeHtml(line.slice(2))}</li>`;
        return line.trim() ? `<p>${escapeHtml(line)}</p>` : '';
      })
      .join('\n')
      .replace(/(<li>[\s\S]*?<\/li>)+/g, (m) => `<ul>${m}</ul>`);
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${title}</title><style>@page{size:${paper};margin:20mm}body{font-family:Georgia,'Times New Roman',serif;color:#0F172A;background:#F8FAFC;margin:0;padding:32px}.page{max-width:740px;margin:0 auto;background:#FFF;border:1px solid #E2E8F0;padding:44px;border-radius:10px}h1{font-family:system-ui,sans-serif;font-size:26px;border-bottom:2px solid #2563EB;padding-bottom:10px}h2{font-family:system-ui,sans-serif;font-size:17px;margin-top:24px;color:#1E3A8A}p,li{line-height:1.65;font-size:15px}</style></head><body><div class="page"><h1>${title}</h1>${htmlBody}</div></body></html>`;
    return {
      stages: [{ key: 'compile', label: 'Compiling print-ready executive layout' }],
      result: { summary: `Compiled ${paper} print-ready executive document "${title}".`, preview_kind: 'html', preview_html: html, code: html, code_language: 'html', metrics: [{ label: 'Page Size', value: paper }, { label: 'Payload', value: `${html.length} B` }] },
      artifacts: [{ filename: 'executive-report.html', content: html, mimeType: 'text/html', previewKind: 'html', label: 'Executive Print HTML' }],
    };
  }

  if (toolId === 'true_keyword_pii_redactor') {
    let text = getUploadOrText(params, 'doc_text');
    if (!text) throw new ToolEngineError('Document text is required for redaction.', 'EMPTY_DOC');
    let redactions = 0;
    const redact = (re: RegExp, tag: string) => {
      text = text.replace(re, () => { redactions += 1; return `[REDACTED:${tag}]`; });
    };
    redact(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, 'EMAIL');
    redact(/\b\d{3}-\d{2}-\d{4}\b/g, 'SSN');
    redact(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g, 'PHONE');
    redact(/\b(?:\d[ -]*?){13,16}\b/g, 'CARD');
    const custom = String(params.custom_terms || '').split(',').map((s) => s.trim()).filter(Boolean);
    for (const term of custom) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      redact(new RegExp(escaped, 'gi'), 'KEYWORD');
    }
    const md = `# True Redaction Report (${redactions} replacement(s))\n\n\`\`\`text\n${text}\n\`\`\``;
    return mdOut('redacted-document.md', md, `Permanently redacted ${redactions} sensitive PII/keyword occurrence(s).`, [
      { label: 'Redactions', value: String(redactions) },
      { label: 'Custom Terms', value: String(custom.length) },
    ], text, 'text', [{ filename: 'redacted-output.txt', content: text, mimeType: 'text/plain', previewKind: 'text', label: 'Download Redacted .txt' }]);
  }

  if (toolId === 'document_metadata_scrubber') {
    const raw = getUploadOrText(params, 'doc_markup');
    const comments = (raw.match(/<!--[\s\S]*?-->/g) || []).length;
    const authorMetas = (raw.match(/<meta[^>]+name=["'](?:author|generator|creator)["'][^>]*>/gi) || []).length;
    const clean = raw
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<meta[^>]+name=["'](?:author|generator|creator)["'][^>]*>/gi, '')
      .trim();
    const md = `# Metadata Scrub Audit\n\n- **Comments Removed:** ${comments}\n- **Author/Generator Tags Removed:** ${authorMetas}\n\n\`\`\`html\n${clean}\n\`\`\``;
    return mdOut('scrubbed-doc.md', md, `Removed ${comments + authorMetas} metadata tag/comment block(s).`, [
      { label: 'Comments Stripped', value: String(comments) },
      { label: 'Meta Stripped', value: String(authorMetas) },
    ], clean, 'html');
  }

  if (toolId === 'contract_clause_diff_auditor') {
    const aLines = String(params.text_a || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const bLines = String(params.text_b || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const setA = new Set(aLines);
    const setB = new Set(bLines);
    const removed = aLines.filter((l) => !setB.has(l));
    const added = bLines.filter((l) => !setA.has(l));
    const riskHits = added.filter((l) => /(auto-renew|indemnif|unlimited|waive|sole discretion|arbitration)/i.test(l));
    const md = `# Clause Diff & Risk Audit\n\n- **Removed Lines:** ${removed.length}\n- **Added / Modified Lines:** ${added.length}\n- **Risk-Keyword Alerts:** ${riskHits.length}\n\n## Removed (-)\n${removed.map((l) => `- \`- ${l}\``).join('\n') || '- None'}\n\n## Added (+)\n${added.map((l) => `- \`+ ${l}\``).join('\n') || '- None'}`;
    return mdOut('clause-diff.md', md, `Detected ${removed.length} removal(s), ${added.length} addition(s), and ${riskHits.length} risk flag(s).`, [
      { label: 'Removed', value: String(removed.length) },
      { label: 'Added', value: String(added.length) },
      { label: 'Risk Flags', value: String(riskHits.length) },
    ]);
  }

  if (toolId === 'invoice_ocr_line_extractor') {
    const raw = getUploadOrText(params, 'receipt_text');
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const items: Array<{ item: string; amount: number }> = [];
    for (const l of lines) {
      const m = l.match(/^(.+?)\s+[$€£]\s?([\d,]+\.\d{2})$/);
      if (m && !/^total\b/i.test(m[1])) {
        items.push({ item: m[1].trim(), amount: Number(m[2].replace(/,/g, '')) });
      }
    }
    const sum = items.reduce((s, x) => s + x.amount, 0);
    const csv = ['item,amount', ...items.map((i) => `"${i.item.replace(/"/g, '""')}",${i.amount.toFixed(2)}`)].join('\n');
    const md = `# Extracted Receipt Line Items\n\n| Item | Amount |\n|---|---|\n${items.map((i) => `| ${i.item} | $${i.amount.toFixed(2)} |`).join('\n')}\n\n**Computed Sum:** $${sum.toFixed(2)}`;
    return mdOut('receipt-extract.md', md, `Extracted ${items.length} line items totaling $${sum.toFixed(2)}.`, [
      { label: 'Items', value: String(items.length) },
      { label: 'Computed Sum', value: `$${sum.toFixed(2)}` },
    ], csv, 'csv', [{ filename: 'receipt-lines.csv', content: csv, mimeType: 'text/csv', previewKind: 'text', label: 'Download CSV' }]);
  }

  if (toolId === 'table_markdown_to_csv_doc') {
    const raw = String(params.md_table || '').trim();
    const rows = raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.includes('|') && !/^\|?[\s:-]+\|[\s|:-]*$/.test(l)).map((l) =>
      l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
    );
    if (rows.length < 1) throw new ToolEngineError('No valid Markdown pipe table found.', 'INVALID_TABLE');
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    return mdOut('table-converted.md', `# Converted CSV (${rows.length} rows)\n\n\`\`\`csv\n${csv}\n\`\`\``, `Converted Markdown table (${rows.length} rows × ${rows[0].length} cols) to CSV.`, [
      { label: 'Rows', value: String(rows.length) },
      { label: 'Columns', value: String(rows[0].length) },
    ], csv, 'csv', [{ filename: 'table-export.csv', content: csv, mimeType: 'text/csv', previewKind: 'text', label: 'Download CSV' }]);
  }

  if (toolId === 'bates_stamp_page_numbering') {
    const prefix = String(params.prefix || 'ACME').toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const start = Math.max(1, Number(params.start_num || 1));
    const count = Math.max(1, Math.min(200, Number(params.count || 15)));
    const stamps = Array.from({ length: count }, (_, i) => `${prefix}-${String(start + i).padStart(6, '0')}`);
    const css = `@page { @bottom-right { content: "${prefix}-" counter(page, decimal-leading-zero); font-family: monospace; font-size: 9pt; } }`;
    const md = `# Bates Stamp Index\n\n- **Range:** \`${stamps[0]}\` to \`${stamps[stamps.length - 1]}\` (${count} pages)\n\n${stamps.slice(0, 20).map((s, i) => `${i + 1}. \`${s}\``).join('\n')}`;
    return mdOut('bates-index.md', md, `Generated ${count} Bates stamps (${stamps[0]} – ${stamps[stamps.length - 1]}).`, [
      { label: 'First Stamp', value: stamps[0] },
      { label: 'Last Stamp', value: stamps[stamps.length - 1] },
    ], css, 'css');
  }

  if (toolId === 'pdf_print_margin_bleed_calc') {
    const fmt = String(params.format || 'A4');
    const bleed = Number(params.bleed_mm || 3);
    const dpi = Number(params.dpi || 300);
    const [wMm, hMm] = fmt === 'Letter' ? [215.9, 279.4] : fmt === 'A5' ? [148, 210] : [210, 297];
    const fullW = wMm + bleed * 2;
    const fullH = hMm + bleed * 2;
    const pxW = Math.round((fullW / 25.4) * dpi);
    const pxH = Math.round((fullH / 25.4) * dpi);
    const md = `# Prepress Trim & Bleed Spec (${fmt} @ ${dpi} DPI)\n\n- **Trim Box:** ${wMm} × ${hMm} mm\n- **Full Bleed Box (+${bleed}mm):** ${fullW.toFixed(1)} × ${fullH.toFixed(1)} mm\n- **Press Pixel Canvas:** **${pxW} × ${pxH} px**\n- **Safe Live Area (-10mm):** ${(wMm - 20).toFixed(1)} × ${(hMm - 20).toFixed(1)} mm`;
    return mdOut('print-bleed-spec.md', md, `${fmt} + ${bleed}mm bleed = ${pxW}×${pxH}px at ${dpi} DPI.`, [
      { label: 'Full Bleed', value: `${fullW.toFixed(1)}×${fullH.toFixed(1)}mm` },
      { label: 'Canvas', value: `${pxW}×${pxH}px` },
    ]);
  }

  if (toolId === 'resume_ats_structure_auditor') {
    const text = getUploadOrText(params, 'resume_text');
    const kws = String(params.target_keywords || '').split(',').map((s) => s.trim()).filter(Boolean);
    const lower = text.toLowerCase();
    const matched = kws.filter((k) => lower.includes(k.toLowerCase()));
    const quantCount = (text.match(/\b\d+%|\$\d+|\b\d+[kKmM]\b/g) || []).length;
    const hasExp = /experience/i.test(text);
    const hasEdu = /education/i.test(text);
    const score = Math.min(100, Math.round((matched.length / Math.max(1, kws.length)) * 55 + Math.min(25, quantCount * 8) + (hasExp ? 10 : 0) + (hasEdu ? 10 : 0)));
    const md = `# ATS Resume Structure Audit\n\n- **Overall Readiness Score:** **${score}/100**\n- **Matched Keywords (${matched.length}/${kws.length}):** ${matched.join(', ') || 'None'}\n- **Quantified Impact Metrics:** ${quantCount} found\n- **Standard Sections:** Experience (${hasExp ? 'Pass' : 'Missing'}), Education (${hasEdu ? 'Pass' : 'Missing'})`;
    return mdOut('ats-audit.md', md, `Scored ${score}/100 (${matched.length}/${kws.length} keywords, ${quantCount} quantified metrics).`, [
      { label: 'ATS Score', value: `${score}/100` },
      { label: 'Keywords', value: `${matched.length}/${kws.length}` },
      { label: 'Metrics', value: String(quantCount) },
    ]);
  }

  if (toolId === 'policy_handbook_html_builder') {
    const title = escapeHtml(String(params.sop_title || 'Standard Operating Procedure'));
    const owner = escapeHtml(String(params.owner || 'Engineering'));
    const steps = String(params.steps_text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${title}</title><style>body{font-family:system-ui,sans-serif;background:#F8FAFC;color:#0F172A;margin:0;padding:32px}.box{max-width:740px;margin:0 auto;background:#FFF;border:1px solid #E2E8F0;border-radius:12px;padding:36px}ol{padding-left:20px;line-height:1.8}</style></head><body><div class="box"><div style="font-size:12px;color:#2563EB;font-weight:700">SOP · OWNER: ${owner}</div><h1 style="margin:6px 0 18px">${title}</h1><ol>${steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol></div></body></html>`;
    return {
      stages: [{ key: 'build', label: 'Compiling SOP handbook' }],
      result: { summary: `Compiled SOP handbook with ${steps.length} numbered steps.`, preview_kind: 'html', preview_html: html, code: html, code_language: 'html', metrics: [{ label: 'Steps', value: String(steps.length) }, { label: 'Owner', value: owner }] },
      artifacts: [{ filename: 'sop-handbook.html', content: html, mimeType: 'text/html', previewKind: 'html', label: 'SOP HTML' }],
    };
  }

  if (toolId === 'executive_onepager_builder') {
    const title = escapeHtml(String(params.title || 'Executive Brief'));
    const rec = escapeHtml(String(params.recommendation || ''));
    const stats = String(params.metrics_line || '').split(',').map((s) => escapeHtml(s.trim())).filter(Boolean);
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${title}</title><style>body{font-family:system-ui,sans-serif;background:#F8FAFC;color:#0F172A;margin:0;padding:28px}.sheet{max-width:760px;margin:0 auto;background:#FFF;border:1px solid #CBD5E1;border-radius:12px;padding:36px}.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:20px 0}.kpi{background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:14px;font-weight:700;color:#1E3A8A;text-align:center}</style></head><body><div class="sheet"><div style="font-size:12px;font-weight:700;color:#2563EB">EXECUTIVE ONE-PAGER</div><h1 style="margin:6px 0 14px">${title}</h1><div class="kpis">${stats.map((s) => `<div class="kpi">${s}</div>`).join('')}</div><p style="font-size:15px;line-height:1.65;color:#334155">${rec}</p></div></body></html>`;
    return {
      stages: [{ key: 'build', label: 'Composing executive one-pager' }],
      result: { summary: `Built single-page executive brief "${title}".`, preview_kind: 'html', preview_html: html, code: html, code_language: 'html', metrics: [{ label: 'Highlights', value: String(stats.length) }] },
      artifacts: [{ filename: 'executive-onepager.html', content: html, mimeType: 'text/html', previewKind: 'html', label: 'One-Pager HTML' }],
    };
  }

  if (toolId === 'signature_block_html_studio') {
    const a = escapeHtml(String(params.party_a || 'Party A'));
    const b = escapeHtml(String(params.party_b || 'Party B'));
    const html = `<section style="display:grid;grid-template-columns:1fr 1fr;gap:32px;font-family:system-ui,sans-serif;padding:24px;background:#FFF;color:#0F172A;border:1px solid #E2E8F0;border-radius:10px"><div><strong>${a}</strong><div style="margin-top:36px;border-top:1px solid #0F172A;padding-top:6px;font-size:12px">Authorized Signature &amp; Date</div></div><div><strong>${b}</strong><div style="margin-top:36px;border-top:1px solid #0F172A;padding-top:6px;font-size:12px">Authorized Signature &amp; Date</div></div></section>`;
    return {
      stages: [{ key: 'build', label: 'Generating signature block' }],
      result: { summary: `Generated dual-party HTML signature block for ${a} & ${b}.`, preview_kind: 'html', preview_html: html, code: html, code_language: 'html', metrics: [{ label: 'Parties', value: '2' }] },
      artifacts: [{ filename: 'signature-block.html', content: html, mimeType: 'text/html', previewKind: 'html', label: 'Signature HTML' }],
    };
  }

  if (toolId === 'doc_glossary_index_generator') {
    const text = String(params.doc_text || '');
    const counts = new Map<string, number>();
    for (const m of text.match(/\b[A-Z]{2,8}\b/g) || []) {
      counts.set(m, (counts.get(m) || 0) + 1);
    }
    const sorted = Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    const md = `# Extracted Acronym & Term Glossary (${sorted.length} terms)\n\n| Term | Occurrences |\n|---|---|\n${sorted.map(([t, c]) => `| **${t}** | ${c} |`).join('\n') || '| None | 0 |'}`;
    return mdOut('glossary-index.md', md, `Indexed ${sorted.length} unique uppercase acronym(s).`, [{ label: 'Unique Terms', value: String(sorted.length) }]);
  }

  if (toolId === 'rtl_bilingual_document_builder') {
    const tL = escapeHtml(String(params.title_ltr || 'Summary'));
    const tR = escapeHtml(String(params.title_rtl || 'ملخص'));
    const bL = escapeHtml(String(params.body_ltr || ''));
    const bR = escapeHtml(String(params.body_rtl || ''));
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${tL}</title><style>body{font-family:system-ui,sans-serif;background:#F8FAFC;color:#0F172A;margin:0;padding:28px}.grid{max-width:860px;margin:0 auto;display:grid;grid-template-columns:1fr 1fr;gap:20px}.col{background:#FFF;border:1px solid #CBD5E1;border-radius:12px;padding:26px}</style></head><body><div class="grid"><article class="col" dir="ltr"><h2>${tL}</h2><p style="line-height:1.7">${bL}</p></article><article class="col" dir="rtl"><h2>${tR}</h2><p style="line-height:1.8">${bR}</p></article></div></body></html>`;
    return {
      stages: [{ key: 'build', label: 'Building parallel LTR/RTL document' }],
      result: { summary: `Compiled bilingual side-by-side LTR/RTL HTML5 document.`, preview_kind: 'html', preview_html: html, code: html, code_language: 'html', metrics: [{ label: 'Directions', value: 'LTR + RTL' }] },
      artifacts: [{ filename: 'bilingual-document.html', content: html, mimeType: 'text/html', previewKind: 'html', label: 'Bilingual HTML' }],
    };
  }

  if (toolId === 'watermark_svg_overlay_builder') {
    const label = escapeHtml(String(params.stamp_text || 'CONFIDENTIAL'));
    const opacity = Math.max(0.05, Math.min(0.6, Number(params.opacity_pct || 18) / 100));
    const color = String(params.color || '#DC2626');
    hexToRgb(color);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><rect width="800" height="450" fill="#F8FAFC"/><g transform="translate(400,225) rotate(-26)" opacity="${opacity}"><rect x="-260" y="-44" width="520" height="88" rx="12" fill="none" stroke="${color}" stroke-width="5"/><text x="0" y="12" text-anchor="middle" font-family="Outfit,system-ui,sans-serif" font-size="30" font-weight="800" letter-spacing="3" fill="${color}">${label}</text></g></svg>`;
    return {
      stages: [{ key: 'render', label: 'Rendering diagonal SVG watermark' }],
      result: { summary: `Rendered diagonal SVG watermark "${label}" at ${Math.round(opacity * 100)}% opacity.`, preview_kind: 'svg', preview_svg: svg, code: svg, code_language: 'xml', metrics: [{ label: 'Opacity', value: `${Math.round(opacity * 100)}%` }] },
      artifacts: [{ filename: 'watermark-overlay.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Watermark SVG' }],
    };
  }

  if (toolId === 'citation_footnote_renumberer') {
    const raw = String(params.doc_text || '');
    const map = new Map<string, number>();
    let seq = 1;
    const out = raw.replace(/\[\^(\w+)\]/g, (_m, id: string) => {
      if (!map.has(id)) map.set(id, seq++);
      return `[^${map.get(id)}]`;
    });
    const md = `# Renumbered Footnotes (${map.size} unique)\n\n${out}\n\n## Mapping\n${Array.from(map.entries()).map(([oldId, n]) => `- \`[^${oldId}]\` -> \`[^${n}]\``).join('\n')}`;
    return mdOut('renumbered-footnotes.md', md, `Sequentially renumbered ${map.size} unique footnote reference(s).`, [{ label: 'Footnotes', value: String(map.size) }], out, 'markdown');
  }

  if (toolId === 'ebook_chapter_epub_manifest') {
    const title = escapeHtml(String(params.book_title || 'Self-Hosted Systems'));
    const author = escapeHtml(String(params.author || 'Acme Press'));
    const chapters = String(params.chapters || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const opf = `<?xml version="1.0" encoding="utf-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">\n  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">\n    <dc:identifier id="uid">urn:uuid:solviqua-book</dc:identifier>\n    <dc:title>${title}</dc:title>\n    <dc:creator>${author}</dc:creator>\n    <dc:language>en</dc:language>\n  </metadata>\n  <manifest>\n${chapters.map((_, i) => `    <item id="ch${i + 1}" href="chapter-${i + 1}.xhtml" media-type="application/xhtml+xml"/>`).join('\n')}\n  </manifest>\n  <spine>\n${chapters.map((_, i) => `    <itemref idref="ch${i + 1}"/>`).join('\n')}\n  </spine>\n</package>`;
    return mdOut('epub-manifest.md', `# EPUB 3 OPF Manifest (${chapters.length} chapters)\n\n\`\`\`xml\n${opf}\n\`\`\``, `Generated valid EPUB 3 OPF manifest for ${chapters.length} chapters.`, [{ label: 'Chapters', value: String(chapters.length) }], opf, 'xml');
  }

  if (toolId === 'doc_reading_level_compliance') {
    const text = String(params.doc_text || '').trim();
    const sentences = text.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
    const words = text.split(/\s+/).filter(Boolean);
    const longSentences = sentences.filter((s) => s.split(/\s+/).length > 25);
    const avgWps = words.length / Math.max(1, sentences.length);
    const grade = Math.max(1, Math.round((0.39 * avgWps + 4.2) * 10) / 10);
    const md = `# Plain-Language Compliance Audit\n\n- **Estimated Grade Level:** **Grade ${grade}** (Target <= 8.5)\n- **Average Sentence Length:** ${avgWps.toFixed(1)} words\n- **Long Sentences (>25 words):** ${longSentences.length}\n${longSentences.length ? '\n## Flagged Sentences\n' + longSentences.map((s) => `- "${s}"`).join('\n') : ''}`;
    return mdOut('plain-language-audit.md', md, `Estimated Grade ${grade} with ${longSentences.length} long sentence(s).`, [
      { label: 'Grade Level', value: String(grade) },
      { label: 'Long Sentences', value: String(longSentences.length) },
    ]);
  }

  // =========================================================================
  // CATEGORY 17: IMAGE STUDIO & DESIGN ASSETS (19 TOOLS)
  // =========================================================================
  if (toolId === 'target_kb_image_budget_calc') {
    const w = Number(params.width || 2400);
    const h = Number(params.height || 1600);
    const targetKb = Math.max(10, Number(params.target_kb || 120));
    const pixels = w * h;
    const targetBits = targetKb * 1024 * 8;
    const bpp = targetBits / Math.max(1, pixels);
    const recWidth = bpp < 0.2 ? Math.round(w * Math.sqrt(bpp / 0.35)) : w;
    const format = targetKb <= 80 ? 'AVIF (q=58)' : 'WebP (q=78)';
    const md = `# Target-KB Image Optimization Plan\n\n- **Source Canvas:** ${w} × ${h} px\n- **Target Transfer Budget:** ${targetKb} KB (${bpp.toFixed(3)} bits/pixel)\n- **Recommended Resize Width:** **${recWidth} px**\n- **Optimal Web Format:** ${format}`;
    return mdOut('image-kb-plan.md', md, `To hit ${targetKb} KB, resize to ${recWidth}px width and encode as ${format}.`, [
      { label: 'Target', value: `${targetKb} KB` },
      { label: 'Rec Width', value: `${recWidth} px` },
      { label: 'Format', value: format },
    ]);
  }

  if (toolId === 'favicon_pwa_icon_pack_svg') {
    const mono = escapeHtml(String(params.monogram || 'SQ').toUpperCase().slice(0, 2));
    const bg = String(params.bg_color || '#060C1A');
    const accent = String(params.accent_color || '#2563EB');
    hexToRgb(bg); hexToRgb(accent);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="${bg}"/><polygon points="256,56 444,256 256,456 68,256" fill="${accent}" opacity="0.22" stroke="${accent}" stroke-width="16"/><text x="256" y="294" text-anchor="middle" font-family="Outfit,system-ui,sans-serif" font-size="168" font-weight="800" fill="#F8FAFC">${mono}</text></svg>`;
    const manifestIcons = JSON.stringify({ icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }, { src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }, null, 2);
    return {
      stages: [{ key: 'render', label: 'Generating vector icon & manifest kit' }],
      result: { summary: `Generated vector PWA icon mark "${mono}" and manifest icon array.`, preview_kind: 'svg', preview_svg: svg, code: manifestIcons, code_language: 'json', metrics: [{ label: 'Monogram', value: mono }, { label: 'Format', value: 'SVG + PWA JSON' }] },
      artifacts: [{ filename: 'favicon.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Favicon SVG' }],
    };
  }

  if (toolId === 'brand_palette_swatch_extractor') {
    const base = String(params.base_hex || '#2563EB').toUpperCase();
    const scheme = String(params.scheme || 'triadic');
    const [h, s, l] = rgbToHsl(...hexToRgb(base));
    const offsets = scheme === 'complementary' ? [0, 180, 15, 195] : scheme === 'analogous' ? [-30, 0, 30, 60] : [0, 120, 240, 180];
    const swatches = offsets.map((deg) => hslToHex(h + deg, s, l));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 220"><rect width="800" height="220" rx="16" fill="#060C1A"/>${swatches.map((hex, i) => `<g transform="translate(${28 + i * 190},28)"><rect width="172" height="128" rx="12" fill="${hex}"/><text x="86" y="156" text-anchor="middle" font-family="monospace" font-size="14" font-weight="700" fill="#F8FAFC">${hex}</text></g>`).join('')}</svg>`;
    return {
      stages: [{ key: 'calc', label: 'Solving HSL color harmony' }],
      result: { summary: `Generated ${scheme} harmony board from ${base}: ${swatches.join(', ')}.`, preview_kind: 'svg', preview_svg: svg, code: swatches.map((c, i) => `--palette-${i + 1}: ${c};`).join('\n'), code_language: 'css', metrics: [{ label: 'Scheme', value: scheme }, { label: 'Swatches', value: String(swatches.length) }] },
      artifacts: [{ filename: 'palette-harmony.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Harmony SVG' }],
    };
  }

  if (toolId === 'responsive_srcset_picture_kit') {
    const base = escapeHtml(String(params.base_path || '/assets/hero'));
    const alt = escapeHtml(String(params.alt_text || 'Hero graphic'));
    const w = Number(params.width || 1600);
    const h = Number(params.height || 900);
    const widths = [480, 960, 1440, w].filter((v, i, a) => v <= w && a.indexOf(v) === i);
    const markup = `<picture>\n  <source type="image/avif" srcset="${widths.map((x) => `${base}-${x}.avif ${x}w`).join(', ')}" sizes="(max-width: 768px) 100vw, 1200px" />\n  <source type="image/webp" srcset="${widths.map((x) => `${base}-${x}.webp ${x}w`).join(', ')}" sizes="(max-width: 768px) 100vw, 1200px" />\n  <img src="${base}-${widths[widths.length - 1]}.jpg" alt="${alt}" width="${w}" height="${h}" loading="lazy" decoding="async" />\n</picture>`;
    return mdOut('responsive-picture.md', `# Responsive HTML5 Picture Element\n\n\`\`\`html\n${markup}\n\`\`\``, `Generated CLS-safe <picture> markup with ${widths.length} breakpoints.`, [{ label: 'Breakpoints', value: String(widths.length) }, { label: 'Aspect', value: `${w}×${h}` }], markup, 'html');
  }

  if (toolId === 'social_og_banner_svg_studio') {
    const head = escapeHtml(String(params.headline || 'Precision Engineering Tools'));
    const sub = escapeHtml(String(params.subline || 'Fast, local-first utility platform.'));
    const dom = escapeHtml(String(params.domain || 'example.com'));
    const accent = String(params.accent || '#2563EB');
    hexToRgb(accent);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#060C1A"/><circle cx="1040" cy="110" r="240" fill="${accent}" opacity="0.16"/><rect x="64" y="64" width="1072" height="502" rx="24" fill="#0B1326" stroke="${accent}" stroke-opacity="0.4"/><text x="112" y="160" font-family="Plus Jakarta Sans,sans-serif" font-size="24" font-weight="700" fill="${accent}">${dom}</text><text x="112" y="280" font-family="Outfit,sans-serif" font-size="54" font-weight="800" fill="#F8FAFC">${head.slice(0, 42)}</text><text x="112" y="348" font-family="Plus Jakarta Sans,sans-serif" font-size="26" fill="#94A3B8">${sub.slice(0, 68)}</text></svg>`;
    return {
      stages: [{ key: 'render', label: 'Rendering 1200x630 OG SVG' }],
      result: { summary: `Rendered 1200×630 OpenGraph social card SVG for ${dom}.`, preview_kind: 'svg', preview_svg: svg, code: svg, code_language: 'xml', metrics: [{ label: 'Canvas', value: '1200×630' }, { label: 'Accent', value: accent }] },
      artifacts: [{ filename: 'og-banner-1200x630.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'OG Banner SVG' }],
    };
  }

  if (toolId === 'aspect_ratio_crop_calculator') {
    const w = Number(params.width || 1920);
    const h = Number(params.height || 1080);
    const g = gcd(w, h);
    const targets: Array<[string, number, number]> = [['16:9', 16, 9], ['4:3', 4, 3], ['1:1', 1, 1], ['4:5', 4, 5], ['9:16', 9, 16]];
    const rows = targets.map(([lbl, rw, rh]) => {
      const targetRatio = rw / rh;
      let cw = w, ch = h;
      if (w / h > targetRatio) cw = Math.round(h * targetRatio);
      else ch = Math.round(w / targetRatio);
      return `| ${lbl} | ${cw} × ${ch} px | x=${Math.round((w - cw) / 2)}, y=${Math.round((h - ch) / 2)} |`;
    });
    const md = `# Aspect Ratio & Center-Crop Table\n\n- **Source:** ${w} × ${h} px (**${w / g}:${h / g}**)\n\n| Target | Max Crop Box | Center Offset |\n|---|---|---|\n${rows.join('\n')}`;
    return mdOut('aspect-crops.md', md, `Simplified ratio ${w / g}:${h / g} with 5 center-crop boxes.`, [{ label: 'Ratio', value: `${w / g}:${h / g}` }]);
  }

  if (toolId === 'svg_sprite_sheet_compiler') {
    const raw = getUploadOrText(params, 'icons_spec');
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const symbols = lines.map((l, i) => {
      const [name, d] = l.split('|').map((x) => x.trim());
      const id = (name || `icon-${i + 1}`).replace(/[^a-zA-Z0-9_-]/g, '');
      return `  <symbol id="icon-${id}" viewBox="0 0 24 24"><path d="${escapeHtml(d || 'M4 12h16')}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></symbol>`;
    });
    const sprite = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n${symbols.join('\n')}\n</svg>`;
    return mdOut('svg-sprite.md', `# Compiled SVG Symbol Sprite (${symbols.length} symbols)\n\n\`\`\`xml\n${sprite}\n\`\`\``, `Compiled ${symbols.length} reusable SVG <symbol> icons.`, [{ label: 'Symbols', value: String(symbols.length) }], sprite, 'xml');
  }

  if (toolId === 'css_clip_path_shape_studio') {
    const shape = String(params.shape || 'hexagon');
    const accent = String(params.accent || '#2563EB');
    hexToRgb(accent);
    const map: Record<string, { css: string; pts: string }> = {
      hexagon: { css: 'polygon(25% 5%, 75% 5%, 95% 50%, 75% 95%, 25% 95%, 5% 50%)', pts: '100,20 300,20 380,150 300,280 100,280 20,150' },
      chamfer: { css: 'polygon(10% 0%, 90% 0%, 100% 15%, 100% 85%, 90% 100%, 10% 100%, 0% 85%, 0% 15%)', pts: '40,20 360,20 390,60 390,240 360,280 40,280 10,240 10,60' },
      chevron: { css: 'polygon(0% 15%, 75% 15%, 100% 50%, 75% 85%, 0% 85%, 18% 50%)', pts: '20,50 300,50 385,150 300,250 20,250 90,150' },
      diagonal: { css: 'polygon(0% 0%, 100% 12%, 100% 100%, 0% 88%)', pts: '20,20 380,55 380,280 20,245' },
    };
    const item = map[shape] || map.hexagon;
    const css = `.clipped-element {\n  clip-path: ${item.css};\n}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#060C1A"/><polygon points="${item.pts}" fill="${accent}" opacity="0.88"/></svg>`;
    return {
      stages: [{ key: 'render', label: 'Rendering clip-path polygon' }],
      result: { summary: `Generated CSS clip-path (${shape}) with vector preview.`, preview_kind: 'svg', preview_svg: svg, code: css, code_language: 'css', metrics: [{ label: 'Shape', value: shape }] },
      artifacts: [{ filename: `clip-${shape}.svg`, content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Shape SVG' }],
    };
  }

  if (toolId === 'placeholder_lqip_svg_builder') {
    const a = String(params.color_a || '#0F172A');
    const b = String(params.color_b || '#2563EB');
    const c = String(params.color_c || '#0EA5E9');
    hexToRgb(a); hexToRgb(b); hexToRgb(c);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 18"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${a}"/><stop offset="55%" stop-color="${b}"/><stop offset="100%" stop-color="${c}"/></linearGradient></defs><rect width="32" height="18" fill="url(#g)"/></svg>`;
    const dataUri = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
    return {
      stages: [{ key: 'build', label: 'Encoding LQIP SVG URI' }],
      result: { summary: `Generated ${svg.length}-byte LQIP SVG placeholder.`, preview_kind: 'svg', preview_svg: svg, code: dataUri, code_language: 'text', metrics: [{ label: 'SVG Size', value: `${svg.length} B` }, { label: 'Data URI', value: `${dataUri.length} B` }] },
      artifacts: [{ filename: 'lqip.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'LQIP SVG' }],
    };
  }

  if (toolId === 'dpi_print_dimension_converter') {
    const w = Number(params.width_px || 3600);
    const h = Number(params.height_px || 2400);
    const dpi = Math.max(36, Number(params.dpi || 300));
    const wIn = w / dpi, hIn = h / dpi;
    const md = `# Print Physical Dimensions (${dpi} DPI)\n\n- **Inches:** ${wIn.toFixed(2)}" × ${hIn.toFixed(2)}"\n- **Centimeters:** ${(wIn * 2.54).toFixed(1)} cm × ${(hIn * 2.54).toFixed(1)} cm\n- **Megapixels:** ${((w * h) / 1e6).toFixed(2)} MP`;
    return mdOut('print-dimensions.md', md, `${w}×${h}px prints at ${wIn.toFixed(1)}" × ${hIn.toFixed(1)}" (${dpi} DPI).`, [
      { label: 'Print Inches', value: `${wIn.toFixed(1)}×${hIn.toFixed(1)}"` },
      { label: 'Megapixels', value: `${((w * h) / 1e6).toFixed(2)} MP` },
    ]);
  }

  if (toolId === 'color_blindness_palette_sim') {
    const cols = [String(params.primary || '#2563EB'), String(params.success || '#10B981'), String(params.danger || '#EF4444')];
    const sim = (hex: string, m: number[][]) => {
      const [r, g, b] = hexToRgb(hex);
      return rgbToHex(r * m[0][0] + g * m[0][1] + b * m[0][2], r * m[1][0] + g * m[1][1] + b * m[1][2], r * m[2][0] + g * m[2][1] + b * m[2][2]);
    };
    const rows = [
      { label: 'Original', colors: cols },
      { label: 'Protanopia', colors: cols.map((c) => sim(c, [[0.567, 0.433, 0], [0.558, 0.442, 0], [0, 0.242, 0.758]])) },
      { label: 'Deuteranopia', colors: cols.map((c) => sim(c, [[0.625, 0.375, 0], [0.7, 0.3, 0], [0, 0.3, 0.7]])) },
      { label: 'Tritanopia', colors: cols.map((c) => sim(c, [[0.95, 0.05, 0], [0, 0.433, 0.567], [0, 0.475, 0.525]])) },
    ];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 260"><rect width="720" height="260" rx="16" fill="#060C1A"/>${rows.map((r, ri) => `<text x="24" y="${54 + ri * 54}" font-family="Plus Jakarta Sans,sans-serif" font-size="13" fill="#CBD5E1">${r.label}</text>${r.colors.map((hex, ci) => `<rect x="${160 + ci * 180}" y="${28 + ri * 54}" width="160" height="38" rx="8" fill="${hex}"/>`).join('')}`).join('')}</svg>`;
    return {
      stages: [{ key: 'sim', label: 'Computing CVD matrix projections' }],
      result: { summary: `Simulated Protanopia, Deuteranopia, and Tritanopia projections for 3 UI tokens.`, preview_kind: 'svg', preview_svg: svg, code: JSON.stringify(rows, null, 2), code_language: 'json', metrics: [{ label: 'Simulations', value: '3 CVD Modes' }] },
      artifacts: [{ filename: 'cvd-simulation.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'CVD Comparison SVG' }],
    };
  }

  if (toolId === 'duotone_filter_svg_studio') {
    const sh = hexToRgb(String(params.shadow || '#060C1A')).map((v) => v / 255);
    const hi = hexToRgb(String(params.highlight || '#60A5FA')).map((v) => v / 255);
    const matrix = `${(hi[0] - sh[0]).toFixed(3)} 0 0 0 ${sh[0].toFixed(3)} ${(hi[1] - sh[1]).toFixed(3)} 0 0 0 ${sh[1].toFixed(3)} ${(hi[2] - sh[2]).toFixed(3)} 0 0 0 ${sh[2].toFixed(3)} 0 0 0 1 0`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 260"><defs><filter id="duotone"><feColorMatrix type="matrix" values="${matrix}"/></filter><linearGradient id="bw" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#000"/><stop offset="100%" stop-color="#FFF"/></linearGradient></defs><rect width="640" height="260" rx="14" fill="url(#bw)" filter="url(#duotone)"/><text x="320" y="138" text-anchor="middle" font-family="Outfit,sans-serif" font-size="24" font-weight="700" fill="#FFFFFF">SVG Duotone Color Matrix</text></svg>`;
    return {
      stages: [{ key: 'render', label: 'Computing feColorMatrix values' }],
      result: { summary: `Computed exact SVG <feColorMatrix> duotone filter.`, preview_kind: 'svg', preview_svg: svg, code: svg, code_language: 'xml', metrics: [{ label: 'Filter', value: 'feColorMatrix' }] },
      artifacts: [{ filename: 'duotone-filter.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Duotone SVG' }],
    };
  }

  if (toolId === 'device_frame_browser_svg') {
    const url = escapeHtml(String(params.url_bar || 'https://app.example.com'));
    const title = escapeHtml(String(params.screen_title || 'Workspace Preview'));
    const accent = String(params.accent || '#2563EB');
    hexToRgb(accent);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 480"><rect width="840" height="480" rx="16" fill="#0B1326" stroke="#334155" stroke-width="2"/><rect width="840" height="44" rx="16" fill="#0F172A"/><circle cx="28" cy="22" r="6" fill="#EF4444"/><circle cx="48" cy="22" r="6" fill="#F59E0B"/><circle cx="68" cy="22" r="6" fill="#10B981"/><rect x="110" y="10" width="620" height="24" rx="6" fill="#1E293B"/><text x="420" y="26" text-anchor="middle" font-family="monospace" font-size="12" fill="#94A3B8">${url}</text><rect x="48" y="88" width="744" height="340" rx="12" fill="#060C1A" stroke="${accent}" stroke-opacity="0.35"/><text x="420" y="256" text-anchor="middle" font-family="Outfit,sans-serif" font-size="28" font-weight="700" fill="#F8FAFC">${title}</text></svg>`;
    return {
      stages: [{ key: 'render', label: 'Rendering browser frame SVG' }],
      result: { summary: `Rendered browser frame mockup SVG for ${url}.`, preview_kind: 'svg', preview_svg: svg, code: svg, code_language: 'xml', metrics: [{ label: 'Dimensions', value: '840×480' }] },
      artifacts: [{ filename: 'browser-mockup.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Browser Mockup SVG' }],
    };
  }

  if (toolId === 'grid_pattern_background_svg') {
    const style = String(params.pattern_type || 'dots');
    const s = Number(params.cell_size || 28);
    const col = String(params.stroke_color || '#3B82F6');
    hexToRgb(col);
    const pat = style === 'grid'
      ? `<path d="M ${s} 0 L 0 0 0 ${s}" fill="none" stroke="${col}" stroke-opacity="0.35" stroke-width="1"/>`
      : style === 'diagonal'
        ? `<path d="M 0 ${s} L ${s} 0" stroke="${col}" stroke-opacity="0.35" stroke-width="1"/>`
        : `<circle cx="${s / 2}" cy="${s / 2}" r="1.8" fill="${col}" opacity="0.55"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 320"><defs><pattern id="p" width="${s}" height="${s}" patternUnits="userSpaceOnUse">${pat}</pattern></defs><rect width="640" height="320" fill="#060C1A"/><rect width="640" height="320" fill="url(#p)"/></svg>`;
    return {
      stages: [{ key: 'render', label: 'Rendering seamless SVG pattern' }],
      result: { summary: `Generated tileable ${style} SVG pattern (${s}px cell).`, preview_kind: 'svg', preview_svg: svg, code: svg, code_language: 'xml', metrics: [{ label: 'Pattern', value: style }, { label: 'Tile', value: `${s}×${s}px` }] },
      artifacts: [{ filename: `pattern-${style}.svg`, content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Pattern SVG' }],
    };
  }

  if (toolId === 'email_signature_badge_svg') {
    const lbl = escapeHtml(String(params.label || 'build'));
    const val = escapeHtml(String(params.value || 'passing'));
    const color = String(params.color || '#10B981');
    hexToRgb(color);
    const lw = Math.max(54, lbl.length * 8 + 20);
    const vw = Math.max(70, val.length * 8 + 24);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${lw + vw}" height="28" viewBox="0 0 ${lw + vw} 28"><rect width="${lw}" height="28" rx="6" fill="#0F172A"/><rect x="${lw - 4}" width="${vw + 4}" height="28" rx="6" fill="${color}"/><text x="${lw / 2}" y="18" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-size="12" font-weight="600" fill="#F8FAFC">${lbl}</text><text x="${lw + vw / 2}" y="18" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">${val}</text></svg>`;
    return {
      stages: [{ key: 'render', label: 'Rendering status SVG badge' }],
      result: { summary: `Rendered vector badge "${lbl}: ${val}".`, preview_kind: 'svg', preview_svg: svg, code: svg, code_language: 'xml', metrics: [{ label: 'Width', value: `${lw + vw}px` }] },
      artifacts: [{ filename: 'badge.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Badge SVG' }],
    };
  }

  if (toolId === 'sprite_css_position_calc') {
    const size = Number(params.tile_size || 32);
    const cols = Number(params.cols || 4);
    const rows = Number(params.rows || 3);
    const rules: string[] = [`.sprite { width: ${size}px; height: ${size}px; background-size: ${cols * size}px ${rows * size}px; }`];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        rules.push(`.sprite-${r}-${c} { background-position: -${c * size}px -${r * size}px; }`);
      }
    }
    const css = rules.join('\n');
    return mdOut('sprite-positions.md', `# Sprite CSS Coordinates (${cols}×${rows})\n\n\`\`\`css\n${css}\n\`\`\``, `Generated ${cols * rows} sprite CSS offset rules.`, [{ label: 'Tiles', value: String(cols * rows) }, { label: 'Sheet', value: `${cols * size}×${rows * size}px` }], css, 'css');
  }

  if (toolId === 'image_alt_text_quality_lint') {
    const html = String(params.html_snippet || '');
    const imgs = html.match(/<img\b[^>]*>/gi) || [];
    const findings: string[] = [];
    imgs.forEach((tag, i) => {
      const altM = tag.match(/\balt=["']([^"']*)["']/i);
      if (!altM) findings.push(`Image #${i + 1}: Missing \`alt\` attribute (WCAG 1.1.1 failure).`);
      else if (/^(image|photo|picture) of\b/i.test(altM[1].trim())) findings.push(`Image #${i + 1}: Redundant prefix in alt="${altM[1]}".`);
      else if (altM[1].length > 125) findings.push(`Image #${i + 1}: Alt text exceeds 125 chars (${altM[1].length}).`);
      if (!/\bwidth=/.test(tag) || !/\bheight=/.test(tag)) findings.push(`Image #${i + 1}: Missing explicit width/height (CLS risk).`);
    });
    const md = `# Image Alt-Text Accessibility Audit\n\n- **Images Inspected:** ${imgs.length}\n- **Issues Found:** ${findings.length}\n\n${findings.map((f) => `- ${f}`).join('\n') || '- All images passed alt and dimension checks.'}`;
    return mdOut('alt-audit.md', md, `Inspected ${imgs.length} <img> tag(s); flagged ${findings.length} issue(s).`, [{ label: 'Images', value: String(imgs.length) }, { label: 'Issues', value: String(findings.length) }]);
  }

  if (toolId === 'exif_privacy_risk_explainer') {
    const b64 = typeof params.file_base64 === 'string' ? params.file_base64 : '';
    const buf = b64 ? Buffer.from(b64, 'base64') : Buffer.from('');
    const hasExif = buf.includes(Buffer.from('Exif'));
    const hasGps = buf.includes(Buffer.from('GPS'));
    const md = `# EXIF & GPS Privacy Inspection\n\n- **Payload Size:** ${buf.length.toLocaleString()} bytes\n- **EXIF Marker Detected:** ${hasExif ? 'YES (Scrub recommended)' : 'None detected'}\n- **GPS String Marker:** ${hasGps ? 'YES (High privacy risk)' : 'None detected'}\n- **Next Step:** Hand off directly to **Image & SVG Privacy Optimizer** to strip APP1/COM headers cleanly.`;
    return mdOut('exif-risk.md', md, hasExif ? 'Detected embedded EXIF metadata markers; scrub before publishing.' : 'No raw EXIF/GPS markers detected in inspected buffer.', [{ label: 'EXIF', value: hasExif ? 'Detected' : 'Clean' }, { label: 'GPS', value: hasGps ? 'Risk' : 'Clean' }]);
  }

  if (toolId === 'brand_guidelines_sheet_html') {
    const brand = escapeHtml(String(params.brand_name || 'Acme Studio'));
    const prim = String(params.primary || '#2563EB');
    const surf = String(params.surface || '#060C1A');
    const font = escapeHtml(String(params.display_font || 'Outfit'));
    hexToRgb(prim); hexToRgb(surf);
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${brand} Brand Sheet</title><style>body{font-family:system-ui,sans-serif;background:#F8FAFC;color:#0F172A;margin:0;padding:32px}.sheet{max-width:780px;margin:0 auto;background:#FFF;border:1px solid #E2E8F0;border-radius:14px;padding:36px}.swatches{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:20px 0}.sw{border-radius:10px;padding:24px;color:#FFF;font-family:monospace;font-weight:700}</style></head><body><div class="sheet"><h1>${brand} — Brand Guidelines</h1><div class="swatches"><div class="sw" style="background:${prim}">Primary · ${prim}</div><div class="sw" style="background:${surf}">Canvas · ${surf}</div></div><p><strong>Display Typography:</strong> ${font} · <strong>Contrast Standard:</strong> WCAG AA (>= 4.5:1)</p></div></body></html>`;
    return {
      stages: [{ key: 'build', label: 'Compiling brand guidelines sheet' }],
      result: { summary: `Generated one-page HTML5 brand sheet for ${brand}.`, preview_kind: 'html', preview_html: html, code: html, code_language: 'html', metrics: [{ label: 'Primary', value: prim }, { label: 'Display Font', value: font }] },
      artifacts: [{ filename: 'brand-guidelines.html', content: html, mimeType: 'text/html', previewKind: 'html', label: 'Brand Sheet HTML' }],
    };
  }

  // =========================================================================
  // CATEGORY 18: UI/UX, TYPOGRAPHY & ACCESSIBILITY (19 TOOLS)
  // =========================================================================
  if (toolId === 'fluid_css_clamp_calculator') {
    const minPx = Number(params.min_px || 28);
    const maxPx = Number(params.max_px || 56);
    const minVw = Number(params.min_vw || 375);
    const maxVw = Math.max(minVw + 1, Number(params.max_vw || 1440));
    const slope = (maxPx - minPx) / (maxVw - minVw);
    const interceptRem = (minPx - slope * minVw) / 16;
    const slopeVw = slope * 100;
    const clampVal = `clamp(${(minPx / 16).toFixed(3)}rem, ${interceptRem.toFixed(3)}rem + ${slopeVw.toFixed(3)}vw, ${(maxPx / 16).toFixed(3)}rem)`;
    const css = `:root {\n  --text-fluid-display: ${clampVal};\n}`;
    const md = `# Fluid CSS clamp() Declaration\n\n\`\`\`css\n${css}\n\`\`\`\n\n- **Min @ ${minVw}px:** ${minPx}px (${(minPx / 16).toFixed(3)}rem)\n- **Max @ ${maxVw}px:** ${maxPx}px (${(maxPx / 16).toFixed(3)}rem)\n- **Zoom Safe:** Uses \`rem + vw\` to honor WCAG 1.4.4 browser text zoom.`;
    return mdOut('fluid-clamp.md', md, `Computed zoom-safe fluid rule: ${clampVal}`, [{ label: 'Min', value: `${minPx}px` }, { label: 'Max', value: `${maxPx}px` }], css, 'css');
  }

  if (toolId === 'design_token_system_studio') {
    const pref = String(params.prefix || 'acme').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    const accent = String(params.accent || '#2563EB').toUpperCase();
    const radius = Number(params.radius_px || 12);
    hexToRgb(accent);
    const css = `:root {\n  --${pref}-accent: ${accent};\n  --${pref}-surface: #F8FAFC;\n  --${pref}-ink: #0F172A;\n  --${pref}-radius-md: ${radius}px;\n}\n[data-theme="dark"] {\n  --${pref}-surface: #060C1A;\n  --${pref}-ink: #F8FAFC;\n}`;
    return mdOut('design-tokens.md', `# Design Token Kit (--${pref}-*)\n\n\`\`\`css\n${css}\n\`\`\``, `Exported light & dark CSS custom property tokens (--${pref}-*).`, [{ label: 'Prefix', value: `--${pref}` }, { label: 'Radius', value: `${radius}px` }], css, 'css');
  }

  if (toolId === 'svg_path_minifier_optimizer') {
    const raw = getUploadOrText(params, 'svg_input');
    if (!raw.includes('<svg')) throw new ToolEngineError('Provide valid SVG markup.', 'INVALID_SVG');
    const optimized = raw
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/(\d+\.\d{2})\d+/g, '$1')
      .replace(/>\s+</g, '><')
      .replace(/\s{2,}/g, ' ')
      .trim();
    const saved = Math.max(0, Math.round((1 - optimized.length / Math.max(1, raw.length)) * 100));
    return {
      stages: [{ key: 'opt', label: 'Optimizing SVG paths & decimals' }],
      result: { summary: `Minified SVG from ${raw.length} B to ${optimized.length} B (${saved}% reduction).`, preview_kind: 'svg', preview_svg: optimized, code: optimized, code_language: 'xml', metrics: [{ label: 'Original', value: `${raw.length} B` }, { label: 'Minified', value: `${optimized.length} B` }, { label: 'Saved', value: `${saved}%` }] },
      artifacts: [{ filename: 'optimized.svg', content: optimized, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Optimized SVG' }],
    };
  }

  if (toolId === 'modular_type_scale_preview') {
    const base = Number(params.base_px || 16);
    const ratio = Number(params.ratio || 1.25);
    const steps = ['caption', 'body', 'h4', 'h3', 'h2', 'h1'].map((name, i) => {
      const px = Math.round(base * Math.pow(ratio, i - 1) * 10) / 10;
      return { name, px, rem: (px / 16).toFixed(3) };
    });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 320"><rect width="720" height="320" rx="16" fill="#060C1A"/>${steps.slice().reverse().map((s, i) => `<text x="32" y="${54 + i * 48}" font-family="Outfit,sans-serif" font-size="${Math.min(36, s.px)}" font-weight="700" fill="#F8FAFC">${s.name.toUpperCase()} · ${s.px}px (${s.rem}rem)</text>`).join('')}</svg>`;
    const css = `:root {\n${steps.map((s) => `  --type-${s.name}: ${s.rem}rem; /* ${s.px}px */`).join('\n')}\n}`;
    return {
      stages: [{ key: 'render', label: 'Rendering modular type specimen' }],
      result: { summary: `Generated ${ratio}x modular type scale from ${base}px base.`, preview_kind: 'svg', preview_svg: svg, code: css, code_language: 'css', metrics: [{ label: 'Base', value: `${base}px` }, { label: 'Ratio', value: String(ratio) }] },
      artifacts: [{ filename: 'type-scale.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Type Scale SVG' }],
    };
  }

  if (toolId === 'spacing_8pt_grid_generator') {
    const unit = Number(params.unit_px || 4);
    const mults = [1, 2, 3, 4, 6, 8, 12, 16];
    const css = `:root {\n${mults.map((m) => `  --space-${m}: ${(m * unit) / 16}rem; /* ${m * unit}px */`).join('\n')}\n}`;
    return mdOut('spacing-scale.md', `# ${unit}pt Spatial Rhythm Scale\n\n\`\`\`css\n${css}\n\`\`\``, `Generated ${mults.length} spacing tokens anchored to ${unit}px.`, [{ label: 'Base Unit', value: `${unit}px` }, { label: 'Tokens', value: String(mults.length) }], css, 'css');
  }

  if (toolId === 'aria_landmark_structure_lint') {
    const html = String(params.html_code || '');
    const issues: string[] = [];
    if (!/<main\b/i.test(html)) issues.push('Missing `<main>` landmark.');
    if (/<div[^>]+onclick=/i.test(html)) issues.push('Clickable `<div>` detected — replace with native `<button type="button">`.');
    const headings = Array.from(html.matchAll(/<h([1-6])\b/gi)).map((m) => Number(m[1]));
    for (let i = 1; i < headings.length; i++) {
      if (headings[i] - headings[i - 1] > 1) issues.push(`Skipped heading level: h${headings[i - 1]} -> h${headings[i]}.`);
    }
    const md = `# ARIA & Landmark Tree Audit\n\n- **Headings Found:** ${headings.map((h) => `h${h}`).join(' -> ') || 'None'}\n- **Findings (${issues.length}):**\n${issues.map((i) => `- ${i}`).join('\n') || '- Clean semantic landmark tree.'}`;
    return mdOut('aria-audit.md', md, `Detected ${issues.length} structural accessibility issue(s).`, [{ label: 'Headings', value: String(headings.length) }, { label: 'Issues', value: String(issues.length) }]);
  }

  if (toolId === 'focus_ring_contrast_checker') {
    const ring = String(params.ring_hex || '#60A5FA');
    const canvas = String(params.canvas_hex || '#060C1A');
    const ctrl = String(params.control_hex || '#2563EB');
    const rCanvas = computeContrastRatio(ring, canvas);
    const rCtrl = computeContrastRatio(ring, ctrl);
    const pass = rCanvas >= 3.0;
    const md = `# WCAG 2.2 Focus Appearance Audit\n\n- **Ring vs Canvas:** **${rCanvas.toFixed(2)}:1** (${pass ? 'PASS >= 3:1' : 'FAIL < 3:1'})\n- **Ring vs Control:** **${rCtrl.toFixed(2)}:1**\n- **Recommended CSS:** \`outline: 2px solid ${ring}; outline-offset: 2px;\``;
    return mdOut('focus-ring-audit.md', md, `Focus ring contrast is ${rCanvas.toFixed(2)}:1 vs canvas (${pass ? 'Pass' : 'Fail'}).`, [
      { label: 'Ring vs Canvas', value: `${rCanvas.toFixed(2)}:1` },
      { label: 'WCAG 2.2 (>=3:1)', value: pass ? 'Pass' : 'Fail' },
    ]);
  }

  if (toolId === 'touch_target_size_auditor') {
    const w = Number(params.width_px || 36);
    const h = Number(params.height_px || 36);
    const gap = Number(params.gap_px || 8);
    const wcagPass = w >= 24 && h >= 24;
    const higPass = w >= 44 && h >= 44;
    const matPass = w >= 48 && h >= 48;
    const md = `# Touch Target Size Audit (${w}×${h}px, ${gap}px gap)\n\n- **WCAG 2.2 AA (24×24px):** ${wcagPass ? 'PASS' : 'FAIL'}\n- **Apple HIG (44×44px):** ${higPass ? 'PASS' : `Add ${Math.max(0, 44 - h)}px vertical / ${Math.max(0, 44 - w)}px horizontal padding`}\n- **Material Design (48×48px):** ${matPass ? 'PASS' : 'Below 48px touch comfort target'}`;
    return mdOut('touch-target-audit.md', md, `Target ${w}×${h}px: WCAG 2.2 ${wcagPass ? 'Pass' : 'Fail'}, Apple HIG ${higPass ? 'Pass' : 'Needs Padding'}.`, [
      { label: 'WCAG 2.2', value: wcagPass ? 'Pass' : 'Fail' },
      { label: 'Apple HIG', value: higPass ? 'Pass' : 'Fail' },
    ]);
  }

  if (toolId === 'elevation_shadow_scale_lab') {
    const mode = String(params.mode || 'dark');
    const [r, g, b] = hexToRgb(String(params.tint || '#020617'));
    const a = mode === 'dark' ? 0.45 : 0.12;
    const css = `:root {\n  --shadow-sm: 0 1px 2px rgba(${r},${g},${b},${(a * 0.7).toFixed(2)});\n  --shadow-md: 0 4px 10px -2px rgba(${r},${g},${b},${a.toFixed(2)}), 0 2px 4px -2px rgba(${r},${g},${b},${(a * 0.6).toFixed(2)});\n  --shadow-lg: 0 12px 24px -4px rgba(${r},${g},${b},${(a * 1.15).toFixed(2)}), 0 4px 8px -4px rgba(${r},${g},${b},${(a * 0.7).toFixed(2)});\n}`;
    return mdOut('elevation-shadows.md', `# Layered Elevation Shadow Tokens (${mode})\n\n\`\`\`css\n${css}\n\`\`\``, `Generated 3 multi-layered box-shadow tokens for ${mode} surfaces.`, [{ label: 'Mode', value: mode }], css, 'css');
  }

  if (toolId === 'border_radius_harmony_calc') {
    const inner = Number(params.inner_radius || 10);
    const pad = Number(params.padding_px || 12);
    const outer = inner + pad;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240"><rect width="480" height="240" fill="#060C1A"/><rect x="60" y="30" width="360" height="180" rx="${outer}" fill="#0B1326" stroke="#60A5FA" stroke-width="2"/><rect x="${60 + pad}" y="${30 + pad}" width="${360 - pad * 2}" height="${180 - pad * 2}" rx="${inner}" fill="#2563EB" opacity="0.28" stroke="#2563EB" stroke-width="2"/><text x="240" y="125" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-size="14" font-weight="600" fill="#F8FAFC">Outer ${outer}px = Inner ${inner}px + Pad ${pad}px</text></svg>`;
    return {
      stages: [{ key: 'calc', label: 'Computing concentric radius geometry' }],
      result: { summary: `Outer radius should be ${outer}px (inner ${inner}px + padding ${pad}px).`, preview_kind: 'svg', preview_svg: svg, code: `.outer { padding: ${pad}px; border-radius: ${outer}px; }\n.inner { border-radius: ${inner}px; }`, code_language: 'css', metrics: [{ label: 'Outer Radius', value: `${outer}px` }, { label: 'Inner Radius', value: `${inner}px` }] },
      artifacts: [{ filename: 'concentric-radius.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Radius SVG' }],
    };
  }

  if (toolId === 'line_height_measure_auditor') {
    const fontPx = Number(params.font_px || 16);
    const ch = Number(params.chars_per_line || 65);
    const maxPx = Math.round(ch * fontPx * 0.52);
    const lh = ch > 75 ? 1.7 : ch < 50 ? 1.45 : 1.6;
    const verdict = ch >= 45 && ch <= 75 ? 'Optimal Reading Measure' : ch < 45 ? 'Too narrow — choppy eye sweeps' : 'Too wide — line tracking fatigue';
    const md = `# Typography Measure & Leading\n\n- **Target Line Length:** ${ch}ch (~${maxPx}px at ${fontPx}px font)\n- **Recommended Line-Height:** **${lh}**\n- **Verdict:** ${verdict}`;
    return mdOut('measure-audit.md', md, `${ch}ch (~${maxPx}px) with ${lh} line-height — ${verdict}.`, [{ label: 'Max Width', value: `${maxPx}px` }, { label: 'Line-Height', value: String(lh) }]);
  }

  if (toolId === 'reduced_motion_css_kit') {
    const ms = Number(params.duration_ms || 180);
    const css = `.interactive-card {\n  transition: transform ${ms}ms ease, opacity ${ms}ms ease;\n}\n@media (prefers-reduced-motion: reduce) {\n  *, *::before, *::after {\n    animation-duration: 0.01ms !important;\n    animation-iteration-count: 1 !important;\n    transition-duration: 0.01ms !important;\n    scroll-behavior: auto !important;\n  }\n}`;
    return mdOut('reduced-motion.md', `# Motion-Safe CSS Guardrail\n\n\`\`\`css\n${css}\n\`\`\``, `Generated WCAG 2.3.3 prefers-reduced-motion CSS guardrail (${ms}ms baseline).`, [{ label: 'Baseline', value: `${ms}ms` }], css, 'css');
  }

  if (toolId === 'semantic_color_ramp_builder') {
    const name = String(params.token_name || 'brand').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    const seed = String(params.seed_hex || '#2563EB');
    const [h, s] = rgbToHsl(...hexToRgb(seed));
    const stops: Array<[number, number]> = [[50, 96], [100, 91], [200, 82], [300, 71], [400, 60], [500, 50], [600, 42], [700, 34], [800, 26], [900, 18], [950, 11]];
    const ramp = stops.map(([k, l]) => ({ k, hex: hslToHex(h, s, l) }));
    const css = `:root {\n${ramp.map((r) => `  --${name}-${r.k}: ${r.hex};`).join('\n')}\n}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 140"><rect width="880" height="140" rx="14" fill="#060C1A"/>${ramp.map((r, i) => `<g transform="translate(${16 + i * 77},18)"><rect width="70" height="72" rx="8" fill="${r.hex}"/><text x="35" y="106" text-anchor="middle" font-family="monospace" font-size="11" fill="#CBD5E1">${r.k}</text><text x="35" y="122" text-anchor="middle" font-family="monospace" font-size="9" fill="#94A3B8">${r.hex}</text></g>`).join('')}</svg>`;
    return {
      stages: [{ key: 'calc', label: 'Generating 11-step tonal ramp' }],
      result: { summary: `Generated 50–950 tonal scale for --${name} from ${seed}.`, preview_kind: 'svg', preview_svg: svg, code: css, code_language: 'css', metrics: [{ label: 'Steps', value: '11 (50–950)' }, { label: 'Seed', value: seed.toUpperCase() }] },
      artifacts: [{ filename: `${name}-ramp.svg`, content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Tonal Ramp SVG' }],
    };
  }

  if (toolId === 'accessible_form_markup_kit') {
    const id = escapeHtml(String(params.field_id || 'work_email').replace(/[^a-zA-Z0-9_-]/g, ''));
    const lbl = escapeHtml(String(params.label_text || 'Work Email'));
    const help = escapeHtml(String(params.help_text || 'We never share your address.'));
    const markup = `<div class="field">\n  <label for="${id}">${lbl}</label>\n  <input id="${id}" name="${id}" type="email" aria-describedby="${id}-hint ${id}-err" aria-invalid="false" required />\n  <p id="${id}-hint">${help}</p>\n  <p id="${id}-err" role="alert" aria-live="polite"></p>\n</div>`;
    return mdOut('accessible-form.md', `# WCAG Accessible Form Field Pattern\n\n\`\`\`html\n${markup}\n\`\`\``, `Generated WCAG form field with explicit label, hint, and live alert bindings.`, [{ label: 'Field ID', value: id }], markup, 'html');
  }

  if (toolId === 'keyboard_shortcut_map_html') {
    const rows = String(params.shortcuts_text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const [act, key] = l.split('|').map((x) => x.trim());
      return { act: escapeHtml(act || 'Action'), key: escapeHtml(key || 'K') };
    });
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>Keyboard Shortcuts</title><style>body{font-family:system-ui,sans-serif;background:#060C1A;color:#F8FAFC;padding:28px}table{width:100%;max-width:560px;margin:0 auto;border-collapse:collapse;background:#0B1326;border-radius:12px;overflow:hidden}th,td{padding:12px 16px;border-bottom:1px solid #1E293B;text-align:left;font-size:14px}kbd{background:#1E293B;border:1px solid #334155;border-radius:6px;padding:3px 8px;font-family:monospace;font-size:12px}</style></head><body><table><thead><tr><th>Action</th><th>macOS</th><th>Windows / Linux</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.act}</td><td><kbd>⌘</kbd> + <kbd>${r.key}</kbd></td><td><kbd>Ctrl</kbd> + <kbd>${r.key}</kbd></td></tr>`).join('')}</tbody></table></body></html>`;
    return {
      stages: [{ key: 'build', label: 'Building shortcut matrix' }],
      result: { summary: `Generated cross-platform <kbd> shortcut table (${rows.length} shortcuts).`, preview_kind: 'html', preview_html: html, code: html, code_language: 'html', metrics: [{ label: 'Shortcuts', value: String(rows.length) }] },
      artifacts: [{ filename: 'keyboard-shortcuts.html', content: html, mimeType: 'text/html', previewKind: 'html', label: 'Shortcuts HTML' }],
    };
  }

  if (toolId === 'zindex_layer_registry_builder') {
    const step = Number(params.step_size || 10);
    const layers = ['base', 'dropdown', 'sticky', 'drawer', 'modal', 'popover', 'toast'];
    const css = `:root {\n${layers.map((l, i) => `  --z-${l}: ${i * step};`).join('\n')}\n}`;
    return mdOut('zindex-registry.md', `# Deterministic Z-Index Token Registry\n\n\`\`\`css\n${css}\n\`\`\``, `Generated ${layers.length} ordered z-index layers (step ${step}).`, [{ label: 'Layers', value: String(layers.length) }, { label: 'Max Z', value: String((layers.length - 1) * step) }], css, 'css');
  }

  if (toolId === 'font_pairing_preview_svg') {
    const disp = escapeHtml(String(params.display_font || 'Outfit'));
    const body = escapeHtml(String(params.body_font || 'Plus Jakarta Sans'));
    const head = escapeHtml(String(params.headline || 'Precision Interfaces Built for Clarity'));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 280"><rect width="760" height="280" rx="16" fill="#060C1A"/><text x="40" y="52" font-family="monospace" font-size="12" fill="#60A5FA">DISPLAY: ${disp} · BODY: ${body}</text><text x="40" y="114" font-family="${disp},system-ui,sans-serif" font-size="34" font-weight="700" fill="#F8FAFC">${head}</text><text x="40" y="164" font-family="${body},system-ui,sans-serif" font-size="16" fill="#CBD5E1">Balanced x-height and open counters keep dense interfaces effortless to scan.</text><text x="40" y="214" font-family="monospace" font-size="13" fill="#94A3B8">0123456789 · tabular-nums · 100% WCAG AA</text></svg>`;
    return {
      stages: [{ key: 'render', label: 'Rendering font pairing card' }],
      result: { summary: `Rendered specimen pairing ${disp} + ${body}.`, preview_kind: 'svg', preview_svg: svg, code: svg, code_language: 'xml', metrics: [{ label: 'Display', value: disp }, { label: 'Body', value: body }] },
      artifacts: [{ filename: 'font-pairing.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Font Pairing SVG' }],
    };
  }

  if (toolId === 'rtl_logical_css_converter') {
    const raw = String(params.css_text || '');
    const map: Array<[RegExp, string]> = [
      [/\bmargin-left\b/g, 'margin-inline-start'],
      [/\bmargin-right\b/g, 'margin-inline-end'],
      [/\bpadding-left\b/g, 'padding-inline-start'],
      [/\bpadding-right\b/g, 'padding-inline-end'],
      [/\bborder-left\b/g, 'border-inline-start'],
      [/\bborder-right\b/g, 'border-inline-end'],
      [/\btext-align:\s*left\b/g, 'text-align: start'],
      [/\btext-align:\s*right\b/g, 'text-align: end'],
    ];
    let converted = raw;
    let replacements = 0;
    for (const [re, rep] of map) {
      converted = converted.replace(re, () => { replacements += 1; return rep; });
    }
    return mdOut('logical-css.md', `# RTL-Ready Logical CSS (${replacements} conversions)\n\n\`\`\`css\n${converted}\n\`\`\``, `Converted ${replacements} physical CSS properties to logical RTL-safe properties.`, [{ label: 'Converted', value: String(replacements) }], converted, 'css');
  }

  if (toolId === 'ux_heuristic_audit_scorecard') {
    const prod = String(params.product_name || 'Application Flow');
    const scores = [
      ['System Status Visibility', Number(params.visibility || 4)],
      ['Error Prevention & Recovery', Number(params.error_prev || 3)],
      ['Consistency & Standards', Number(params.consistency || 5)],
      ['Aesthetic & Minimalist Design', Number(params.minimalism || 4)],
    ] as Array<[string, number]>;
    const avg = scores.reduce((s, x) => s + x[1], 0) / scores.length;
    const lowest = scores.slice().sort((a, b) => a[1] - b[1])[0];
    const md = `# UX Heuristic Scorecard — ${prod}\n\n- **Composite Score:** **${avg.toFixed(2)} / 5.00**\n- **Highest Priority Focus:** ${lowest[0]} (${lowest[1]}/5)\n\n| Pillar | Score |\n|---|---|\n${scores.map(([k, v]) => `| ${k} | ${v}/5 |`).join('\n')}`;
    return mdOut('ux-scorecard.md', md, `Composite UX score ${avg.toFixed(2)}/5 — focus first on ${lowest[0]}.`, [{ label: 'Composite', value: `${avg.toFixed(2)}/5` }, { label: 'Priority', value: lowest[0] }]);
  }

  return null;
}
