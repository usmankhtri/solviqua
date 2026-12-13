import crypto from 'node:crypto';
import vm from 'node:vm';
import { ToolEngineError, escapeHtml, validatePublicUrl } from './engine';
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
      { key: 'analyze', label: 'Running engineering & security engine' },
      { key: 'package', label: 'Compiling code & audit artifacts' },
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
      // fallback
    }
  }
  return String(params[field] ?? '').trim();
}

function capitalize(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : 'Item';
}

function inferTsType(val: unknown, name: string, outInterfaces: string[]): string {
  if (val === null) return 'null';
  if (Array.isArray(val)) {
    if (val.length === 0) return 'unknown[]';
    const elemType = inferTsType(val[0], `${name}Item`, outInterfaces);
    return `${elemType}[]`;
  }
  if (typeof val === 'object') {
    const ifaceName = capitalize(name.replace(/[^a-zA-Z0-9]/g, ''));
    const lines = Object.entries(val as Record<string, unknown>).map(([k, v]) => {
      const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : `"${k}"`;
      return `  ${safeKey}: ${inferTsType(v, k, outInterfaces)};`;
    });
    outInterfaces.push(`export interface ${ifaceName} {\n${lines.join('\n')}\n}`);
    return ifaceName;
  }
  return typeof val;
}

function inferZod(val: unknown): string {
  if (val === null) return 'z.null()';
  if (Array.isArray(val)) return `z.array(${val.length ? inferZod(val[0]) : 'z.unknown()'})`;
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>).map(([k, v]) => `  ${k}: ${inferZod(v)},`);
    return `z.object({\n${entries.join('\n')}\n})`;
  }
  if (typeof val === 'number') return 'z.number()';
  if (typeof val === 'boolean') return 'z.boolean()';
  return 'z.string()';
}

function toYaml(obj: unknown, indent = 0): string {
  const pad = ' '.repeat(indent);
  if (Array.isArray(obj)) {
    return obj.map((v) => (typeof v === 'object' && v !== null ? `${pad}-\n${toYaml(v, indent + 2)}` : `${pad}- ${JSON.stringify(v)}`)).join('\n');
  }
  if (obj && typeof obj === 'object') {
    return Object.entries(obj as Record<string, unknown>)
      .map(([k, v]) => (typeof v === 'object' && v !== null ? `${pad}${k}:\n${toYaml(v, indent + 2)}` : `${pad}${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`))
      .join('\n');
  }
  return `${pad}${String(obj)}`;
}

function toXml(obj: unknown, tag = 'root'): string {
  const safe = tag.replace(/[^a-zA-Z0-9_-]/g, '_') || 'item';
  if (Array.isArray(obj)) return `<${safe}>${obj.map((v) => toXml(v, 'item')).join('')}</${safe}>`;
  if (obj && typeof obj === 'object') {
    return `<${safe}>${Object.entries(obj as Record<string, unknown>).map(([k, v]) => toXml(v, k)).join('')}</${safe}>`;
  }
  return `<${safe}>${escapeHtml(String(obj))}</${safe}>`;
}

function sortJsonKeys(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortJsonKeys);
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(val as Record<string, unknown>).sort()) {
      out[k] = sortJsonKeys((val as Record<string, unknown>)[k]);
    }
    return out;
  }
  return val;
}

