import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_TOOLS, CATEGORIES, PHASE0_TOOLS } from './catalog';
import { PHASE1_TOOLS } from './phase1Catalog';
import { PHASE2_TOOLS } from './phase2Catalog';
import { PHASE3_TOOLS } from './phase3Catalog';
import { PHASE4_TOOLS } from './phase4Catalog';
import { PHASE5_TOOLS } from './phase5Catalog';
import { PHASE6_TOOLS } from './phase6Catalog';
import { PHASE7_TOOLS } from './phase7Catalog';
import { PHASE8_TOOLS } from './phase8Catalog';
import { PHASE9_TOOLS } from './phase9Catalog';
import { PHASE10_TOOLS } from './phase10Catalog';
import { decodePcmWav, demoVoiceSignal, encodePcmWav, executePhase1Tool } from './phase1Executors';
import { executePhase2Tool, type PublicFetcher } from './phase2Executors';
import { buildZipBuffer, executePhase3Tool } from './phase3Executors';
import { executePhase4Tool } from './phase4Executors';
import { executePhase5Tool } from './phase5Executors';
import { executePhase6Tool } from './phase6Executors';
import { executePhase7Tool } from './phase7Executors';
import { executePhase8Tool } from './phase8Executors';
import { executePhase9Tool } from './phase9Executors';
import { executePhase10Tool } from './phase10Executors';
import {
  ToolEngineError,
  analyzeAdversarialResponse,
  autoFixContrast,
  buildLandingHtml,
  computeContrastRatio,
  detectDrmContent,
  optimizeSvgContent,
  runAssistQuery,
  validatePublicUrl,
} from './engine';

test('catalog defines exactly 30 distinct categories totaling 600 planned tools', () => {
  assert.equal(CATEGORIES.length, 30);
  const slugs = new Set(CATEGORIES.map((c) => c.slug));
  assert.equal(slugs.size, 30);
  const planned = CATEGORIES.reduce((sum, c) => sum + c.plannedCount, 0);
  assert.equal(planned, 600);
});

test('Phase 0 covers all 4 interactive UX modes', () => {
  const modes = new Set(PHASE0_TOOLS.map((t) => t.uiMode));
  assert.deepEqual(modes, new Set(['guided_wizard', 'drop_canvas', 'spotlight_bar', 'live_workbench']));
});

test('All Phases 0-10 register exact 600 unique tools (exact 20 per category across all 30 categories)', () => {
  assert.equal(PHASE1_TOOLS.length, 60);
  assert.equal(PHASE2_TOOLS.length, 59);
  assert.equal(PHASE3_TOOLS.length, 59);
  assert.equal(PHASE4_TOOLS.length, 60);
  assert.equal(PHASE5_TOOLS.length, 60);
  assert.equal(PHASE6_TOOLS.length, 58);
  assert.equal(PHASE7_TOOLS.length, 60);
  assert.equal(PHASE8_TOOLS.length, 60);
  assert.equal(PHASE9_TOOLS.length, 60);
  assert.equal(PHASE10_TOOLS.length, 60);
  assert.equal(ALL_TOOLS.length, 600);

  const ids = new Set(ALL_TOOLS.map((t) => t.id));
  assert.equal(ids.size, 600);

  for (const cat of CATEGORIES) {
    const inCat = ALL_TOOLS.filter((t) => t.category === cat.slug);
    assert.equal(inCat.length, 20, `Expected 20 tools in ${cat.slug}, got ${inCat.length}`);
  }

  for (const tool of ALL_TOOLS) {
    assert.match(tool.id, /^[a-z0-9_]+$/);
    assert.ok(tool.steps.length >= 1, `${tool.id} must have at least 1 interactive step`);
    for (const cid of tool.companionIds) {
      assert.ok(ids.has(cid), `${tool.id} references unknown companion ${cid}`);
    }
  }

  const phase1Cats = ['ai_visual_studio', 'ai_video_motion', 'voice_audio_mastering'];
  for (const slug of phase1Cats) {
    const inCat = PHASE1_TOOLS.filter((t) => t.category === slug);
    assert.equal(inCat.length, 20, `Expected 20 tools in ${slug}, got ${inCat.length}`);
  }

  for (const tool of PHASE1_TOOLS) {
    assert.match(tool.id, /^[a-z0-9_]+$/);
    assert.ok(tool.steps.length >= 1, `${tool.id} must have at least 1 interactive step`);
    for (const cid of tool.companionIds) {
      assert.ok(ids.has(cid), `${tool.id} references unknown companion ${cid}`);
    }
    for (const step of tool.steps) {
      for (const ctrl of step.controls) {
        if (['visual_cards', 'swatch_pills', 'chip_select', 'toggle_pills'].includes(ctrl.kind)) {
          assert.ok((ctrl.options?.length ?? 0) >= 2, `${tool.id}.${ctrl.name} needs >= 2 options`);
        }
      }
    }
  }
});

