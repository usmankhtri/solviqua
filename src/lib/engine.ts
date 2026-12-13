import { ALL_TOOLS, CATEGORIES, type LangCode } from './catalog';

export interface StructuredErrorPayload {
  code: string;
  message: string;
  hint: string;
  field: string;
  retryable: boolean;
  companion_tool_id: string;
  recoverable: boolean;
}

export class ToolEngineError extends Error {
  code: string;
  hint: string;
  field: string;
  retryable: boolean;
  companionToolId: string;
  recoverable: boolean;

  constructor(
    message: string,
    code = 'TOOL_ERROR',
    hint = 'Verify your inputs and try again.',
    recoverable = true,
    opts?: { field?: string; retryable?: boolean; companionToolId?: string }
  ) {
    const cleanMsg = (message || '').trim() || 'Tool execution failed due to invalid input or upstream error.';
    super(cleanMsg);
    this.code = code || 'TOOL_ERROR';
    this.hint = (hint || '').trim() || 'Review your inputs or click Fix with Assist for recovery steps.';
    this.field = opts?.field || '';
    this.retryable = opts?.retryable ?? recoverable;
    this.recoverable = this.retryable;
    this.companionToolId = opts?.companionToolId || '';
  }

  toPayload(): StructuredErrorPayload {
    return {
      code: this.code,
      message: this.message,
      hint: this.hint,
      field: this.field,
      retryable: this.retryable,
      companion_tool_id: this.companionToolId,
      recoverable: this.recoverable,
    };
  }
}

export type ExpectedFileKind = 'pdf' | 'image' | 'svg' | 'zip' | 'audio' | 'video' | 'media' | 'any';

export function detectMagicKind(filename: string, buf: Buffer): string {
  if (!buf || buf.length === 0) return 'empty';
  if (buf.length >= 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) return 'png';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.length >= 6 && (buf.subarray(0, 6).toString('ascii') === 'GIF87a' || buf.subarray(0, 6).toString('ascii') === 'GIF89a')) return 'gif';
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WAVE') return 'wav';
  if (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07)) return 'zip';
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') return 'mp4';
  if (buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'mkv';
  if ((buf.length >= 3 && buf.subarray(0, 3).toString('ascii') === 'ID3') || (buf.length >= 2 && buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) return 'mp3';
  if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'OggS') return 'ogg';
  if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'fLaC') return 'flac';
  const snippet = buf.subarray(0, 1024).toString('utf-8').trimStart().toLowerCase();
  if (snippet.startsWith('<svg') || (snippet.startsWith('<?xml') && snippet.includes('<svg'))) return 'svg';
  const ext = filename.toLowerCase().slice(filename.lastIndexOf('.'));
  if (['.txt', '.md', '.csv', '.json', '.xml', '.yaml', '.yml', '.srt', '.vtt', '.m3u8', '.mpd', '.html', '.css', '.js', '.ts', '.py'].includes(ext)) return 'text';
  return 'unknown';
}

export function inferExpectedFileKind(toolId: string, category = '', filename = ''): ExpectedFileKind {
  const tid = toolId.toLowerCase();
  const ext = filename.toLowerCase().includes('.') ? filename.toLowerCase().slice(filename.lastIndexOf('.')) : '';
  if (tid.includes('pdf') || ext === '.pdf') return 'pdf';
  if (tid.includes('zip') || ext === '.zip') return 'zip';
  if (['image_', 'photo', 'exif', 'favicon', 'duotone', 'halftone', 'cutout', 'panorama'].some((k) => tid.includes(k)) || ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) return 'image';
  if (category === 'voice_audio_mastering' && ['.wav', '.mp3', '.ogg', '.flac', '.m4a'].includes(ext)) return 'audio';
  if (['.mp4', '.mov', '.mkv', '.webm'].includes(ext)) return 'video';
  if (['.mp3', '.wav', '.ogg', '.flac'].includes(ext)) return 'audio';
  return 'any';
}

