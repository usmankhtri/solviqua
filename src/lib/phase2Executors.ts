import dns from 'node:dns/promises';
import {
  ToolEngineError,
  analyzeAdversarialResponse,
  detectDrmContent,
  escapeHtml,
  isForbiddenIp,
  validatePublicUrl,
} from './engine';
import type { ArtifactSpec, Phase1ExecutionOutput, StageReporter } from './phase1Executors';

export type PublicFetchResult = {
  finalUrl: string;
  statusCode: number;
  elapsedMs: number;
  headers: Record<string, string>;
  bodyText: string;
  confidence: string;
};

export type PublicFetcher = (rawUrl: string) => Promise<PublicFetchResult>;

function getUploadedText(params: Record<string, unknown>): string | null {
  const b64 = typeof params.file_base64 === 'string' ? params.file_base64 : '';
  if (!b64) return null;
  return Buffer.from(b64, 'base64').toString('utf-8');
}

function safeHex(val: unknown, fallback = '#2563EB'): string {
  const s = String(val ?? fallback).trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : fallback;
}

function ensureNotDrm(payload: string): void {
  const check = detectDrmContent(payload);
  if (check.isDrm) {
    throw new ToolEngineError(
      check.message,
      'DRM_PROTECTED',
      'Only unencrypted public MP4, WebM, and open HLS/DASH URLs are supported.'
    );
  }
}

async function assertPublicDnsSafe(urlStr: string): Promise<void> {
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
      'Check domain spelling or verify public DNS connectivity.'
    );
  }
}

export async function fetchPublicUrlSafe(rawUrl: string, signal?: AbortSignal): Promise<PublicFetchResult> {
  const safeUrl = validatePublicUrl(rawUrl);
  await assertPublicDnsSafe(safeUrl);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  const t0 = Date.now();
  try {
    let activeUrl = safeUrl;
    let resp!: globalThis.Response;
    for (let hop = 0; hop <= 5; hop++) {
      validatePublicUrl(activeUrl);
      await assertPublicDnsSafe(activeUrl);
      resp = await fetch(activeUrl, {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; Solviqua/1.0)',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });
      const loc = resp.headers.get('location');
      if (resp.status >= 300 && resp.status < 400 && loc && hop < 5) {
        activeUrl = validatePublicUrl(new URL(loc, activeUrl).toString());
        continue;
      }
      break;
    }
    const elapsedMs = Date.now() - t0;
    const bodyText = (await resp.text()).slice(0, 220_000);
    const headers: Record<string, string> = {};
    resp.headers.forEach((v, k) => {
      headers[k] = v;
    });
    const { confidence } = analyzeAdversarialResponse(activeUrl, resp.status, headers, bodyText);
    return {
      finalUrl: activeUrl,
      statusCode: resp.status,
      elapsedMs,
      headers,
      bodyText,
      confidence,
    };
  } catch (err) {
    if (err instanceof ToolEngineError) throw err;
    throw new ToolEngineError(
      `Upstream fetch failed for "${safeUrl}": ${err instanceof Error ? err.message : 'Request timed out'}`,
      'UPSTREAM_FETCH_FAILED',
      'Verify the destination host is publicly reachable over HTTP(S).'
    );
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', onAbort);
  }
}

function finishMarkdown(
  filename: string,
  md: string,
  summary: string,
  metrics: Array<{ label: string; value: string }>,
  code?: string,
  codeLanguage = 'text',
  extraArtifacts: ArtifactSpec[] = []
): Phase1ExecutionOutput {
  const result: Record<string, unknown> = {
    summary,
    preview_kind: 'markdown',
    markdown: md,
    metrics,
  };
  if (code !== undefined) {
    result.code = code;
    result.code_language = codeLanguage;
  }
  return {
    stages: [
      { key: 'guard', label: 'Validating URLs, DRM & schema safety' },
      { key: 'extract', label: 'Extracting structured intelligence' },
    ],
    result,
    artifacts: [
      { filename, content: md, mimeType: 'text/markdown', previewKind: 'markdown', label: 'Markdown Report' },
      ...extraArtifacts,
    ],
  };
}

function finishSiteHtml(
  filename: string,
  docHtml: string,
  summary: string,
  metrics: Array<{ label: string; value: string }>
): Phase1ExecutionOutput {
  return {
    stages: [
      { key: 'compose', label: 'Composing responsive HTML5 & CSS' },
      { key: 'export', label: 'Packaging standalone site bundle' },
    ],
    result: {
      summary,
      preview_kind: 'html',
      preview_html: docHtml,
      code: docHtml,
      code_language: 'html',
      metrics,
    },
    artifacts: [
      { filename, content: docHtml, mimeType: 'text/html', previewKind: 'html', label: 'Standalone HTML5 Page' },
    ],
  };
}

function siteShell(title: string, accent: string, direction: 'ltr' | 'rtl', body: string, extraCss = ''): string {
  const lang = direction === 'rtl' ? 'ar' : 'en';
  return `<!doctype html><html lang="${lang}" dir="${direction}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${title}</title>
<style>
  :root{--bg:#060C1A;--card:#0B1326;--ink:#F8FAFC;--muted:#94A3B8;--accent:${accent};--border:rgba(148,163,184,.18)}
  *{box-sizing:border-box} body{margin:0;background:var(--bg);color:var(--ink);font-family:'Plus Jakarta Sans',system-ui,sans-serif;line-height:1.6}
  .wrap{max-width:960px;margin:0 auto;padding:40px 24px} .card{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:24px}
  .btn{display:inline-block;background:var(--accent);color:#fff;padding:11px 22px;border-radius:10px;text-decoration:none;font-weight:600;font-size:.9rem}
  h1,h2,h3{margin:0 0 10px;letter-spacing:-.02em} p{margin:0 0 14px;color:var(--muted)}
  ${extraCss}
</style></head><body><div class="wrap">${body}</div></body></html>`;
}

function htmlToMarkdown(rawHtml: string): string {
  let txt = rawHtml.replace(/<(script|style|noscript|svg)[^>]*>[\s\S]*?<\/\1>/gi, ' ');
  for (let lvl = 1; lvl <= 6; lvl++) {
    const re = new RegExp(`<h${lvl}[^>]*>([\\s\\S]*?)<\\/h${lvl}>`, 'gi');
    txt = txt.replace(re, (_, inner: string) => `\n\n${'#'.repeat(lvl)} ${inner.replace(/<[^>]+>/g, '').trim()}\n\n`);
  }
  txt = txt
    .replace(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, inner: string) => `[${inner.replace(/<[^>]+>/g, '').trim()}](${href})`)
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, inner: string) => `\n- ${inner.replace(/<[^>]+>/g, '').trim()}`)
    .replace(/<\/(?:p|div|section|article|tr)>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return txt;
}

const SAMPLE_HLS = `#EXTM3U
#EXT-X-VERSION:3
#EXT-X-STREAM-INF:BANDWIDTH=4800000,RESOLUTION=1920x1080,CODECS="avc1.640028,mp4a.40.2"
1080p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2400000,RESOLUTION=1280x720,CODECS="avc1.4d401f,mp4a.40.2"
720p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=950000,RESOLUTION=640x360,CODECS="avc1.42c01e,mp4a.40.2"
360p/index.m3u8`;