test('16-bit PCM WAV encoder/decoder round-trips cleanly and rejects corrupt headers', () => {
  const signal = demoVoiceSignal(22050, 0.25);
  const wav = encodePcmWav(22050, 1, signal);
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');

  const decoded = decodePcmWav(wav);
  assert.equal(decoded.sampleRate, 22050);
  assert.equal(decoded.channels, 1);
  assert.equal(decoded.samples.length, signal.length);
  for (let i = 0; i < 50; i++) {
    assert.ok(Math.abs(decoded.samples[i] - signal[i]) < 0.0002);
  }

  assert.throws(
    () => decodePcmWav(Buffer.from('NOT_A_WAV_FILE')),
    (err: unknown) => err instanceof ToolEngineError && err.code === 'INVALID_WAV'
  );
});

test('all 60 Phase 1 tool executors run cleanly and enforce validation errors', async () => {
  for (const tool of PHASE1_TOOLS) {
    const defaults: Record<string, unknown> = {};
    for (const step of tool.steps) {
      for (const ctrl of step.controls) {
        if (ctrl.defaultValue !== undefined) defaults[ctrl.name] = ctrl.defaultValue;
      }
    }
    for (const ctrl of tool.fineTune) {
      if (ctrl.defaultValue !== undefined) defaults[ctrl.name] = ctrl.defaultValue;
    }

    const out = await executePhase1Tool(tool.id, defaults);
    assert.ok(out !== null, `Executor returned null for ${tool.id}`);
    assert.ok(typeof out.result.summary === 'string' && out.result.summary.length > 0, `Missing summary for ${tool.id}`);
    assert.ok(out.artifacts.length >= 1, `Expected at least 1 artifact for ${tool.id}`);
  }

  await assert.rejects(
    () => executePhase1Tool('podcast_chapter_id3_builder', { chapters: 'bad chapter line without timestamp' }),
    (err: unknown) => err instanceof ToolEngineError && err.code === 'INVALID_CHAPTERS'
  );
});

test('SSRF guard blocks private, loopback, metadata, and non-HTTP URLs', () => {
  const blockedTargets = [
    'http://127.0.0.1/admin',
    'http://localhost:3000',
    'http://169.254.169.254/latest/meta-data/',
    'http://10.0.0.5/internal',
    'http://192.168.1.1/',
    'file:///etc/passwd',
    'javascript:alert(1)',
    'https://user:pass@example.com',
  ];

  for (const target of blockedTargets) {
    assert.throws(
      () => validatePublicUrl(target),
      (err: unknown) => err instanceof ToolEngineError && ['SSRF_BLOCKED', 'INVALID_URL_SCHEME', 'CREDENTIALS_IN_URL'].includes(err.code),
      `Expected SSRF/scheme guard to reject ${target}`
    );
  }

  assert.equal(validatePublicUrl('example.com'), 'https://example.com/');
});

test('DRM detector refuses Widevine and SAMPLE-AES manifests', () => {
  const res = detectDrmContent('#EXT-X-KEY:METHOD=SAMPLE-AES,KEYFORMAT="urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed"');
  assert.equal(res.isDrm, true);
  assert.equal(detectDrmContent('https://cdn.example.com/open-clip.mp4').isDrm, false);
});

test('adversarial response analyzer catches WAF walls, minimal portals, SPAs, and soft-404s', () => {
  const waf = analyzeAdversarialResponse('https://example.com', 403, { 'cf-mitigated': 'challenge' }, 'Just a moment... Cloudflare');
  assert.ok(waf.findings.some((f) => f.code === 'WAF_BOT_WALL'));
  assert.match(waf.confidence, /Low/);

  const google = analyzeAdversarialResponse('https://www.google.com', 200, {}, '<html><title>Google</title></html>');
  assert.ok(google.findings.some((f) => f.code === 'MINIMAL_SEARCH_PORTAL'));

  const spa = analyzeAdversarialResponse('https://app.example.com', 200, {}, '<html><body><div id="root"></div><script src="/a.js"></script></body></html>');
  assert.ok(spa.findings.some((f) => f.code === 'UNRENDERED_JS_SPA'));
});

test('WCAG contrast math and auto-fixer meet AA and AAA thresholds', () => {
  const darkRatio = computeContrastRatio('#93C5FD', '#060C1A');
  assert.ok(darkRatio >= 10, `Expected high contrast, got ${darkRatio}`);

  const fixed = autoFixContrast('#94A3B8', '#E2E8F0', 4.5);
  assert.ok(fixed.fixedRatio >= 4.5, `Expected auto-fixed ratio >= 4.5, got ${fixed.fixedRatio}`);
});