export function validateFileSignature(
  filename: string,
  buf: Buffer,
  expectedKind: ExpectedFileKind = 'any',
  fieldName = 'file_base64'
): string {
  const safeName = filename.split(/[\\/]/).pop() || 'upload.bin';
  if (!buf || buf.length === 0) {
    throw new ToolEngineError(`Uploaded file "${safeName}" is empty (0 bytes).`, 'EMPTY_FILE', 'Select a non-empty file and try again.', true, { field: fieldName });
  }
  const detected = detectMagicKind(safeName, buf);
  if (expectedKind === 'pdf') {
    if (detected !== 'pdf') {
      throw new ToolEngineError(
        `File "${safeName}" is not a valid PDF document (missing %PDF- signature; detected "${detected}").`,
        'CORRUPT_PDF',
        'Ensure the file is a genuine PDF and not a renamed text or truncated file.',
        true,
        { field: fieldName, companionToolId: 'pdf_permission_inspector' }
      );
    }
    if (buf.subarray(0, 65536).toString('latin1').includes('/Encrypt')) {
      throw new ToolEngineError(
        `File "${safeName}" is password-encrypted (/Encrypt dictionary detected).`,
        'PDF_PASSWORD_LOCKED',
        'Inspect encryption flags or provide an unlocked copy first.',
        true,
        { field: fieldName, companionToolId: 'pdf_permission_inspector' }
      );
    }
  } else if (expectedKind === 'image') {
    if (!['png', 'jpeg', 'gif', 'webp', 'svg'].includes(detected)) {
      throw new ToolEngineError(
        `File "${safeName}" does not contain a valid PNG, JPEG, GIF, WebP, or SVG magic signature (detected "${detected}").`,
        'CORRUPT_IMAGE',
        'Upload a real raster image or SVG rather than a renamed text or corrupt binary file.',
        true,
        { field: fieldName, companionToolId: 'image_privacy_optimizer' }
      );
    }
  } else if (expectedKind === 'zip') {
    if (detected !== 'zip') {
      throw new ToolEngineError(
        `File "${safeName}" is not a valid ZIP archive (missing PK magic header; detected "${detected}").`,
        'CORRUPT_ZIP',
        'Upload a valid .zip archive.',
        true,
        { field: fieldName, companionToolId: 'zip_security_auditor' }
      );
    }
  } else if (expectedKind === 'audio') {
    if (!['wav', 'mp3', 'ogg', 'flac', 'mp4'].includes(detected)) {
      throw new ToolEngineError(
        `File "${safeName}" does not have a valid WAV, MP3, OGG, FLAC, or M4A signature (detected "${detected}").`,
        'CORRUPT_MEDIA',
        'Upload a valid audio file (WAV, MP3, OGG, FLAC, or M4A).',
        true,
        { field: fieldName, companionToolId: 'audio_spectrum_inspector' }
      );
    }
  } else if (expectedKind === 'video') {
    if (!['mp4', 'mkv'].includes(detected)) {
      throw new ToolEngineError(
        `File "${safeName}" does not have a valid MP4, MOV, MKV, or WebM signature (detected "${detected}").`,
        'CORRUPT_MEDIA',
        'Upload a valid MP4, MOV, MKV, or WebM video file.',
        true,
        { field: fieldName, companionToolId: 'video_stream_bitrate_inspector' }
      );
    }
  }
  return detected;
}

export interface AdversarialFinding {
  code: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  explanation: string;
  fixHint: string;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata.goog',
  '169.254.169.254',
  '0.0.0.0',
  '::1',
]);

const DRM_MARKERS = [
  'widevine',
  'playready',
  'fairplay',
  'com.apple.fps',
  'edef8ba9-79d6-4ace-a3c8-27dcd51d21ed',
  '9a04f079-9840-4286-ab92-e65be0885f95',
  'skd://',
  'sample-aes',
  'contentprotection',
  'cenc:default_kid',
];

const WAF_MARKERS = [
  'cf-browser-verification',
  'just a moment...',
  'attention required! | cloudflare',
  'verify you are human',
  'datadome',
  'perimeterx',
  'akamai ghost',
];

const MINIMAL_PORTAL_HOSTS = new Set([
  'google.com',
  'www.google.com',
  'bing.com',
  'www.bing.com',
  'duckduckgo.com',
  'www.duckduckgo.com',
  'start.duckduckgo.com',
  'baidu.com',
  'www.baidu.com',
  'yahoo.com',
  'www.yahoo.com',
  'search.yahoo.com',
  'yandex.com',
  'ecosia.org',
]);

export function isForbiddenIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!clean) return true;
  if (clean === '::1' || clean === '::' || clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) {
    return true;
  }
  const v4 = clean.startsWith('::ffff:') ? clean.slice(7) : clean;
  const parts = v4.split('.');
  if (parts.length === 4 && parts.every((p) => /^\d+$/.test(p) && Number(p) >= 0 && Number(p) <= 255)) {
    const [a, b] = parts.map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  return false;
}

export function validatePublicUrl(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new ToolEngineError('URL cannot be empty.', 'EMPTY_URL', 'Provide a public https:// URL such as https://example.com.');
  }

  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new ToolEngineError('Malformed URL syntax.', 'INVALID_URL', 'Enter a valid public domain such as https://example.com.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ToolEngineError(
      `Unsupported URL scheme "${parsed.protocol}". Only http: and https: are permitted.`,
      'INVALID_URL_SCHEME',
      'Remove file://, javascript:, or data: prefixes and use a public web URL.'
    );
  }

  if (parsed.username || parsed.password) {
    throw new ToolEngineError(
      'Embedded credentials in URLs are blocked for security.',
      'CREDENTIALS_IN_URL',
      'Remove username:password@ from the URL before auditing.'
    );
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!hostname || BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new ToolEngineError(
      `Blocked private or local target "${hostname}" (SSRF guard triggered).`,
      'SSRF_BLOCKED',
      'Solviqua only audits publicly routable internet destinations. Try https://example.com instead.'
    );
  }

  if (/^[\d.]+$/.test(hostname) || hostname.includes(':')) {
    if (isForbiddenIp(hostname)) {
      throw new ToolEngineError(
        `Blocked non-public IP address "${hostname}" (SSRF guard triggered).`,
        'SSRF_BLOCKED',
        'Loopback (127.0.0.1), private LAN (10.x / 192.168.x), and cloud metadata (169.254.169.254) addresses are strictly blocked.'
      );
    }
  }

  return parsed.toString();
}

export function detectDrmContent(payload: string): { isDrm: boolean; message: string } {
  const lower = payload.toLowerCase();
  for (const marker of DRM_MARKERS) {
    if (lower.includes(marker)) {
      return {
        isDrm: true,
        message: `Strict DRM refusal: detected protected marker ("${marker}"). Only unencrypted public streams are supported.`,
      };
    }
  }
  return { isDrm: false, message: '' };
}

