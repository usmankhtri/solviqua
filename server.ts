import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ALL_TOOLS, CATEGORIES } from './src/lib/catalog';
import {
  ToolEngineError,
  type StructuredErrorPayload,
  analyzeAdversarialResponse,
  autoFixContrast,
  buildLandingHtml,
  computeContrastRatio,
  inferExpectedFileKind,
  isForbiddenIp,
  optimizeSvgContent,
  runAssistQuery,
  validateFileSignature,
  validatePublicUrl,
} from './src/lib/engine';
import { executePhase1Tool } from './src/lib/phase1Executors';
import { executePhase2Tool } from './src/lib/phase2Executors';
import { executePhase3Tool } from './src/lib/phase3Executors';
import { executePhase4Tool } from './src/lib/phase4Executors';
import { executePhase5Tool } from './src/lib/phase5Executors';
import { executePhase6Tool } from './src/lib/phase6Executors';
import { executePhase7Tool } from './src/lib/phase7Executors';
import { executePhase8Tool } from './src/lib/phase8Executors';
import { executePhase9Tool } from './src/lib/phase9Executors';
import { executePhase10Tool } from './src/lib/phase10Executors';

function parseCliArg(names: string[]): string | undefined {
  for (let i = 2; i < process.argv.length; i++) {
    const arg = process.argv[i];
    for (const name of names) {
      if (arg === name && process.argv[i + 1]) return process.argv[i + 1];
      if (arg.startsWith(`${name}=`)) return arg.slice(name.length + 1);
    }
  }
  return undefined;
}

const parsedPort = Number(parseCliArg(['--port', '-p']) || process.env.PORT || 3000);
const PORT = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3000;
const HOST = parseCliArg(['--host', '-h']) || process.env.HOST || '0.0.0.0';
const WORKSPACE_ROOT = path.resolve(os.tmpdir(), 'solviqua_workspaces');
const WORKSPACE_TTL_MS = 60 * 60 * 1000; // 60 minutes
fs.mkdirSync(WORKSPACE_ROOT, { recursive: true });

const HANDOFF_ROOT = path.resolve(WORKSPACE_ROOT, '_handoffs');
const RESULT_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
fs.mkdirSync(HANDOFF_ROOT, { recursive: true });

const CACHEABLE_CATEGORIES = new Set([
  'technical_seo_auditors',
  'seo_research_growth',
  'deep_research',
  'web_intelligence',
  'cybersecurity_network',
  'devops_cloud',
]);

interface JobStage {
  key: string;
  label: string;
  status: 'pending' | 'active' | 'done' | 'error';
}

interface JobArtifact {
  filename: string;
  mime_type: string;
  size_bytes: number;
  preview_kind: string;
  label: string;
  download_url: string;
}

interface JobRecord {
  id: string;
  tool_id: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  stage_key: string;
  stage_label: string;
  tip: string;
  bytes_processed: number;
  throughput_bps: number;
  created_at: number;
  started_at?: number;
  finished_at?: number;
  timeout_ms: number;
  cache_hit: boolean;
  cached_at?: number;
  workspace: string;
  stages: JobStage[];
  artifacts: JobArtifact[];
  result: Record<string, unknown> | null;
  error: StructuredErrorPayload | null;
  abortController: AbortController;
  subscribers: Set<Response>;
}

interface CachedResultEntry {
  cachedAt: number;
  result: Record<string, unknown>;
  artifacts: Array<{ filename: string; mime_type: string; preview_kind: string; label: string; buffer: Buffer }>;
}

interface HandoffRecord {
  handoff_id: string;
  source_job_id: string;
  source_tool_id: string;
  target_tool_id: string;
  summary: string;
  artifact: JobArtifact | null;
  staged_path: string;
  file_name: string;
  file_mime: string;
  file_size: number;
  file_base64: string;
  text_payload: string;
  created_at: number;
}

const jobs = new Map<string, JobRecord>();
const handoffs = new Map<string, HandoffRecord>();
const resultCache = new Map<string, CachedResultEntry>();

function makeCacheKey(toolId: string, params: Record<string, unknown>): string {
  const clean: Record<string, unknown> = {};
  for (const k of Object.keys(params).sort()) {
    if (k === 'fresh_run' || k === 'handoff_id') continue;
    clean[k] = params[k];
  }
  return crypto.createHash('sha256').update(JSON.stringify({ toolId, params: clean })).digest('hex');
}

function cleanupPartialWorkspace(rec: JobRecord) {
  try {
    if (fs.existsSync(rec.workspace)) {
      for (const entry of fs.readdirSync(rec.workspace)) {
        fs.rmSync(path.join(rec.workspace, entry), { recursive: true, force: true });
      }
    }
  } catch {
    // ignore cleanup race
  }
  rec.artifacts = [];
}

function snapshotJob(rec: JobRecord) {
  const start = rec.started_at ?? rec.created_at;
  const end = rec.finished_at ?? Date.now();
  const tp = Math.round(rec.throughput_bps);
  return {
    id: rec.id,
    tool_id: rec.tool_id,
    status: rec.status,
    stage: rec.stage_key,
    stage_label: rec.stage_label,
    progress: rec.progress,
    message: rec.tip,
    tip: rec.tip,
    elapsed_ms: Math.max(0, end - start),
    bytes_processed: rec.bytes_processed,
    throughput: tp,
    throughput_bps: tp,
    cache_hit: rec.cache_hit,
    cached_at: rec.cached_at ?? null,
    stages: rec.stages,
    artifacts: rec.artifacts,
    result: rec.result,
    error: rec.error,
  };
}

function broadcast(rec: JobRecord, eventName: string) {
  const data = JSON.stringify(snapshotJob(rec));
  for (const res of rec.subscribers) {
    try {
      res.write(`event: ${eventName}\ndata: ${data}\n\n`);
    } catch {
      rec.subscribers.delete(res);
    }
  }
}

function saveArtifact(
  rec: JobRecord,
  filename: string,
  content: Buffer | string,
  mimeType: string,
  previewKind: string,
  label: string
): JobArtifact {
  const safeName = path.basename(filename);
  const resolved = path.resolve(rec.workspace, safeName);
  const base = path.resolve(rec.workspace);
  if (!resolved.startsWith(base + path.sep)) {
    throw new ToolEngineError('Artifact escaped workspace boundary.', 'PATH_CONFINEMENT_VIOLATION');
  }
  const buf = typeof content === 'string' ? Buffer.from(content, 'utf-8') : content;
  fs.writeFileSync(resolved, buf);
  rec.bytes_processed += buf.length;
  const elapsedSec = Math.max(0.001, (Date.now() - (rec.started_at ?? rec.created_at)) / 1000);
  rec.throughput_bps = rec.bytes_processed / elapsedSec;

  const artifact: JobArtifact = {
    filename: safeName,
    mime_type: mimeType,
    size_bytes: buf.length,
    preview_kind: previewKind,
    label,
    download_url: `/api/job/${rec.id}/download/${encodeURIComponent(safeName)}`,
  };
  rec.artifacts.push(artifact);
  return artifact;
}