test('landing builder escapes HTML and honors RTL direction', () => {
  const html = buildLandingHtml({
    brand_name: 'Acme <script>alert(1)</script>',
    headline: 'Fast reliable tools',
    direction: 'rtl',
    accent: '#2563EB',
  });
  assert.ok(html.includes('dir="rtl"'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
});

test('SVG privacy optimizer strips metadata comments and script tags', () => {
  const res = optimizeSvgContent('<svg><!-- GPS 37.7,-122.4 --><script>bad()</script><rect width="10" height="10"/></svg>', 'compact');
  assert.equal(res.removedComments, 1);
  assert.ok(!res.cleaned.includes('GPS'));
  assert.ok(!res.cleaned.includes('<script>'));
});

test('Solviqua Assist detects Roman Urdu, Arabic, Phase 1 tools, and SSRF diagnostics', () => {
  const ur = runAssistQuery('image compress karna hai');
  assert.equal(ur.language, 'ur');
  assert.equal(ur.direction, 'rtl');
  assert.ok(ur.recommended_tools.some((t) => t.id === 'image_privacy_optimizer'));

  const ar = runAssistQuery('أريد فحص الموقع SEO');
  assert.equal(ar.language, 'ar');
  assert.equal(ar.direction, 'rtl');

  const logoAssist = runAssistQuery('vector logo kit');
  assert.ok(logoAssist.recommended_tools.some((t) => t.id === 'vector_logo_monogram_kit'));

  const audioAssist = runAssistQuery('binaural focus wav');
  assert.ok(audioAssist.recommended_tools.some((t) => t.id === 'binaural_focus_tone_synth'));

  const diag = runAssistQuery('Why was 127.0.0.1 blocked?', 'en', 'SSRF_BLOCKED');
  assert.ok(diag.diagnosis !== null);

  const tableAssist = runAssistQuery('extract html table csv');
  assert.ok(tableAssist.recommended_categories.some((c) => c.slug === 'web_intelligence'));
  assert.ok(tableAssist.recommended_tools.some((t) => t.id === 'html_table_csv_extractor'));

  const hlsAssist = runAssistQuery('hls m3u8 manifest');
  assert.ok(hlsAssist.recommended_categories.some((c) => c.slug === 'video_stream_downloader'));
});

test('Phase 2 registers 20/20 tools across Categories 04-06 with valid step schemas', () => {
  assert.equal(ALL_TOOLS.filter((t) => t.category === 'video_stream_downloader').length, 20);
  assert.equal(ALL_TOOLS.filter((t) => t.category === 'web_intelligence').length, 20);
  assert.equal(ALL_TOOLS.filter((t) => t.category === 'website_builder').length, 20);

  const ids = new Set(ALL_TOOLS.map((t) => t.id));
  for (const tool of PHASE2_TOOLS) {
    assert.match(tool.id, /^[a-z0-9_]+$/);
    assert.ok(tool.steps.length >= 1, `${tool.id} must have at least 1 interactive step`);
    for (const cid of tool.companionIds) {
      assert.ok(ids.has(cid), `${tool.id} references unknown companion ${cid}`);
    }
    for (const step of tool.steps) {
      for (const ctrl of step.controls) {
        if (['visual_cards', 'swatch_pills', 'chip_select', 'toggle_pills'].includes(ctrl.kind)) {
          assert.ok((ctrl.options?.length ?? 0) >= 2, `${tool.id}.${ctrl.name} needs >= 2 options`);
        }
      }
    }
  }
});

test('all 59 Phase 2 tool executors execute cleanly with offline mockFetcher and enforce adversarial guards', async () => {
  const sampleHtml = `<!doctype html>
  <html><head>
    <title>Acme Studio Reference</title>
    <meta property="og:image" content="/og.png" />
    <meta property="og:video" content="/demo.mp4" />
    <link rel="icon" href="/favicon.svg" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="stylesheet" href="/app.css" />
    <link rel="alternate" type="application/rss+xml" href="/feed.xml" />
    <script type="application/ld+json">{"@type":"VideoObject","name":"Acme Demo"}</script>
    <style>:root { --brand: #2563EB; }</style>
  </head><body>
    <h1>Acme Studio</h1><h2>Capabilities</h2>
    <p>Deterministic local tools for engineering teams.</p>
    <table><tr><th>Plan</th><th>Price</th></tr><tr><td>Pro</td><td>$49</td></tr></table>
    <ul><li>Fast Builds</li><li>SSRF Guard</li></ul>
    <img src="/hero.png" alt="Hero" />
    <video src="/clip.mp4"></video>
    <a href="/docs">Docs</a><a href="https://external.example.org/spec">Spec</a>
    <a href="mailto:support@example.com">Email</a><a href="tel:+15550100">Call</a>
    <rss><item><title>Update</title><link>https://example.com/u</link></item></rss>
    <urlset><url><loc>https://example.com/a</loc></url></urlset>
  </body></html>`;

  const mockFetcher: PublicFetcher = async (url: string) => ({
    finalUrl: url,
    statusCode: 200,
    elapsedMs: 12,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', server: 'nginx' },
    bodyText: sampleHtml,
    confidence: 'High',
  });

  for (const tool of PHASE2_TOOLS) {
    const defaults: Record<string, unknown> = {};
    for (const step of tool.steps) {
      for (const ctrl of step.controls) {
        if (ctrl.defaultValue !== undefined) defaults[ctrl.name] = ctrl.defaultValue;
      }
    }
    for (const ctrl of tool.fineTune) {
      if (ctrl.defaultValue !== undefined) defaults[ctrl.name] = ctrl.defaultValue;
    }

    const out = await executePhase2Tool(tool.id, defaults, undefined, mockFetcher);
    assert.ok(out !== null, `Phase 2 executor returned null for ${tool.id}`);
    assert.ok(typeof out.result.summary === 'string' && out.result.summary.length > 0, `Missing summary for ${tool.id}`);
    assert.ok(out.artifacts.length >= 1, `Expected >= 1 artifact for ${tool.id}`);
  }

  // Strict DRM refusal
  await assert.rejects(
    () =>
      executePhase2Tool(
        'hls_dash_stream_sniffer',
        { manifest: '#EXTM3U\n#EXT-X-KEY:METHOD=SAMPLE-AES,KEYFORMAT="urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed"' },
        undefined,
        mockFetcher
      ),
    (err: unknown) => err instanceof ToolEngineError && err.code === 'DRM_PROTECTED'
  );

  // SSRF guard even with injected mockFetcher
  for (const [tid, params] of [
    ['universal_public_video_downloader', { url: 'http://127.0.0.1/secret.mp4', mode: 'inspect' }],
    ['llm_markdown_reader', { url: 'http://169.254.169.254/latest/meta-data/' }],
  ] as const) {
    await assert.rejects(
      () => executePhase2Tool(tid, { ...params }, undefined, mockFetcher),
      (err: unknown) => err instanceof ToolEngineError && err.code === 'SSRF_BLOCKED'
    );
  }

  // Domain validation guards
  await assert.rejects(
    () => executePhase2Tool('dash_mpd_manifest_analyzer', { file_base64: Buffer.from('<html/>').toString('base64') }, undefined, mockFetcher),
    (err: unknown) => err instanceof ToolEngineError && err.code === 'INVALID_XML'
  );
  await assert.rejects(
    () => executePhase2Tool('html_table_csv_extractor', { source: '<p>No table</p>' }, undefined, mockFetcher),
    (err: unknown) => err instanceof ToolEngineError && err.code === 'NO_TABLES_FOUND'
  );
  await assert.rejects(
    () => executePhase2Tool('video_chapter_cue_ripper', { text: 'No chapter times here' }, undefined, mockFetcher),
    (err: unknown) => err instanceof ToolEngineError && err.code === 'NO_TIMESTAMPS'
  );

  // RTL + HTML escaping on multilingual_rtl_ltr_microsite
  const rtlOut = await executePhase2Tool(
    'multilingual_rtl_ltr_microsite',
    { lang: 'ar', brand: 'Acme <script>alert(1)</script>' },
    undefined,
    mockFetcher
  );
  const html = String(rtlOut?.result.preview_html || '');
  assert.ok(html.includes('dir="rtl"'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
});

test('Phase 3 registers 20/20 tools across Categories 07-09 with valid step schemas and companions', () => {
  assert.equal(ALL_TOOLS.filter((t) => t.category === 'wordpress_cms').length, 20);
  assert.equal(ALL_TOOLS.filter((t) => t.category === 'fullstack_pwa').length, 20);
  assert.equal(ALL_TOOLS.filter((t) => t.category === 'technical_seo_auditors').length, 20);

  const ids = new Set(ALL_TOOLS.map((t) => t.id));
  for (const tool of PHASE3_TOOLS) {
    assert.match(tool.id, /^[a-z0-9_]+$/);
    assert.ok(tool.steps.length >= 1, `${tool.id} must have at least 1 interactive step`);
    for (const cid of tool.companionIds) {
      assert.ok(ids.has(cid), `${tool.id} references unknown companion ${cid}`);
    }
    for (const step of tool.steps) {
      for (const ctrl of step.controls) {
        if (['visual_cards', 'swatch_pills', 'chip_select', 'toggle_pills'].includes(ctrl.kind)) {
          assert.ok((ctrl.options?.length ?? 0) >= 2, `${tool.id}.${ctrl.name} needs >= 2 options`);
        }
      }
    }
  }
});

test('pure-Node PKZIP builder emits valid zip headers and all 59 Phase 3 executors run cleanly', async () => {
  const zipBuf = buildZipBuffer([{ path: 'acme/theme.json', content: '{"version":3}' }]);
  assert.equal(zipBuf.readUInt32LE(0), 0x04034b50);
  assert.ok(zipBuf.includes(Buffer.from('acme/theme.json')));

  const sampleSeoHtml = `<!doctype html>
  <html lang="en"><head>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Acme Studio Reference Guide</title>
    <meta name="description" content="Self-hosted technical engineering benchmarks and architecture notes." />
    <meta property="og:title" content="Acme Studio" />
    <meta property="og:image" content="https://example.com/og.png" />
    <link rel="canonical" href="https://example.com/" />
    <link rel="alternate" hreflang="en" href="https://example.com/" />
    <link rel="alternate" hreflang="x-default" href="https://example.com/" />
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"Acme Studio"}</script>
  </head><body>
    <h1>Acme Studio</h1>
    <p>${'Engineering clarity and deterministic execution pipelines. '.repeat(25)}</p>
    <img src="/hero.webp" alt="Hero diagram" width="800" height="400" />
    <a href="/docs">Docs</a><a href="/pricing?utm_source=test">Pricing</a>
  </body></html>`;

  const mockFetcher: PublicFetcher = async (url: string) => ({
    finalUrl: url,
    statusCode: 200,
    elapsedMs: 14,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'strict-transport-security': 'max-age=63072000',
      'x-content-type-options': 'nosniff',
    },
    bodyText: url.endsWith('sitemap.xml')
      ? '<urlset><url><loc>https://example.com/</loc></url></urlset>'
      : url.endsWith('robots.txt')
        ? 'User-agent: *\nDisallow: /private/\nSitemap: https://example.com/sitemap.xml\n'
        : sampleSeoHtml,
    confidence: 'High',
  });

  for (const tool of PHASE3_TOOLS) {
    const defaults: Record<string, unknown> = {};
    for (const step of tool.steps) {
      for (const ctrl of step.controls) {
        if (ctrl.defaultValue !== undefined) defaults[ctrl.name] = ctrl.defaultValue;
      }
    }
    const out = await executePhase3Tool(tool.id, defaults, undefined, mockFetcher);
    assert.ok(out !== null, `Phase 3 executor returned null for ${tool.id}`);
    assert.ok(typeof out.result.summary === 'string' && out.result.summary.length > 0, `Missing summary for ${tool.id}`);
    assert.ok(out.artifacts.length >= 1, `Expected >= 1 artifact for ${tool.id}`);
  }

  // WordPress ZIP tools emit binary PKZIP artifacts
  for (const wpZipTool of ['wp_installable_theme_zip', 'wp_installable_plugin_zip', 'wp_gutenberg_block_json', 'wp_child_theme_generator']) {
    const res = await executePhase3Tool(wpZipTool, {});
    const zipArt = res?.artifacts.find((a) => a.filename.endsWith('.zip'));
    assert.ok(zipArt && Buffer.isBuffer(zipArt.content), `Missing binary zip artifact for ${wpZipTool}`);
    assert.equal((zipArt.content as Buffer).readUInt32LE(0), 0x04034b50);
  }

  // WP PHP auditor flags CSRF/capability/XSS vulnerabilities
  const badPhp = await executePhase3Tool('wp_nonce_capability_auditor', { php_code: "<?php $v = $_POST['x']; echo $v; ?>" });
  assert.match(String(badPhp?.result.markdown || ''), /CRITICAL/);

  // PWA auditor rejects invalid JSON
  await assert.rejects(
    () => executePhase3Tool('pwa_offline_cache_auditor', { manifest_json: '{bad json' }),
    (err: unknown) => err instanceof ToolEngineError && err.code === 'INVALID_JSON'
  );

  // SSRF guard + Adversarial edge cases across SEO tools
  await assert.rejects(
    () => executePhase3Tool('concurrent_broken_link_crawler', { url: 'http://127.0.0.1/admin' }, undefined, mockFetcher),
    (err: unknown) => err instanceof ToolEngineError && err.code === 'SSRF_BLOCKED'
  );
  await assert.rejects(
    () => executePhase3Tool('dns_spf_dmarc_seo_probe', { url: 'http://169.254.169.254/' }, undefined, mockFetcher),
    (err: unknown) => err instanceof ToolEngineError && err.code === 'SSRF_BLOCKED'
  );

  const portalFetcher: PublicFetcher = async (u) => ({
    finalUrl: u,
    statusCode: 200,
    elapsedMs: 10,
    headers: {},
    bodyText: '<html><head><title>Google</title></head><body><form><input name="q"/></form></body></html>',
    confidence: 'Medium (Context-Adjusted)',
  });
  const portalRes = await executePhase3Tool('soft_404_thin_content_detector', { url: 'https://www.google.com' }, undefined, portalFetcher);
  assert.ok((portalRes?.result.findings as Array<{ code: string }>).some((f) => f.code === 'MINIMAL_SEARCH_PORTAL'));

  const wafFetcher: PublicFetcher = async (u) => ({
    finalUrl: u,
    statusCode: 403,
    elapsedMs: 8,
    headers: { 'cf-mitigated': 'challenge' },
    bodyText: '<html><title>Just a moment...</title></html>',
    confidence: 'Low (Restricted)',
  });
  const wafRes = await executePhase3Tool('http_security_headers_grader', { url: 'https://protected.example.com' }, undefined, wafFetcher);
  assert.ok((wafRes?.result.findings as Array<{ code: string }>).some((f) => f.code === 'WAF_BOT_WALL'));

  // Assist intent routing for Phase 3 categories
  const wpAssist = runAssistQuery('wordpress plugin zip');
  assert.ok(wpAssist.recommended_categories.some((c) => c.slug === 'wordpress_cms'));
  const pwaAssist = runAssistQuery('fastapi docker compose');
  assert.ok(pwaAssist.recommended_categories.some((c) => c.slug === 'fullstack_pwa'));
  const seoAssist = runAssistQuery('broken link redirect chain tls');
  assert.ok(seoAssist.recommended_categories.some((c) => c.slug === 'technical_seo_auditors'));
});

test('Phase 4 registers 20/20 tools across Categories 10-12 with valid step schemas and companions', () => {
  assert.equal(ALL_TOOLS.filter((t) => t.category === 'seo_research_growth').length, 20);
  assert.equal(ALL_TOOLS.filter((t) => t.category === 'deep_research').length, 20);
  assert.equal(ALL_TOOLS.filter((t) => t.category === 'study_memory_lab').length, 20);

  const ids = new Set(ALL_TOOLS.map((t) => t.id));
  for (const tool of PHASE4_TOOLS) {
    assert.match(tool.id, /^[a-z0-9_]+$/);
    assert.ok(tool.steps.length >= 1, `${tool.id} must have at least 1 interactive step`);
    for (const cid of tool.companionIds) {
      assert.ok(ids.has(cid), `${tool.id} references unknown companion ${cid}`);
    }
    for (const step of tool.steps) {
      for (const ctrl of step.controls) {
        if (['visual_cards', 'swatch_pills', 'chip_select', 'toggle_pills'].includes(ctrl.kind)) {
          assert.ok((ctrl.options?.length ?? 0) >= 2, `${tool.id}.${ctrl.name} needs >= 2 options`);
        }
      }
    }
  }
});

test('all 60 Phase 4 tool executors run deterministically offline and enforce SSRF, math, and XSS rules', async () => {
  const mockFetcher: PublicFetcher = async (url: string) => {
    if (url.includes('api.crossref.org')) {
      return {
        finalUrl: url,
        statusCode: 200,
        elapsedMs: 11,
        headers: { 'content-type': 'application/json' },
        bodyText: JSON.stringify({
          message: {
            title: ['Deterministic Telemetry Systems'],
            author: [{ family: 'Chen', given: 'Alex' }],
            'published-print': { 'date-parts': [[2025]] },
            'container-title': ['Journal of Systems'],
          },
        }),
        confidence: 'High',
      };
    }
    if (url.includes('en.wikipedia.org')) {
      return {
        finalUrl: url,
        statusCode: 200,
        elapsedMs: 9,
        headers: { 'content-type': 'application/json' },
        bodyText: JSON.stringify({
          title: 'Progressive web app',
          extract: 'A progressive web application delivers app-like experiences using standard web capabilities.',
          description: 'Web application architecture',
          type: 'standard',
          content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Progressive_web_app' } },
        }),
        confidence: 'High',
      };
    }
    if (url.includes('export.arxiv.org')) {
      return {
        finalUrl: url,
        statusCode: 200,
        elapsedMs: 14,
        headers: { 'content-type': 'application/atom+xml' },
        bodyText:
          '<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Retrieval Benchmarks</title><published>2025-02-01T00:00:00Z</published><id>https://arxiv.org/abs/2502.00001</id><summary>Benchmarks for hybrid search.</summary></entry></feed>',
        confidence: 'High',
      };
    }
    if (url.includes('api.openalex.org')) {
      return {
        finalUrl: url,
        statusCode: 200,
        elapsedMs: 12,
        headers: { 'content-type': 'application/json' },
        bodyText: JSON.stringify({
          results: [{ title: 'Offline Service Worker Caching', publication_year: 2024, cited_by_count: 142, doi: 'https://doi.org/10.1000/test' }],
        }),
        confidence: 'High',
      };
    }
    return {
      finalUrl: url,
      statusCode: 200,
      elapsedMs: 10,
      headers: { 'content-type': 'text/html; charset=utf-8' },
      bodyText:
        '<html><body><h1>Primary Guide</h1><h3>Skipped Heading</h3><p>Clean editorial prose explaining technical concepts thoroughly.</p><a href="/docs">Docs</a><a href="/more">click here</a></body></html>',
      confidence: 'High',
    };
  };

  for (const tool of PHASE4_TOOLS) {
    const defaults: Record<string, unknown> = {};
    for (const step of tool.steps) {
      for (const ctrl of step.controls) {
        if (ctrl.defaultValue !== undefined) defaults[ctrl.name] = ctrl.defaultValue;
      }
    }
    const out = await executePhase4Tool(tool.id, defaults, undefined, mockFetcher);
    assert.ok(out !== null, `Phase 4 executor returned null for ${tool.id}`);
    assert.ok(typeof out.result.summary === 'string' && out.result.summary.length > 0, `Missing summary for ${tool.id}`);
    assert.ok(out.artifacts.length >= 1, `Expected >= 1 artifact for ${tool.id}`);
  }

  // Flip-card & quiz escaping + zero <script> inside HTML preview
  const flipOut = await executePhase4Tool('interactive_flip_card_deck', { cards_text: '<script>alert(1)</script> | Safe Back' });
  const flipHtml = String(flipOut?.result.preview_html || '');
  assert.ok(!flipHtml.includes('<script>'));
  assert.ok(flipHtml.includes('&lt;script&gt;'));

  const quizOut = await executePhase4Tool('multiple_choice_quiz_builder', { items: '<img src=x onerror=alert(1)> | Safe | Alt' });
  const quizHtml = String(quizOut?.result.preview_html || '');
  assert.ok(!quizHtml.includes('<script>'));
  assert.ok(quizHtml.includes('&lt;img'));

  // Exact statistical math check (Z=0 => 50th percentile)
  const zOut = await executePhase4Tool('zscore_percentile_calculator', { score: 75, mean: 75, sd: 10 });
  assert.match(String(zOut?.result.summary || ''), /50th/);

  // SSRF guard enforcement on Phase 4 URL/API tools
  await assert.rejects(
    () => executePhase4Tool('heading_outline_gap_mapper', { url: 'http://127.0.0.1/admin' }, undefined, mockFetcher),
    (err: unknown) => err instanceof ToolEngineError && err.code === 'SSRF_BLOCKED'
  );
  await assert.rejects(
    () => executePhase4Tool('reading_time_word_budget_audit', { url: 'http://169.254.169.254/' }, undefined, mockFetcher),
    (err: unknown) => err instanceof ToolEngineError && err.code === 'SSRF_BLOCKED'
  );

  // Assist intent routing for Phase 4 categories
  const seoResearchAssist = runAssistQuery('json-ld rich snippet serp');
  assert.ok(seoResearchAssist.recommended_categories.some((c) => c.slug === 'seo_research_growth'));
  const deepResearchAssist = runAssistQuery('arxiv bibtex doi');
  assert.ok(deepResearchAssist.recommended_categories.some((c) => c.slug === 'deep_research'));
  const studyAssist = runAssistQuery('interactive flip cards anki');
  assert.ok(studyAssist.recommended_categories.some((c) => c.slug === 'study_memory_lab'));
});

test('all 358 Phase 5-10 tool executors run cleanly and satisfy domain-specific assertions', async () => {
  const collectDefaults = (tool: (typeof ALL_TOOLS)[number]) => {
    const defaults: Record<string, unknown> = {};
    for (const step of tool.steps) {
      for (const ctrl of step.controls) {
        if (ctrl.defaultValue !== undefined) defaults[ctrl.name] = ctrl.defaultValue;
      }
    }
    for (const ctrl of tool.fineTune) {
      if (ctrl.defaultValue !== undefined) defaults[ctrl.name] = ctrl.defaultValue;
    }
    return defaults;
  };

  const mockMealFetcher: PublicFetcher = async (url: string) => ({
    finalUrl: url,
    statusCode: 200,
    elapsedMs: 12,
    headers: { 'content-type': 'application/json' },
    bodyText: JSON.stringify({
      meals: [
        {
          strMeal: 'Spicy Arrabiata Penne',
          strArea: 'Italian',
          strCategory: 'Vegetarian',
          strIngredient1: 'penne rigate',
          strMeasure1: '1 pound',
          strIngredient2: 'olive oil',
          strMeasure2: '1/4 cup',
          strInstructions: 'Bring salted water to a boil and simmer garlic and chili in tomato sauce.',
        },
      ],
    }),
    confidence: 'High',
  });

  const phaseRuns: Array<{
    name: string;
    tools: typeof PHASE5_TOOLS;
    exec: (id: string, p: Record<string, unknown>) => Promise<ReturnType<typeof executePhase5Tool> extends Promise<infer R> ? R : never>;
  }> = [
    { name: 'Phase 5', tools: PHASE5_TOOLS, exec: (id, p) => executePhase5Tool(id, p) },
    { name: 'Phase 6', tools: PHASE6_TOOLS, exec: (id, p) => executePhase6Tool(id, p) },
    { name: 'Phase 7', tools: PHASE7_TOOLS, exec: (id, p) => executePhase7Tool(id, p) },
    { name: 'Phase 8', tools: PHASE8_TOOLS, exec: (id, p) => executePhase8Tool(id, p) },
    { name: 'Phase 9', tools: PHASE9_TOOLS, exec: (id, p) => executePhase9Tool(id, p) },
    { name: 'Phase 10', tools: PHASE10_TOOLS, exec: (id, p) => executePhase10Tool(id, p, undefined, mockMealFetcher) },
  ];

  for (const group of phaseRuns) {
    for (const tool of group.tools) {
      const out = await group.exec(tool.id, collectDefaults(tool));
      assert.ok(out !== null, `${group.name} executor returned null for ${tool.id}`);
      assert.ok(typeof out.result.summary === 'string' && out.result.summary.length > 0, `Missing summary for ${tool.id}`);
      assert.ok(out.artifacts.length >= 1, `Expected >= 1 artifact for ${tool.id}`);
    }
  }

  // Phase 5: n8n valid JSON + Invoice XSS escaping
  const n8nOut = await executePhase5Tool('n8n_workflow_json_builder', { workflow_name: 'Order Sync', trigger: 'webhook' });
  const parsedN8n = JSON.parse(String(n8nOut?.result.code ?? '{}'));
  assert.ok(Array.isArray(parsedN8n.nodes) && parsedN8n.nodes.length >= 3);

  const invOut = await executePhase5Tool('client_invoice_receipt_studio', {
    seller_name: 'Acme <script>alert(1)</script>',
    client_name: 'Northstar',
    items_text: 'Audit | 2 | 150',
  });
  const invHtml = String(invOut?.result.preview_html ?? invOut?.result.html ?? '');
  assert.ok(!invHtml.includes('<script>alert(1)</script>'));
  assert.ok(invHtml.includes('&lt;script&gt;'));

  // Phase 6: PII redactor strips emails & fluid clamp() math
  const piiOut = await executePhase6Tool('true_keyword_pii_redactor', {
    doc_text: 'Reach alice@example.com or 123-45-6789 regarding account.',
  });
  const redCode = String(piiOut?.result.code ?? piiOut?.result.markdown ?? '');
  assert.ok(!redCode.includes('alice@example.com'));
  assert.ok(!redCode.includes('123-45-6789'));

  const clampOut = await executePhase6Tool('fluid_css_clamp_calculator', { min_px: 16, max_px: 32, min_vw: 360, max_vw: 1280 });
  assert.match(String(clampOut?.result.code ?? clampOut?.result.markdown ?? ''), /clamp\(/);

  // Phase 7: JSON->TS interface + JWT alg:none audit + ReDoS detection
  const tsOut = await executePhase7Tool('json_to_typescript_interfaces', { json_input: '{"id":1,"name":"Solviqua","active":true}' });
  assert.match(String(tsOut?.result.code ?? ''), /interface\s+Root/i);

  const noneHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const nonePayload = Buffer.from(JSON.stringify({ sub: '123', role: 'admin' })).toString('base64url');
  const jwtOut = await executePhase7Tool('jwt_security_alg_none_auditor', { token: `${noneHeader}.${nonePayload}.` });
  assert.match(String(jwtOut?.result.markdown ?? ''), /CRITICAL|none/i);

  const redosOut = await executePhase7Tool('redos_regex_safety_scanner', { pattern: '(a+)+$' });
  assert.match(String(redosOut?.result.markdown ?? ''), /HIGH|CRITICAL|catastrophic|backtracking/i);

  // Phase 8: Cron next-10 runs + CIDR /24 => 254 usable hosts + .env leak scanner
  const cronOut = await executePhase8Tool('cron_humanizer_next_runs', { expr: '*/15 9-17 * * 1-5' });
  assert.match(String(cronOut?.result.markdown ?? ''), /Next 10/i);

  const cidrOut = await executePhase8Tool('cidr_subnet_ip_calculator', { cidr: '192.168.1.0/24' });
  assert.match(String(cidrOut?.result.markdown ?? ''), /254/);

  const envOut = await executePhase8Tool('env_secret_leak_scanner', { env_text: 'AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE' });
  assert.match(String(envOut?.result.markdown ?? ''), /AWS|AKIA|CRITICAL/i);

  // Phase 9: FPS cm/360 + Riegel race predictor
  const fpsOut = await executePhase9Tool('fps_cm360_edpi_converter', { source_game: 'cs2', dpi: 800, sens: '1.0' });
  assert.match(String(fpsOut?.result.summary ?? ''), /51\.95 cm\/360/);

  const raceOut = await executePhase9Tool('riegel_race_time_predictor', { distance_km: '5', time_mmss: '20:00' });
  assert.match(String(raceOut?.result.markdown ?? ''), /10K/);

  // Phase 10: QR SVG + ZIP Path-Traversal/Bomb detection + TheMealDB mock + Passive voice
  const qrOut = await executePhase10Tool('qr_code_svg_studio', { mode: 'wifi', payload: 'OfficeNet|Secret123', fg_color: '#0F172A' });
  assert.match(String(qrOut?.result.preview_svg ?? ''), /<svg/);
  assert.match(String(qrOut?.result.code ?? ''), /WIFI:T:WPA;S:OfficeNet;P:Secret123;;/);

  const zipOut = await executePhase10Tool('zip_security_auditor', {
    manifest_override: '../../etc/passwd, 1, 2\nbomb.bin, 2, 500000',
  });
  assert.match(String(zipOut?.result.markdown ?? ''), /Path Traversal/i);
  assert.match(String(zipOut?.result.markdown ?? ''), /Zip-Bomb/i);

  const mealOut = await executePhase10Tool('global_recipe_themealdb_finder', { query: 'Arrabiata' }, undefined, mockMealFetcher);
  assert.match(String(mealOut?.result.markdown ?? ''), /Spicy Arrabiata Penne/);

  const voiceOut = await executePhase10Tool('readability_passive_voice_auditor', {
    prose: 'The report was written by the team. Metrics were improved quickly.',
  });
  assert.match(String(voiceOut?.result.markdown ?? ''), /was written/i);

  // Assist routing across Phases 5–10
  assert.ok(runAssistQuery('cron subnet docker').recommended_categories.some((c) => c.slug === 'devops_cloud'));
  assert.ok(runAssistQuery('qr code wifi zip bomb').recommended_categories.some((c) => c.slug === 'everyday_productivity'));
  assert.ok(runAssistQuery('fps cm/360 crosshair cs2').recommended_categories.some((c) => c.slug === 'gaming_esports'));
  assert.ok(runAssistQuery('sourdough coffee recipe').recommended_categories.some((c) => c.slug === 'culinary_recipes'));
});