export function analyzeAdversarialResponse(
  url: string,
  statusCode: number,
  headers: Record<string, string>,
  bodyText: string
): {
  confidence: string;
  auditStatus: 'blocked_by_waf' | 'spa_unrendered' | 'ok_context_adjusted' | 'ok';
  siteArchetype: 'waf_challenge' | 'unrendered_js_spa' | 'minimal_search_portal' | 'standard_web';
  withholdScore: boolean;
  playwrightRecommended: boolean;
  findings: AdversarialFinding[];
} {
  const findings: AdversarialFinding[] = [];
  const lowerBody = bodyText.slice(0, 40000).toLowerCase();
  const lowerHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) lowerHeaders[k.toLowerCase()] = v;

  let host = '';
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    host = '';
  }

  if (statusCode === 403 || statusCode === 429 || statusCode === 503 || 'cf-mitigated' in lowerHeaders || WAF_MARKERS.some((m) => lowerBody.includes(m))) {
    findings.push({
      code: 'WAF_BOT_WALL',
      severity: 'warning',
      title: 'WAF / Bot Challenge Detected (blocked_by_waf)',
      explanation: `Origin responded with HTTP ${statusCode} and an anti-bot verification challenge rather than full page HTML. False scores are withheld.`,
      fixHint: 'Status: blocked_by_waf. Re-run with Playwright headless rendering, allowlist your self-hosted IP, or target a public staging endpoint.',
    });
  }

  if (MINIMAL_PORTAL_HOSTS.has(host)) {
    findings.push({
      code: 'MINIMAL_SEARCH_PORTAL',
      severity: 'info',
      title: 'Minimal Search Portal Architecture',
      explanation: 'This domain intentionally minimizes headings and body copy to maximize search latency.',
      fixHint: 'Classified as minimal_search_portal. Interpret low word count and sparse H1 tags as intentional design rather than an SEO defect.',
    });
  }

  const hasSpaRoot = /<div[^>]+id=["'](?:root|app|__next|__nuxt)["'][^>]*>\s*<\/div>/i.test(lowerBody);
  const stripped = lowerBody
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .trim();
  const wordCount = stripped ? stripped.split(/\s+/).length : 0;

  if (hasSpaRoot && wordCount < 40 && statusCode === 200) {
    findings.push({
      code: 'UNRENDERED_JS_SPA',
      severity: 'warning',
      title: 'Client-Rendered JavaScript SPA Shell',
      explanation: 'Initial HTML contains an empty application mount root with minimal server-rendered copy.',
      fixHint: 'Escalate to Playwright headless browser rendering or enable SSR/SSG pre-rendering for search crawlers.',
    });
  }

  if (statusCode === 200 && /(page not found|404 not found|does not exist|nothing was found)/i.test(lowerBody) && wordCount < 250) {
    findings.push({
      code: 'SOFT_404',
      severity: 'warning',
      title: 'Potential Soft-404 Response',
      explanation: 'Endpoint returned HTTP 200 OK even though visible text signals missing content.',
      fixHint: 'Return an explicit HTTP 404 or 410 status code so crawlers drop dead routes.',
    });
  }

  const drm = detectDrmContent(lowerBody);
  if (drm.isDrm) {
    findings.push({
      code: 'DRM_PROTECTED',
      severity: 'critical',
      title: 'DRM-Encrypted Stream Refused',
      explanation: drm.message,
      fixHint: 'Provide an unencrypted, publicly accessible media URL.',
    });
  }

  const hasWaf = findings.some((f) => f.code === 'WAF_BOT_WALL');
  const hasSpa = findings.some((f) => f.code === 'UNRENDERED_JS_SPA');
  const hasPortal = findings.some((f) => f.code === 'MINIMAL_SEARCH_PORTAL');

  let confidence = 'High';
  if (hasWaf || findings.some((f) => f.code === 'DRM_PROTECTED')) {
    confidence = 'Low (Restricted)';
  } else if (findings.length > 0) {
    confidence = 'Medium (Context-Adjusted)';
  }

  const auditStatus = hasWaf ? 'blocked_by_waf' : hasSpa ? 'spa_unrendered' : hasPortal ? 'ok_context_adjusted' : 'ok';
  const siteArchetype = hasWaf ? 'waf_challenge' : hasSpa ? 'unrendered_js_spa' : hasPortal ? 'minimal_search_portal' : 'standard_web';
  const withholdScore = hasWaf || hasSpa;
  const playwrightRecommended = hasWaf || hasSpa;

  return { confidence, auditStatus, siteArchetype, withholdScore, playwrightRecommended, findings };
}

export function hexToRgb(hex: string): [number, number, number] {
  let clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) clean = clean.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new ToolEngineError(`Invalid hex color "${hex}".`, 'INVALID_COLOR', 'Provide a 6-digit hex color like #2563EB.');
  }
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function relativeLuminance([r, g, b]: [number, number, number]): number {
  const chan = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}