export async function executePhase2Tool(
  toolId: string,
  params: Record<string, unknown>,
  reportStage?: StageReporter,
  fetcher: PublicFetcher = (u) => fetchPublicUrlSafe(u)
): Promise<Phase1ExecutionOutput | null> {
  const uploadedText = getUploadedText(params);
  const pulse = (key: string, pct: number, label: string, tip?: string) => reportStage?.(key, pct, label, tip);
  const guardFetch: PublicFetcher = async (rawUrl: string) => fetcher(validatePublicUrl(rawUrl));
  const resolveHref = (rawHref: string, base: string): string => {
    try {
      return new URL(rawHref, base).toString();
    } catch {
      return '';
    }
  };

  const fetchOrInline = async (rawInput: string): Promise<{ origin: string; htmlText: string; confidence: string }> => {
    const s = rawInput.trim();
    if (/^https?:\/\//i.test(s) && !s.includes('<') && !s.includes('\n')) {
      const diag = await guardFetch(s);
      return { origin: diag.finalUrl, htmlText: diag.bodyText, confidence: diag.confidence };
    }
    if (!s) {
      const diag = await guardFetch('https://example.com');
      return { origin: diag.finalUrl, htmlText: diag.bodyText, confidence: diag.confidence };
    }
    return { origin: 'Inline Source', htmlText: s, confidence: 'High (Inline)' };
  };

  switch (toolId) {
    // =========================================================================
    // CATEGORY 04: VIDEO, REELS & STREAM DOWNLOADER
    // =========================================================================
    case 'universal_public_video_downloader': {
      const rawUrl = String(params.url || '').trim();
      ensureNotDrm(rawUrl);
      const mode = String(params.mode || 'inspect');
      pulse('guard', 25, 'Validating SSRF & DRM refusal rules');

      if (mode === 'command') {
        const safeUrl = validatePublicUrl(rawUrl);
        const cmd = `yt-dlp --js-runtimes node -f "bv*+ba/b" --merge-output-format mp4 "${safeUrl}"`;
        const md = `# Public Video Extraction Recipe\n\n- **Target URL:** \`${safeUrl}\`\n- **DRM Guard:** Verified Clear\n\n\`\`\`bash\n${cmd}\n\`\`\``;
        return finishMarkdown('video-download-recipe.md', md, `Prepared SSRF-verified extraction recipe for ${safeUrl}.`, [
          { label: 'Mode', value: 'yt-dlp CLI' },
          { label: 'DRM Guard', value: 'Verified Clear' },
        ], cmd, 'bash');
      }

      const diag = await guardFetch(rawUrl);
      ensureNotDrm(diag.bodyText);
      pulse('extract', 78, 'Scanning HTML5 <video> and OpenGraph streams');
      const media = Array.from(
        new Set(
          [
            ...[...diag.bodyText.matchAll(/<meta[^>]+property=["']og:video[^"']*["'][^>]+content=["']([^"']+)["']/gi)].map((m) => m[1]),
            ...[...diag.bodyText.matchAll(/(?:src|content)=["']([^"']+\.(?:mp4|webm|m3u8)(?:\?[^"']*)?)["']/gi)].map((m) => m[1]),
          ]
            .map((u) => resolveHref(u, diag.finalUrl))
            .filter(Boolean)
        )
      );
      const md = `# HTML5 Media Probe: ${diag.finalUrl}\n\n- **HTTP Status:** ${diag.statusCode} (${diag.elapsedMs} ms)\n- **Confidence:** ${diag.confidence}\n- **Media Streams Found:** ${media.length}\n\n` + (media.length ? media.slice(0, 20).map((u) => `- \`${u}\``).join('\n') : '_No unencrypted `.mp4`, `.webm`, or `.m3u8` URLs exposed in initial HTML._');
      return finishMarkdown('video-probe.md', md, `Probed ${diag.finalUrl} (${media.length} direct media URLs).`, [
        { label: 'HTTP Status', value: String(diag.statusCode) },
        { label: 'Media URLs', value: String(media.length) },
        { label: 'Confidence', value: diag.confidence },
      ]);
    }

    case 'hls_dash_stream_sniffer': {
      const raw = String(params.manifest || '').trim();
      if (!raw) throw new ToolEngineError('Provide an HLS/DASH URL or manifest text.', 'EMPTY_MANIFEST');
      ensureNotDrm(raw);
      pulse('guard', 35, 'Inspecting manifest for DRM keys');
      let body = raw;
      let origin = 'Inline Manifest';
      if (/^https?:\/\//i.test(raw) && !raw.includes('\n')) {
        const diag = await guardFetch(raw);
        body = diag.bodyText;
        origin = diag.finalUrl;
        ensureNotDrm(body);
      }
      const variants = [...body.matchAll(/#EXT-X-STREAM-INF:([^\n]+)\n([^\n#]+)/g)];
      const isHls = body.includes('#EXTM3U');
      const md = `# Stream Manifest Diagnostic (${origin})\n\n- **Format:** ${isHls ? 'HLS (.m3u8)' : body.includes('<MPD') ? 'MPEG-DASH (.mpd)' : 'Generic Playlist'}\n- **DRM Check:** Passed (Zero Widevine/PlayReady/FairPlay/SAMPLE-AES markers)\n- **Stream Variants:** ${variants.length}\n\n` + variants.map((v, i) => `${i + 1}. \`${v[2].trim()}\` — ${v[1].trim()}`).join('\n');
      return finishMarkdown('manifest-audit.md', md, `Manifest verified unencrypted (${variants.length} stream variant(s) parsed).`, [
        { label: 'DRM Guard', value: 'Clear' },
        { label: 'Variants', value: String(variants.length) },
        { label: 'Format', value: isHls ? 'HLS' : 'DASH/Text' },
      ]);
    }

    case 'subtitle_transcript_ripper': {
      const raw = uploadedText ?? `WEBVTT\n\n00:00:01.000 --> 00:00:04.200\nWelcome to Solviqua engineering briefings.\n\n00:00:04.500 --> 00:00:08.100\nToday we inspect deterministic stream pipelines and accessibility.`;
      const fmt = String(params.format || 'paragraphs');
      const cues: Array<[string, string]> = [];
      let curTs = '00:00';
      let buf: string[] = [];
      for (const line of raw.split(/\r?\n/)) {
        const s = line.trim();
        if (!s || s.toUpperCase() === 'WEBVTT' || /^\d+$/.test(s)) {
          if (buf.length) {
            const clean = buf.join(' ').replace(/<[^>]+>/g, '').trim();
            if (clean && (!cues.length || cues[cues.length - 1][1] !== clean)) cues.push([curTs, clean]);
            buf = [];
          }
          continue;
        }
        const m = s.match(/^(\d{2}:\d{2}(?::\d{2})?)[.,]\d+\s+-->/);
        if (m) {
          curTs = m[1];
          continue;
        }
        buf.push(s);
      }
      if (buf.length) {
        const clean = buf.join(' ').replace(/<[^>]+>/g, '').trim();
        if (clean) cues.push([curTs, clean]);
      }
      const body = fmt === 'timestamped' ? cues.map(([ts, txt]) => `- \`${ts}\` ${txt}`).join('\n') : cues.map(([, txt]) => txt).join(' ');
      const words = body.split(/\s+/).filter(Boolean).length;
      const md = `# Clean Video Transcript (${cues.length} cues · ${words} words)\n\n${body}`;
      return finishMarkdown('transcript.md', md, `Extracted ${cues.length} deduplicated cues (${words} words).`, [
        { label: 'Cues', value: String(cues.length) },
        { label: 'Words', value: String(words) },
      ], body, 'markdown');
    }

    case 'video_thumbnail_ripper': {
      const safeUrl = validatePublicUrl(String(params.url || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'));
      const m = safeUrl.match(/(?:v=|\/shorts\/|\/embed\/|youtu\.be\/)([A-Za-z0-9_-]{11})/);
      if (!m) {
        const diag = await guardFetch(safeUrl);
        const ogs = [...diag.bodyText.matchAll(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/gi)]
          .map((x) => resolveHref(x[1], diag.finalUrl))
          .filter(Boolean);
        const md = `# Page Thumbnail Meta (${diag.finalUrl})\n\n` + (ogs.length ? ogs.map((u) => `- \`${u}\``).join('\n') : '_No og:image found._');
        return finishMarkdown('thumbnails.md', md, `Scanned ${diag.finalUrl} (${ogs.length} og:image tag(s)).`, [{ label: 'Images', value: String(ogs.length) }]);
      }
      const vid = m[1];
      const variants = [
        ['MaxRes (1280×720)', `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg`],
        ['SD (640×480)', `https://i.ytimg.com/vi/${vid}/sddefault.jpg`],
        ['HQ (480×360)', `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`],
      ];
      const md = `# Thumbnail Endpoints (\`${vid}\`)\n\n` + variants.map(([l, u]) => `- **${l}:** \`${u}\``).join('\n');
      return finishMarkdown('thumbnails.md', md, `Resolved 3 thumbnail resolutions for video ID ${vid}.`, [{ label: 'Video ID', value: vid }, { label: 'Resolutions', value: '3' }]);
    }

    case 'carousel_media_ripper': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      ensureNotDrm(diag.bodyText);
      const urls = Array.from(
        new Set(
          [...diag.bodyText.matchAll(/<(?:video|source|img)[^>]+src=["']([^"']+)["']/gi)]
            .map((m) => resolveHref(m[1], diag.finalUrl))
            .filter(Boolean)
        )
      );
      const md = `# Collected Page Media (${diag.finalUrl})\n\n- **Total Unique Assets:** ${urls.length}\n\n` + (urls.length ? urls.slice(0, 40).map((u) => `- \`${u}\``).join('\n') : '_No media tags present._');
      return finishMarkdown('page-media.md', md, `Extracted ${urls.length} media asset URL(s) from ${diag.finalUrl}.`, [{ label: 'Assets', value: String(urls.length) }, { label: 'HTTP', value: String(diag.statusCode) }]);
    }

    case 'video_format_codec_inspector': {
      const cont = String(params.container || 'mp4');
      const codec = String(params.codec || 'h264');
      const compat = codec === 'h264' && cont === 'mp4' ? 'Universal (Safari/Chrome/iOS/Android)' : codec === 'av1' ? 'Modern Browsers (Chrome/Firefox/Edge)' : 'Hardware-Dependent';
      const cmd = `ffprobe -v quiet -print_format json -show_format -show_streams "input.${cont === 'hls' ? 'm3u8' : cont}"`;
      const md = `# Container & Codec Profile (${cont.toUpperCase()} · ${codec.toUpperCase()})\n\n- **Playback Reach:** ${compat}\n- **Pixel Format:** \`yuv420p\`\n\n\`\`\`bash\n${cmd}\n\`\`\``;
      return finishMarkdown('codec-spec.md', md, `Inspected ${cont.toUpperCase()} + ${codec.toUpperCase()} (${compat}).`, [{ label: 'Container', value: cont.toUpperCase() }, { label: 'Codec', value: codec.toUpperCase() }], cmd, 'bash');
    }

    case 'playlist_feed_media_archiver': {
      const { htmlText } = await fetchOrInline(String(params.feed || ''));
      ensureNotDrm(htmlText);
      const urls = [...htmlText.matchAll(/<enclosure[^>]+url=["']([^"']+)["']/gi)].map((m) => m[1]);
      const md = `# Feed Media Enclosures (${urls.length})\n\n` + (urls.length ? urls.map((u) => `- \`${u}\``).join('\n') : '_No `<enclosure>` tags detected._');
      return finishMarkdown('feed-enclosures.md', md, `Extracted ${urls.length} direct media enclosure URL(s).`, [{ label: 'Enclosures', value: String(urls.length) }]);
    }

    case 'audio_only_stream_extractor': {
      const url = validatePublicUrl(String(params.url || 'https://example.com/talk.mp4'));
      ensureNotDrm(url);
      const fmt = String(params.format || 'm4a');
      const ff = fmt === 'm4a' ? `ffmpeg -nostdin -i "${url}" -vn -c:a copy output.m4a` : fmt === 'mp3' ? `ffmpeg -nostdin -i "${url}" -vn -b:a 320k output.mp3` : `ffmpeg -nostdin -i "${url}" -vn -acodec pcm_s16le output.wav`;
      const yt = `yt-dlp -x --audio-format ${fmt} "${url}"`;
      const md = `# Audio Extraction Pipeline (${fmt.toUpperCase()})\n\n\`\`\`bash\n${yt}\n${ff}\n\`\`\``;
      return finishMarkdown('audio-extract.md', md, `Generated ${fmt.toUpperCase()} extraction pipeline.`, [{ label: 'Format', value: fmt.toUpperCase() }, { label: 'DRM Check', value: 'Clear' }], `${yt}\n${ff}`, 'bash');
    }

    case 'hls_variant_bitrate_table': {
      const raw = uploadedText ?? SAMPLE_HLS;
      ensureNotDrm(raw);
      const rows = [...raw.matchAll(/#EXT-X-STREAM-INF:([^\n]+)\n([^\n#]+)/g)].map((m) => {
        const bw = Number(m[1].match(/BANDWIDTH=(\d+)/)?.[1] || 0);
        const res = m[1].match(/RESOLUTION=([0-9x]+)/)?.[1] || '-';
        const cod = m[1].match(/CODECS="([^"]+)"/)?.[1] || '-';
        return { bw, res, cod, uri: m[2].trim() };
      }).sort((a, b) => b.bw - a.bw);
      const md = `# HLS Adaptive Bitrate Ladder\n\n| Bitrate | Resolution | Codecs | Variant URI |\n|---|---|---|---|\n` + rows.map((r) => `| ${Math.round(r.bw / 1000)} kbps | ${r.res} | \`${r.cod}\` | \`${r.uri}\` |`).join('\n');
      return finishMarkdown('hls-abr-ladder.md', md, `Parsed ${rows.length} ABR bitrate rungs.`, [{ label: 'ABR Rungs', value: String(rows.length) }, { label: 'Peak Mbps', value: rows[0] ? (rows[0].bw / 1e6).toFixed(2) : '0' }]);
    }

    case 'dash_mpd_manifest_analyzer': {
      const raw = uploadedText ?? '<MPD type="static" mediaPresentationDuration="PT2M30S"><Period><AdaptationSet mimeType="video/mp4"><Representation id="v1" bandwidth="3200000" width="1920" height="1080"/><Representation id="v2" bandwidth="1200000" width="1280" height="720"/></AdaptationSet></Period></MPD>';
      ensureNotDrm(raw);
      if (!raw.includes('<MPD')) throw new ToolEngineError('Invalid DASH MPD XML root.', 'INVALID_XML');
      const reps = [...raw.matchAll(/<Representation\b([^>]+)>/gi)].map((m) => {
        const id = m[1].match(/id=["']([^"']+)["']/)?.[1] || '?';
        const w = m[1].match(/width=["']([^"']+)["']/)?.[1] || '?';
        const h = m[1].match(/height=["']([^"']+)["']/)?.[1] || '?';
        const bw = Number(m[1].match(/bandwidth=["'](\d+)["']/)?.[1] || 0);
        return { id, w, h, bw };
      });
      const md = `# MPEG-DASH MPD Report\n\n- **DRM Guard:** Clear\n- **Representations:** ${reps.length}\n\n` + reps.map((r) => `- \`${r.id}\`: ${r.w}×${r.h} @ ${Math.round(r.bw / 1000)} kbps`).join('\n');
      return finishMarkdown('dash-mpd-report.md', md, `Parsed ${reps.length} unencrypted DASH representations.`, [{ label: 'Tracks', value: String(reps.length) }, { label: 'DRM Guard', value: 'Clear' }]);
    }

    case 'stream_segment_continuity_audit': {
      const raw = uploadedText ?? '#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6.0,\nseg01.ts\n#EXTINF:5.98,\nseg02.ts\n#EXTINF:6.0,\nseg03.ts\n#EXT-X-ENDLIST';
      ensureNotDrm(raw);
      const td = Number(raw.match(/#EXT-X-TARGETDURATION:(\d+)/)?.[1] || 0);
      const durs = [...raw.matchAll(/#EXTINF:([0-9.]+)/g)].map((m) => Number(m[1]));
      const total = durs.reduce((s, v) => s + v, 0);
      const violations = durs.filter((d) => td > 0 && Math.round(d) > td).length;
      const md = `# HLS Segment Continuity Audit\n\n- **Segments:** ${durs.length}\n- **Total Duration:** ${total.toFixed(2)}s\n- **Target Duration:** ${td}s\n- **Violations:** ${violations}`;
      return finishMarkdown('segment-audit.md', md, `Audited ${durs.length} segments (${total.toFixed(1)}s total, ${violations} violation(s)).`, [{ label: 'Segments', value: String(durs.length) }, { label: 'Duration', value: `${total.toFixed(1)}s` }, { label: 'Violations', value: String(violations) }]);
    }

    case 'embed_player_extractor': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const iframes = [...diag.bodyText.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
      const oembeds = [...diag.bodyText.matchAll(/<link[^>]+oembed[^>]+href=["']([^"']+)["']/gi)].map((m) => m[1]);
      const md = `# Embed & oEmbed Endpoints (${diag.finalUrl})\n\n- **iFrames:** ${iframes.length}\n- **oEmbed Links:** ${oembeds.length}\n\n` + [...oembeds, ...iframes].slice(0, 20).map((u) => `- \`${u}\``).join('\n');
      return finishMarkdown('embed-endpoints.md', md, `Discovered ${iframes.length} iframe(s) and ${oembeds.length} oEmbed link(s).`, [{ label: 'iFrames', value: String(iframes.length) }, { label: 'oEmbeds', value: String(oembeds.length) }]);
    }

    case 'shorts_reels_metadata_inspector': {
      const w = Number(params.width || 1080);
      const h = Number(params.height || 1920);
      const is916 = Math.abs(w / Math.max(1, h) - 9 / 16) < 0.03;
      const md = `# Vertical 9:16 Inspection (${w}×${h})\n\n- **Exact 9:16 Match:** ${is916 ? 'Pass' : 'Offset / Cropped'}\n- **Top Safe Zone:** \`220 px\`\n- **Bottom Safe Zone:** \`340 px\``;
      return finishMarkdown('shorts-framing.md', md, `Inspected ${w}×${h} (${is916 ? 'exact 9:16' : 'custom aspect'}).`, [{ label: 'Dimensions', value: `${w}×${h}` }, { label: '9:16', value: is916 ? 'Pass' : 'Offset' }]);
    }

    case 'video_chapter_cue_ripper': {
      const text = String(params.text || '');
      const matches = [...text.matchAll(/(?:^|\s)((?:\d{1,2}:)?\d{1,2}:\d{2})\s+([^\n]+)/g)];
      if (!matches.length) throw new ToolEngineError('No MM:SS or HH:MM:SS timestamps found.', 'NO_TIMESTAMPS', 'Include lines like "00:00 Intro".');
      const payload = JSON.stringify(matches.map((m) => ({ timestamp: m[1], title: m[2].trim() })), null, 2);
      const md = `# Extracted Video Chapters (${matches.length})\n\n\`\`\`json\n${payload}\n\`\`\``;
      return finishMarkdown('video-chapters.md', md, `Extracted ${matches.length} chapter timestamp(s).`, [{ label: 'Chapters', value: String(matches.length) }], payload, 'json', [{ filename: 'chapters.json', content: payload, mimeType: 'application/json', previewKind: 'json', label: 'Chapters JSON' }]);
    }

    case 'live_stream_latency_estimator': {
      const seg = Number(params.seg_sec || 4);
      const win = Number(params.window_segs || 3);
      const glass = seg * win + 1.5;
      const md = `# Live Stream Latency Budget\n\n- **Playlist Buffer:** \`${seg * win}s\` (${win} × ${seg}s)\n- **Estimated Glass-to-Glass Latency:** \`${glass.toFixed(1)}s\``;
      return finishMarkdown('stream-latency.md', md, `Estimated live latency: ${glass.toFixed(1)}s.`, [{ label: 'Latency', value: `${glass.toFixed(1)}s` }, { label: 'Buffer', value: `${seg * win}s` }]);
    }

    case 'media_bandwidth_calculator': {
      const kbps = Number(params.kbps || 4500);
      const mins = Number(params.minutes || 30);
      const mib = ((kbps * 1000) / 8) * (mins * 60) / (1024 * 1024);
      const md = `# Stream Storage & Bandwidth Budget\n\n- **Combined Bitrate:** \`${kbps} kbps\`\n- **Runtime:** \`${mins} minutes\`\n- **Estimated File Size:** \`${mib.toFixed(2)} MiB\` (\`${(mib / 1024).toFixed(3)} GiB\`)`;
      return finishMarkdown('bandwidth-budget.md', md, `${mins} min @ ${kbps} kbps = ${mib.toFixed(1)} MiB.`, [{ label: 'Size', value: `${mib.toFixed(1)} MiB` }, { label: 'GiB', value: `${(mib / 1024).toFixed(2)}` }]);
    }

    case 'video_schema_jsonld_extractor': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const blocks = [...diag.bodyText.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).filter((b) => b.includes('VideoObject'));
      const payload = JSON.stringify(blocks.map((b) => { try { return JSON.parse(b); } catch { return { raw: b.slice(0, 200) }; } }), null, 2);
      const md = `# VideoObject JSON-LD Extraction (${diag.finalUrl})\n\n\`\`\`json\n${payload}\n\`\`\``;
      return finishMarkdown('video-jsonld.md', md, `Found ${blocks.length} VideoObject block(s).`, [{ label: 'VideoObjects', value: String(blocks.length) }], payload, 'json');
    }

    case 'ffmpeg_remux_command_builder': {
      const src = String(params.source_ext || 'm3u8');
      const dst = String(params.target_ext || 'mp4');
      const bsf = (src === 'm3u8' || src === 'ts') && dst === 'mp4' ? '-bsf:a aac_adtstoasc ' : '';
      const fast = dst === 'mp4' ? '-movflags +faststart ' : '';
      const cmd = `ffmpeg -nostdin -i "input.${src}" -c copy ${bsf}${fast}"output.${dst}"`.trim();
      const md = `# Lossless FFmpeg Remux Command\n\n\`\`\`bash\n${cmd}\n\`\`\``;
      return finishMarkdown('ffmpeg-remux.md', md, `Generated lossless ${src.toUpperCase()} -> ${dst.toUpperCase()} remux command.`, [{ label: 'Transcode', value: 'None (-c copy)' }], cmd, 'bash');
    }

    case 'webvtt_srt_converter': {
      const raw = uploadedText ?? `1\n00:00:01,000 --> 00:00:03,500\nSolviqua precision subtitles.\n`;
      const target = String(params.target || 'vtt');
      let body: string;
      if (target === 'vtt') {
        body = raw.replace(/^\uFEFF/, '').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
        if (!body.trimStart().startsWith('WEBVTT')) body = `WEBVTT\n\n${body}`;
      } else {
        body = raw.replace(/^\uFEFF/, '').replace(/^WEBVTT\s*/i, '').replace(/(\d{2}:\d{2}:\d{2})\.(\d{3})/g, '$1,$2').trim();
      }
      const md = `# Converted Subtitle (${target.toUpperCase()})\n\n\`\`\`${target}\n${body}\n\`\`\``;
      return finishMarkdown('subtitle-converted.md', md, `Converted subtitle track to .${target}.`, [{ label: 'Target', value: target.toUpperCase() }], body, target, [{ filename: `converted.${target}`, content: body, mimeType: 'text/plain', previewKind: 'text', label: `Subtitle (.${target})` }]);
    }

    case 'safe_public_media_verifier': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      ensureNotDrm(diag.bodyText);
      const ctype = diag.headers['content-type'] || 'Unknown';
      const ar = diag.headers['accept-ranges'] || 'none';
      const md = `# Media Header Probe (${diag.finalUrl})\n\n- **HTTP Status:** ${diag.statusCode}\n- **Content-Type:** \`${ctype}\`\n- **Byte-Range Seek:** \`${ar}\`\n- **DRM Guard:** Clear`;
      return finishMarkdown('media-headers.md', md, `Probed ${diag.finalUrl}: ${ctype}.`, [{ label: 'HTTP', value: String(diag.statusCode) }, { label: 'Seekable', value: ar === 'bytes' ? 'Yes' : 'No' }]);
    }

    // =========================================================================
    // CATEGORY 05: WEB INTELLIGENCE & EXTRACTION
    // =========================================================================
    case 'llm_markdown_reader': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const body = htmlToMarkdown(diag.bodyText);
      const words = body.split(/\s+/).filter(Boolean).length;
      const tokens = Math.max(1, Math.round(words * 1.33));
      const md = `# ${diag.finalUrl}\n\n> HTTP ${diag.statusCode} · Confidence: ${diag.confidence} · ~${tokens} tokens\n\n${body}`;
      return finishMarkdown('page-reader.md', md, `Converted ${diag.finalUrl} to clean Markdown (${words} words, ~${tokens} tokens).`, [{ label: 'Words', value: String(words) }, { label: 'Est. Tokens', value: String(tokens) }, { label: 'Confidence', value: diag.confidence }], body, 'markdown');
    }

    case 'html_table_csv_extractor': {
      const { origin, htmlText } = await fetchOrInline(String(params.source || ''));
      const tbl = htmlText.match(/<table[^>]*>([\s\S]*?)<\/table>/i);
      if (!tbl) throw new ToolEngineError(`No <table> found in ${origin}.`, 'NO_TABLES_FOUND', 'Provide HTML containing a <table> element.');
      const rows = [...tbl[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((tr) =>
        [...tr[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((td) => td[1].replace(/<[^>]+>/g, '').trim())
      ).filter((r) => r.length > 0);
      const csvText = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
      const md = `# Extracted HTML Table (${rows.length} rows)\n\n\`\`\`csv\n${csvText}\n\`\`\``;
      return finishMarkdown('table-extract.md', md, `Extracted ${rows.length} row(s) into RFC-4180 CSV.`, [{ label: 'Rows', value: String(rows.length) }], csvText, 'csv', [{ filename: 'extracted-table.csv', content: csvText, mimeType: 'text/csv', previewKind: 'text', label: 'Extracted CSV' }]);
    }

    case 'flipbook_web_compiler': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const title = escapeHtml(diag.bodyText.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() || diag.finalUrl);
      const paras = htmlToMarkdown(diag.bodyText).split('\n\n').map((s) => s.trim()).filter(Boolean).slice(0, 12);
      const cards = paras.map((p, i) => `<section class="card" style="margin-bottom:16px"><span style="font-size:12px;color:#60A5FA;font-family:monospace">Page ${i + 1}</span><p style="margin-top:8px">${escapeHtml(p)}</p></section>`).join('');
      const doc = siteShell(title, '#2563EB', 'ltr', `<h1>${title}</h1><p>Source: ${escapeHtml(diag.finalUrl)}</p>${cards}`);
      return finishSiteHtml('reader-booklet.html', doc, `Compiled ${paras.length}-section HTML5 booklet from ${diag.finalUrl}.`, [{ label: 'Sections', value: String(paras.length) }]);
    }

    case 'rss_atom_og_parser': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const metas = [...diag.bodyText.matchAll(/<meta[^>]+(?:property|name)=["'](og:[^"']+|twitter:[^"']+)["'][^>]+content=["']([^"']*)["']/gi)];
      const feeds = [...diag.bodyText.matchAll(/<link[^>]+type=["']application\/(?:rss|atom)\+xml["'][^>]+href=["']([^"']+)["']/gi)];
      const md = `# OpenGraph & Feed Inspection (${diag.finalUrl})\n\n- **Social Tags:** ${metas.length}\n- **Feeds:** ${feeds.length}\n\n` + metas.map((m) => `- \`${m[1]}\`: ${m[2]}`).join('\n');
      return finishMarkdown('og-feed-audit.md', md, `Audited ${metas.length} social tag(s) and ${feeds.length} feed link(s).`, [{ label: 'Social Tags', value: String(metas.length) }, { label: 'Feeds', value: String(feeds.length) }]);
    }

    case 'rss_feed_json_digest': {
      const raw = uploadedText ?? `<rss version="2.0"><channel><title>Acme Engineering</title><item><title>Zero-Downtime Migrations</title><link>https://example.com/posts/1</link></item><item><title>SSRF Defense in Depth</title><link>https://example.com/posts/2</link></item></channel></rss>`;
      const items = [...raw.matchAll(/<(?:item|entry)>([\s\S]*?)<\/(?:item|entry)>/gi)].map((m) => ({
        title: (m[1].match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || 'Untitled').trim(),
        link: (m[1].match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1] || m[1].match(/<link[^>]+href=["']([^"']+)["']/i)?.[1] || '').trim(),
      }));
      const payload = JSON.stringify(items, null, 2);
      const md = `# Parsed Feed Items (${items.length})\n\n\`\`\`json\n${payload}\n\`\`\``;
      return finishMarkdown('feed-digest.md', md, `Parsed ${items.length} feed entry item(s).`, [{ label: 'Entries', value: String(items.length) }], payload, 'json');
    }

    case 'gallery_media_collector': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const imgs = [...diag.bodyText.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map((m) => resolveHref(m[1], diag.finalUrl)).filter(Boolean);
      const css = [...diag.bodyText.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["']/gi)].map((m) => resolveHref(m[1], diag.finalUrl)).filter(Boolean);
      const md = `# Asset Inventory (${diag.finalUrl})\n\n- **Images:** ${imgs.length}\n- **Stylesheets:** ${css.length}\n\n` + [...imgs, ...css].slice(0, 40).map((u) => `- \`${u}\``).join('\n');
      return finishMarkdown('asset-inventory.md', md, `Cataloged ${imgs.length} image(s) and ${css.length} stylesheet(s).`, [{ label: 'Images', value: String(imgs.length) }, { label: 'CSS Files', value: String(css.length) }]);
    }

    case 'structured_jsonld_extractor': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const blocks = [...diag.bodyText.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => {
        try { return JSON.parse(m[1]); } catch { return { raw: m[1].trim().slice(0, 200) }; }
      });
      const payload = JSON.stringify(blocks, null, 2);
      const md = `# JSON-LD Schema Extraction (${diag.finalUrl})\n\n\`\`\`json\n${payload}\n\`\`\``;
      return finishMarkdown('jsonld-extract.md', md, `Parsed ${blocks.length} JSON-LD block(s).`, [{ label: 'Schemas', value: String(blocks.length) }], payload, 'json');
    }

    case 'sitemap_url_crawler': {
      const { htmlText } = await fetchOrInline(String(params.source || ''));
      const locs = [...htmlText.matchAll(/<loc[^>]*>([\s\S]*?)<\/loc>/gi)].map((m) => m[1].trim());
      const md = `# Sitemap URL Inventory (${locs.length})\n\n` + (locs.length ? locs.slice(0, 100).map((u) => `- \`${u}\``).join('\n') : '_No `<loc>` entries found._');
      return finishMarkdown('sitemap-urls.md', md, `Extracted ${locs.length} URL(s) from sitemap.`, [{ label: 'URLs', value: String(locs.length) }]);
    }

    case 'robots_directive_simulator': {
      const robots = String(params.robots || '');
      const testPath = `/${String(params.test_path || '/').replace(/^\/+/, '')}`;
      const matched: Array<{ len: number; act: string; rule: string }> = [];
      for (const ln of robots.split(/\r?\n/)) {
        const clean = ln.split('#')[0].trim();
        const m = clean.match(/^(Allow|Disallow)\s*:\s*(\S*)$/i);
        if (m && m[2] && testPath.startsWith(m[2])) {
          matched.push({ len: m[2].length, act: m[1].toUpperCase(), rule: m[2] });
        }
      }
      matched.sort((a, b) => b.len - a.len);
      const verdict = matched[0]?.act === 'DISALLOW' ? 'Blocked (Disallow)' : 'Allowed';
      const md = `# Robots.txt Simulation (\`${testPath}\`)\n\n- **Verdict:** **${verdict}**\n- **Winning Rule:** ${matched[0] ? `\`${matched[0].act}: ${matched[0].rule}\`` : 'Default Allow'}`;
      return finishMarkdown('robots-sim.md', md, `Path \`${testPath}\` -> ${verdict}.`, [{ label: 'Path', value: testPath }, { label: 'Verdict', value: verdict }]);
    }

    case 'tech_stack_fingerprinter': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const signals: string[] = [];
      if (diag.headers.server) signals.push(`Server: \`${diag.headers.server}\``);
      if (diag.headers['cf-ray']) signals.push('CDN: Cloudflare Edge');
      if (diag.bodyText.includes('__NEXT_DATA__')) signals.push('Framework: Next.js');
      if (diag.bodyText.includes('wp-content')) signals.push('CMS: WordPress');
      const md = `# Tech-Stack Fingerprint (${diag.finalUrl})\n\n` + (signals.length ? signals.map((s) => `- ${s}`).join('\n') : '- Static / Minimal Origin (No framework fingerprints exposed)');
      return finishMarkdown('tech-stack.md', md, `Fingerprinted ${diag.finalUrl} (${signals.length} signal(s)).`, [{ label: 'Signals', value: String(signals.length) }, { label: 'HTTP', value: String(diag.statusCode) }]);
    }

    case 'heading_outline_mapper': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const hs = [...diag.bodyText.matchAll(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => [Number(m[1]), m[2].replace(/<[^>]+>/g, '').trim()] as const);
      const h1s = hs.filter(([l]) => l === 1).length;
      let skips = 0;
      for (let i = 1; i < hs.length; i++) if (hs[i][0] - hs[i - 1][0] > 1) skips++;
      const md = `# Heading Outline (${diag.finalUrl})\n\n- **Total Headings:** ${hs.length}\n- **H1 Count:** ${h1s}\n- **Skipped Levels:** ${skips}\n\n` + hs.slice(0, 40).map(([l, t]) => `${'  '.repeat(l - 1)}- **H${l}:** ${t}`).join('\n');
      return finishMarkdown('heading-tree.md', md, `Mapped ${hs.length} heading(s) (${h1s} H1, ${skips} skip(s)).`, [{ label: 'Headings', value: String(hs.length) }, { label: 'Skips', value: String(skips) }]);
    }

    case 'link_graph_extractor': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const baseHost = new URL(diag.finalUrl).hostname.toLowerCase();
      const internal: string[] = [];
      const external: string[] = [];
      for (const m of diag.bodyText.matchAll(/<a[^>]+href=["']([^"']+)["']/gi)) {
        const h = m[1];
        if (/^(#|mailto:|tel:|javascript:)/i.test(h)) continue;
        try {
          const abs = new URL(h, diag.finalUrl);
          if (abs.hostname.toLowerCase() === baseHost) internal.push(abs.toString());
          else external.push(abs.toString());
        } catch { /* skip malformed href */ }
      }
      const md = `# Link Graph (${diag.finalUrl})\n\n- **Internal Links:** ${internal.length}\n- **External Links:** ${external.length}\n\n` + [...internal.slice(0, 15), ...external.slice(0, 15)].map((u) => `- \`${u}\``).join('\n');
      return finishMarkdown('link-graph.md', md, `Found ${internal.length} internal and ${external.length} external link(s).`, [{ label: 'Internal', value: String(internal.length) }, { label: 'External', value: String(external.length) }]);
    }

    case 'webpage_readability_token_counter': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const clean = htmlToMarkdown(diag.bodyText);
      const words = clean.split(/\s+/).filter(Boolean).length;
      const tokens = Math.max(1, Math.round(words * 1.33));
      const readMin = (words / 220).toFixed(1);
      const md = `# Web Readability & Token Budget (${diag.finalUrl})\n\n- **Words:** ${words}\n- **Estimated LLM Tokens:** ~${tokens}\n- **Reading Time:** ${readMin} min`;
      return finishMarkdown('token-budget.md', md, `${words} words (~${tokens} tokens, ${readMin} min read).`, [{ label: 'Words', value: String(words) }, { label: 'Tokens', value: `~${tokens}` }]);
    }

    case 'favicon_manifest_inspector': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const icons = [...diag.bodyText.matchAll(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/gi)].map((m) => resolveHref(m[1], diag.finalUrl)).filter(Boolean);
      const manifests = [...diag.bodyText.matchAll(/<link[^>]+rel=["']manifest["'][^>]+href=["']([^"']+)["']/gi)].map((m) => resolveHref(m[1], diag.finalUrl)).filter(Boolean);
      const md = `# Favicon & PWA Manifest Report (${diag.finalUrl})\n\n- **Icons:** ${icons.length}\n- **Manifests:** ${manifests.length}\n\n` + [...icons, ...manifests].map((u) => `- \`${u}\``).join('\n');
      return finishMarkdown('favicon-manifest.md', md, `Found ${icons.length} icon link(s) and ${manifests.length} manifest(s).`, [{ label: 'Icons', value: String(icons.length) }, { label: 'Manifests', value: String(manifests.length) }]);
    }

    case 'contact_pattern_extractor': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const mailtos = Array.from(new Set([...diag.bodyText.matchAll(/mailto:([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g)].map((m) => m[1])));
      const tels = Array.from(new Set([...diag.bodyText.matchAll(/tel:([+0-9()-]{7,20})/g)].map((m) => m[1])));
      const md = `# Explicit Contact Endpoints (${diag.finalUrl})\n\n- **Mailto:** ${mailtos.length}\n- **Tel:** ${tels.length}\n\n` + [...mailtos, ...tels].map((x) => `- \`${x}\``).join('\n');
      return finishMarkdown('contacts-extract.md', md, `Found ${mailtos.length} mailto and ${tels.length} tel endpoint(s).`, [{ label: 'Mailto', value: String(mailtos.length) }, { label: 'Tel', value: String(tels.length) }]);
    }

    case 'html_plaintext_stripper': {
      const raw = uploadedText ?? `<article><h1>Acme Studio Docs</h1><script>ignore()</script><p>Clean deterministic text extraction.</p></article>`;
      const plain = raw.replace(/<(script|style|noscript)[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const md = `# Stripped Plaintext (${plain.length} chars)\n\n${plain}`;
      return finishMarkdown('plaintext.md', md, `Stripped HTML to ${plain.length} characters.`, [{ label: 'Characters', value: String(plain.length) }], plain, 'text', [{ filename: 'clean.txt', content: plain, mimeType: 'text/plain', previewKind: 'text', label: 'Plaintext (.txt)' }]);
    }

    case 'css_token_palette_scraper': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const vars = Array.from(new Set([...diag.bodyText.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;}{]+)/g)].map((m) => `${m[1]}: ${m[2].trim()}`)));
      const hexes = Array.from(new Set([...diag.bodyText.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toUpperCase())));
      const md = `# CSS Palette & Token Extraction (${diag.finalUrl})\n\n- **CSS Vars:** ${vars.length}\n- **Hex Colors:** ${hexes.length}\n\n` + vars.slice(0, 20).map((v) => `- \`${v}\``).join('\n');
      return finishMarkdown('css-tokens-scraped.md', md, `Extracted ${vars.length} CSS var(s) and ${hexes.length} hex color(s).`, [{ label: 'CSS Vars', value: String(vars.length) }, { label: 'Hex Colors', value: String(hexes.length) }]);
    }

    case 'http_redirect_cache_tracer': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const md = `# HTTP Cache & Origin Diagnostic (${diag.finalUrl})\n\n- **Status:** ${diag.statusCode} (${diag.elapsedMs} ms)\n- **Cache-Control:** \`${diag.headers['cache-control'] || 'Not set'}\`\n- **ETag:** \`${diag.headers.etag || 'Not set'}\``;
      return finishMarkdown('http-cache-trace.md', md, `HTTP ${diag.statusCode} · Cache-Control: ${diag.headers['cache-control'] || 'None'}.`, [{ label: 'Status', value: String(diag.statusCode) }, { label: 'Latency', value: `${diag.elapsedMs} ms` }]);
    }

    case 'web_table_list_jsonizer': {
      const raw = String(params.html || '');
      const items = [...raw.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
      const payload = JSON.stringify({ count: items.length, items }, null, 2);
      const md = `# Extracted JSON List (${items.length} items)\n\n\`\`\`json\n${payload}\n\`\`\``;
      return finishMarkdown('list-extract.md', md, `Converted ${items.length} HTML item(s) to JSON.`, [{ label: 'Items', value: String(items.length) }], payload, 'json', [{ filename: 'items.json', content: payload, mimeType: 'application/json', previewKind: 'json', label: 'JSON Output' }]);
    }

    case 'page_payload_budget_analyzer': {
      const diag = await guardFetch(String(params.url || 'https://example.com'));
      const kb = Buffer.byteLength(diag.bodyText, 'utf-8') / 1024;
      const scripts = (diag.bodyText.match(/<script\b/gi) || []).length;
      const grade = kb < 50 && scripts < 8 ? 'A (Lean)' : kb < 150 ? 'B (Moderate)' : 'C (Heavy)';
      const md = `# Payload Budget Report (${diag.finalUrl})\n\n- **HTML Weight:** \`${kb.toFixed(2)} KiB\`\n- **Script Tags:** ${scripts}\n- **Budget Grade:** **${grade}**`;
      return finishMarkdown('payload-budget.md', md, `HTML weight ${kb.toFixed(1)} KiB · Grade ${grade}.`, [{ label: 'HTML KiB', value: kb.toFixed(1) }, { label: 'Grade', value: grade.split(' ')[0] }]);
    }

    // =========================================================================
    // CATEGORY 06: NO-CODE WEBSITE & LANDING BUILDER (19 NEW TOOLS)
    // =========================================================================
    case 'link_in_bio_studio': {
      const name = escapeHtml(String(params.name || 'Acme Studio').slice(0, 80));
      const bio = escapeHtml(String(params.bio || 'Design systems and engineering notes.').slice(0, 180));
      const accent = safeHex(params.accent, '#2563EB');
      const items = [
        ['Featured Case Studies', 'https://example.com/work'],
        ['Documentation Portal', 'https://example.com/docs'],
        ['Schedule Consultation', 'https://example.com/contact'],
      ]
        .map(([l, u]) => `<a class="linkcard" href="${u}"><span>${escapeHtml(l)}</span><span>&rarr;</span></a>`)
        .join('');
      const doc = siteShell(
        name,
        accent,
        'ltr',
        `<div style="max-width:460px;margin:20px auto;text-align:center"><div style="width:68px;height:68px;border-radius:18px;background:${accent};margin:0 auto 16px;display:grid;place-items:center;font-weight:700;font-size:24px">${name.slice(0, 2).toUpperCase()}</div><h1>${name}</h1><p>${bio}</p><div style="display:grid;gap:12px;margin-top:24px">${items}</div></div>`,
        '.linkcard{display:flex;justify-content:space-between;align-items:center;padding:15px 18px;border-radius:12px;background:#0B1326;border:1px solid rgba(148,163,184,.2);color:#F8FAFC;text-decoration:none;font-weight:600}'
      );
      return finishSiteHtml('link-in-bio.html', doc, `Built responsive Link-in-Bio page for ${name}.`, [{ label: 'Links', value: '3' }, { label: 'Accent', value: accent }]);
    }

    case 'waitlist_coming_soon_builder': {
      const prod = escapeHtml(String(params.product || 'Northstar Analytics').slice(0, 80));
      const eta = escapeHtml(String(params.eta || 'Q3 2026').slice(0, 30));
      const doc = siteShell(`${prod} — Launching ${eta}`, '#2563EB', 'ltr', `<div style="padding:72px 0;max-width:640px"><span style="font-size:12px;color:#60A5FA;font-family:monospace">RELEASING ${eta}</span><h1 style="font-size:2.8rem;margin-top:10px">${prod} is arriving soon.</h1><p>Request early workspace access for your team.</p><form style="display:flex;gap:10px;margin-top:24px"><input type="email" placeholder="team@example.com" required style="flex:1;padding:12px 14px;border-radius:10px;border:1px solid rgba(148,163,184,.25);background:#0B1326;color:#fff"/><button class="btn" type="submit">Join Waitlist</button></form></div>`);
      return finishSiteHtml('waitlist.html', doc, `Built waitlist page for ${prod} (${eta}).`, [{ label: 'Target', value: eta }]);
    }

    case 'changelog_release_hub': {
      const prod = escapeHtml(String(params.product || 'Acme Cloud').slice(0, 80));
      const ver = escapeHtml(String(params.version || 'v2.4.0').slice(0, 24));
      const doc = siteShell(`${prod} Changelog`, '#2563EB', 'ltr', `<h1>${prod} Changelog</h1><p>Chronological engineering updates.</p><div class="card" style="margin-top:24px"><span style="font-family:monospace;color:#60A5FA">${ver} · Latest</span><h2 style="margin-top:6px">Streaming Telemetry & RTL Support</h2><p>Added live SSE progress pipelines and automatic RTL layout switching.</p></div>`);
      return finishSiteHtml('changelog.html', doc, `Generated changelog hub for ${prod} (${ver}).`, [{ label: 'Version', value: ver }]);
    }

    case 'pricing_tier_matrix_builder': {
      const cur = escapeHtml(String(params.currency || '$').slice(0, 4));
      const pro = Number(params.pro_price || 49);
      const tiers = [
        ['Starter', `${cur}${Math.max(9, Math.floor(pro / 3))}`, 'Essential solo tools'],
        ['Pro Studio', `${cur}${pro}`, 'Full team telemetry'],
        ['Enterprise', 'Custom', 'Dedicated self-hosted'],
      ]
        .map(([t, p, d], i) => `<div class="card" style="${i === 1 ? 'border-color:#2563EB' : ''}"><h3>${t}</h3><div style="font-size:2rem;font-weight:700;margin:8px 0">${p}</div><p>${d}</p><a class="btn" href="#start">Select ${t}</a></div>`)
        .join('');
      const doc = siteShell('Pricing Matrix', '#2563EB', 'ltr', `<h1>Transparent Pricing</h1><p>Predictable plans tailored for teams.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px;margin-top:24px">${tiers}</div>`);
      return finishSiteHtml('pricing-grid.html', doc, `Generated 3-tier pricing matrix (Pro ${cur}${pro}/mo).`, [{ label: 'Tiers', value: '3' }, { label: 'Pro', value: `${cur}${pro}` }]);
    }

    case 'documentation_portal_shell': {
      const proj = escapeHtml(String(params.project || 'Acme SDK').slice(0, 80));
      const ep = escapeHtml(String(params.endpoint || 'https://api.example.com/v1/status').slice(0, 140));
      const doc = siteShell(`${proj} Docs`, '#2563EB', 'ltr', `<div style="display:grid;grid-template-columns:220px 1fr;gap:28px"><aside class="card"><strong>${proj}</strong><ul style="list-style:none;padding:0;margin:16px 0 0;color:#94A3B8;font-size:.9rem;display:grid;gap:8px"><li>Quickstart</li><li>Authentication</li><li>API Reference</li></ul></aside><main><h1>Quickstart Guide</h1><p>Integrate ${proj} cleanly with one HTTP request.</p><pre style="background:#0B1326;border:1px solid rgba(148,163,184,.2);padding:16px;border-radius:12px;overflow:auto">curl -s ${ep}</pre></main></div>`);
      return finishSiteHtml('docs-portal.html', doc, `Scaffolded documentation portal for ${proj}.`, [{ label: 'Layout', value: 'Sidebar + Prose' }]);
    }

    case 'digital_product_sales_page': {
      const title = escapeHtml(String(params.title || 'Design Token System Kit').slice(0, 90));
      const price = escapeHtml(String(params.price || '$39').slice(0, 20));
      const doc = siteShell(title, '#2563EB', 'ltr', `<div class="card" style="padding:40px"><span style="color:#60A5FA;font-family:monospace">INSTANT DOWNLOAD · ${price}</span><h1 style="font-size:2.4rem;margin-top:8px">${title}</h1><p>Production-tested assets, clean source code, and lifetime updates.</p><a class="btn" href="#buy">Download Now (${price})</a></div>`);
      return finishSiteHtml('product-sales.html', doc, `Generated sales page for ${title} (${price}).`, [{ label: 'Price', value: price }]);
    }

    case 'agency_case_study_grid': {
      const studio = escapeHtml(String(params.studio || 'Acme Studio').slice(0, 80));
      const focus = escapeHtml(String(params.focus || 'Web Performance & Product Design').slice(0, 120));
      const doc = siteShell(`${studio} — Selected Work`, '#2563EB', 'ltr', `<h1>${studio}</h1><p>${focus}</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px;margin-top:24px"><article class="card"><h3>Fintech Onboarding Redesign</h3><p>+42% activation velocity in 6 weeks.</p></article><article class="card"><h3>Global Commerce Core</h3><p>Sub-1.2s LCP across 18 regions.</p></article></div>`);
      return finishSiteHtml('agency-portfolio.html', doc, `Built case-study portfolio for ${studio}.`, [{ label: 'Case Studies', value: '2' }]);
    }

    case 'event_webinar_registration': {
      const title = escapeHtml(String(params.title || 'Modern Web Systems Summit').slice(0, 100));
      const dt = escapeHtml(String(params.date || 'October 18 · 14:00 UTC').slice(0, 60));
      const doc = siteShell(title, '#2563EB', 'ltr', `<span style="color:#60A5FA;font-family:monospace">${dt}</span><h1 style="font-size:2.5rem;margin-top:8px">${title}</h1><p>Live engineering sessions, architectural Q&A, and blueprints.</p><a class="btn" href="#rsvp">Reserve Free Seat</a>`);
      return finishSiteHtml('event-rsvp.html', doc, `Built event registration page for ${title}.`, [{ label: 'Schedule', value: dt }]);
    }

    case 'newsletter_issue_archive': {
      const pub = escapeHtml(String(params.pub || 'Systems Dispatch').slice(0, 80));
      const issue = escapeHtml(String(params.issue || 'Issue #14: Zero-Bloat Architecture').slice(0, 120));
      const doc = siteShell(`${pub} — ${issue}`, '#2563EB', 'ltr', `<article style="max-width:65ch;margin:0 auto"><div style="color:#60A5FA;font-size:.85rem">${pub}</div><h1 style="font-size:2.2rem;margin-top:6px">${issue}</h1><p>Weekly synthesis on resilient web systems, accessibility, and local-first software craft.</p></article>`);
      return finishSiteHtml('newsletter-issue.html', doc, `Published editorial issue page for ${pub}.`, [{ label: 'Measure', value: '65ch' }]);
    }

    case 'minimal_cv_resume_site': {
      const role = escapeHtml(String(params.role || 'Principal Systems Engineer').slice(0, 80));
      const org = escapeHtml(String(params.org || 'Acme Studio').slice(0, 80));
      const doc = siteShell(`${role} — ${org}`, '#2563EB', 'ltr', `<h1>${role}</h1><p>${org} · Distributed Systems, Web Performance & Accessibility</p><div class="card"><h3>Core Capabilities</h3><p>TypeScript, Python FastAPI, WCAG 2.1 AA, Automated Telemetry Pipelines.</p></div>`);
      return finishSiteHtml('cv-profile.html', doc, `Generated clean CV micro-site for ${role}.`, [{ label: 'Role', value: role }]);
    }

    case 'restaurant_menu_microsite': {
      const venue = escapeHtml(String(params.venue || 'Harbor Roastery & Kitchen').slice(0, 80));
      const hrs = escapeHtml(String(params.hours || 'Daily · 08:00 – 22:00').slice(0, 60));
      const doc = siteShell(venue, '#2563EB', 'ltr', `<h1>${venue}</h1><p>${hrs}</p><div class="card"><h3>House Espresso · $4.50</h3><p>Single-origin roast pulled at 9 bars.</p><h3>Sourdough Tartine · $12.00</h3><p>Herb olive oil, roasted tomato, sea salt.</p></div>`);
      return finishSiteHtml('menu-site.html', doc, `Built QR-ready menu micro-site for ${venue}.`, [{ label: 'Hours', value: hrs }]);
    }

    case 'app_download_showcase': {
      const app = escapeHtml(String(params.app || 'Pulse Workspace').slice(0, 80));
      const plat = escapeHtml(String(params.platform || 'Web & Desktop PWA').slice(0, 40));
      const doc = siteShell(app, '#2563EB', 'ltr', `<h1>${app}</h1><p>Available natively for ${plat}.</p><a class="btn" href="#install">Install ${app}</a>`);
      return finishSiteHtml('app-showcase.html', doc, `Generated app showcase page for ${app}.`, [{ label: 'Target', value: plat }]);
    }

    case 'status_uptime_notice_page': {
      const svc = escapeHtml(String(params.service || 'Acme API Cloud').slice(0, 80));
      const state = String(params.state || 'operational');
      const col = state === 'operational' ? '#10B981' : '#F59E0B';
      const msg = state === 'operational' ? 'All Systems Operational' : 'Scheduled Maintenance Window';
      const doc = siteShell(`${svc} Status`, col, 'ltr', `<h1>${svc} Status</h1><div class="card" style="border-color:${col}"><strong style="color:${col}">${msg}</strong><p style="margin-top:8px">API Gateway, Worker Pool, and Edge Cache verified healthy.</p></div>`);
      return finishSiteHtml('status-page.html', doc, `Generated status page for ${svc}.`, [{ label: 'State', value: state }]);
    }

    case 'faq_help_center_builder': {
      const brand = escapeHtml(String(params.brand || 'Acme Studio').slice(0, 80));
      const email = escapeHtml(String(params.email || 'support@example.com').slice(0, 100));
      const doc = siteShell(`${brand} Help Center`, '#2563EB', 'ltr', `<h1>${brand} Help Center</h1><p>Direct answers without tracking. Contact: ${email}</p><details class="card" open><summary style="font-weight:600;cursor:pointer">How are uploaded files handled?</summary><p style="margin-top:10px">Files live in isolated per-job workspaces and auto-expire after 60 minutes.</p></details>`);
      return finishSiteHtml('help-center.html', doc, `Built accessible FAQ center for ${brand}.`, [{ label: 'Contact', value: email }]);
    }

    case 'podcast_show_landing': {
      const show = escapeHtml(String(params.show || 'Systems & Craft').slice(0, 80));
      const host = escapeHtml(String(params.host || 'Acme Media').slice(0, 80));
      const doc = siteShell(show, '#2563EB', 'ltr', `<h1>${show}</h1><p>Hosted by ${host} · Engineering & design conversations.</p><div class="card"><h3>Episode 01 · Local-First Architecture</h3><p>18 min · Uncompressed stereo master.</p></div>`);
      return finishSiteHtml('podcast-site.html', doc, `Built podcast micro-site for '${show}'.`, [{ label: 'Publisher', value: host }]);
    }

    case 'studio_listing_showcase': {
      const title = escapeHtml(String(params.title || 'Northlight Architectural Loft').slice(0, 90));
      const specs = escapeHtml(String(params.specs || '2,400 sq ft · Fiber 10G').slice(0, 120));
      const doc = siteShell(title, '#2563EB', 'ltr', `<h1>${title}</h1><p>${specs}</p><div class="card"><p>Available for editorial production and team workshops.</p><a class="btn" href="#inquire">Request Availability</a></div>`);
      return finishSiteHtml('space-listing.html', doc, `Generated listing page for ${title}.`, [{ label: 'Specs', value: specs.slice(0, 32) }]);
    }

    case 'readme_to_site_builder': {
      const raw = uploadedText ?? `# Acme Toolkit\n\nFast deterministic utilities for modern web engineering.\n\n- Zero runtime bloat\n- Pure static export`;
      const blocks = raw.split(/\r?\n/).map((ln) => ln.trim()).filter(Boolean).map((s) => {
        if (s.startsWith('# ')) return `<h1>${escapeHtml(s.slice(2))}</h1>`;
        if (s.startsWith('## ')) return `<h2>${escapeHtml(s.slice(3))}</h2>`;
        if (s.startsWith('- ')) return `<div class="card" style="padding:12px 16px;margin-bottom:8px">${escapeHtml(s.slice(2))}</div>`;
        return `<p>${escapeHtml(s)}</p>`;
      });
      const doc = siteShell('Open Source Project', '#2563EB', 'ltr', blocks.join(''));
      return finishSiteHtml('readme-site.html', doc, `Compiled README Markdown (${blocks.length} blocks) into HTML5 site.`, [{ label: 'Blocks', value: String(blocks.length) }]);
    }

    case 'multilingual_rtl_ltr_microsite': {
      const lang = String(params.lang || 'ar');
      const brand = escapeHtml(String(params.brand || 'Acme Studio').slice(0, 80));
      const direction: 'ltr' | 'rtl' = lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr';
      const copyMap: Record<string, [string, string]> = {
        ar: ['أطلق منتجاتك الرقمية بثقة وأداء عالٍ.', 'ابدأ الآن'],
        ur: ['تیز رفتار اور محفوظ ڈیجیٹل مصنوعات لانچ کریں۔', 'آغاز کریں'],
        en: ['Launch fast, accessible digital products.', 'Get Started'],
        es: ['Lanza productos digitales rápidos y accesibles.', 'Comenzar'],
        fr: ['Lancez des produits numériques rapides et accessibles.', 'Commencer'],
      };
      const [lead, cta] = copyMap[lang] || copyMap.en;
      const doc = siteShell(brand, '#2563EB', direction, `<h1>${brand}</h1><p style="font-size:1.2rem">${lead}</p><a class="btn" href="#go">${cta}</a>`);
      return finishSiteHtml(`campaign-${lang}.html`, doc, `Generated ${lang.toUpperCase()} (${direction.toUpperCase()}) micro-site for ${brand}.`, [{ label: 'Language', value: lang.toUpperCase() }, { label: 'Direction', value: direction.toUpperCase() }]);
    }

    case 'static_error_maintenance_kit': {
      const code = escapeHtml(String(params.code || '404').slice(0, 10));
      const brand = escapeHtml(String(params.brand || 'Acme Studio').slice(0, 80));
      const title = code === '404' ? 'Page Not Found' : 'Scheduled Maintenance';
      const doc = siteShell(`${code} · ${brand}`, '#2563EB', 'ltr', `<div style="padding:80px 0;text-align:center"><div style="font-family:monospace;font-size:3.5rem;font-weight:700;color:#60A5FA">${code}</div><h1>${title}</h1><p>${brand} could not locate that route or is performing a brief upgrade.</p><a class="btn" href="/">Return Home</a></div>`);
      return finishSiteHtml(`http-${code}.html`, doc, `Generated HTTP ${code} fallback page for ${brand}.`, [{ label: 'HTTP Code', value: code }, { label: 'Brand', value: brand }]);
    }

    default:
      return null;
  }
}