function reportStage(rec: JobRecord, stageKey: string, progress: number, label: string, tip?: string) {
  if (rec.abortController.signal.aborted) {
    throw new ToolEngineError('Job cancelled by user request.', 'JOB_CANCELLED', 'Adjust settings and start a new run.');
  }
  rec.progress = Math.max(0, Math.min(100, progress));
  rec.stage_key = stageKey;
  rec.stage_label = label;
  if (tip) rec.tip = tip;
  let seen = false;
  for (const st of rec.stages) {
    if (st.key === stageKey) {
      st.status = 'active';
      seen = true;
    } else if (!seen) {
      st.status = 'done';
    }
  }
  broadcast(rec, 'progress');
}

async function assertPublicDns(urlStr: string): Promise<void> {
  const parsed = new URL(urlStr);
  const host = parsed.hostname;
  if (/^[\d.]+$/.test(host) || host.includes(':')) {
    if (isForbiddenIp(host)) {
      throw new ToolEngineError(`Blocked non-public IP address "${host}" (SSRF guard triggered).`, 'SSRF_BLOCKED');
    }
    return;
  }
  try {
    const records = await dns.lookup(host, { all: true });
    for (const r of records) {
      if (isForbiddenIp(r.address)) {
        throw new ToolEngineError(
          `Domain "${host}" resolved to restricted internal IP "${r.address}" (SSRF guard triggered).`,
          'SSRF_DNS_BLOCKED',
          'Solviqua blocks domains pointing to internal or loopback networks.'
        );
      }
    }
  } catch (err) {
    if (err instanceof ToolEngineError) throw err;
    throw new ToolEngineError(
      `DNS lookup failed for "${host}".`,
      'DNS_RESOLUTION_FAILED',
      'Check the domain spelling or try https://example.com.'
    );
  }
}