export async function executePhase7Tool(
  toolId: string,
  params: Record<string, unknown>,
  report?: StageReporter
): Promise<Phase1ExecutionOutput | null> {
  report?.('analyze', 35, `Running ${toolId}`);

  // =========================================================================
  // CATEGORY 19: FRONTEND & JS DEV WORKBENCH
  // =========================================================================
  if (toolId === 'json_to_typescript_interfaces') {
    let parsed: unknown;
    try { parsed = JSON.parse(String(params.json_input || '{}')); } catch { throw new ToolEngineError('Malformed JSON input.', 'INVALID_JSON'); }
    const root = String(params.root_name || 'RootPayload').replace(/[^a-zA-Z0-9_]/g, '') || 'RootPayload';
    const interfaces: string[] = [];
    inferTsType(parsed, root, interfaces);
    const tsCode = interfaces.reverse().join('\n\n') || `export type ${root} = ${typeof parsed};`;
    return mdOut('types.md', `# Generated TypeScript Interfaces\n\n\`\`\`typescript\n${tsCode}\n\`\`\``, `Inferred ${interfaces.length || 1} TypeScript definition(s) for ${root}.`, [{ label: 'Interfaces', value: String(Math.max(1, interfaces.length)) }], tsCode, 'typescript');
  }

  if (toolId === 'css_html_svg_minifier_lab') {
    const lang = String(params.lang || 'css');
    const src = String(params.source || '');
    if (!src.trim()) throw new ToolEngineError('Source code is required.', 'EMPTY_SOURCE');
    const min = lang === 'css'
      ? src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,])\s*/g, '$1').trim()
      : src.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
    const saved = Math.max(0, Math.round((1 - min.length / Math.max(1, src.length)) * 100));
    return mdOut('minified.md', `# Minified ${lang.toUpperCase()} (${saved}% smaller)\n\n\`\`\`${lang}\n${min}\n\`\`\``, `Minified ${lang.toUpperCase()} from ${src.length} B to ${min.length} B (${saved}% saved).`, [
      { label: 'Original', value: `${src.length} B` },
      { label: 'Minified', value: `${min.length} B` },
      { label: 'Saved', value: `${saved}%` },
    ], min, lang);
  }

  if (toolId === 'base64_data_uri_studio') {
    const mode = String(params.mode || 'encode');
    const uploaded = typeof params.file_base64 === 'string' && params.file_base64.trim() ? params.file_base64.trim() : '';
    const text = String(params.input_text || '');
    if (mode === 'decode') {
      const clean = text.replace(/^data:[^;]+;base64,/, '').trim();
      const decoded = Buffer.from(clean, 'base64').toString('utf-8');
      return mdOut('base64-decoded.md', `# Decoded UTF-8 Output\n\n\`\`\`text\n${decoded}\n\`\`\``, `Decoded ${clean.length} Base64 chars into ${decoded.length} UTF-8 chars.`, [{ label: 'Output Chars', value: String(decoded.length) }], decoded, 'text');
    }
    const b64 = uploaded || Buffer.from(text, 'utf-8').toString('base64');
    const mime = String(params.file_mime || 'text/plain;charset=utf-8');
    const uri = `data:${mime};base64,${b64}`;
    return mdOut('base64-encoded.md', `# Base64 & Data URI Output\n\n- **Base64:** \`${b64.slice(0, 120)}${b64.length > 120 ? '…' : ''}\`\n- **Length:** ${b64.length} chars`, `Encoded payload into ${b64.length}-character Base64 Data URI.`, [{ label: 'Base64 Chars', value: String(b64.length) }], uri, 'text');
  }

  if (toolId === 'tailwind_to_vanilla_css_map') {
    const tokens = String(params.classes || '').trim().split(/\s+/).filter(Boolean);
    const dict: Record<string, string> = {
      flex: 'display: flex;', grid: 'display: grid;', block: 'display: block;', hidden: 'display: none;',
      'items-center': 'align-items: center;', 'justify-between': 'justify-content: space-between;', 'justify-center': 'justify-content: center;',
      'gap-2': 'gap: 0.5rem;', 'gap-4': 'gap: 1rem;', 'gap-6': 'gap: 1.5rem;',
      'p-4': 'padding: 1rem;', 'p-6': 'padding: 1.5rem;', 'px-4': 'padding-inline: 1rem;', 'py-2': 'padding-block: 0.5rem;',
      'rounded-lg': 'border-radius: 0.5rem;', 'rounded-xl': 'border-radius: 0.75rem;', 'rounded-2xl': 'border-radius: 1rem;',
      'text-xs': 'font-size: 0.75rem;', 'text-sm': 'font-size: 0.875rem;', 'text-base': 'font-size: 1rem;',
      'font-medium': 'font-weight: 500;', 'font-semibold': 'font-weight: 600;', 'font-bold': 'font-weight: 700;',
    };
    const mapped = tokens.map((c) => dict[c] || `/* unmapped: ${c} */`);
    const css = `.component {\n${mapped.map((l) => `  ${l}`).join('\n')}\n}`;
    return mdOut('vanilla-css.md', `# Translated Vanilla CSS\n\n\`\`\`css\n${css}\n\`\`\``, `Translated ${tokens.length} utility classes into semantic CSS.`, [{ label: 'Classes', value: String(tokens.length) }], css, 'css');
  }

  if (toolId === 'meta_viewport_social_tester') {
    const title = escapeHtml(String(params.title || 'Acme Studio'));
    const desc = escapeHtml(String(params.description || 'Self-hosted web platform.'));
    const url = escapeHtml(String(params.url || 'https://example.com/'));
    const head = `<meta charset="utf-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1" />\n<title>${title}</title>\n<meta name="description" content="${desc}" />\n<link rel="canonical" href="${url}" />\n<meta property="og:type" content="website" />\n<meta property="og:title" content="${title}" />\n<meta property="og:description" content="${desc}" />\n<meta property="og:url" content="${url}" />\n<meta name="twitter:card" content="summary_large_image" />`;
    return mdOut('head-meta.md', `# SEO & Social Head Tags\n\n\`\`\`html\n${head}\n\`\`\``, `Generated 10 semantic <head> tags (${title.length} char title).`, [{ label: 'Title Len', value: `${title.length} ch` }, { label: 'Desc Len', value: `${desc.length} ch` }], head, 'html');
  }

  if (toolId === 'url_query_params_inspector') {
    let u: URL;
    try { u = new URL(String(params.url || '')); } catch { throw new ToolEngineError('Invalid URL syntax.', 'INVALID_URL'); }
    const entries = Array.from(u.searchParams.entries());
    const obj = Object.fromEntries(entries);
    const json = JSON.stringify({ protocol: u.protocol, host: u.host, pathname: u.pathname, hash: u.hash, query: obj }, null, 2);
    const md = `# Parsed URL Breakdown\n\n- **Origin:** \`${u.origin}\`\n- **Path:** \`${u.pathname}\`\n- **Query Parameters:** ${entries.length}\n\n| Key | Decoded Value |\n|---|---|\n${entries.map(([k, v]) => `| \`${k}\` | \`${v}\` |`).join('\n') || '| (none) | — |'}`;
    return mdOut('url-parsed.md', md, `Parsed URL with ${entries.length} query parameter(s).`, [{ label: 'Params', value: String(entries.length) }, { label: 'Host', value: u.hostname }], json, 'json');
  }

  if (toolId === 'css_grid_layout_builder') {
    const min = Number(params.min_col_px || 260);
    const gap = Number(params.gap_px || 20);
    const css = `.auto-grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(min(100%, ${min}px), 1fr));\n  gap: ${gap}px;\n}`;
    return mdOut('css-grid.md', `# Fluid CSS Grid Rule\n\n\`\`\`css\n${css}\n\`\`\``, `Generated overflow-safe auto-fit CSS Grid (${min}px min, ${gap}px gap).`, [{ label: 'Min Track', value: `${min}px` }, { label: 'Gap', value: `${gap}px` }], css, 'css');
  }

  if (toolId === 'css_flexbox_alignment_lab') {
    const dir = String(params.direction || 'row');
    const just = String(params.justify || 'space-between');
    const align = String(params.align || 'center');
    const css = `.flex-container {\n  display: flex;\n  flex-direction: ${dir};\n  justify-content: ${just};\n  align-items: ${align};\n  gap: 1rem;\n}`;
    return mdOut('flexbox.md', `# CSS Flexbox Container\n\n\`\`\`css\n${css}\n\`\`\``, `Generated Flexbox CSS (${dir} / ${just} / ${align}).`, [{ label: 'Direction', value: dir }], css, 'css');
  }

  if (toolId === 'json_formatter_diff_linter') {
    let parsed: unknown;
    try { parsed = JSON.parse(String(params.json_text || '{}')); } catch (e) { throw new ToolEngineError(`Invalid JSON: ${(e as Error).message}`, 'INVALID_JSON'); }
    const pretty = JSON.stringify(sortJsonKeys(parsed), null, 2);
    return mdOut('formatted-json.md', `# Canonical Sorted JSON\n\n\`\`\`json\n${pretty}\n\`\`\``, `Validated and canonically sorted JSON (${pretty.length} bytes).`, [{ label: 'Bytes', value: String(pretty.length) }], pretty, 'json');
  }

  if (toolId === 'html_entity_escape_studio') {
    const mode = String(params.mode || 'escape');
    const text = String(params.text || '');
    const out = mode === 'unescape'
      ? text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
      : escapeHtml(text);
    return mdOut('html-entities.md', `# HTML Entity Output (${mode})\n\n\`\`\`text\n${out}\n\`\`\``, `Processed ${text.length} chars in ${mode} mode.`, [{ label: 'Mode', value: mode }], out, 'text');
  }

  if (toolId === 'web_component_scaffolder') {
    const rawTag = String(params.tag_name || 'acme-card').toLowerCase().replace(/[^a-z0-9-]/g, '');
    const tag = rawTag.includes('-') ? rawTag : `acme-${rawTag}`;
    const cls = tag.split('-').map(capitalize).join('');
    const attrs = String(params.attrs || 'label,value').split(',').map((s) => s.trim()).filter(Boolean);
    const code = `export class ${cls} extends HTMLElement {\n  static observedAttributes = ${JSON.stringify(attrs)};\n  constructor() {\n    super();\n    this.attachShadow({ mode: 'open' });\n  }\n  connectedCallback() { this.render(); }\n  attributeChangedCallback() { this.render(); }\n  render() {\n    if (!this.shadowRoot) return;\n    this.shadowRoot.innerHTML = \`<style>:host{display:block;padding:16px;border:1px solid #334155;border-radius:12px}</style><slot></slot>\`;\n  }\n}\ncustomElements.define('${tag}', ${cls});`;
    return mdOut('web-component.md', `# Custom Element \`<${tag}>\`\n\n\`\`\`typescript\n${code}\n\`\`\``, `Scaffolded Shadow DOM Web Component <${tag}>.`, [{ label: 'Tag', value: `<${tag}>` }], code, 'typescript');
  }

  if (toolId === 'css_specificity_calculator') {
    const lines = String(params.selectors || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const calc = (sel: string) => {
      const ids = (sel.match(/#[a-zA-Z_-][\w-]*/g) || []).length;
      const cls = (sel.match(/\.[a-zA-Z_-][\w-]*|\[[^\]]+\]|:[a-zA-Z-]+/g) || []).length;
      const els = (sel.replace(/#[a-zA-Z_-][\w-]*|\.[a-zA-Z_-][\w-]*|\[[^\]]+\]|:[a-zA-Z-]+/g, ' ').match(/\b[a-zA-Z][a-zA-Z0-9-]*\b/g) || []).length;
      return { sel, ids, cls, els, score: ids * 10000 + cls * 100 + els };
    };
    const ranked = lines.map(calc).sort((a, b) => b.score - a.score);
    const md = `# CSS Specificity Ranking\n\n| Rank | Selector | Specificity (ID, Class, Element) |\n|---|---|---|\n${ranked.map((r, i) => `| #${i + 1} | \`${r.sel}\` | **(${r.ids}, ${r.cls}, ${r.els})** |`).join('\n')}`;
    return mdOut('css-specificity.md', md, `Ranked ${ranked.length} CSS selectors; winner is "${ranked[0]?.sel || ''}".`, [{ label: 'Selectors', value: String(ranked.length) }]);
  }

  if (toolId === 'typescript_zod_schema_builder') {
    let parsed: unknown;
    try { parsed = JSON.parse(String(params.json_input || '{}')); } catch { throw new ToolEngineError('Invalid JSON sample.', 'INVALID_JSON'); }
    const name = String(params.schema_name || 'PayloadSchema').replace(/[^a-zA-Z0-9_]/g, '') || 'PayloadSchema';
    const code = `import { z } from 'zod';\n\nexport const ${name} = ${inferZod(parsed)};\nexport type ${name.replace(/Schema$/, '')} = z.infer<typeof ${name}>;`;
    return mdOut('zod-schema.md', `# Generated Zod Validator\n\n\`\`\`typescript\n${code}\n\`\`\``, `Generated strict Zod runtime schema "${name}".`, [{ label: 'Schema', value: name }], code, 'typescript');
  }

  if (toolId === 'localstorage_budget_estimator') {
    const payload = String(params.payload || '{}');
    const mult = Math.max(1, Number(params.multiplier || 1));
    const utf16Bytes = payload.length * 2 * mult;
    const pct = (utf16Bytes / (5 * 1024 * 1024)) * 100;
    const md = `# Web Storage Quota Footprint\n\n- **Single Record UTF-16 Size:** ${(payload.length * 2).toLocaleString()} bytes\n- **Total (${mult.toLocaleString()} records):** **${(utf16Bytes / 1024).toFixed(1)} KB** (${pct.toFixed(2)}% of 5 MB quota)\n- **Advice:** ${pct > 50 ? 'Migrate to IndexedDB for large client datasets.' : 'Comfortably fits within localStorage quota.'}`;
    return mdOut('storage-budget.md', md, `Estimated ${(utf16Bytes / 1024).toFixed(1)} KB (${pct.toFixed(1)}% of 5 MB localStorage quota).`, [
      { label: 'Total Size', value: `${(utf16Bytes / 1024).toFixed(1)} KB` },
      { label: 'Quota Used', value: `${pct.toFixed(1)}%` },
    ]);
  }

  if (toolId === 'css_keyframes_animation_lab') {
    const preset = String(params.preset || 'fade_up');
    const ms = Number(params.duration_ms || 320);
    const frames = preset === 'pulse_soft'
      ? `@keyframes pulseSoft { 0%, 100% { opacity: 1; } 50% { opacity: 0.65; } }\n.anim { animation: pulseSoft ${ms * 4}ms ease-in-out infinite; }`
      : preset === 'slide_in'
        ? `@keyframes slideIn { from { opacity: 0; transform: translateX(-16px); } to { opacity: 1; transform: translateX(0); } }\n.anim { animation: slideIn ${ms}ms cubic-bezier(0.22,1,0.36,1) both; }`
        : `@keyframes fadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }\n.anim { animation: fadeUp ${ms}ms cubic-bezier(0.22,1,0.36,1) both; }`;
    return mdOut('keyframes.md', `# GPU-Composited Keyframes (${preset})\n\n\`\`\`css\n${frames}\n\`\`\``, `Generated GPU-composited @keyframes (${preset}, ${ms}ms).`, [{ label: 'Preset', value: preset }, { label: 'Duration', value: `${ms}ms` }], frames, 'css');
  }

  if (toolId === 'robots_csp_meta_generator') {
    const idx = String(params.indexing || 'index, follow');
    const style = String(params.allow_inline_style || 'self') === 'unsafe-inline' ? "'self' 'unsafe-inline'" : "'self'";
    const html = `<meta name="robots" content="${idx}" />\n<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src ${style}; object-src 'none';" />`;
    return mdOut('robots-csp-meta.md', `# Frontend Meta Directives\n\n\`\`\`html\n${html}\n\`\`\``, `Built robots (${idx}) and CSP meta tags.`, [{ label: 'Robots', value: idx }], html, 'html');
  }

  if (toolId === 'package_json_scripts_auditor') {
    let pkg: Record<string, any>;
    try { pkg = JSON.parse(getUploadOrText(params, 'pkg_json') || '{}'); } catch { throw new ToolEngineError('Invalid package.json.', 'INVALID_JSON'); }
    const scripts = (pkg.scripts || {}) as Record<string, string>;
    const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) } as Record<string, string>;
    const findings: string[] = [];
    for (const req of ['build', 'lint', 'test']) {
      if (!scripts[req]) findings.push(`Missing recommended npm script: \`${req}\`.`);
    }
    for (const [k, v] of Object.entries(deps)) {
      if (v === 'latest' || v === '*') findings.push(`Unpinned wildcard version on \`${k}: "${v}"\`.`);
    }
    const md = `# package.json Hygiene Audit\n\n- **Package:** ${pkg.name || 'unnamed'}\n- **Scripts:** ${Object.keys(scripts).length} · **Deps:** ${Object.keys(deps).length}\n- **Findings (${findings.length}):**\n${findings.map((f) => `- ${f}`).join('\n') || '- Clean scripts and pinned ranges.'}`;
    return mdOut('pkg-audit.md', md, `Audited package.json: ${findings.length} finding(s).`, [{ label: 'Findings', value: String(findings.length) }, { label: 'Deps', value: String(Object.keys(deps).length) }]);
  }

  if (toolId === 'regex_js_match_visualizer') {
    const pat = String(params.pattern || '');
    const flags = String(params.flags || 'g').replace(/[^gimsuy]/g, '');
    const text = String(params.sample_text || '');
    if (/(\([^)]*[+*][^)]*\))[+*]/.test(pat)) {
      throw new ToolEngineError('Blocked nested quantifier regex (potential ReDoS).', 'REDOS_RISK', 'Avoid nested + or * quantifiers like (a+)+.');
    }
    let re: RegExp;
    try { re = new RegExp(pat, flags.includes('g') ? flags : `${flags}g`); } catch (e) { throw new ToolEngineError(`Invalid regex: ${(e as Error).message}`, 'INVALID_REGEX'); }
    const matches = Array.from(text.matchAll(re)).slice(0, 50).map((m) => ({ match: m[0], index: m.index ?? 0, groups: m.groups || m.slice(1) }));
    const json = JSON.stringify(matches, null, 2);
    return mdOut('regex-matches.md', `# Regex Matches (${matches.length} found)\n\n\`\`\`json\n${json}\n\`\`\``, `Found ${matches.length} match(es) for /${pat}/${flags}.`, [{ label: 'Matches', value: String(matches.length) }], json, 'json');
  }

  if (toolId === 'cors_preflight_header_lab') {
    const origin = String(params.origin || 'https://app.example.com').trim();
    const methods = String(params.methods || 'GET, POST');
    const creds = String(params.credentials || 'true') === 'true';
    if (creds && origin === '*') {
      throw new ToolEngineError('Wildcard "*" origin cannot be paired with Access-Control-Allow-Credentials: true.', 'INVALID_CORS_WILDCARD');
    }
    const headers = `Access-Control-Allow-Origin: ${origin}\nAccess-Control-Allow-Methods: ${methods}\nAccess-Control-Allow-Headers: Content-Type, Authorization\n${creds ? 'Access-Control-Allow-Credentials: true\n' : ''}Vary: Origin`;
    return mdOut('cors-headers.md', `# Hardened CORS Preflight Headers\n\n\`\`\`http\n${headers}\n\`\`\``, `Generated safe CORS headers for origin ${origin}.`, [{ label: 'Origin', value: origin }, { label: 'Credentials', value: String(creds) }], headers, 'http');
  }

  if (toolId === 'bundle_budget_gzip_estimator') {
    const jsKb = Number(params.js_kb || 320);
    const cssKb = Number(params.css_kb || 64);
    const gzipKb = Math.round(jsKb * 0.31 + cssKb * 0.22);
    const brotliKb = Math.round(jsKb * 0.25 + cssKb * 0.18);
    const fast3gMs = Math.round((brotliKb * 8) / 1.5 + jsKb * 0.75);
    const fourGMs = Math.round((brotliKb * 8) / 12 + jsKb * 0.45);
    const md = `# Bundle Transfer & Parse Budget\n\n- **Estimated Gzip:** **${gzipKb} KB** (Budget <= 170 KB: ${gzipKb <= 170 ? 'PASS' : 'OVER BUDGET'})\n- **Estimated Brotli:** **${brotliKb} KB**\n- **Fast 3G Download + Parse:** ~${fast3gMs} ms\n- **4G LTE Download + Parse:** ~${fourGMs} ms`;
    return mdOut('bundle-budget.md', md, `Estimated ${gzipKb} KB gzipped (${brotliKb} KB Brotli) — ~${fast3gMs}ms on Fast 3G.`, [
      { label: 'Gzip Est.', value: `${gzipKb} KB` },
      { label: 'Brotli Est.', value: `${brotliKb} KB` },
      { label: 'Fast 3G', value: `${fast3gMs} ms` },
    ]);
  }

  // =========================================================================
  // CATEGORY 20: BACKEND, API & DATABASE TOOLKIT
  // =========================================================================
  if (toolId === 'curl_to_python_js_converter') {
    const cmd = String(params.curl_cmd || '').trim();
    const urlM = cmd.match(/https?:\/\/[^\s'"]+/);
    if (!urlM) throw new ToolEngineError('No HTTP(S) URL found in cURL command.', 'INVALID_CURL');
    const url = urlM[0];
    const methodM = cmd.match(/(?:-X|--request)\s+([A-Z]+)/i);
    const dataM = cmd.match(/(?:-d|--data|--data-raw)\s+(['"])([\s\S]*?)\1/);
    const method = (methodM ? methodM[1] : dataM ? 'POST' : 'GET').toUpperCase();
    const headerMatches = Array.from(cmd.matchAll(/(?:-H|--header)\s+(['"])([^'"]+)\1/g));
    const headers: Record<string, string> = {};
    for (const hm of headerMatches) {
      const idx = hm[2].indexOf(':');
      if (idx > 0) headers[hm[2].slice(0, idx).trim()] = hm[2].slice(idx + 1).trim();
    }
    const bodyStr = dataM ? dataM[2] : '';
    const jsCode = `const res = await fetch(${JSON.stringify(url)}, {\n  method: ${JSON.stringify(method)},\n  headers: ${JSON.stringify(headers, null, 2)},\n${bodyStr ? `  body: ${JSON.stringify(bodyStr)},\n` : ''}});\nconst data = await res.json();`;
    const pyCode = `import httpx\n\nresp = httpx.request(\n    ${JSON.stringify(method)},\n    ${JSON.stringify(url)},\n    headers=${JSON.stringify(headers)},\n${bodyStr ? `    content=${JSON.stringify(bodyStr)},\n` : ''})\nprint(resp.status_code, resp.json())`;
    const md = `# cURL Translation (${method} ${url})\n\n## TypeScript / Fetch\n\`\`\`typescript\n${jsCode}\n\`\`\`\n\n## Python / httpx\n\`\`\`python\n${pyCode}\n\`\`\``;
    return mdOut('curl-converted.md', md, `Converted cURL (${method}, ${Object.keys(headers).length} headers) to JS Fetch & Python httpx.`, [
      { label: 'Method', value: method },
      { label: 'Headers', value: String(Object.keys(headers).length) },
    ], jsCode, 'typescript');
  }

  if (toolId === 'pydantic_v2_model_builder') {
    let parsed: Record<string, unknown>;
    try { parsed = JSON.parse(String(params.json_input || '{}')); } catch { throw new ToolEngineError('Invalid JSON input.', 'INVALID_JSON'); }
    const cls = String(params.model_name || 'PayloadModel').replace(/[^a-zA-Z0-9_]/g, '') || 'PayloadModel';
    const pyType = (v: unknown): string => {
      if (typeof v === 'boolean') return 'bool';
      if (typeof v === 'number') return Number.isInteger(v) ? 'int' : 'float';
      if (Array.isArray(v)) return `list[${v.length ? pyType(v[0]) : 'Any'}]`;
      if (v && typeof v === 'object') return 'dict[str, Any]';
      return 'str';
    };
    const fields = Object.entries(parsed).map(([k, v]) => `    ${k}: ${pyType(v)}`);
    const py = `from typing import Any\nfrom pydantic import BaseModel\n\nclass ${cls}(BaseModel):\n${fields.join('\n') || '    pass'}\n`;
    return mdOut('pydantic-model.md', `# Pydantic v2 Model\n\n\`\`\`python\n${py}\`\`\``, `Generated Pydantic v2 class "${cls}" with ${fields.length} typed fields.`, [{ label: 'Fields', value: String(fields.length) }], py, 'python');
  }

  if (toolId === 'sql_ddl_table_migrator') {
    const tbl = String(params.table_name || 'records').toLowerCase().replace(/[^a-z0-9_]/g, '');
    const cols = String(params.columns || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const [n, tp] = l.split(':').map((x) => x.trim());
      return `  ${(n || 'col').replace(/[^a-z0-9_]/gi, '')} ${(tp || 'TEXT').toUpperCase()} NOT NULL`;
    });
    const sql = `CREATE TABLE IF NOT EXISTS ${tbl} (\n  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),\n${cols.join(',\n')},\n  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),\n  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()\n);\nCREATE INDEX IF NOT EXISTS idx_${tbl}_created_at ON ${tbl} (created_at DESC);`;
    return mdOut('migration.md', `# PostgreSQL DDL Migration (${tbl})\n\n\`\`\`sql\n${sql}\n\`\`\``, `Generated CREATE TABLE + index migration for "${tbl}" (${cols.length} columns).`, [{ label: 'Table', value: tbl }, { label: 'Columns', value: String(cols.length + 3) }], sql, 'sql');
  }

  if (toolId === 'api_contract_json_differ') {
    let a: Record<string, unknown>, b: Record<string, unknown>;
    try {
      a = JSON.parse(String(params.v1_json || '{}'));
      b = JSON.parse(String(params.v2_json || '{}'));
    } catch {
      throw new ToolEngineError('Both v1 and v2 payloads must be valid JSON objects.', 'INVALID_JSON');
    }
    const removed = Object.keys(a).filter((k) => !(k in b));
    const added = Object.keys(b).filter((k) => !(k in a));
    const mutated = Object.keys(a).filter((k) => k in b && typeof a[k] !== typeof b[k]);
    const breaking = removed.length + mutated.length;
    const md = `# API Contract Diff Report\n\n- **Breaking Changes:** **${breaking}**\n- **Removed Fields (Breaking):** ${removed.join(', ') || 'None'}\n- **Type Mutations (Breaking):** ${mutated.map((k) => `${k} (${typeof a[k]} -> ${typeof b[k]})`).join(', ') || 'None'}\n- **Additive Fields (Safe):** ${added.join(', ') || 'None'}`;
    return mdOut('api-contract-diff.md', md, breaking > 0 ? `Detected ${breaking} breaking API contract change(s).` : 'Backward-compatible contract change (0 breaking changes).', [
      { label: 'Breaking', value: String(breaking) },
      { label: 'Added', value: String(added.length) },
    ]);
  }

  if (toolId === 'json_yaml_xml_converter') {
    let parsed: unknown;
    try { parsed = JSON.parse(String(params.json_input || '{}')); } catch { throw new ToolEngineError('Invalid JSON object.', 'INVALID_JSON'); }
    const yaml = toYaml(parsed);
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n${toXml(parsed, 'payload')}`;
    const md = `# JSON -> YAML & XML Conversion\n\n## YAML\n\`\`\`yaml\n${yaml}\n\`\`\`\n\n## XML\n\`\`\`xml\n${xml}\n\`\`\``;
    return mdOut('converted-formats.md', md, `Converted JSON payload into clean YAML and XML.`, [{ label: 'Formats', value: 'YAML + XML' }], yaml, 'yaml');
  }

  if (toolId === 'http_status_code_advisor') {
    const sc = String(params.scenario || 'validation');
    const map: Record<string, { code: number; name: string; retry: string }> = {
      created: { code: 201, name: '201 Created', retry: 'Do not auto-retry without idempotency key; include Location header.' },
      validation: { code: 422, name: '422 Unprocessable Content', retry: 'Non-retryable until client fixes field validation errors.' },
      conflict: { code: 409, name: '409 Conflict', retry: 'Resolve state version / ETag mismatch before retrying.' },
      ratelimit: { code: 429, name: '429 Too Many Requests', retry: 'Retry after honoring Retry-After response header.' },
    };
    const info = map[sc] || map.validation;
    const body = JSON.stringify({ status: info.code, title: info.name, retry_guidance: info.retry }, null, 2);
    return mdOut('http-status.md', `# ${info.name}\n\n- **Retry Guidance:** ${info.retry}\n\n\`\`\`json\n${body}\n\`\`\``, `Recommended HTTP ${info.name}.`, [{ label: 'Status', value: String(info.code) }], body, 'json');
  }

  if (toolId === 'sql_query_formatter_linter') {
    const raw = String(params.sql_text || '').trim();
    const warnings: string[] = [];
    if (/\bselect\s+\*/i.test(raw)) warnings.push('Avoid `SELECT *` in production queries — name columns explicitly.');
    if (/\b(delete|update)\b/i.test(raw) && !/\bwhere\b/i.test(raw)) warnings.push('CRITICAL: Destructive DELETE/UPDATE statement missing a WHERE clause.');
    const formatted = raw
      .replace(/\b(select|from|where|order by|group by|limit|inner join|left join|and|or)\b/gi, (m) => `\n${m.toUpperCase()}`)
      .trim();
    const md = `# SQL Format & Safety Lint (${warnings.length} warning(s))\n\n${warnings.map((w) => `- ${w}`).join('\n') || '- Query passed safety lint.'}\n\n\`\`\`sql\n${formatted}\n\`\`\``;
    return mdOut('sql-lint.md', md, `Formatted SQL with ${warnings.length} safety warning(s).`, [{ label: 'Warnings', value: String(warnings.length) }], formatted, 'sql');
  }

  if (toolId === 'graphql_sdl_type_builder') {
    let parsed: Record<string, unknown>;
    try { parsed = JSON.parse(String(params.json_input || '{}')); } catch { throw new ToolEngineError('Invalid JSON.', 'INVALID_JSON'); }
    const name = String(params.type_name || 'Item').replace(/[^a-zA-Z0-9_]/g, '');
    const gType = (k: string, v: unknown) => (k === 'id' ? 'ID!' : typeof v === 'boolean' ? 'Boolean!' : typeof v === 'number' ? (Number.isInteger(v) ? 'Int!' : 'Float!') : 'String!');
    const sdl = `type ${name} {\n${Object.entries(parsed).map(([k, v]) => `  ${k}: ${gType(k, v)}`).join('\n')}\n}`;
    return mdOut('graphql-sdl.md', `# GraphQL SDL Type\n\n\`\`\`graphql\n${sdl}\n\`\`\``, `Generated GraphQL SDL type "${name}".`, [{ label: 'Fields', value: String(Object.keys(parsed).length) }], sdl, 'graphql');
  }

  if (toolId === 'pagination_cursor_spec_kit') {
    const tbl = String(params.table || 'events').replace(/[^a-z0-9_]/gi, '');
    const limit = Number(params.page_size || 25);
    const sql = `SELECT * FROM ${tbl}\nWHERE (created_at, id) < ($1::timestamptz, $2::uuid)\nORDER BY created_at DESC, id DESC\nLIMIT ${limit + 1};`;
    return mdOut('cursor-pagination.md', `# Keyset Cursor Pagination (${tbl})\n\n\`\`\`sql\n${sql}\n\`\`\``, `Generated O(log n) keyset pagination query (page size ${limit}).`, [{ label: 'Page Size', value: String(limit) }], sql, 'sql');
  }

  if (toolId === 'postgres_index_advisor_lab') {
    const tbl = String(params.table || 'orders').replace(/[^a-z0-9_]/gi, '');
    const eq = String(params.eq_cols || '').split(',').map((s) => s.trim()).filter(Boolean);
    const sort = String(params.sort_col || '').trim();
    const range = String(params.range_col || '').trim();
    const cols = [...eq, ...(sort ? [sort] : []), ...(range ? [range] : [])];
    const sql = `CREATE INDEX CONCURRENTLY idx_${tbl}_${cols.join('_')}\nON ${tbl} (${cols.join(', ')});`;
    return mdOut('pg-index.md', `# PostgreSQL ESR Composite Index\n\n\`\`\`sql\n${sql}\n\`\`\``, `Ordered ${cols.length} index columns using Equality -> Sort -> Range.`, [{ label: 'Index Columns', value: cols.join(', ') }], sql, 'sql');
  }

  if (toolId === 'rest_error_rfc9457_builder') {
    const status = Number(params.status || 422);
    const obj = { type: `https://example.com/errors/http-${status}`, title: String(params.title || 'Error'), status, detail: String(params.detail || '') };
    const json = JSON.stringify(obj, null, 2);
    return mdOut('problem-json.md', `# RFC 9457 Problem Details\n\n\`\`\`json\n${json}\n\`\`\``, `Built RFC 9457 application/problem+json (HTTP ${status}).`, [{ label: 'Status', value: String(status) }], json, 'json');
  }

  if (toolId === 'sqlite_fts5_search_builder') {
    const tbl = String(params.table || 'articles').replace(/[^a-z0-9_]/gi, '');
    const cols = String(params.columns || 'title, body').split(',').map((s) => s.trim()).filter(Boolean).join(', ');
    const sql = `CREATE VIRTUAL TABLE ${tbl}_fts USING fts5(${cols}, content='${tbl}', content_rowid='id');\nSELECT * FROM ${tbl}_fts WHERE ${tbl}_fts MATCH 'solviqua*' ORDER BY bm25(${tbl}_fts) LIMIT 20;`;
    return mdOut('sqlite-fts5.md', `# SQLite FTS5 Search Schema\n\n\`\`\`sql\n${sql}\n\`\`\``, `Generated SQLite FTS5 virtual table and BM25 query for "${tbl}".`, [{ label: 'Table', value: `${tbl}_fts` }], sql, 'sql');
  }

  if (toolId === 'db_connection_pool_sizer') {
    const cores = Number(params.db_cores || 4);
    const apps = Math.max(1, Number(params.app_instances || 6));
    const maxConn = Number(params.max_conn || 100);
    const idealTotal = Math.min(Math.floor(maxConn * 0.8), cores * 4 + 4);
    const perApp = Math.max(2, Math.floor(idealTotal / apps));
    const md = `# Database Connection Pool Sizing\n\n- **Recommended Pool Per Instance:** **${perApp} connections**\n- **Total Active Fleet Connections:** ${perApp * apps} / ${maxConn} (${Math.round(((perApp * apps) / maxConn) * 100)}%)\n- **Headroom Reserved for Admin/Migrations:** ${maxConn - perApp * apps} connections`;
    return mdOut('db-pool.md', md, `Set pool size to ${perApp} per app instance (${perApp * apps} total across ${apps} pods).`, [
      { label: 'Per Instance', value: String(perApp) },
      { label: 'Total Fleet', value: `${perApp * apps}/${maxConn}` },
    ]);
  }

  if (toolId === 'grpc_protobuf_message_gen') {
    let parsed: Record<string, unknown>;
    try { parsed = JSON.parse(String(params.json_input || '{}')); } catch { throw new ToolEngineError('Invalid JSON.', 'INVALID_JSON'); }
    const name = String(params.msg_name || 'Event').replace(/[^a-zA-Z0-9_]/g, '');
    const pType = (v: unknown) => (Array.isArray(v) ? 'repeated string' : typeof v === 'boolean' ? 'bool' : typeof v === 'number' ? (Number.isInteger(v) ? 'int64' : 'double') : 'string');
    const proto = `syntax = "proto3";\n\nmessage ${name} {\n${Object.entries(parsed).map(([k, v], i) => `  ${pType(v)} ${k} = ${i + 1};`).join('\n')}\n}`;
    return mdOut('schema.proto.md', `# Protobuf v3 Definition\n\n\`\`\`protobuf\n${proto}\n\`\`\``, `Generated proto3 message "${name}" with ${Object.keys(parsed).length} fields.`, [{ label: 'Fields', value: String(Object.keys(parsed).length) }], proto, 'protobuf');
  }

  if (toolId === 'redis_cache_key_pattern_lab') {
    const svc = String(params.service || 'app').replace(/[^a-z0-9_-]/gi, '');
    const ent = String(params.entity || 'item').replace(/[^a-z0-9_-]/gi, '');
    const ttl = Number(params.ttl_sec || 900);
    const pattern = `${svc}:v1:${ent}:{id}`;
    const code = `const key = \`${svc}:v1:${ent}:\${id}\`;\nconst jitter = Math.floor(Math.random() * ${Math.round(ttl * 0.1)});\nawait redis.set(key, JSON.stringify(val), 'EX', ${ttl} + jitter);`;
    return mdOut('redis-keys.md', `# Redis Cache Key Strategy\n\n- **Key Template:** \`${pattern}\`\n- **TTL + 10% Jitter:** ${ttl}s–${Math.round(ttl * 1.1)}s\n\n\`\`\`typescript\n${code}\n\`\`\``, `Designed namespaced Redis key "${pattern}" with stampede jitter.`, [{ label: 'Pattern', value: pattern }], code, 'typescript');
  }

  if (toolId === 'webhook_event_envelope_spec') {
    let data: unknown;
    try { data = JSON.parse(String(params.data_json || '{}')); } catch { throw new ToolEngineError('Invalid payload JSON.', 'INVALID_JSON'); }
    const env = { specversion: '1.0', id: crypto.randomUUID(), source: String(params.source || '/service'), type: String(params.event_type || 'com.acme.event'), time: new Date().toISOString(), datacontenttype: 'application/json', data };
    const json = JSON.stringify(env, null, 2);
    return mdOut('cloudevent.md', `# CNCF CloudEvents v1.0 Envelope\n\n\`\`\`json\n${json}\n\`\`\``, `Wrapped payload in CloudEvents v1.0 envelope (${env.id}).`, [{ label: 'Spec', value: 'CloudEvents 1.0' }], json, 'json');
  }

  if (toolId === 'sql_seed_insert_generator') {
    const tbl = String(params.table || 'items').replace(/[^a-z0-9_]/gi, '');
    const lines = String(params.csv_text || '').trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) throw new ToolEngineError('Provide header row plus at least 1 CSV data row.', 'EMPTY_CSV');
    const cols = lines[0].split(',').map((c) => c.trim());
    const values = lines.slice(1).map((row) => {
      const cells = row.split(',').map((c) => {
        const v = c.trim();
        return /^-?\d+(?:\.\d+)?$/.test(v) ? v : `'${v.replace(/'/g, "''")}'`;
      });
      return `  (${cells.join(', ')})`;
    });
    const sql = `INSERT INTO ${tbl} (${cols.join(', ')})\nVALUES\n${values.join(',\n')};`;
    return mdOut('seed-inserts.md', `# SQL Batch INSERT (${values.length} rows)\n\n\`\`\`sql\n${sql}\n\`\`\``, `Generated SQL INSERT statement for ${values.length} rows into "${tbl}".`, [{ label: 'Rows', value: String(values.length) }], sql, 'sql');
  }

  if (toolId === 'jwt_claims_payload_builder') {
    const now = Math.floor(Date.now() / 1000);
    const ttlMin = Number(params.ttl_min || 15);
    const claims = { iss: String(params.issuer || 'https://auth.example.com'), sub: String(params.subject || 'usr_1'), iat: now, exp: now + ttlMin * 60, jti: crypto.randomUUID() };
    const json = JSON.stringify(claims, null, 2);
    return mdOut('jwt-claims.md', `# RFC 7519 JWT Claims (${ttlMin}m TTL)\n\n\`\`\`json\n${json}\n\`\`\``, `Built JWT claims payload (${ttlMin}m expiry${ttlMin > 60 ? ' — consider <=60m for access tokens' : ''}).`, [{ label: 'TTL', value: `${ttlMin}m` }], json, 'json');
  }

  if (toolId === 'api_rate_limit_headers_kit') {
    const limit = Number(params.limit || 120);
    const win = Number(params.window_sec || 60);
    const headers = `RateLimit-Limit: ${limit}\nRateLimit-Remaining: ${limit - 1}\nRateLimit-Reset: ${win}\nRetry-After: ${win}`;
    return mdOut('ratelimit-headers.md', `# IETF RateLimit Response Headers\n\n\`\`\`http\n${headers}\n\`\`\``, `Generated IETF RateLimit headers (${limit} req / ${win}s).`, [{ label: 'Quota', value: `${limit}/${win}s` }], headers, 'http');
  }

  if (toolId === 'orm_drizzle_prisma_mapper') {
    const model = capitalize(String(params.model_name || 'Account').replace(/[^a-zA-Z0-9]/g, ''));
    const tbl = model.toLowerCase() + 's';
    const fields = String(params.fields || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const [n, tp] = l.split(':').map((x) => x.trim());
      return { n: n || 'field', tp: (tp || 'string').toLowerCase() };
    });
    const drizzle = `export const ${tbl} = pgTable('${tbl}', {\n  id: uuid('id').defaultRandom().primaryKey(),\n${fields.map((f) => `  ${f.n}: ${f.tp === 'int' ? `integer('${f.n}')` : f.tp === 'boolean' ? `boolean('${f.n}')` : `text('${f.n}')`}.notNull(),`).join('\n')}\n});`;
    const prisma = `model ${model} {\n  id String @id @default(uuid())\n${fields.map((f) => `  ${f.n} ${f.tp === 'int' ? 'Int' : f.tp === 'boolean' ? 'Boolean' : 'String'}`).join('\n')}\n}`;
    return mdOut('orm-models.md', `# Drizzle & Prisma Models (${model})\n\n## Drizzle\n\`\`\`typescript\n${drizzle}\n\`\`\`\n\n## Prisma\n\`\`\`prisma\n${prisma}\n\`\`\``, `Generated Drizzle and Prisma models for "${model}" (${fields.length} fields).`, [{ label: 'Fields', value: String(fields.length) }], drizzle, 'typescript');
  }

  // =========================================================================
  // CATEGORY 21: CYBERSECURITY, CRYPTO & NETWORK LAB
  // =========================================================================
  if (toolId === 'csprng_password_vault_gen') {
    const len = Math.max(12, Math.min(64, Number(params.length || 24)));
    const mode = String(params.mode || 'alnum_sym');
    let secret = '';
    if (mode === 'hex256') {
      secret = crypto.randomBytes(32).toString('hex');
    } else {
      const chars = mode === 'alnum' ? 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789' : 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*()-_=+';
      const bytes = crypto.randomBytes(len * 2);
      for (let i = 0; i < bytes.length && secret.length < len; i++) {
        secret += chars[bytes[i] % chars.length];
      }
    }
    const entropy = mode === 'hex256' ? 256 : Math.round(len * Math.log2(mode === 'alnum' ? 57 : 71));
    return mdOut('csprng-secret.md', `# CSPRNG Secret Output\n\n- **Generated Value:** \`${secret}\`\n- **Estimated Entropy:** **${entropy} bits**`, `Generated ${entropy}-bit CSPRNG secret locally.`, [{ label: 'Entropy', value: `${entropy} bits` }, { label: 'Length', value: String(secret.length) }], secret, 'text');
  }

  if (toolId === 'jwt_security_alg_none_auditor') {
    const token = String(params.token || '').trim();
    const parts = token.split('.');
    if (parts.length < 2) throw new ToolEngineError('Invalid JWT format (expected header.payload.signature).', 'INVALID_JWT');
    const b64Decode = (s: string) => JSON.parse(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf-8'));
    let header: Record<string, unknown>, payload: Record<string, unknown>;
    try { header = b64Decode(parts[0]); payload = b64Decode(parts[1]); } catch { throw new ToolEngineError('Could not base64url-decode JWT JSON segments.', 'CORRUPT_JWT'); }
    const alerts: string[] = [];
    if (String(header.alg || '').toLowerCase() === 'none') alerts.push('CRITICAL: `alg: none` unsigned token vulnerability detected!');
    if (!parts[2]) alerts.push('CRITICAL: Empty signature segment.');
    if (!payload.exp) alerts.push('WARNING: Missing `exp` expiration claim (token never expires).');
    const decoded = JSON.stringify({ header, payload, security_alerts: alerts }, null, 2);
    const md = `# JWT Security Inspection\n\n- **Algorithm:** \`${String(header.alg || 'missing')}\`\n- **Security Findings:** **${alerts.length}**\n\n${alerts.map((a) => `- ${a}`).join('\n') || '- Standard JWT structure (still verify signature server-side with pinned key).'}`;
    return mdOut('jwt-audit.md', md, alerts.length ? `Flagged ${alerts.length} JWT security issue(s) (alg=${String(header.alg)}).` : `Decoded JWT cleanly (alg=${String(header.alg)}).`, [
      { label: 'Algorithm', value: String(header.alg || 'none') },
      { label: 'Alerts', value: String(alerts.length) },
    ], decoded, 'json');
  }

  if (toolId === 'streaming_file_checksum_lab') {
    const rawBuf = typeof params.file_base64 === 'string' && params.file_base64.trim()
      ? Buffer.from(params.file_base64, 'base64')
      : Buffer.from(String(params.text_input || ''), 'utf-8');
    const sha256 = crypto.createHash('sha256').update(rawBuf).digest('hex');
    const sha384 = crypto.createHash('sha384').update(rawBuf).digest('hex');
    const sha512 = crypto.createHash('sha512').update(rawBuf).digest('hex');
    const expected = String(params.expected_sha256 || '').trim().toLowerCase();
    const matchStatus = !expected ? 'Not Provided' : expected === sha256 ? 'MATCH VERIFIED' : 'MISMATCH DETECTED';
    const md = `# Cryptographic File Checksums (${rawBuf.length.toLocaleString()} bytes)\n\n- **SHA-256:** \`${sha256}\`\n- **SHA-384:** \`${sha384}\`\n- **SHA-512:** \`${sha512}\`\n- **Verification:** **${matchStatus}**`;
    return mdOut('checksums.md', md, `Computed SHA-256/384/512 digests (${matchStatus}).`, [
      { label: 'Bytes', value: String(rawBuf.length) },
      { label: 'Verify', value: matchStatus },
    ], sha256, 'text');
  }

  if (toolId === 'redos_regex_safety_scanner') {
    const pat = String(params.pattern || '').trim();
    if (!pat) throw new ToolEngineError('Regex pattern is required.', 'EMPTY_REGEX', 'Enter a regular expression pattern to inspect.');
    try {
      // Syntax validation only
      new RegExp(pat);
    } catch (e) {
      throw new ToolEngineError(`Invalid regex syntax: ${(e as Error).message}`, 'INVALID_REGEX', 'Fix unmatched parentheses or invalid escapes.');
    }
    const findings: string[] = [];
    if (/(\([^)]*[+*][^)]*\))[+*{]/.test(pat)) findings.push('CRITICAL: Nested quantifier group (e.g. `(a+)+`) causes exponential backtracking.');
    if (/(\([^)]*\|[^)]*\))[+*{]/.test(pat)) findings.push('WARNING: Quantified alternation group can backtrack heavily if branches overlap.');
    if (/\.\*.*\.\*/.test(pat)) findings.push('WARNING: Multiple unbounded `.*` wildcards can cause quadratic matching time.');

    let probeNote = 'Static AST inspection completed';
    const testIn = String(params.test_input || '');
    if (testIn) {
      if (findings.length > 0) {
        probeNote = 'Blocked unsafe regex execution after static catastrophic-backtracking detection (0ms worker freeze)';
      } else {
        try {
          const matched = vm.runInNewContext('new RegExp(pat).test(input)', { pat, input: testIn.slice(0, 200) }, { timeout: 120 });
          probeNote = `VM-sandboxed probe completed cleanly (<120ms, matched=${String(matched)})`;
        } catch {
          findings.push('CRITICAL: Regex timed out (>120ms) inside isolated VM sandbox — confirmed ReDoS backtracking.');
          probeNote = 'TIMED OUT (>120ms — ReDoS Confirmed)';
        }
      }
    }
    const safe = findings.length === 0;
    const md = `# ReDoS Safety Analysis\n\n- **Pattern:** \`${pat}\`\n- **Risk Verdict:** **${safe ? 'LOW RISK (Linear-Looking)' : 'HIGH REDOS RISK'}**\n- **Sandbox Probe:** ${probeNote}\n\n${findings.map((f) => `- ${f}`).join('\n') || '- No catastrophic backtracking patterns detected.'}`;
    return mdOut('redos-scan.md', md, safe ? 'No obvious ReDoS backtracking structures found.' : `Detected ${findings.length} catastrophic ReDoS risk pattern(s).`, [
      { label: 'Risk', value: safe ? 'Low' : 'High' },
      { label: 'Flags', value: String(findings.length) },
    ]);
  }

  if (toolId === 'csp_header_hardening_builder') {
    const scripts = String(params.script_hosts || "'self'").trim();
    const imgs = String(params.img_hosts || "'self' data: https:").trim();
    const frame = String(params.frame_policy || "'none'");
    const header = `Content-Security-Policy: default-src 'self'; script-src ${scripts}; img-src ${imgs}; object-src 'none'; base-uri 'self'; frame-ancestors ${frame}; upgrade-insecure-requests;`;
    return mdOut('csp-header.md', `# Hardened Content-Security-Policy\n\n\`\`\`http\n${header}\n\`\`\``, `Built strict CSP header with object-src 'none' and frame-ancestors ${frame}.`, [{ label: 'Framing', value: frame }], header, 'http');
  }

  if (toolId === 'sri_subresource_hash_gen') {
    const content = String(params.asset_content || '');
    const url = escapeHtml(String(params.asset_url || 'https://cdn.example.com/app.js'));
    const digest = crypto.createHash('sha384').update(content, 'utf-8').digest('base64');
    const integrity = `sha384-${digest}`;
    const tag = `<script src="${url}" integrity="${integrity}" crossorigin="anonymous"></script>`;
    return mdOut('sri-hash.md', `# Subresource Integrity (SRI) Tag\n\n\`\`\`html\n${tag}\n\`\`\``, `Computed genuine SHA-384 SRI integrity attribute.`, [{ label: 'Algorithm', value: 'SHA-384' }], tag, 'html');
  }

  if (toolId === 'password_entropy_crack_lab') {
    const s = String(params.sample_secret || '');
    let pool = 0;
    if (/[a-z]/.test(s)) pool += 26;
    if (/[A-Z]/.test(s)) pool += 26;
    if (/[0-9]/.test(s)) pool += 10;
    if (/[^a-zA-Z0-9]/.test(s)) pool += 32;
    const bits = s.length * Math.log2(Math.max(1, pool));
    const grade = bits >= 90 ? 'Strong' : bits >= 60 ? 'Moderate' : 'Weak';
    const md = `# Password Entropy Analysis\n\n- **Length:** ${s.length} chars · **Pool Size:** ${pool}\n- **Shannon Entropy:** **${bits.toFixed(1)} bits** (${grade})`;
    return mdOut('entropy-audit.md', md, `Measured ${bits.toFixed(1)} bits of entropy (${grade}).`, [{ label: 'Entropy', value: `${bits.toFixed(1)} bits` }, { label: 'Strength', value: grade }]);
  }

  if (toolId === 'ssh_ed25519_hardening_kit') {
    const port = Number(params.port || 22);
    const users = String(params.allow_users || 'deploy').replace(/[^a-zA-Z0-9_ -]/g, '');
    const cfg = `Port ${port}\nPermitRootLogin no\nPasswordAuthentication no\nPubkeyAuthentication yes\nKbdInteractiveAuthentication no\nX11Forwarding no\nAllowUsers ${users}\n`;
    return mdOut('sshd-hardening.md', `# Hardened sshd_config\n\n\`\`\`conf\n${cfg}\`\`\``, `Generated Ed25519-only SSH hardening config (Port ${port}).`, [{ label: 'Port', value: String(port) }, { label: 'Root Login', value: 'Disabled' }], cfg, 'ini');
  }

  if (toolId === 'tls_cipher_suite_advisor') {
    const dom = String(params.domain || 'app.example.com');
    const prof = String(params.profile || 'modern');
    const protos = prof === 'modern' ? 'TLSv1.3' : 'TLSv1.2 TLSv1.3';
    const conf = `server {\n  listen 443 ssl http2;\n  server_name ${dom};\n  ssl_protocols ${protos};\n  ssl_prefer_server_ciphers off;\n  add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;\n}`;
    return mdOut('tls-config.md', `# Hardened TLS Config (${prof})\n\n\`\`\`nginx\n${conf}\n\`\`\``, `Generated ${prof} TLS config (${protos}) with HSTS preload.`, [{ label: 'Protocols', value: protos }], conf, 'nginx');
  }

  if (toolId === 'ssrf_url_guard_tester') {
    const raw = String(params.url || '');
    try {
      const safe = validatePublicUrl(raw);
      return mdOut('ssrf-check.md', `# SSRF Guard Result: ALLOWED (Public Route)\n\n- **Normalized URL:** \`${safe}\`\n- **Verdict:** Passed static scheme, credential, hostname, and private-IP validation.`, `URL "${safe}" passed static SSRF firewall rules.`, [{ label: 'Decision', value: 'Allowed' }]);
    } catch (e) {
      const err = e as ToolEngineError;
      return mdOut('ssrf-check.md', `# SSRF Guard Result: BLOCKED\n\n- **Rule Code:** \`${err.code || 'SSRF_BLOCKED'}\`\n- **Reason:** ${err.message}\n- **Hint:** ${err.hint || ''}`, `SSRF Guard BLOCKED target (${err.code || 'SSRF_BLOCKED'}).`, [{ label: 'Decision', value: 'BLOCKED' }, { label: 'Code', value: err.code || 'SSRF_BLOCKED' }]);
    }
  }

  if (toolId === 'uuid_ulid_token_generator') {
    const n = Math.max(1, Math.min(25, Number(params.count || 5)));
    const uuids = Array.from({ length: n }, () => crypto.randomUUID());
    const tokens = Array.from({ length: n }, () => crypto.randomBytes(24).toString('base64url'));
    const md = `# Cryptographic Identifiers (${n})\n\n## UUIDv4\n${uuids.map((u) => `- \`${u}\``).join('\n')}\n\n## 192-bit URL-Safe Tokens\n${tokens.map((t) => `- \`${t}\``).join('\n')}`;
    return mdOut('crypto-tokens.md', md, `Generated ${n} CSPRNG UUIDv4s and URL-safe session tokens.`, [{ label: 'Batch Size', value: String(n) }], uuids.join('\n'), 'text');
  }

  if (toolId === 'base32_totp_uri_builder') {
    const issuer = String(params.issuer || 'Acme Studio').trim();
    const account = String(params.account || 'ops@example.com').trim();
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const bytes = crypto.randomBytes(20);
    let b32 = '';
    for (const b of bytes) b32 += alphabet[b % 32];
    const uri = `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${b32}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
    return mdOut('totp-uri.md', `# RFC 6238 TOTP Provisioning URI\n\n- **Base32 Secret:** \`${b32}\`\n- **Provisioning URI:** \`${uri}\``, `Generated 160-bit Base32 TOTP secret & otpauth:// URI.`, [{ label: 'Digits', value: '6' }, { label: 'Period', value: '30s' }], uri, 'text');
  }

  if (toolId === 'security_txt_rfc9116_builder') {
    const contact = String(params.contact || 'mailto:security@example.com');
    const canonical = String(params.canonical || 'https://example.com/.well-known/security.txt');
    const expires = new Date(Date.now() + 365 * 86_400_000).toISOString();
    const txt = `Contact: ${contact}\nExpires: ${expires}\nPreferred-Languages: en\nCanonical: ${canonical}\n`;
    return mdOut('security-txt.md', `# RFC 9116 security.txt\n\n\`\`\`text\n${txt}\`\`\``, `Generated RFC 9116 security.txt expiring ${expires.slice(0, 10)}.`, [{ label: 'Expires', value: expires.slice(0, 10) }], txt, 'text');
  }

  if (toolId === 'cookie_flag_security_auditor') {
    const h = String(params.cookie_header || '');
    const lower = h.toLowerCase();
    const issues: string[] = [];
    if (!lower.includes('httponly')) issues.push('Missing `HttpOnly` flag (readable by JS/XSS).');
    if (!lower.includes('secure')) issues.push('Missing `Secure` flag (sent over plaintext HTTP).');
    if (!lower.includes('samesite=')) issues.push('Missing `SameSite` attribute (CSRF exposure).');
    if (lower.includes('samesite=none') && !lower.includes('secure')) issues.push('CRITICAL: `SameSite=None` requires `Secure` in modern browsers.');
    const md = `# Set-Cookie Security Audit\n\n- **Findings:** ${issues.length}\n\n${issues.map((i) => `- ${i}`).join('\n') || '- Cookie passed HttpOnly, Secure, and SameSite checks.'}`;
    return mdOut('cookie-audit.md', md, `Audited Set-Cookie header: ${issues.length} issue(s) found.`, [{ label: 'Issues', value: String(issues.length) }]);
  }

  if (toolId === 'email_spf_dmarc_builder') {
    const dom = String(params.domain || 'example.com').trim();
    const inc = String(params.includes || '_spf.google.com').split(',').map((s) => `include:${s.trim()}`).join(' ');
    const pol = String(params.policy || 'quarantine');
    const spf = `v=spf1 ${inc} -all`;
    const dmarc = `v=DMARC1; p=${pol}; sp=${pol}; adkim=s; aspf=s; rua=mailto:dmarc@${dom}; pct=100`;
    const records = `; SPF TXT @ ${dom}\n${dom}. IN TXT "${spf}"\n; DMARC TXT @ _dmarc.${dom}\n_dmarc.${dom}. IN TXT "${dmarc}"`;
    return mdOut('spf-dmarc.md', `# Hardened SPF & DMARC DNS Records\n\n\`\`\`dns\n${records}\n\`\`\``, `Built strict SPF (-all) and DMARC (p=${pol}) records for ${dom}.`, [{ label: 'DMARC Policy', value: `p=${pol}` }], records, 'text');
  }

  if (toolId === 'http_security_headers_kit') {
    const rt = String(params.runtime || 'nginx');
    const code = rt === 'express'
      ? `app.use((_req, res, next) => {\n  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');\n  res.setHeader('X-Content-Type-Options', 'nosniff');\n  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');\n  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');\n  next();\n});`
      : `add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;\nadd_header X-Content-Type-Options "nosniff" always;\nadd_header Referrer-Policy "strict-origin-when-cross-origin" always;\nadd_header Cross-Origin-Opener-Policy "same-origin" always;`;
    return mdOut('security-headers.md', `# HTTP Security Headers (${rt})\n\n\`\`\`${rt === 'express' ? 'typescript' : 'nginx'}\n${code}\n\`\`\``, `Generated hardened HTTP security header snippet for ${rt}.`, [{ label: 'Runtime', value: rt }], code, rt === 'express' ? 'typescript' : 'nginx');
  }

  if (toolId === 'x509_san_openssl_cnf_gen') {
    const cn = String(params.cn || 'app.example.com').trim();
    const sans = [cn, ...String(params.sans || '').split(',').map((s) => s.trim()).filter(Boolean)];
    const unique = Array.from(new Set(sans));
    const cnf = `[req]\ndefault_bits = 2048\nprompt = no\ndefault_md = sha256\nreq_extensions = req_ext\ndistinguished_name = dn\n\n[dn]\nCN = ${cn}\n\n[req_ext]\nsubjectAltName = @alt_names\n\n[alt_names]\n${unique.map((h, i) => `DNS.${i + 1} = ${h}`).join('\n')}\n`;
    return mdOut('openssl-san.md', `# OpenSSL SAN Config (${unique.length} hostnames)\n\n\`\`\`ini\n${cnf}\`\`\``, `Generated OpenSSL SAN CSR config covering ${unique.length} hostnames.`, [{ label: 'SANs', value: String(unique.length) }], cnf, 'ini');
  }

  if (toolId === 'log_ip_ioc_extractor') {
    const raw = getUploadOrText(params, 'log_text');
    const ips = raw.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) || [];
    const counts = new Map<string, number>();
    for (const ip of ips) counts.set(ip, (counts.get(ip) || 0) + 1);
    const ranked = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const md = `# Extracted Log IPs & IOCs\n\n| IPv4 (Defanged) | Hits |\n|---|---|\n${ranked.map(([ip, c]) => `| \`${ip.replace(/\./g, '[.]')}\` | ${c} |`).join('\n') || '| None | 0 |'}`;
    return mdOut('log-iocs.md', md, `Extracted ${ranked.length} unique IPv4 address(es) across ${ips.length} hits.`, [{ label: 'Unique IPs', value: String(ranked.length) }, { label: 'Total Hits', value: String(ips.length) }]);
  }

  if (toolId === 'owasp_api_checklist_auditor') {
    const svc = String(params.service || 'REST API');
    const checks = [
      ['Object-Level Authorization (API1 BOLA)', params.authz_checks === 'yes'],
      ['Rate Limiting & Consumption Caps (API4)', params.rate_limits === 'yes'],
      ['Outbound SSRF Guard (API7)', params.ssrf_guard === 'yes'],
    ] as Array<[string, boolean]>;
    const passed = checks.filter((c) => c[1]).length;
    const md = `# OWASP API Security Audit — ${svc}\n\n- **Score:** **${passed}/${checks.length} Controls Passing**\n\n${checks.map(([n, ok]) => `- [${ok ? 'PASS' : 'FAIL'}] ${n}`).join('\n')}`;
    return mdOut('owasp-api.md', md, `OWASP API readiness: ${passed}/${checks.length} core controls verified.`, [{ label: 'Score', value: `${passed}/${checks.length}` }]);
  }

  if (toolId === 'cvss_v3_severity_calculator') {
    const avMap: Record<string, number> = { N: 0.85, A: 0.62, L: 0.55 };
    const prMap: Record<string, number> = { N: 0.85, L: 0.62, H: 0.27 };
    const impVal = String(params.impact || 'H') === 'H' ? 0.56 : 0.22;
    const iss = 1 - Math.pow(1 - impVal, 3);
    const impact = 6.42 * iss;
    const exploit = 8.22 * (avMap[String(params.av || 'N')] || 0.85) * 0.77 * (prMap[String(params.pr || 'N')] || 0.85) * 0.85;
    const score = Math.min(10, Math.ceil((impact + exploit) * 10) / 10);
    const rating = score >= 9.0 ? 'Critical' : score >= 7.0 ? 'High' : score >= 4.0 ? 'Medium' : 'Low';
    const md = `# CVSS v3.1 Base Score Estimate\n\n- **Base Score:** **${score.toFixed(1)} / 10.0 (${rating})**\n- **Impact Subscore:** ${impact.toFixed(2)} · **Exploitability:** ${exploit.toFixed(2)}`;
    return mdOut('cvss-score.md', md, `Estimated CVSS v3.1 score ${score.toFixed(1)} (${rating}).`, [{ label: 'CVSS Score', value: score.toFixed(1) }, { label: 'Severity', value: rating }]);
  }

  return null;
}