export function computeContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(hexToRgb(fgHex));
  const l2 = relativeLuminance(hexToRgb(bgHex));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function autoFixContrast(fgHex: string, bgHex: string, target: number): { fixedHex: string; fixedRatio: number } {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  const current = computeContrastRatio(fgHex, bgHex);
  if (current >= target) {
    return { fixedHex: `#${fg.map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase()}`, fixedRatio: current };
  }
  const bgLum = relativeLuminance(bg);
  const dir = bgLum < 0.5 ? 1 : -1;
  for (let step = 1; step <= 255; step++) {
    const cand: [number, number, number] = [
      Math.max(0, Math.min(255, fg[0] + dir * step)),
      Math.max(0, Math.min(255, fg[1] + dir * step)),
      Math.max(0, Math.min(255, fg[2] + dir * step)),
    ];
    const hex = `#${cand.map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
    const ratio = computeContrastRatio(hex, bgHex);
    if (ratio >= target) return { fixedHex: hex, fixedRatio: ratio };
  }
  const fallback = bgLum < 0.5 ? '#FFFFFF' : '#0F172A';
  return { fixedHex: fallback, fixedRatio: computeContrastRatio(fallback, bgHex) };
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildLandingHtml(params: Record<string, unknown>): string {
  const brand = escapeHtml(String(params.brand_name || 'Acme Studio').trim().slice(0, 80));
  const headline = escapeHtml(String(params.headline || 'Precision tools crafted for high-velocity teams.').trim().slice(0, 220));
  const cta = escapeHtml(String(params.cta_text || 'Start Free Workspace').trim().slice(0, 40));
  const blueprint = String(params.blueprint || 'saas');
  const dir = String(params.direction || 'ltr').toLowerCase() === 'rtl' ? 'rtl' : 'ltr';
  const accent = String(params.accent || '#2563EB');
  hexToRgb(accent);
  const surface = String(params.theme_surface || 'midnight');

  const bg = surface === 'midnight' ? '#060C1A' : '#F8FAFC';
  const card = surface === 'midnight' ? '#0B1326' : '#FFFFFF';
  const ink = surface === 'midnight' ? '#F8FAFC' : '#0F172A';
  const muted = surface === 'midnight' ? '#94A3B8' : '#475569';
  const border = surface === 'midnight' ? 'rgba(148,163,184,0.18)' : 'rgba(15,23,42,0.10)';

  const pillarsMap: Record<string, Array<[string, string]>> = {
    saas: [
      ['01. Live Telemetry', 'Stream real server progress with zero synthetic timers.'],
      ['02. Hardened Guardrails', 'Public-URL verification, zero tracking, and sandboxed output.'],
      ['03. Companion Handoff', 'Pipe generated outputs directly into downstream workspaces.'],
    ],
    agency: [
      ['01. Product Positioning', 'Research-grounded messaging and clear conversion hierarchy.'],
      ['02. Accessible Systems', 'WCAG-verified typography, contrast tokens, and spatial rhythm.'],
      ['03. Resilient Delivery', 'Self-contained builds engineered for speed and clarity.'],
    ],
    portfolio: [
      ['01. Curated Index', 'Outcome-focused case studies presented without visual noise.'],
      ['02. Interactive Craft', 'High-precision interfaces built with composable design tokens.'],
      ['03. Direct Contact', 'Clear inquiry workflow with zero friction.'],
    ],
  };

  const pillars = (pillarsMap[blueprint] || pillarsMap.saas)
    .map(([t, d]) => `<article class="card"><h3>${escapeHtml(t)}</h3><p>${escapeHtml(d)}</p></article>`)
    .join('');

  return `<!doctype html>
<html lang="${dir === 'rtl' ? 'ar' : 'en'}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${brand}</title>
  <style>
    :root { --bg:${bg}; --card:${card}; --ink:${ink}; --muted:${muted}; --accent:${accent}; --border:${border}; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: 'Plus Jakarta Sans', system-ui, sans-serif; background: var(--bg); color: var(--ink); line-height: 1.6; }
    .wrap { max-width: 1040px; margin: 0 auto; padding: 0 24px; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 20px 0; border-bottom: 1px solid var(--border); }
    .brand { font-weight: 700; font-size: 1.1rem; letter-spacing: -0.02em; white-space: nowrap; }
    nav { display: flex; gap: 22px; font-size: 0.88rem; color: var(--muted); }
    .btn { background: var(--accent); color: #fff; text-decoration: none; padding: 10px 18px; border-radius: 10px; font-weight: 600; font-size: 0.86rem; display: inline-block; white-space: nowrap; }
    @media (max-width: 560px) { nav { display: none; } }
    .hero { padding: 72px 0 56px; max-width: 680px; }
    h1 { font-size: clamp(2rem, 4.2vw, 3.25rem); line-height: 1.1; letter-spacing: -0.03em; margin: 0 0 18px; }
    .lead { color: var(--muted); font-size: 1.04rem; margin: 0 0 28px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 18px; padding: 32px 0 64px; border-top: 1px solid var(--border); }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 22px; }
    .card h3 { margin: 0 0 8px; font-size: 0.98rem; }
    .card p { margin: 0; color: var(--muted); font-size: 0.9rem; }
    footer { border-top: 1px solid var(--border); padding: 24px 0; font-size: 0.8rem; color: var(--muted); display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="brand">${brand}</div>
      <nav><span>Overview</span><span>Capabilities</span><span>Contact</span></nav>
      <a class="btn" href="#start">${cta}</a>
    </header>
    <main>
      <section class="hero" id="start">
        <h1>${headline}</h1>
        <p class="lead">Self-contained HTML5 blueprint (${escapeHtml(blueprint)} layout, ${dir.toUpperCase()} geometry) engineered for fast static delivery.</p>
        <a class="btn" href="#pillars">${cta}</a>
      </section>
      <section class="grid" id="pillars">${pillars}</section>
    </main>
    <footer><span>&copy; ${brand}</span><span>Generated by Solviqua</span></footer>
  </div>
</body>
</html>`;
}

export function optimizeSvgContent(rawSvg: string, preset: string): { cleaned: string; removedComments: number } {
  const comments = rawSvg.match(/<!--[\s\S]*?-->/g) || [];
  let cleaned = rawSvg
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<metadata[^>]*>[\s\S]*?<\/metadata>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
  if (preset === 'compact') {
    cleaned = cleaned.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim();
  }
  return { cleaned, removedComments: comments.length };
}

const ASSIST_INTENTS: Record<string, string[]> = {
  ai_visual_studio: ['logo', 'monogram', 'wallpaper', 'avatar', 'identicon', 'duotone', 'halftone', 'isometric', 'mockup', 'og image', 'qr poster', 'mesh gradient', 'pixel art', 'cutout', 'ai image', 'شعار', 'لوگو', 'logotipo'],
  ai_video_motion: ['ken burns', 'kinetic', 'storyboard', 'shorts', 'reels', 'vertical video', 'lower third', 'countdown', 'teleprompter', 'audiogram', 'subtitles', 'ffmpeg', 'thumbnail', 'credits', 'فيديو', 'ویڈیو', 'animación'],
  voice_audio_mastering: ['audio', 'podcast', 'tts', 'speech', 'denoise', 'lufs', 'loudness', 'binaural', 'white noise', 'pink noise', 'metronome', 'eq', 'de-esser', 'waveform', 'rss xml', 'wav', 'صوت', 'آڈیو', 'sonido'],
  video_stream_downloader: ['video', 'download', 'reel', 'reels', 'shorts', 'youtube', 'mp4', 'hls', 'dash', 'm3u8', 'mpd', 'subtitle', 'vtt', 'srt', 'transcript', 'remux', 'ffmpeg', 'descargar', 'télécharger', 'تحميل'],
  web_intelligence: ['markdown', 'table csv', 'csv', 'html table', 'flipbook', 'rss', 'atom', 'opengraph', 'json-ld', 'sitemap', 'robots.txt', 'tech stack', 'heading', 'link graph', 'readability', 'token', 'scrape', 'extract'],
  website_builder: ['website', 'landing', 'site', 'html', 'rtl', 'ltr', 'portfolio', 'link in bio', 'waitlist', 'changelog', 'pricing', 'docs portal', 'readme', 'status page', 'faq', 'ویب سائٹ', 'banao', 'sitio web', 'site web', 'موقع'],
  wordpress_cms: ['wordpress', 'wp', 'plugin', 'theme.json', 'gutenberg', 'block.json', 'htaccess', 'cpt', 'nonce', 'woocommerce', 'wp-cli', 'child theme', 'multisite'],
  fullstack_pwa: ['fastapi', 'express', 'pwa', 'manifest', 'service worker', 'openapi', 'docker', 'compose', 'nginx', 'caddy', 'drizzle', 'prisma', 'dockerfile', 'systemd', 'playwright', 'sse', 'rate limit'],
  technical_seo_auditors: ['seo', 'audit', 'url', 'broken link', 'sitemap', 'robots', 'headers', 'waf', 'ssrf', 'redirect', 'tls', 'ssl', 'hreflang', 'canonical', 'noindex', 'soft 404', 'spf', 'dmarc', 'lcp', 'csp', 'security headers', 'crawl budget', 'auditoría', 'فحص الموقع', 'audit seo'],
  seo_research_growth: ['json-ld', 'rich snippet', 'flesch', 'ngram', 'serp', 'utm', 'faqpage', 'keyword cluster', 'cannibalization', 'howto', 'ice score', 'content brief', 'search intent', 'slug', 'headline score'],
  deep_research: ['research', 'arxiv', 'doi', 'crossref', 'wikipedia', 'openalex', 'bibtex', 'pico', 'prisma', 'cohen', 'bayes', 'confidence interval', 'z-score', 'imrad', 'bibliography', 'academic', 'تحقیق', 'investigación', 'recherche'],
  study_memory_lab: ['study', 'flashcards', 'flip card', 'anki', 'mind map', 'spaced repetition', 'sm-2', 'cornell', 'feynman', 'gpa', 'pomodoro', 'cloze', 'mnemonic', 'quiz', 'etymology', 'پڑھائی', 'estudio', 'étude', 'دراسة'],
  content_social_growth: ['repurpose', 'carousel', 'linkedin', 'x thread', 'youtube chapters', 'srt', 'vtt', 'hook', 'viral', 'content calendar', 'newsletter', 'bio', 'social media', 'quote card', 'hashtag'],
  workflow_automation: ['n8n', 'webhook', 'github actions', 'ci/cd', 'hmac', 'backoff', 'retry', 'state machine', 'idempotency', 'automation', 'cron job', 'slack block', 'runbook', 'etl'],
  freelance_agency_ops: ['invoice', 'receipt', 'proposal', 'sow', 'freelance', 'hourly rate', 'retainer', 'sla', 'gantt', 'agency', 'milestone', 'contract', 'nda', 'factura', 'فاتورة'],
  smart_documents_ocr: ['pdf', 'ocr', 'scan', 'redact', 'pii', 'bates', 'document', 'markdown to pdf', 'executive report', 'contract redline', 'watermark', 'documento', 'مستند', 'پی ڈی ایف'],
  image_design_studio: ['image', 'photo', 'compress', 'exif', 'gps', 'svg', 'png', 'webp', 'favicon', 'og banner', 'color harmony', 'cvd', 'colorblind', 'duotone', 'تصویر', 'karna', 'imagen', 'comprimir', 'صورة'],
  uiux_accessibility: ['wcag', 'contrast', 'color', 'accessibility', 'a11y', 'tokens', 'palette', 'clamp', 'fluid type', 'tonal ramp', 'rtl css', 'svg minify', 'aria', 'رنگ', 'contraste', 'تباين', 'accessibilité'],
  frontend_dev_lab: ['typescript', 'zod', 'json to ts', 'minify', 'css', 'html', 'base64', 'data uri', 'regex', 'tailwind', 'grid', 'flexbox', 'keyframes', 'shadow', 'localstorage'],
  backend_api_db: ['curl', 'fetch', 'httpx', 'pydantic', 'sql', 'ddl', 'postgres', 'yaml', 'xml', 'api diff', 'graphql', 'webhook', 'orm', 'index', 'migration', 'http status'],
  cybersecurity_network: ['password', 'jwt', 'hash', 'sha256', 'checksum', 'dns', 'redos', 'sri', 'ssrf', 'totp', 'cvss', 'ssh', 'ed25519', 'security', 'csp', 'seguridad', 'sécurité', 'أمان', 'پاس ورڈ'],
  devops_cloud: ['cron', 'crontab', 'cidr', 'subnet', 'ipv4', 'env', 'secret leak', 'nginx', 'systemd', 'dockerfile', 'docker compose', 'caddy', 'kubernetes', 'k8s', 'chmod', 'ufw', 'firewall', 'backup', 'sre'],
  data_analytics: ['csv', 'pivot', 'diff', 'ab test', 'z-test', 'regression', 'ols', 'cohort', 'heatmap', 'histogram', 'sparkline', 'outlier', 'z-score', 'sql query', 'json flatten', 'analytics'],
  finance_business_math: ['margin', 'profit', 'roi', 'saas', 'mrr', 'ltv', 'cac', 'loan', 'emi', 'compound', 'roas', 'rule of 40', 'npv', 'irr', 'eoq', 'cap table', 'dilution', 'burn rate', 'runway', 'finanzas', 'تمويل'],
  gaming_esports: ['fps', 'cm/360', 'edpi', 'valorant', 'cs2', 'apex', 'crosshair', 'fov', 'bracket', 'tournament', 'twitch', 'obs', 'bitrate', 'elo', 'tickrate', 'ttk', 'dps', 'minecraft', 'nether', 'dice', 'dnd'],
  creator_entertainment: ['panorama', 'film look', 'lut', 'portra', 'podcast cover', 'video bitrate', 'bpm', 'delay', 'chords', 'transpose', 'lighting', 'sd card', 'exposure', 'ev100', 'safe zone', 'timelapse', 'capo', 'dpi'],
  fitness_performance: ['tdee', 'bmr', 'macros', 'calories', 'riegel', '5k', 'marathon', '1rm', 'karvonen', 'heart rate', 'zone 2', 'dots', 'barbell', 'plates', 'pace', 'hydration', 'vo2max', 'ftp', 'cycling', 'protein', 'sleep'],
  culinary_recipes: ['recipe', 'themealdb', 'cook', 'meal', 'fridge', 'grocery', 'sourdough', 'hydration', 'coffee', 'espresso', 'v60', 'baking', 'oven', 'roast', 'pizza dough', 'brine', 'rice', 'nutrition label', 'کھانا', 'receta', 'وصفة'],
  everyday_productivity: ['qr code', 'wifi qr', 'vcard', 'zip', 'zip bomb', 'timezone', 'meeting', 'business days', 'unit converter', 'dedupe', 'unix', 'epoch', 'pomodoro', 'roman', 'kanban', 'eisenhower', 'bill split', 'tip', 'ascii table'],
  writing_language_craft: ['readability', 'passive voice', 'headline', 'markdown toc', 'rtl brief', 'filler words', 'cliche', 'sentence rhythm', 'camelCase', 'slug', 'ttr', 'reading time', 'bluf email', 'proofread', 'cta', 'press release', 'plain english'],
};

const ERROR_DIAGNOSES: Record<string, { title: string; explanation: string; steps: string[]; companion_tool_id: string }> = {
  SSRF_BLOCKED: {
    title: 'Private or Local Network Target Blocked',
    explanation: 'Solviqua blocks loopback (127.0.0.1), RFC1918 private LAN, and cloud metadata IPs to keep self-hosted deployments secure.',
    steps: [
      'Provide a publicly routable https:// domain such as https://example.com.',
      'To audit a staging build, use a public hostname with valid TLS rather than localhost.',
    ],
    companion_tool_id: 'ssrf_url_guard_tester',
  },
  SSRF_DNS_BLOCKED: {
    title: 'Domain Resolved to Restricted Internal IP',
    explanation: 'DNS resolution for this hostname returned a loopback, link-local, or private network address.',
    steps: [
      'Verify public A/AAAA records point to an external internet IP.',
      'Inspect DNS records using the DNS SPF & DMARC Auditor.',
    ],
    companion_tool_id: 'dns_spf_dmarc_auditor',
  },
  WAF_BOT_WALL: {
    title: 'Target Firewall Returned a Bot Challenge (blocked_by_waf)',
    explanation: 'The destination site returned HTTP 403/429/503 or a Cloudflare/WAF interstitial instead of application HTML. False scores are withheld.',
    steps: [
      'Confirm the URL renders without a CAPTCHA in a standard browser.',
      'Re-run with Playwright headless rendering or allowlist your self-hosted IP.',
    ],
    companion_tool_id: 'http_security_headers_grader',
  },
  DRM_PROTECTED: {
    title: 'DRM-Encrypted Stream Refused',
    explanation: 'Widevine, PlayReady, FairPlay, and SAMPLE-AES protected manifests are strictly refused by Solviqua.',
    steps: ['Use only public, unencrypted MP4, WebM, or open HLS URLs.'],
    companion_tool_id: 'hls_variant_bitrate_table',
  },
  CORRUPT_IMAGE: {
    title: 'Invalid or Corrupt Image File Signature',
    explanation: 'Magic-byte inspection did not match PNG, JPEG, GIF, WebP, or SVG — the file may be truncated or renamed text.',
    steps: ['Confirm the file opens cleanly locally and re-export as PNG, JPEG, WebP, or SVG.'],
    companion_tool_id: 'image_privacy_optimizer',
  },
  CORRUPT_PDF: {
    title: 'Invalid PDF Header Signature',
    explanation: 'The file does not begin with a valid %PDF- signature.',
    steps: ['Confirm it is a real PDF document rather than an HTML error page or renamed text file.'],
    companion_tool_id: 'pdf_permission_inspector',
  },
  PDF_PASSWORD_LOCKED: {
    title: 'Password-Encrypted PDF Detected',
    explanation: 'This PDF contains an /Encrypt dictionary and cannot be compressed or OCR-processed while locked.',
    steps: ['Inspect encryption flags with PDF Permission Inspector and upload an unlocked copy.'],
    companion_tool_id: 'pdf_permission_inspector',
  },
  CORRUPT_ZIP: {
    title: 'Invalid ZIP Archive Header',
    explanation: 'The uploaded archive is missing the standard PK ZIP header signature or is truncated.',
    steps: ['Re-package your files into a valid .zip archive and try again.'],
    companion_tool_id: 'zip_security_auditor',
  },
  CORRUPT_MEDIA: {
    title: 'Unrecognized Audio or Video Container',
    explanation: 'Magic-byte inspection did not detect MP4, MKV, WebM, WAV, MP3, OGG, or FLAC.',
    steps: ['Convert to standard MP4 or 16-bit PCM WAV before uploading.'],
    companion_tool_id: 'audio_spectrum_inspector',
  },
  EMPTY_FILE: {
    title: 'Empty (0-Byte) File Uploaded',
    explanation: 'The selected file contains zero bytes.',
    steps: ['Select a non-empty file or load a built-in sample preset.'],
    companion_tool_id: '',
  },
  JOB_TIMEOUT: {
    title: 'Execution Timed Out Safely',
    explanation: 'The job hit its wall-clock safety limit, terminated cleanly, and purged partial workspace files.',
    steps: ['Reduce input size, choose a faster preset, or retry once the target origin responds normally.'],
    companion_tool_id: '',
  },
  JOB_CANCELLED: {
    title: 'Job Cancelled Cleanly',
    explanation: 'Cooperative cancellation stopped execution and cleaned up partial files.',
    steps: ['Adjust settings and click Run anytime to start a fresh run.'],
    companion_tool_id: '',
  },
  VALIDATION_REQUIRED: {
    title: 'Required Field Missing',
    explanation: 'One or more required workspace inputs were blank.',
    steps: ['Enter a value in the required field or tap a 1-click sample chip above the workspace.'],
    companion_tool_id: '',
  },
  REDOS_DETECTED: {
    title: 'Catastrophic Regex Backtracking (ReDoS)',
    explanation: 'Nested quantifiers caused exponential backtracking and were terminated safely by the timeout sandbox.',
    steps: ['Rewrite nested quantifiers such as (a+)+ into linear character classes and test in ReDoS Regex Safety Scanner.'],
    companion_tool_id: 'redos_regex_safety_scanner',
  },
  INVALID_JSON: {
    title: 'Malformed JSON Syntax',
    explanation: 'The JSON parser encountered unexpected tokens, trailing commas, or unquoted keys.',
    steps: ['Check the exact line/column caret (^) pointer and repair syntax before retrying.'],
    companion_tool_id: 'json_to_typescript_zod',
  },
  INVALID_XML: {
    title: 'Malformed or Unsafe XML Document',
    explanation: 'XML parsing failed due to unclosed tags or blocked DTD/XXE declarations.',
    steps: ['Remove <!DOCTYPE> declarations and ensure all XML tags are properly closed.'],
    companion_tool_id: 'yaml_xml_json_converter',
  },
  FFMPEG_MISSING: {
    title: 'FFmpeg Binary Not Found',
    explanation: 'Local FFmpeg rendering requires system FFmpeg or bundled imageio-ffmpeg.',
    steps: ['Install imageio-ffmpeg or system FFmpeg and restart Solviqua.'],
    companion_tool_id: 'audio_spectrum_inspector',
  },
};

const ASSIST_REPLIES: Record<LangCode, string> = {
  en: 'Here are the best matching Solviqua tools, diagnostics, and recommended companion workflow.',
  ar: 'إليك أفضل أدوات وفئات سولفيكوا المطابقة مع التشخيص والخطوات التالية المقترحة.',
  ur: 'یہ آپ کی ضرورت کے مطابق بہترین سولفيکوا ٹولز، حل اور اگلے مراحل ہیں۔',
  es: 'Aquí tienes las herramientas de Solviqua más relevantes, el diagnóstico y el flujo recomendado.',
  fr: 'Voici les outils Solviqua les plus pertinents, le diagnostic ainsi que le flux conseillé.',
};

export function detectAssistLanguage(message: string, explicit?: string): LangCode {
  if (explicit && ['en', 'ar', 'ur', 'es', 'fr'].includes(explicit)) return explicit as LangCode;
  if (/[\u0600-\u06FF]/.test(message)) {
    return /[ےٹڈڑہپچگ]/.test(message) ? 'ur' : 'ar';
  }
  const lower = message.toLowerCase();
  if (/\b(karna|banao|chahiye|mera|kaise|hai|madad|theek)\b/.test(lower)) return 'ur';
  if (/\b(cómo|quiero|herramienta|sitio web|comprimir|auditoría|arreglar)\b/.test(lower)) return 'es';
  if (/\b(comment|outil|compresser|télécharger|site web|corriger)\b/.test(lower)) return 'fr';
  return 'en';
}

export function runAssistQuery(message: string, explicitLang?: string, errorCode?: string) {
  const language = detectAssistLanguage(message, explicitLang);
  const lower = message.toLowerCase();

  let matchedCode = '';
  let diagnosis: { title: string; explanation: string; steps: string[]; companion_tool_id: string } | null = null;
  if (errorCode && ERROR_DIAGNOSES[errorCode.toUpperCase()]) {
    matchedCode = errorCode.toUpperCase();
    diagnosis = ERROR_DIAGNOSES[matchedCode];
  } else {
    for (const code of Object.keys(ERROR_DIAGNOSES)) {
      if (lower.includes(code.toLowerCase())) {
        matchedCode = code;
        diagnosis = ERROR_DIAGNOSES[code];
        break;
      }
    }
    if (!diagnosis) {
      if (lower.includes('127.0.0.1') || lower.includes('ssrf') || lower.includes('localhost') || lower.includes('169.254')) {
        matchedCode = 'SSRF_BLOCKED';
      } else if (lower.includes('403') || lower.includes('cloudflare') || lower.includes('waf') || lower.includes('blocked_by_waf')) {
        matchedCode = 'WAF_BOT_WALL';
      } else if (lower.includes('drm') || lower.includes('widevine')) {
        matchedCode = 'DRM_PROTECTED';
      } else if (lower.includes('password') && lower.includes('pdf')) {
        matchedCode = 'PDF_PASSWORD_LOCKED';
      } else if (lower.includes('corrupt') && lower.includes('pdf')) {
        matchedCode = 'CORRUPT_PDF';
      } else if (lower.includes('corrupt') && (lower.includes('image') || lower.includes('png'))) {
        matchedCode = 'CORRUPT_IMAGE';
      } else if (lower.includes('redos') || lower.includes('backtrack')) {
        matchedCode = 'REDOS_DETECTED';
      } else if (lower.includes('timeout') || lower.includes('timed out')) {
        matchedCode = 'JOB_TIMEOUT';
      }
      if (matchedCode) diagnosis = ERROR_DIAGNOSES[matchedCode];
    }
  }

  const catScored = CATEGORIES.map((cat) => {
    let score = 0;
    for (const kw of ASSIST_INTENTS[cat.slug] || []) {
      if (lower.includes(kw)) score += 4;
    }
    if (lower.includes(cat.name.toLowerCase())) score += 5;
    for (const token of lower.split(/\s+/).filter((t) => t.length >= 3)) {
      if (cat.description.toLowerCase().includes(token) || cat.tagline.toLowerCase().includes(token)) score += 1;
    }
    return { cat, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.cat);

  const toolScored = ALL_TOOLS.map((tool) => {
    let score = 0;
    if (diagnosis?.companion_tool_id === tool.id) score += 20;
    const hay = `${tool.name} ${tool.shortPitch} ${tool.keywords.join(' ')}`.toLowerCase();
    for (const token of lower.split(/\s+/).filter((t) => t.length >= 2)) {
      if (hay.includes(token)) score += 2;
    }
    if (catScored.some((c) => c.slug === tool.category)) score += 3;
    return { tool, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((x) => x.tool);

  const workflow: Array<{ step: string; tool_id: string; title: string; action: string }> = [];
  if (toolScored.length > 0) {
    const primary = toolScored[0];
    workflow.push({ step: '1', tool_id: primary.id, title: primary.name, action: primary.shortPitch });
    let idx = 2;
    for (const cid of primary.companionIds.slice(0, 2)) {
      const comp = ALL_TOOLS.find((t) => t.id === cid);
      if (comp) {
        workflow.push({ step: String(idx++), tool_id: comp.id, title: comp.name, action: comp.shortPitch });
      }
    }
  }

  return {
    language,
    direction: language === 'ar' || language === 'ur' ? 'rtl' : 'ltr',
    reply: ASSIST_REPLIES[language],
    error_code: matchedCode || null,
    diagnosis,
    recommended_tools: toolScored,
    recommended_categories: catScored,
    workflow,
  };
}