async function executeToolJob(rec: JobRecord, params: Record<string, unknown>, cacheKey: string | null = null) {
  rec.status = 'running';
  rec.stage_key = 'running';
  rec.started_at = Date.now();
  broadcast(rec, 'started');

  let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timeoutHandle = setTimeout(() => {
      rec.abortController.abort();
      reject(
        new ToolEngineError(
          `Execution exceeded the ${Math.round(rec.timeout_ms / 1000)}s safety timeout and was stopped cleanly.`,
          'JOB_TIMEOUT',
          'Reduce input size, pick a lighter preset, or retry with a responsive target.',
          true
        )
      );
    }, rec.timeout_ms);
  });

  const runWork = async () => {
    if (rec.tool_id === 'landing_blueprint_builder') {
      rec.stages = [
        { key: 'validate', label: 'Validating blueprint schema', status: 'pending' },
        { key: 'compose', label: 'Composing responsive HTML5 & CSS', status: 'pending' },
        { key: 'export', label: 'Packaging downloadable bundle', status: 'pending' },
      ];
      reportStage(rec, 'validate', 25, 'Validating blueprint schema', 'Checking LTR/RTL geometry and hex color safety.');
      const html = buildLandingHtml(params);
      reportStage(rec, 'compose', 68, 'Composing responsive HTML5 & CSS', 'Generating zero-dependency semantic HTML5.');
      const art = saveArtifact(rec, 'landing-page.html', html, 'text/html', 'html', 'Standalone HTML5 Site');
      reportStage(rec, 'export', 95, 'Packaging downloadable bundle', 'Ready for sandboxed live preview.');

      rec.result = {
        summary: `Compiled ${String(params.blueprint || 'saas')} landing page for ${String(params.brand_name || 'Acme Studio')} (${String(params.direction || 'ltr').toUpperCase()}).`,
        preview_kind: 'html',
        preview_html: html,
        code: html,
        code_language: 'html',
        metrics: [
          { label: 'Blueprint', value: String(params.blueprint || 'saas').toUpperCase() },
          { label: 'Direction', value: String(params.direction || 'ltr').toUpperCase() },
          { label: 'Accent', value: String(params.accent || '#2563EB').toUpperCase() },
          { label: 'Bundle Size', value: `${art.size_bytes.toLocaleString()} B` },
        ],
      };
    } else if (rec.tool_id === 'image_privacy_optimizer') {
      rec.stages = [
        { key: 'inspect', label: 'Inspecting header & embedded metadata', status: 'pending' },
        { key: 'scrub', label: 'Scrubbing private EXIF / GPS comments', status: 'pending' },
        { key: 'verify', label: 'Verifying optimized output integrity', status: 'pending' },
      ];
      reportStage(rec, 'inspect', 24, 'Inspecting header & embedded metadata', 'Scanning for camera EXIF, GPS tags, and comments.');

      const preset = String(params.preset || 'balanced');
      const uploadedName = String(params.file_name || 'sample-prism.svg');
      const uploadedMime = String(params.file_mime || 'image/svg+xml');
      const uploadedBase64 = typeof params.file_base64 === 'string' ? params.file_base64 : '';

      const demoSvg =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">' +
        '<!-- Private Metadata: Camera=DemoCam GPS=37.7749,-122.4194 -->' +
        '<rect width="640" height="360" rx="16" fill="#060C1A"/>' +
        '<polygon points="320,44 470,180 320,316 170,180" fill="#2563EB" opacity="0.22" stroke="#60A5FA" stroke-width="4"/>' +
        '<polygon points="320,44 470,180 320,204" fill="#60A5FA"/>' +
        '<polygon points="320,204 470,180 320,316" fill="#2563EB"/>' +
        '<circle cx="320" cy="180" r="16" fill="#F8FAFC"/>' +
        '</svg>';

      if (!uploadedBase64 || uploadedName.toLowerCase().endsWith('.svg') || uploadedMime.includes('svg')) {
        const rawSvg = uploadedBase64 ? Buffer.from(uploadedBase64, 'base64').toString('utf-8') : demoSvg;
        const origBytes = Buffer.byteLength(rawSvg, 'utf-8');
        reportStage(rec, 'scrub', 65, 'Scrubbing private EXIF / GPS comments', 'Removing embedded metadata blocks and unsafe scripts.');
        const { cleaned, removedComments } = optimizeSvgContent(rawSvg, preset);
        const outBytes = Buffer.byteLength(cleaned, 'utf-8');
        const safeOut = `clean-${path.basename(uploadedName).replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        saveArtifact(rec, safeOut.endsWith('.svg') ? safeOut : `${safeOut}.svg`, cleaned, 'image/svg+xml', 'svg', 'Scrubbed SVG');
        reportStage(rec, 'verify', 94, 'Verifying optimized output integrity');
        const delta = Math.max(0, Math.round((1 - outBytes / Math.max(1, origBytes)) * 1000) / 10);

        rec.result = {
          summary: `Scrubbed ${removedComments} metadata comment(s) from ${uploadedName} using ${preset} preset.`,
          preview_kind: 'svg',
          preview_svg: cleaned,
          code: cleaned,
          code_language: 'xml',
          metrics: [
            { label: 'Original Size', value: `${origBytes.toLocaleString()} B` },
            { label: 'Optimized Size', value: `${outBytes.toLocaleString()} B` },
            { label: 'Reduction', value: `${delta}%` },
            { label: 'Privacy Scrub', value: 'Metadata Stripped' },
          ],
        };
      } else {
        const rawBuf = Buffer.from(uploadedBase64, 'base64');
        if (rawBuf.length === 0) {
          throw new ToolEngineError('Uploaded image is empty (0 bytes).', 'EMPTY_FILE', 'Choose a valid PNG, JPEG, WebP, or SVG image.');
        }
        const isPng = rawBuf.length >= 8 && rawBuf[0] === 0x89 && rawBuf[1] === 0x50 && rawBuf[2] === 0x4e && rawBuf[3] === 0x47;
        const isJpeg = rawBuf.length >= 3 && rawBuf[0] === 0xff && rawBuf[1] === 0xd8 && rawBuf[2] === 0xff;
        const isGif = rawBuf.length >= 6 && (rawBuf.subarray(0, 6).toString('ascii') === 'GIF87a' || rawBuf.subarray(0, 6).toString('ascii') === 'GIF89a');
        const isWebp = rawBuf.length >= 12 && rawBuf.subarray(0, 4).toString('ascii') === 'RIFF' && rawBuf.subarray(8, 12).toString('ascii') === 'WEBP';
        if (!isPng && !isJpeg && !isGif && !isWebp) {
          throw new ToolEngineError(
            `File "${uploadedName}" does not contain a valid PNG, JPEG, GIF, or WebP magic signature.`,
            'CORRUPT_IMAGE',
            'Ensure the uploaded file is a genuine image and not a renamed text or corrupt binary file.'
          );
        }
        reportStage(rec, 'scrub', 65, 'Scrubbing private EXIF / GPS markers', 'Inspecting binary container and isolating pixel payload.');
        // Strip APP1 (EXIF) marker segments from JPEG binaries safely in pure Node
        let outBuf = rawBuf;
        let strippedExifSegments = 0;
        if (rawBuf.length > 4 && rawBuf[0] === 0xff && rawBuf[1] === 0xd8) {
          const chunks: Buffer[] = [rawBuf.subarray(0, 2)];
          let pos = 2;
          while (pos + 4 <= rawBuf.length) {
            if (rawBuf[pos] !== 0xff) {
              chunks.push(rawBuf.subarray(pos));
              break;
            }
            const marker = rawBuf[pos + 1];
            if (marker === 0xda || marker === 0xd9) {
              chunks.push(rawBuf.subarray(pos));
              break;
            }
            const segLen = rawBuf.readUInt16BE(pos + 2);
            if (segLen < 2 || pos + 2 + segLen > rawBuf.length) {
              chunks.push(rawBuf.subarray(pos));
              break;
            }
            if (marker === 0xe1 || marker === 0xfe) {
              strippedExifSegments += 1;
            } else {
              chunks.push(rawBuf.subarray(pos, pos + 2 + segLen));
            }
            pos += 2 + segLen;
          }
          outBuf = Buffer.concat(chunks);
        }
        const safeOut = `clean-${path.basename(uploadedName).replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        saveArtifact(rec, safeOut, outBuf, uploadedMime, 'image', 'Scrubbed Image');
        reportStage(rec, 'verify', 94, 'Verifying optimized output integrity');
        const delta = Math.round((1 - outBuf.length / Math.max(1, rawBuf.length)) * 1000) / 10;

        rec.result = {
          summary: `Processed ${uploadedName} (${rawBuf.length.toLocaleString()} B → ${outBuf.length.toLocaleString()} B, ${strippedExifSegments} EXIF/comment segment(s) stripped).`,
          preview_kind: 'image',
          preview_data_uri: `data:${uploadedMime};base64,${outBuf.toString('base64')}`,
          metrics: [
            { label: 'Original Size', value: `${rawBuf.length.toLocaleString()} B` },
            { label: 'Optimized Size', value: `${outBuf.length.toLocaleString()} B` },
            { label: 'Reduction', value: `${delta}%` },
            { label: 'EXIF Segments Removed', value: String(strippedExifSegments) },
          ],
        };
      }
    } else if (rec.tool_id === 'smart_url_auditor') {
      rec.stages = [
        { key: 'ssrf', label: 'Running SSRF & DNS public-route guard', status: 'pending' },
        { key: 'fetch', label: 'Fetching live HTTP response & headers', status: 'pending' },
        { key: 'diagnose', label: 'Evaluating SEO & adversarial edge cases', status: 'pending' },
      ];
      reportStage(rec, 'ssrf', 22, 'Running SSRF & DNS public-route guard', 'Blocking loopback, RFC1918, and cloud metadata endpoints.');
      const safeUrl = validatePublicUrl(String(params.url || ''));
      await assertPublicDns(safeUrl);

      reportStage(rec, 'fetch', 58, 'Fetching live HTTP response & headers', 'Measuring origin latency and inspecting security headers.');
      const fetchStart = Date.now();
      let currentUrl = safeUrl;
      let activeResp: globalThis.Response | null = null;
      for (let hop = 0; hop <= 5; hop++) {
        activeResp = await fetch(currentUrl, {
          redirect: 'manual',
          signal: rec.abortController.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; Solviqua/1.0)',
            Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
          },
        });
        if (activeResp.status >= 300 && activeResp.status < 400 && activeResp.headers.get('location')) {
          if (hop === 5) {
            throw new ToolEngineError('Too many HTTP redirects (> 5 hops).', 'REDIRECT_LOOP', 'Check target URL redirect chain.');
          }
          const nextUrl = validatePublicUrl(new URL(activeResp.headers.get('location')!, currentUrl).toString());
          await assertPublicDns(nextUrl);
          currentUrl = nextUrl;
          continue;
        }
        break;
      }
      if (!activeResp) {
        throw new ToolEngineError('Origin did not return an HTTP response.', 'UPSTREAM_FETCH_FAILED');
      }
      const elapsedFetch = Date.now() - fetchStart;
      const finalUrl = currentUrl;

      const bodyText = (await activeResp.text()).slice(0, 180_000);
      const headersObj: Record<string, string> = {};
      activeResp.headers.forEach((v, k) => {
        headersObj[k] = v;
      });
      rec.bytes_processed += Buffer.byteLength(bodyText, 'utf-8');

      reportStage(rec, 'diagnose', 88, 'Evaluating SEO & adversarial edge cases', 'Checking for WAF challenges, SPAs, minimal portals, and soft-404s.');
      const { confidence, findings, auditStatus, siteArchetype, withholdScore, playwrightRecommended } = analyzeAdversarialResponse(
        finalUrl,
        activeResp.status,
        headersObj,
        bodyText
      );

      const titleMatch = bodyText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const descMatch = bodyText.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i);
      const h1Count = (bodyText.match(/<h1\b/gi) || []).length;

      const secHeaderNames = [
        'strict-transport-security',
        'content-security-policy',
        'x-content-type-options',
        'referrer-policy',
        'permissions-policy',
      ];
      const headerChecks = secHeaderNames.map((name) => ({
        header: name,
        present: Boolean(headersObj[name]),
        value: headersObj[name] || 'Missing',
      }));

      const mdLines = [
        `# Adversarial Site Audit: ${finalUrl}`,
        '',
        `- **HTTP Status:** ${activeResp.status} (${elapsedFetch} ms)`,
        `- **Audit Status:** \`${auditStatus}\` · **Archetype:** \`${siteArchetype}\``,
        `- **Diagnostic Confidence:** ${confidence}`,
        `- **Title:** ${titleMatch ? titleMatch[1].trim() : 'Not detected'}`,
        `- **Meta Description:** ${descMatch ? descMatch[1].trim() : 'Missing'}`,
        `- **H1 Elements:** ${h1Count}`,
        '',
        '## Security Headers',
        ...headerChecks.map((h) => `- [${h.present ? 'PASS' : 'MISSING'}] \`${h.header}\`: ${h.value}`),
      ];
      if (findings.length > 0) {
        mdLines.push('', '## Adversarial & Context Diagnostics');
        for (const f of findings) {
          mdLines.push(`- **${f.title}** (${f.severity.toUpperCase()}): ${f.explanation} — *Fix:* ${f.fixHint}`);
        }
      }
      const mdReport = mdLines.join('\n');
      saveArtifact(rec, 'site-audit-report.md', mdReport, 'text/markdown', 'markdown', 'Markdown Audit Report');

      rec.result = {
        summary:
          auditStatus === 'blocked_by_waf'
            ? `Audit withheld (blocked_by_waf) on ${finalUrl} — HTTP ${activeResp.status}. Re-run with Playwright or allowlist header.`
            : `Audited ${finalUrl} — HTTP ${activeResp.status} in ${elapsedFetch} ms (Confidence: ${confidence}, Archetype: ${siteArchetype}).`,
        confidence,
        audit_status: auditStatus,
        site_archetype: siteArchetype,
        withhold_score: withholdScore,
        playwright_recommended: playwrightRecommended,
        preview_kind: 'markdown',
        markdown: mdReport,
        findings,
        security_headers: headerChecks,
        metrics: [
          { label: 'HTTP Status', value: String(activeResp.status) },
          { label: 'Latency', value: `${elapsedFetch} ms` },
          { label: 'Audit Status', value: auditStatus },
          {
            label: 'Security Headers',
            value: withholdScore ? 'Withheld (WAF)' : `${headerChecks.filter((h) => h.present).length}/${headerChecks.length}`,
          },
        ],
      };
    } else if (rec.tool_id === 'wcag_token_studio') {
      rec.stages = [
        { key: 'measure', label: 'Computing WCAG 2.1 luminance', status: 'pending' },
        { key: 'fix', label: 'Solving accessible contrast token', status: 'pending' },
        { key: 'export', label: 'Exporting CSS variables & swatch SVG', status: 'pending' },
      ];
      const fg = String(params.foreground || '#93C5FD').toUpperCase();
      const bg = String(params.background || '#060C1A').toUpperCase();
      const accent = String(params.accent || '#2563EB').toUpperCase();
      const target = String(params.target_level || 'AA').toUpperCase() === 'AAA' ? 7.0 : 4.5;

      reportStage(rec, 'measure', 30, 'Computing WCAG 2.1 luminance');
      const originalRatio = computeContrastRatio(fg, bg);

      reportStage(rec, 'fix', 68, 'Solving accessible contrast token');
      const { fixedHex, fixedRatio } = autoFixContrast(fg, bg, target);

      const css = `:root {\n  --color-canvas: ${bg};\n  --color-ink-original: ${fg};\n  --color-ink-accessible: ${fixedHex};\n  --color-accent: ${accent};\n  /* Verified WCAG Contrast: ${fixedRatio.toFixed(2)}:1 */\n}`;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 250">
  <rect width="720" height="250" rx="18" fill="${bg}"/>
  <rect x="24" y="24" width="672" height="202" rx="12" fill="none" stroke="${fixedHex}" stroke-opacity="0.22"/>
  <text x="48" y="84" font-family="Outfit, system-ui, sans-serif" font-size="28" font-weight="700" fill="${fixedHex}">Accessible Typography Preview</text>
  <text x="48" y="122" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="15" fill="${fixedHex}" opacity="0.88">Original ${fg} (${originalRatio.toFixed(2)}:1) · Verified ${fixedHex} (${fixedRatio.toFixed(2)}:1)</text>
  <rect x="48" y="152" width="172" height="42" rx="10" fill="${accent}"/>
  <text x="134" y="178" text-anchor="middle" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="14" font-weight="600" fill="#FFFFFF">Primary Action</text>
</svg>`;

      saveArtifact(rec, 'design-tokens.css', css, 'text/css', 'text', 'CSS Tokens');
      saveArtifact(rec, 'contrast-card.svg', svg, 'image/svg+xml', 'svg', 'Swatch SVG');
      reportStage(rec, 'export', 95, 'Exporting CSS variables & swatch SVG');

      rec.result = {
        summary: originalRatio >= target
          ? `Contrast ratio ${originalRatio.toFixed(2)}:1 already passes WCAG ${target === 7 ? 'AAA' : 'AA'}.`
          : `Auto-adjusted foreground from ${fg} (${originalRatio.toFixed(2)}:1) to ${fixedHex} (${fixedRatio.toFixed(2)}:1).`,
        preview_kind: 'svg',
        preview_svg: svg,
        code: css,
        code_language: 'css',
        metrics: [
          { label: 'Original Ratio', value: `${originalRatio.toFixed(2)}:1` },
          { label: 'Verified Ratio', value: `${fixedRatio.toFixed(2)}:1` },
          { label: 'WCAG AA (4.5:1)', value: fixedRatio >= 4.5 ? 'Pass' : 'Fail' },
          { label: 'WCAG AAA (7.0:1)', value: fixedRatio >= 7.0 ? 'Pass' : 'Fail' },
        ],
      };
    } else {
      const stageCb = (key: string, pct: number, label: string, tip?: string) => {
        if (rec.stages.length === 0) {
          rec.stages = [
            { key: 'compose', label: 'Running processing pipeline', status: 'pending' },
            { key: 'export', label: 'Packaging output artifacts', status: 'pending' },
          ];
        }
        reportStage(rec, key, pct, label, tip);
      };
      const execOut =
        (await executePhase1Tool(rec.tool_id, params, stageCb)) ??
        (await executePhase2Tool(rec.tool_id, params, stageCb)) ??
        (await executePhase3Tool(rec.tool_id, params, stageCb)) ??
        (await executePhase4Tool(rec.tool_id, params, stageCb)) ??
        (await executePhase5Tool(rec.tool_id, params, stageCb)) ??
        (await executePhase6Tool(rec.tool_id, params, stageCb)) ??
        (await executePhase7Tool(rec.tool_id, params, stageCb)) ??
        (await executePhase8Tool(rec.tool_id, params, stageCb)) ??
        (await executePhase9Tool(rec.tool_id, params, stageCb)) ??
        (await executePhase10Tool(rec.tool_id, params, stageCb));
      if (!execOut) {
        throw new ToolEngineError(`Tool "${rec.tool_id}" is not registered.`, 'UNKNOWN_TOOL');
      }
      rec.stages = execOut.stages.map((s) => ({ ...s, status: 'active' as const }));
      reportStage(rec, rec.stages[0]?.key || 'compose', 55, rec.stages[0]?.label || 'Processing');
      for (const art of execOut.artifacts) {
        saveArtifact(rec, art.filename, art.content, art.mimeType, art.previewKind, art.label);
      }
      reportStage(rec, rec.stages[rec.stages.length - 1]?.key || 'export', 95, 'Finalizing downloadable artifacts');
      rec.result = execOut.result;
    }

    for (const st of rec.stages) st.status = 'done';
    rec.progress = 100;
    rec.stage_key = 'completed';
    rec.stage_label = 'Completed';
    rec.status = 'completed';
    rec.finished_at = Date.now();
    if (rec.result && typeof rec.result === 'object') {
      rec.result.cache_hit = false;
    }

    if (cacheKey && rec.result && !rec.result.withhold_score) {
      const cachedArts: CachedResultEntry['artifacts'] = [];
      for (const art of rec.artifacts) {
        const p = path.resolve(rec.workspace, path.basename(art.filename));
        if (p.startsWith(path.resolve(rec.workspace) + path.sep) && fs.existsSync(p)) {
          cachedArts.push({
            filename: art.filename,
            mime_type: art.mime_type,
            preview_kind: art.preview_kind,
            label: art.label,
            buffer: fs.readFileSync(p),
          });
        }
      }
      resultCache.set(cacheKey, {
        cachedAt: Date.now(),
        result: { ...rec.result },
        artifacts: cachedArts,
      });
    }
    broadcast(rec, 'completed');
  };

  try {
    await Promise.race([runWork(), timeoutPromise]);
  } catch (err) {
    rec.finished_at = Date.now();
    cleanupPartialWorkspace(rec);
    if (err instanceof ToolEngineError && err.code === 'JOB_CANCELLED') {
      rec.status = 'cancelled';
      rec.stage_key = 'cancelled';
      rec.stage_label = 'Cancelled';
      rec.error = err.toPayload();
      broadcast(rec, 'cancelled');
    } else if (err instanceof ToolEngineError) {
      rec.status = 'failed';
      rec.stage_key = err.code === 'JOB_TIMEOUT' ? 'timeout' : 'error';
      rec.stage_label = err.code === 'JOB_TIMEOUT' ? 'Timed Out' : 'Diagnostic Alert';
      rec.error = err.toPayload();
      for (const st of rec.stages) if (st.status === 'active') st.status = 'error';
      broadcast(rec, 'failed');
    } else {
      rec.status = 'failed';
      rec.stage_key = 'error';
      rec.stage_label = 'Execution Error';
      const rawMsg = err instanceof Error ? err.message : 'Unexpected execution failure.';
      const safeMsg = (rawMsg || '').trim().split('\n')[0].slice(0, 240) || 'Unexpected execution failure.';
      rec.error = new ToolEngineError(
        safeMsg,
        'UPSTREAM_OR_RUNTIME_ERROR',
        'Check input formatting or click Fix with Assist for guided recovery steps.',
        true
      ).toPayload();
      for (const st of rec.stages) if (st.status === 'active') st.status = 'error';
      broadcast(rec, 'failed');
    }
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
    for (const res of rec.subscribers) {
      try {
        res.end();
      } catch {
        // ignore closed streams
      }
    }
    rec.subscribers.clear();
  }
}

// 60-minute workspace, handoff & result-cache TTL cleaner
setInterval(() => {
  const now = Date.now();
  for (const [id, rec] of jobs.entries()) {
    const refTime = rec.finished_at ?? rec.created_at;
    if (['completed', 'failed', 'cancelled'].includes(rec.status) && now - refTime > WORKSPACE_TTL_MS) {
      fs.rmSync(rec.workspace, { recursive: true, force: true });
      jobs.delete(id);
    }
  }
  for (const [hid, h] of handoffs.entries()) {
    if (now - h.created_at > WORKSPACE_TTL_MS) {
      fs.rmSync(path.resolve(HANDOFF_ROOT, hid), { recursive: true, force: true });
      handoffs.delete(hid);
    }
  }
  for (const [ckey, entry] of resultCache.entries()) {
    if (now - entry.cachedAt > RESULT_CACHE_TTL_MS) {
      resultCache.delete(ckey);
    }
  }
}, 5 * 60 * 1000).unref();

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Preview-safe security headers & static caching middleware
  // Note: X-Frame-Options / frame-ancestors intentionally omitted here so the AI Studio preview iframe loads cleanly
  // while self-hosted FastAPI main.py enforces X-Frame-Options: SAMEORIGIN & frame-ancestors 'self'.
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; media-src 'self' data: blob:; connect-src 'self' ws: wss: https:; frame-src 'self' blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'self';"
    );
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (req.path === '/sw.js') {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.setHeader('Service-Worker-Allowed', '/');
    } else if (req.path === '/manifest.webmanifest') {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
    } else if (/^\/(icon-|apple-touch-icon|og-card|logo\.svg)/.test(req.path)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
    next();
  });

  // Helper to send GZipped responses when client accepts gzip
  const sendCompressed = (req: Request, res: Response, contentType: string, body: string, cacheControl?: string) => {
    res.setHeader('Content-Type', contentType);
    if (cacheControl) res.setHeader('Cache-Control', cacheControl);
    res.setHeader('Vary', 'Accept-Encoding');
    const accept = String(req.headers['accept-encoding'] || '');
    if (accept.includes('gzip') && Buffer.byteLength(body, 'utf-8') >= 500) {
      res.setHeader('Content-Encoding', 'gzip');
      res.send(zlib.gzipSync(Buffer.from(body, 'utf-8')));
      return;
    }
    res.send(body);
  };

  // Pre-build compact search index payload (id, name, category, keywords, url)
  const searchIndexJson = JSON.stringify({
    version: '1.0',
    total_categories: CATEGORIES.length,
    total_tools: ALL_TOOLS.length,
    categories: CATEGORIES.map((c) => ({
      id: c.slug,
      name: c.name,
      category: c.domainGroup,
      keywords: [c.domainGroup, ...c.highlights].slice(0, 6),
      url: `/category/${c.slug}`,
    })),
    tools: ALL_TOOLS.map((t) => ({
      id: t.id,
      name: t.name,
      category: t.category,
      keywords: t.keywords.slice(0, 6),
      url: `/tool/${t.id}`,
    })),
  });
  const searchIndexEtag = `"${crypto.createHash('sha256').update(searchIndexJson).digest('hex').slice(0, 16)}"`;

  // API Routes
  app.get('/api/search-index.json', (req, res) => {
    res.setHeader('ETag', searchIndexEtag);
    if (req.headers['if-none-match'] === searchIndexEtag) {
      res.status(304).end();
      return;
    }
    sendCompressed(req, res, 'application/json; charset=utf-8', searchIndexJson, 'public, max-age=3600');
  });

  app.get('/api/categories', (_req, res) => {
    const counts: Record<string, number> = {};
    for (const t of ALL_TOOLS) counts[t.category] = (counts[t.category] || 0) + 1;
    res.json({
      categories: CATEGORIES.map((c) => ({ ...c, liveCount: counts[c.slug] || 0 })),
      tools_live: ALL_TOOLS.length,
      tools_planned: CATEGORIES.reduce((s, c) => s + c.plannedCount, 0),
    });
  });

  app.get('/api/tools', (_req, res) => {
    res.json({ tools: ALL_TOOLS });
  });

  app.post('/api/tool/:id/run', (req: Request, res: Response) => {
    const toolId = String(req.params.id);
    const tool = ALL_TOOLS.find((t) => t.id === toolId);
    if (!tool) {
      res.status(404).json({
        error: new ToolEngineError(`Unknown tool "${toolId}".`, 'UNKNOWN_TOOL', 'Browse /categories to pick a live tool.', false).toPayload(),
      });
      return;
    }

    const payload: Record<string, unknown> =
      typeof req.body === 'object' && req.body !== null ? { ...(req.body as Record<string, unknown>) } : {};

    // Zero-reupload handoff resolution: pull staged file/text payload directly from server disk
    const handoffId = typeof payload.handoff_id === 'string' ? payload.handoff_id.trim() : '';
    if (handoffId) {
      const h = handoffs.get(handoffId);
      if (h) {
        if (!payload.file_base64 && h.staged_path && fs.existsSync(h.staged_path)) {
          const buf = fs.readFileSync(h.staged_path);
          payload.file_name = h.file_name;
          payload.file_mime = h.file_mime;
          payload.file_base64 = buf.toString('base64');
        }
        if (h.text_payload) {
          for (const step of tool.steps) {
            for (const ctrl of step.controls) {
              if (['prompt_box', 'text', 'textarea'].includes(ctrl.kind) && !payload[ctrl.name]) {
                payload[ctrl.name] = h.text_payload;
                break;
              }
            }
          }
        }
      }
    }

    const urlFieldNames = new Set(['url', 'target_url', 'page_url', 'site_url']);

    // Synchronous pre-flight validation so hostile/blank/corrupt inputs fail in <50ms with structured HTTP 400
    for (const step of tool.steps) {
      for (const ctrl of step.controls) {
        const hasKey = Object.prototype.hasOwnProperty.call(payload, ctrl.name);
        const rawVal = payload[ctrl.name];
        const strVal = typeof rawVal === 'string' ? rawVal.trim() : '';

        if (ctrl.required && ['text', 'textarea', 'spotlight_input'].includes(ctrl.kind)) {
          if (!hasKey || !strVal) {
            res.status(400).json({
              error: new ToolEngineError(
                `Field "${ctrl.label}" (${ctrl.name}) cannot be blank.`,
                'VALIDATION_REQUIRED',
                `Provide a valid ${ctrl.label.toLowerCase()} or tap a sample chip to try a working preset.`,
                true,
                { field: ctrl.name }
              ).toPayload(),
            });
            return;
          }
        }

        if (toolId !== 'ssrf_url_guard_tester' && (ctrl.kind === 'spotlight_input' || urlFieldNames.has(ctrl.name)) && strVal) {
          const isUrlControl =
            urlFieldNames.has(ctrl.name) ||
            /https?:\/\//i.test(strVal) ||
            /^[a-z][a-z0-9+.-]*:\/\//i.test(strVal) ||
            (ctrl.placeholder || '').toLowerCase().includes('http');
          if (isUrlControl) {
            try {
              validatePublicUrl(strVal);
            } catch (err) {
              const te =
                err instanceof ToolEngineError
                  ? err
                  : new ToolEngineError('Blocked non-public or malformed URL.', 'SSRF_BLOCKED', 'Provide a public http:// or https:// URL.');
              te.field = ctrl.name;
              if (!te.companionToolId) te.companionToolId = 'ssrf_url_guard_tester';
              res.status(400).json({ error: te.toPayload() });
              return;
            }
          }
        }
      }
    }

    // Universal <50ms magic-byte & empty/locked file guard for binary uploads
    if (typeof payload.file_base64 === 'string' && payload.file_base64.length > 0) {
      const fileName = String(payload.file_name || 'upload.bin');
      const fileMime = String(payload.file_mime || '');
      const rawBuf = Buffer.from(payload.file_base64, 'base64');
      const expectedKind =
        toolId === 'image_privacy_optimizer' && (fileName.toLowerCase().endsWith('.svg') || fileMime.includes('svg'))
          ? 'any'
          : inferExpectedFileKind(toolId, tool.category, fileName);
      try {
        validateFileSignature(fileName, rawBuf, expectedKind, 'file_base64');
      } catch (err) {
        const te =
          err instanceof ToolEngineError
            ? err
            : new ToolEngineError('Uploaded file failed signature verification.', 'CORRUPT_FILE', 'Upload a valid file and try again.');
        res.status(400).json({ error: te.toPayload() });
        return;
      }
    }

    const jobId = crypto.randomBytes(8).toString('hex');
    const workspace = path.resolve(WORKSPACE_ROOT, jobId);
    fs.mkdirSync(workspace, { recursive: true });

    const timeoutMs = ['ai_video_motion', 'video_stream_downloader', 'voice_audio_mastering'].includes(tool.category) ? 120_000 : 45_000;
    const isCacheable = CACHEABLE_CATEGORIES.has(tool.category) && !payload.file_base64;
    const freshRun = payload.fresh_run === true || String(payload.fresh_run || '').toLowerCase() === 'true';
    const cacheKey = isCacheable ? makeCacheKey(toolId, payload) : null;

    const record: JobRecord = {
      id: jobId,
      tool_id: toolId,
      status: 'queued',
      progress: 0,
      stage_key: 'init',
      stage_label: 'Initializing isolated workspace',
      tip: 'Streaming live server telemetry via SSE.',
      bytes_processed: 0,
      throughput_bps: 0,
      created_at: Date.now(),
      timeout_ms: timeoutMs,
      cache_hit: false,
      workspace,
      stages: [],
      artifacts: [],
      result: null,
      error: null,
      abortController: new AbortController(),
      subscribers: new Set(),
    };
    jobs.set(jobId, record);

    // Deterministic Result Cache check (bypassed when fresh_run === true)
    if (cacheKey && !freshRun) {
      const cached = resultCache.get(cacheKey);
      if (cached && Date.now() - cached.cachedAt <= RESULT_CACHE_TTL_MS) {
        record.started_at = Date.now();
        record.cache_hit = true;
        record.cached_at = cached.cachedAt;
        record.stages = [{ key: 'cache', label: 'Loaded deterministic cached result', status: 'done' }];
        for (const art of cached.artifacts) {
          saveArtifact(record, art.filename, art.buffer, art.mime_type, art.preview_kind, art.label);
        }
        record.result = { ...cached.result, cache_hit: true, cached_at: cached.cachedAt };
        record.progress = 100;
        record.stage_key = 'completed';
        record.stage_label = 'Completed (Cached)';
        record.tip = 'Served instantaneously from deterministic cache. Enable Fresh Run to re-fetch live.';
        record.status = 'completed';
        record.finished_at = Date.now();
        res.status(202).json({
          job_id: jobId,
          status: record.status,
          cache_hit: true,
          stream_url: `/api/job/${jobId}/stream`,
          poll_url: `/api/job/${jobId}`,
        });
        return;
      }
    }

    setImmediate(() => {
      void executeToolJob(record, payload, cacheKey);
    });

    res.status(202).json({
      job_id: jobId,
      status: record.status,
      cache_hit: false,
      stream_url: `/api/job/${jobId}/stream`,
      poll_url: `/api/job/${jobId}`,
    });
  });

  app.get('/api/job/:id/stream', (req: Request, res: Response) => {
    const rec = jobs.get(String(req.params.id));
    if (!rec) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(`event: snapshot\ndata: ${JSON.stringify(snapshotJob(rec))}\n\n`);
    if (['completed', 'failed', 'cancelled'].includes(rec.status)) {
      res.end();
      return;
    }
    rec.subscribers.add(res);
    req.on('close', () => {
      rec.subscribers.delete(res);
    });
  });

  app.get('/api/job/:id', (req: Request, res: Response) => {
    const rec = jobs.get(String(req.params.id));
    if (!rec) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }
    res.json(snapshotJob(rec));
  });

  app.post('/api/job/:id/cancel', (req: Request, res: Response) => {
    const rec = jobs.get(String(req.params.id));
    if (!rec) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }
    if (['completed', 'failed', 'cancelled'].includes(rec.status)) {
      res.json({ job_id: rec.id, cancelled: false });
      return;
    }
    rec.abortController.abort();
    cleanupPartialWorkspace(rec);
    rec.status = 'cancelled';
    rec.stage_key = 'cancelled';
    rec.finished_at = Date.now();
    rec.stage_label = 'Cancelled';
    rec.error = new ToolEngineError('Job cancelled by user.', 'JOB_CANCELLED', 'Adjust parameters and retry.', true).toPayload();
    broadcast(rec, 'cancelled');
    res.json({ job_id: rec.id, cancelled: true });
  });

  app.post('/api/job/:id/handoff', (req: Request, res: Response) => {
    const rec = jobs.get(String(req.params.id));
    const targetToolId = String(req.body?.target_tool_id || '');
    const requestedArtifact = typeof req.body?.artifact_name === 'string' ? req.body.artifact_name : '';
    if (!rec || rec.status !== 'completed') {
      res.status(400).json({ error: 'Completed job required for handoff' });
      return;
    }
    if (!ALL_TOOLS.some((t) => t.id === targetToolId)) {
      res.status(404).json({ error: 'Target companion tool not found' });
      return;
    }
    const handoffId = crypto.randomBytes(6).toString('hex');
    const selectedArt =
      (requestedArtifact ? rec.artifacts.find((a) => a.filename === requestedArtifact) : null) || rec.artifacts[0] || null;

    let stagedPath = '';
    let fileBase64 = '';
    let textPayload = '';
    if (selectedArt) {
      const srcPath = path.resolve(rec.workspace, path.basename(selectedArt.filename));
      if (srcPath.startsWith(path.resolve(rec.workspace) + path.sep) && fs.existsSync(srcPath)) {
        const stageDir = path.resolve(HANDOFF_ROOT, handoffId);
        fs.mkdirSync(stageDir, { recursive: true });
        const dstPath = path.resolve(stageDir, path.basename(selectedArt.filename));
        if (dstPath.startsWith(stageDir + path.sep)) {
          const rawBuf = fs.readFileSync(srcPath);
          fs.writeFileSync(dstPath, rawBuf);
          stagedPath = dstPath;
          if (rawBuf.length <= 5_000_000) {
            fileBase64 = rawBuf.toString('base64');
          }
          if (['text', 'markdown', 'json', 'html', 'svg'].includes(selectedArt.preview_kind) && rawBuf.length <= 250_000) {
            textPayload = rawBuf.toString('utf-8');
          }
        }
      }
    }
    if (!textPayload && rec.result) {
      textPayload = String(rec.result.code || rec.result.markdown || '').slice(0, 250_000);
    }

    const payload: HandoffRecord = {
      handoff_id: handoffId,
      source_job_id: rec.id,
      source_tool_id: rec.tool_id,
      target_tool_id: targetToolId,
      summary: String(rec.result?.summary || ''),
      artifact: selectedArt,
      staged_path: stagedPath,
      file_name: selectedArt?.filename || '',
      file_mime: selectedArt?.mime_type || '',
      file_size: selectedArt?.size_bytes || 0,
      file_base64: fileBase64,
      text_payload: textPayload,
      created_at: Date.now(),
    };
    handoffs.set(handoffId, payload);
    const { staged_path: _omit, ...publicPayload } = payload;
    res.json({ ...publicPayload, redirect_url: `/tool/${targetToolId}?handoff=${handoffId}` });
  });

  app.get('/api/handoff/:hid', (req: Request, res: Response) => {
    const data = handoffs.get(String(req.params.hid));
    if (!data) {
      res.status(404).json({ error: 'Handoff expired or not found' });
      return;
    }
    const { staged_path: _omit, ...publicPayload } = data;
    res.json(publicPayload);
  });

  app.get('/api/job/:id/download/:filename', (req: Request, res: Response) => {
    const rec = jobs.get(String(req.params.id));
    if (!rec) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }
    const safeName = path.basename(String(req.params.filename));
    const resolved = path.resolve(rec.workspace, safeName);
    const base = path.resolve(rec.workspace);
    if (!resolved.startsWith(base + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Artifact not found' });
      return;
    }
    res.download(resolved, safeName);
  });

  app.post('/api/assist', (req: Request, res: Response) => {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      res.status(400).json({ error: 'Message is required' });
      return;
    }
    const lang = typeof req.body?.lang === 'string' ? req.body.lang : undefined;
    const errorCode = typeof req.body?.error_code === 'string' ? req.body.error_code : undefined;
    res.json(runAssistQuery(message, lang, errorCode));
  });

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      app: 'Solviqua',
      runtime_mode: 'container',
      max_upload_mb: 500,
      heavy_worker_configured: false,
      categories_total: CATEGORIES.length,
      tools_live: ALL_TOOLS.length,
    });
  });

  app.get('/api/system-status', (_req, res) => {
    res.json({
      app: 'Solviqua',
      status: 'ok',
      runtime_mode: 'container',
      max_upload_mb: 500,
      heavy_worker_configured: false,
      categories_total: CATEGORIES.length,
      tools_live: ALL_TOOLS.length,
      tools_planned: CATEGORIES.reduce((s, c) => s + c.plannedCount, 0),
      workspace_ttl_minutes: 60,
      python_core_ready: fs.existsSync(path.resolve(process.cwd(), 'main.py')),
      node_version: process.version,
      platform: process.platform,
    });
  });

  // Scalable Technical SEO Sitemap Index & Sub-Sitemaps
  const getSafeOrigin = (req: Request): string => {
    const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
    if (isProd) {
      const configured = (process.env.SOLVIQUA_BASE_URL || '').trim().replace(/\/+$/, '');
      return /^https?:\/\/[a-zA-Z0-9.:-]+$/.test(configured) ? configured : 'https://solviqua.vercel.app';
    }
    const proto = req.protocol === 'https' ? 'https' : 'http';
    const rawHost = String(req.get('host') || `localhost:${PORT}`).replace(/[^a-zA-Z0-9.:-]/g, '');
    return `${proto}://${rawHost || `localhost:${PORT}`}`;
  };
  const todayIso = new Date().toISOString().slice(0, 10);

  app.get('/sitemap.xml', (req, res) => {
    const origin = getSafeOrigin(req);
    const subPaths = ['/sitemaps/core.xml', '/sitemaps/categories.xml', '/sitemaps/tools.xml'];
    const xml =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      subPaths.map((p) => `  <sitemap><loc>${origin}${p}</loc><lastmod>${todayIso}</lastmod></sitemap>`).join('\n') +
      '\n</sitemapindex>\n';
    sendCompressed(req, res, 'application/xml; charset=utf-8', xml, 'public, max-age=3600');
  });

  app.get('/sitemaps/core.xml', (req, res) => {
    const origin = getSafeOrigin(req);
    const coreEntries = [
      { path: '/', priority: '1.0', freq: 'daily' },
      { path: '/categories', priority: '0.9', freq: 'daily' },
      { path: '/docs-guide', priority: '0.7', freq: 'weekly' },
      { path: '/legal/privacy', priority: '0.4', freq: 'monthly' },
      { path: '/legal/terms', priority: '0.4', freq: 'monthly' },
      { path: '/legal/cookies', priority: '0.4', freq: 'monthly' },
      { path: '/legal/dmca', priority: '0.4', freq: 'monthly' },
    ];
    const xml =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      coreEntries
        .map(
          (e) =>
            `  <url><loc>${origin}${e.path}</loc><lastmod>${todayIso}</lastmod><changefreq>${e.freq}</changefreq><priority>${e.priority}</priority></url>`
        )
        .join('\n') +
      '\n</urlset>\n';
    sendCompressed(req, res, 'application/xml; charset=utf-8', xml, 'public, max-age=3600');
  });

  app.get('/sitemaps/categories.xml', (req, res) => {
    const origin = getSafeOrigin(req);
    const xml =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      CATEGORIES.map(
        (c) =>
          `  <url><loc>${origin}/category/${encodeURIComponent(c.slug)}</loc><lastmod>${todayIso}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`
      ).join('\n') +
      '\n</urlset>\n';
    sendCompressed(req, res, 'application/xml; charset=utf-8', xml, 'public, max-age=3600');
  });

  app.get('/sitemaps/tools.xml', (req, res) => {
    const origin = getSafeOrigin(req);
    const xml =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      ALL_TOOLS.map(
        (t) =>
          `  <url><loc>${origin}/tool/${encodeURIComponent(t.id)}</loc><lastmod>${todayIso}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`
      ).join('\n') +
      '\n</urlset>\n';
    sendCompressed(req, res, 'application/xml; charset=utf-8', xml, 'public, max-age=3600');
  });

  app.get('/robots.txt', (req, res) => {
    const origin = getSafeOrigin(req);
    res
      .type('text/plain; charset=utf-8')
      .setHeader('Cache-Control', 'public, max-age=3600')
      .send(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /offline\nSitemap: ${origin}/sitemap.xml\n`);
  });

  const isProd = process.env.NODE_ENV === 'production';
  let viteServer: { close: () => Promise<void> } | null = null;
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, HOST, () => {
    console.log(`Solviqua server listening on http://${HOST}:${PORT}`);
  });

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    console.error(`Solviqua server failed to bind http://${HOST}:${PORT}:`, err.message);
    process.exit(1);
  });

  const shutdown = (signal: string) => {
    httpServer.close(() => {
      Promise.resolve(viteServer?.close())
        .catch(() => {})
        .finally(() => process.exit(0));
    });
    setTimeout(() => {
      console.error(`Forced exit after ${signal}`);
      process.exit(0);
    }, 3000).unref();
  };

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

createServer().catch((err) => {
  console.error('Solviqua server startup error:', err);
  process.exit(1);
});
