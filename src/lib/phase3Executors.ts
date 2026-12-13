import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import tls from 'node:tls';
import zlib from 'node:zlib';
import {
  ToolEngineError,
  analyzeAdversarialResponse,
  isForbiddenIp,
  validatePublicUrl,
  type AdversarialFinding,
} from './engine';
import type { ArtifactSpec, Phase1ExecutionOutput, StageReporter } from './phase1Executors';
import { fetchPublicUrlSafe, type PublicFetchResult, type PublicFetcher } from './phase2Executors';

export interface TlsProbeInfo {
  protocol: string;
  cipher: string;
  validTo: string;
  daysLeft: number;
  subjectAltNames: string[];
  issuer: string;
}

export interface DnsAuthProbeInfo {
  ipv4: string[];
  ipv6: string[];
  spfRecords: string[];
  dmarcRecords: string[];
}

export interface Phase3Probes {
  tlsInspect?: (host: string, port: number) => Promise<TlsProbeInfo>;
  dnsAuthProbe?: (host: string) => Promise<DnsAuthProbeInfo>;
}

// ---------------------------------------------------------------------------
// Zero-Dependency Pure-Node PKZIP (Deflate + CRC32) Archive Builder
// ---------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipBuffer(entries: Array<{ path: string; content: string | Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const cleanName = entry.path.replace(/^\/+/, '').replace(/\.\./g, '');
    const nameBuf = Buffer.from(cleanName, 'utf-8');
    const rawBuf = typeof entry.content === 'string' ? Buffer.from(entry.content, 'utf-8') : entry.content;
    const compBuf = zlib.deflateRawSync(rawBuf);
    const crc = crc32(rawBuf);

    // Local File Header (30 bytes + filename)
    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4); // version needed 2.0
    lfh.writeUInt16LE(0x0800, 6); // UTF-8 flag
    lfh.writeUInt16LE(8, 8); // Deflate
    lfh.writeUInt16LE(0, 10);
    lfh.writeUInt16LE(0x5421, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(compBuf.length, 18);
    lfh.writeUInt32LE(rawBuf.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);
    localParts.push(lfh, nameBuf, compBuf);

    // Central Directory Header (46 bytes + filename)
    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(0x0800, 8);
    cdh.writeUInt16LE(8, 10);
    cdh.writeUInt16LE(0, 12);
    cdh.writeUInt16LE(0x5421, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(compBuf.length, 20);
    cdh.writeUInt32LE(rawBuf.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30);
    cdh.writeUInt16LE(0, 32);
    cdh.writeUInt16LE(0, 34);
    cdh.writeUInt16LE(0, 36);
    cdh.writeUInt32LE(0, 38);
    cdh.writeUInt32LE(offset, 42);
    centralParts.push(cdh, nameBuf);

    offset += lfh.length + nameBuf.length + compBuf.length;
  }

  const centralSize = centralParts.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

// ---------------------------------------------------------------------------
// Shared Helpers
// ---------------------------------------------------------------------------
function slugify(raw: unknown, fallback: string): string {
  const s = String(raw ?? fallback)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s.slice(0, 48) || fallback;
}

function phpSlug(slug: string): string {
  return slug.replace(/-/g, '_');
}

function safeHex(raw: unknown, fallback = '#2563EB'): string {
  const s = String(raw ?? fallback).trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : fallback;
}

function getUploadedText(params: Record<string, unknown>): string | null {
  const b64 = typeof params.file_base64 === 'string' ? params.file_base64 : '';
  if (!b64) return null;
  return Buffer.from(b64, 'base64').toString('utf-8');
}

function finishCode(
  filename: string,
  code: string,
  lang: string,
  summary: string,
  metrics: Array<{ label: string; value: string }>,
  stageTitle = 'Compiling source output',
  extraArtifacts: ArtifactSpec[] = []
): Phase1ExecutionOutput {
  const md = `# ${summary}\n\n\`\`\`${lang}\n${code}\n\`\`\``;
  return {
    stages: [
      { key: 'validate', label: 'Validating inputs & constraints' },
      { key: 'build', label: stageTitle },
      { key: 'export', label: 'Packaging downloadable artifacts' },
    ],
    artifacts: [
      { filename, content: code, mimeType: 'text/plain', previewKind: 'text', label: `Source (${filename})` },
      ...extraArtifacts,
    ],
    result: {
      summary,
      preview_kind: 'markdown',
      markdown: md,
      code,
      code_language: lang,
      metrics,
    },
  };
}

async function assertPublicDns(urlStr: string): Promise<void> {
  const host = new URL(urlStr).hostname;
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
          'Target points to an internal or loopback network address.'
        );
      }
    }
  } catch (err) {
    if (err instanceof ToolEngineError) throw err;
    throw new ToolEngineError(`DNS resolution failed for "${host}".`, 'DNS_RESOLUTION_FAILED', 'Verify domain spelling.');
  }
}

async function guardFetch(rawUrl: string, fetcher?: PublicFetcher): Promise<PublicFetchResult> {
  const safeUrl = validatePublicUrl(rawUrl);
  if (fetcher) {
    const res = await fetcher(safeUrl);
    validatePublicUrl(res.finalUrl);
    return res;
  }
  return fetchPublicUrlSafe(safeUrl);
}

function unescapeHtml(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function stripTagsWords(rawHtml: string): { text: string; words: number } {
  const cleaned = rawHtml
    .replace(/<(script|style|noscript)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { text: cleaned, words: cleaned ? cleaned.split(' ').length : 0 };
}

function seoReport(
  filename: string,
  mdLines: string[],
  summary: string,
  metrics: Array<{ label: string; value: string }>,
  diag?: { finalUrl: string; statusCode: number; headers: Record<string, string>; bodyText: string; confidence: string; findings?: AdversarialFinding[] },
  remediationCode?: string,
  remediationLang = 'http'
): Phase1ExecutionOutput {
  const lines = [...mdLines];
  let confidence = diag?.confidence || 'High';
  let findings: AdversarialFinding[] = diag?.findings || [];
  let auditStatus: string = 'ok';
  let siteArchetype: string = 'standard_web_page';
  let withholdScore = false;
  let playwrightRecommended = false;

  if (diag) {
    const analyzed = analyzeAdversarialResponse(diag.finalUrl, diag.statusCode, diag.headers, diag.bodyText);
    if (!diag.findings) {
      confidence = analyzed.confidence;
      findings = analyzed.findings;
    }
    auditStatus = analyzed.auditStatus;
    siteArchetype = analyzed.siteArchetype;
    withholdScore = analyzed.withholdScore;
    playwrightRecommended = analyzed.playwrightRecommended;
  }

  if (findings.length > 0) {
    lines.push('', '## Adversarial & Context Diagnostics');
    for (const f of findings) {
      lines.push(`- **${f.title}** (${f.severity.toUpperCase()}): ${f.explanation} — *Fix:* ${f.fixHint}`);
    }
  }

  const md = lines.join('\n');
  const result: Record<string, unknown> = {
    summary,
    confidence,
    audit_status: auditStatus,
    site_archetype: siteArchetype,
    withhold_score: withholdScore,
    playwright_recommended: playwrightRecommended,
    preview_kind: 'markdown',
    markdown: md,
    findings,
    metrics,
  };
  if (remediationCode !== undefined) {
    result.code = remediationCode;
    result.code_language = remediationLang;
  }

  return {
    stages: [
      { key: 'guard', label: 'Running SSRF & public-route guard' },
      { key: 'probe', label: 'Inspecting HTTP response & structure' },
      { key: 'diagnose', label: 'Evaluating SEO & adversarial edge cases' },
    ],
    artifacts: [{ filename, content: md, mimeType: 'text/markdown', previewKind: 'markdown', label: `Report (${filename})` }],
    result,
  };
}

function resolveRelativeUrl(base: string, href: string): string | null {
  try {
    return new URL(href, base).toString();
  } catch {
    return null;
  }
}

function originRoot(urlStr: string): string {
  const u = new URL(urlStr);
  return `${u.protocol}//${u.host}`;
}

async function liveTlsProbe(host: string, port: number): Promise<TlsProbeInfo> {
  return new Promise((resolve, reject) => {
    const sock = tls.connect({ host, port, servername: host, rejectUnauthorized: false, timeout: 8000 }, () => {
      try {
        const cert = sock.getPeerCertificate();
        const proto = sock.getProtocol() || 'TLSv1.3';
        const cipher = sock.getCipher()?.name || 'Unknown';
        const validTo = cert?.valid_to || '';
        let daysLeft = 90;
        if (validTo) {
          daysLeft = Math.round((new Date(validTo).getTime() - Date.now()) / 86_400_000);
        }
        const sanRaw = String(cert?.subjectaltname || '');
        const sans = sanRaw
          .split(',')
          .map((p) => p.trim().replace(/^DNS:/, ''))
          .filter(Boolean);
        const issuer = typeof cert?.issuer === 'object' && cert.issuer ? String((cert.issuer as unknown as Record<string, string>).O || (cert.issuer as unknown as Record<string, string>).CN || 'Public CA') : 'Public CA';
        sock.end();
        resolve({ protocol: proto, cipher, validTo, daysLeft, subjectAltNames: sans, issuer });
      } catch (e) {
        sock.destroy();
        reject(e);
      }
    });
    sock.on('timeout', () => {
      sock.destroy();
      reject(new Error('TLS handshake timed out'));
    });
    sock.on('error', (err) => {
      sock.destroy();
      reject(err);
    });
  });
}

// ---------------------------------------------------------------------------
// Main Phase 3 Executor Dispatcher (Categories 07, 08, 09 — 59 Tools)
// ---------------------------------------------------------------------------
export async function executePhase3Tool(
  toolId: string,
  params: Record<string, unknown>,
  reportStage?: StageReporter,
  fetcher?: PublicFetcher,
  probes?: Phase3Probes
): Promise<Phase1ExecutionOutput | null> {
  // =========================================================================
  // CATEGORY 07: WORDPRESS & CMS ENGINEERING (20 TOOLS)
  // =========================================================================
  if (toolId === 'wp_installable_theme_zip') {
    reportStage?.('validate', 25, 'Validating block theme identity');
    const name = String(params.theme_name || 'Acme Editorial').trim().slice(0, 60) || 'Acme Editorial';
    const slug = slugify(params.text_domain || name, 'acme-editorial');
    const fn = phpSlug(slug);
    const accent = safeHex(params.accent, '#2563EB');

    const styleCss = `/*
Theme Name: ${name}
Text Domain: ${slug}
Version: 1.0.0
Requires at least: 6.4
Requires PHP: 8.1
License: GPL-2.0-or-later
Description: Lightweight Full Site Editing block theme generated by Solviqua.
*/
`;
    const themeJson = JSON.stringify(
      {
        $schema: 'https://schemas.wp.org/trunk/theme.json',
        version: 3,
        settings: {
          layout: { contentSize: '760px', wideSize: '1200px' },
          color: {
            palette: [
              { slug: 'base', color: '#060C1A', name: 'Base Midnight' },
              { slug: 'contrast', color: '#F8FAFC', name: 'Crisp Ink' },
              { slug: 'primary', color: accent, name: 'Primary Accent' },
            ],
          },
        },
      },
      null,
      2
    );
    const functionsPhp = `<?php
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}
add_action( 'after_setup_theme', function() {
    add_theme_support( 'wp-block-styles' );
    add_theme_support( 'editor-styles' );
} );
function ${fn}_enqueue_assets() {
    wp_enqueue_style( '${slug}-style', get_stylesheet_uri(), array(), wp_get_theme()->get( 'Version' ) );
}
add_action( 'wp_enqueue_scripts', '${fn}_enqueue_assets' );
`;
    const indexHtml = `<!-- wp:template-part {"slug":"header","tagName":"header"} /-->
<!-- wp:group {"tagName":"main","layout":{"type":"constrained"}} -->
<main class="wp-block-group"><!-- wp:query {"queryId":1,"query":{"perPage":6,"postType":"post"}} -->
<div class="wp-block-query"><!-- wp:post-template --><!-- wp:post-title {"isLink":true} /--><!-- wp:post-excerpt /--><!-- /wp:post-template --></div>
<!-- /wp:query --></main>
<!-- /wp:group -->
<!-- wp:template-part {"slug":"footer","tagName":"footer"} /-->`;
    const headerHtml = '<!-- wp:group {"layout":{"type":"flex","justifyContent":"space-between"}} --><div class="wp-block-group"><!-- wp:site-title /--><!-- wp:navigation /--></div><!-- /wp:group -->';
    const footerHtml = '<!-- wp:group {"layout":{"type":"constrained"}} --><div class="wp-block-group"><!-- wp:site-title /--></div><!-- /wp:group -->';

    const entries = [
      { path: `${slug}/style.css`, content: styleCss },
      { path: `${slug}/theme.json`, content: themeJson },
      { path: `${slug}/functions.php`, content: functionsPhp },
      { path: `${slug}/templates/index.html`, content: indexHtml },
      { path: `${slug}/parts/header.html`, content: headerHtml },
      { path: `${slug}/parts/footer.html`, content: footerHtml },
    ];
    reportStage?.('build', 70, 'Archiving WordPress FSE block theme ZIP');
    const zipBuf = buildZipBuffer(entries);
    const zipName = `${slug}-theme.zip`;

    return finishCode(
      'functions.php',
      functionsPhp,
      'php',
      `Built installable WordPress Block Theme "${name}" (${zipName}, ${entries.length} files).`,
      [
        { label: 'Text Domain', value: slug },
        { label: 'Files in ZIP', value: String(entries.length) },
        { label: 'Accent', value: accent },
      ],
      'Archiving WordPress FSE block theme ZIP',
      [{ filename: zipName, content: zipBuf, mimeType: 'application/zip', previewKind: 'binary', label: `Installable ZIP (${zipName})` }]
    );
  }

  if (toolId === 'wp_installable_plugin_zip') {
    const pname = String(params.plugin_name || 'Acme Telemetry Connector').trim().slice(0, 60) || 'Acme Telemetry Connector';
    const slug = slugify(params.slug || pname, 'acme-telemetry');
    const fn = phpSlug(slug);
    const cls = slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('') + 'Plugin';
    const mainPhp = `<?php
/**
 * Plugin Name: ${pname}
 * Description: Modular WordPress extension scaffolded by Solviqua.
 * Version: 1.0.0
 * Requires PHP: 8.1
 * Text Domain: ${slug}
 * License: GPL-2.0-or-later
 */
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}
final class ${cls} {
    public static function activate(): void {
        flush_rewrite_rules();
    }
    public static function deactivate(): void {
        flush_rewrite_rules();
    }
    public static function boot(): void {
        add_shortcode( '${fn}_badge', array( __CLASS__, 'render_badge' ) );
    }
    public static function render_badge( array $atts = array() ): string {
        $parsed = shortcode_atts( array( 'label' => '${pname.replace(/'/g, '')}' ), $atts, '${fn}_badge' );
        return '<span class="acme-badge">' . esc_html( $parsed['label'] ) . '</span>';
    }
}
register_activation_hook( __FILE__, array( '${cls}', 'activate' ) );
register_deactivation_hook( __FILE__, array( '${cls}', 'deactivate' ) );
add_action( 'init', array( '${cls}', 'boot' ) );
`;
    const uninstallPhp = "<?php\nif ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {\n    exit;\n}\n";
    const zipName = `${slug}-plugin.zip`;
    const zipBuf = buildZipBuffer([
      { path: `${slug}/${slug}.php`, content: mainPhp },
      { path: `${slug}/uninstall.php`, content: uninstallPhp },
    ]);
    return finishCode(
      `${slug}.php`,
      mainPhp,
      'php',
      `Built installable WordPress Plugin "${pname}" (${zipName}).`,
      [{ label: 'Slug', value: slug }, { label: 'Class', value: cls }],
      'Packaging plugin archive',
      [{ filename: zipName, content: zipBuf, mimeType: 'application/zip', previewKind: 'binary', label: `Installable ZIP (${zipName})` }]
    );
  }

  if (toolId === 'wp_gutenberg_block_json') {
    const ns = slugify(params.namespace || 'acme', 'acme');
    const blk = slugify(params.block_slug || 'metric-callout', 'metric-callout');
    const title = String(params.title || 'Metric Callout').trim().slice(0, 60) || 'Metric Callout';
    const manifest = JSON.stringify(
      {
        $schema: 'https://schemas.wp.org/trunk/block.json',
        apiVersion: 3,
        name: `${ns}/${blk}`,
        version: '1.0.0',
        title,
        category: 'widgets',
        icon: 'chart-bar',
        supports: { html: false, color: { background: true, text: true }, spacing: { padding: true } },
        attributes: {
          heading: { type: 'string', default: title },
          metric: { type: 'string', default: '99.9%' },
        },
        render: 'file:./render.php',
      },
      null,
      2
    );
    const renderPhp = `<?php
$heading = isset( $attributes['heading'] ) ? esc_html( $attributes['heading'] ) : '';
$metric  = isset( $attributes['metric'] ) ? esc_html( $attributes['metric'] ) : '';
?>
<div <?php echo get_block_wrapper_attributes(); ?>>
  <strong><?php echo $metric; ?></strong>
  <span><?php echo $heading; ?></span>
</div>
`;
    const zipName = `${blk}-block.zip`;
    const zipBuf = buildZipBuffer([
      { path: `${blk}/block.json`, content: manifest },
      { path: `${blk}/render.php`, content: renderPhp },
    ]);
    return finishCode(
      'block.json',
      manifest,
      'json',
      `Generated Gutenberg block.json v3 for "${ns}/${blk}".`,
      [{ label: 'API Version', value: '3' }, { label: 'Block ID', value: `${ns}/${blk}` }],
      'Building block.json v3 bundle',
      [{ filename: zipName, content: zipBuf, mimeType: 'application/zip', previewKind: 'binary', label: `Block ZIP (${zipName})` }]
    );
  }

  if (toolId === 'wp_cpt_taxonomy_generator') {
    const pt = phpSlug(slugify(params.post_type || 'case_study', 'case_study')).slice(0, 20);
    const singular = String(params.singular || 'Case Study').trim().slice(0, 40).replace(/'/g, '') || 'Case Study';
    const tax = phpSlug(slugify(params.taxonomy || 'industry', 'industry')).slice(0, 32);
    const taxTitle = tax.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
    const php = `<?php
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}
add_action( 'init', function() {
    register_post_type( '${pt}', array(
        'labels'       => array( 'name' => __( '${singular}s', 'acme' ), 'singular_name' => __( '${singular}', 'acme' ) ),
        'public'       => true,
        'has_archive'  => true,
        'show_in_rest' => true,
        'supports'     => array( 'title', 'editor', 'thumbnail', 'excerpt' ),
        'rewrite'      => array( 'slug' => '${pt.replace(/_/g, '-')}' ),
    ) );
    register_taxonomy( '${tax}', array( '${pt}' ), array(
        'label'        => __( '${taxTitle}', 'acme' ),
        'hierarchical' => true,
        'show_in_rest' => true,
    ) );
} );
`;
    return finishCode(`cpt-${pt}.php`, php, 'php', `Generated CPT "${pt}" + taxonomy "${tax}" module.`, [
      { label: 'Post Type', value: pt },
      { label: 'REST Enabled', value: 'Yes' },
    ]);
  }

  if (toolId === 'wp_theme_json_studio') {
    const primary = safeHex(params.primary, '#2563EB');
    const canvas = safeHex(params.canvas, '#060C1A');
    const wide = Math.max(800, Math.min(1800, Number(params.wide_px || 1200) || 1200));
    const json = JSON.stringify(
      {
        $schema: 'https://schemas.wp.org/trunk/theme.json',
        version: 3,
        settings: {
          appearanceTools: true,
          layout: { contentSize: '740px', wideSize: `${wide}px` },
          color: {
            palette: [
              { slug: 'canvas', color: canvas, name: 'Canvas' },
              { slug: 'primary', color: primary, name: 'Primary' },
              { slug: 'ink', color: '#F8FAFC', name: 'Ink' },
            ],
          },
          typography: {
            fluid: true,
            fontSizes: [
              { slug: 'sm', size: '0.875rem', name: 'Small' },
              { slug: 'md', size: '1rem', name: 'Medium' },
              { slug: 'xl', size: 'clamp(1.75rem, 3vw, 2.75rem)', name: 'Display' },
            ],
          },
        },
      },
      null,
      2
    );
    return finishCode('theme.json', json, 'json', `Compiled WordPress theme.json v3 (wide ${wide}px).`, [
      { label: 'Schema', value: 'v3' },
      { label: 'Wide Size', value: `${wide}px` },
    ]);
  }

  if (toolId === 'wp_htaccess_security_hardener') {
    const xmlrpc = String(params.block_xmlrpc ?? 'yes') === 'yes';
    const hdrs = String(params.sec_headers ?? 'yes') === 'yes';
    const lines = ['Options -Indexes', '<FilesMatch "^(wp-config\\.php|readme\\.html|license\\.txt)$">', '  Require all denied', '</FilesMatch>'];
    if (xmlrpc) lines.push('<Files "xmlrpc.php">', '  Require all denied', '</Files>');
    if (hdrs) lines.push('<IfModule mod_headers.c>', '  Header always set X-Content-Type-Options "nosniff"', '  Header always set Referrer-Policy "strict-origin-when-cross-origin"', '</IfModule>');
    return finishCode('hardened.htaccess', lines.join('\n') + '\n', 'apacheconf', 'Generated WordPress .htaccess hardening snippet.', [
      { label: 'XML-RPC', value: xmlrpc ? 'Blocked' : 'Open' },
      { label: 'Headers', value: hdrs ? 'Added' : 'Minimal' },
    ]);
  }

  if (toolId === 'wp_rest_endpoint_scaffolder') {
    const ns = String(params.namespace || 'acme/v1').toLowerCase().replace(/[^a-z0-9/_-]/g, '') || 'acme/v1';
    const rt = '/' + String(params.route || '/items').replace(/^\/+/, '');
    const cap = params.capability === 'manage_options' ? 'manage_options' : 'edit_posts';
    const php = `<?php
add_action( 'rest_api_init', function() {
    register_rest_route( '${ns}', '${rt}', array(
        'methods'             => WP_REST_Server::CREATABLE,
        'permission_callback' => function() {
            return current_user_can( '${cap}' );
        },
        'args'                => array(
            'title' => array( 'required' => true, 'sanitize_callback' => 'sanitize_text_field' ),
        ),
        'callback'            => function( WP_REST_Request $req ) {
            return rest_ensure_response( array( 'status' => 'ok', 'title' => $req->get_param( 'title' ) ) );
        },
    ) );
} );
`;
    return finishCode('rest-route.php', php, 'php', `Scaffolded REST route /wp-json/${ns}${rt} guarded by ${cap}.`, [
      { label: 'Guard', value: cap },
      { label: 'Method', value: 'POST' },
    ]);
  }

  if (toolId === 'wp_admin_settings_page') {
    const title = String(params.page_title || 'Acme Studio Options').trim().slice(0, 60).replace(/'/g, '');
    const key = phpSlug(slugify(params.option_key || 'acme_studio_opts', 'acme_studio_opts'));
    const php = `<?php
add_action( 'admin_menu', function() {
    add_options_page( '${title}', '${title}', 'manage_options', '${key}', '${key}_render' );
} );
add_action( 'admin_init', function() {
    register_setting( '${key}_group', '${key}', array( 'sanitize_callback' => 'sanitize_text_field' ) );
} );
function ${key}_render(): void {
    if ( ! current_user_can( 'manage_options' ) ) { return; }
    $val = get_option( '${key}', '' );
    echo '<div class="wrap"><h1>' . esc_html( '${title}' ) . '</h1><form method="post" action="options.php">';
    settings_fields( '${key}_group' );
    echo '<input type="text" name="${key}" value="' . esc_attr( $val ) . '" class="regular-text" />';
    submit_button();
    echo '</form></div>';
}
`;
    return finishCode('settings-page.php', php, 'php', `Generated Settings API page for "${title}".`, [
      { label: 'Option Key', value: key },
      { label: 'Capability', value: 'manage_options' },
    ]);
  }

  if (toolId === 'wp_wp_cli_deploy_checklist') {
    const oldU = String(params.old_url || 'https://staging.example.com').trim().replace(/\/+$/, '');
    const newU = String(params.new_url || 'https://example.com').trim().replace(/\/+$/, '');
    const sh = `#!/usr/bin/env bash
set -euo pipefail
wp db export "backup-$(date +%F-%H%M).sql"
wp search-replace "${oldU}" "${newU}" --all-tables --precise --dry-run
# Remove --dry-run after verifying row counts:
# wp search-replace "${oldU}" "${newU}" --all-tables --precise
wp cache flush
wp rewrite flush --hard
wp core verify-checksums
`;
    return finishCode('wp-migrate.sh', sh, 'bash', `Generated WP-CLI migration pipeline (${oldU} -> ${newU}).`, [
      { label: 'Dry-Run Guard', value: 'Enabled' },
      { label: 'Checksums', value: 'Verified' },
    ]);
  }

  if (toolId === 'wp_cron_event_scaffolder') {
    const hook = phpSlug(slugify(params.hook_name || 'acme_hourly_sync', 'acme_hourly_sync'));
    const mins = Math.max(5, Math.min(720, Number(params.interval_min || 15) || 15));
    const php = `<?php
add_filter( 'cron_schedules', function( array $schedules ) {
    $schedules['${hook}_cadence'] = array(
        'interval' => ${mins * 60},
        'display'  => __( 'Every ${mins} Minutes', 'acme' ),
    );
    return $schedules;
} );
if ( ! wp_next_scheduled( '${hook}' ) ) {
    wp_schedule_event( time(), '${hook}_cadence', '${hook}' );
}
add_action( '${hook}', function() {
    // Execute deterministic background sync task here.
} );
`;
    return finishCode('wp-cron-task.php', php, 'php', `Scaffolded WP-Cron hook "${hook}" every ${mins} min.`, [
      { label: 'Interval', value: `${mins} min` },
      { label: 'Seconds', value: String(mins * 60) },
    ]);
  }

  if (toolId === 'wp_nonce_capability_auditor') {
    const code = getUploadedText(params) ?? String(params.php_code || '');
    if (!code.trim()) {
      throw new ToolEngineError('Provide WordPress PHP code to audit.', 'EMPTY_INPUT', 'Paste PHP or drop a .php file.');
    }
    const findings: string[] = [];
    if (/\$_(?:POST|GET|REQUEST)\b/.test(code)) {
      if (!code.includes('wp_verify_nonce') && !code.includes('check_admin_referer')) {
        findings.push('- **[CRITICAL] Missing CSRF Nonce Check:** Reads `$_POST`/`$_GET` without `wp_verify_nonce()` or `check_admin_referer()`.');
      }
      if (!code.includes('sanitize_') && !code.includes('wp_unslash')) {
        findings.push('- **[WARNING] Unsanitized Superglobal:** Wrap user input with `wp_unslash()` + `sanitize_text_field()`.');
      }
    }
    if ((code.includes('update_option') || code.includes('delete_post') || code.includes('$_POST')) && !code.includes('current_user_can')) {
      findings.push("- **[CRITICAL] Missing Capability Guard:** Enforce `current_user_can( 'manage_options' )` before state mutations.");
    }
    if (/\becho\s+\$[A-Za-z0-9_]+/.test(code) && !/\besc_(?:html|attr|url)\b/.test(code)) {
      findings.push('- **[HIGH] Potential Unescaped Echo (XSS):** Wrap variable output in `esc_html()`, `esc_attr()`, or `esc_url()`.');
    }
    if (/\$wpdb->query\s*\(\s*"[^"]*\$/.test(code) && !code.includes('$wpdb->prepare')) {
      findings.push('- **[CRITICAL] Unprepared $wpdb Query:** Use `$wpdb->prepare()` to prevent SQL injection.');
    }

    const verdict = findings.length === 0 ? 'Pass (No high-risk patterns)' : `${findings.length} Security Warning(s)`;
    const md = `# WordPress PHP Static Audit\n\n- **Verdict:** ${verdict}\n\n${findings.length ? findings.join('\n') : 'No missing nonce, capability, or escaping sinks detected.'}`;
    return {
      stages: [
        { key: 'parse', label: 'Scanning PHP AST patterns' },
        { key: 'audit', label: 'Checking nonces, capabilities, and escaping' },
      ],
      artifacts: [{ filename: 'wp-security-audit.md', content: md, mimeType: 'text/markdown', previewKind: 'markdown', label: 'Audit Report' }],
      result: {
        summary: `WP PHP Security Audit: ${verdict}.`,
        preview_kind: 'markdown',
        markdown: md,
        metrics: [
          { label: 'Findings', value: String(findings.length) },
          { label: 'Status', value: findings.length === 0 ? 'Clean' : 'Action Needed' },
        ],
      },
    };
  }

  if (toolId === 'wp_transient_cache_wrapper') {
    const key = phpSlug(slugify(params.key || 'acme_featured_index', 'acme_featured_index'));
    const mins = Math.max(5, Math.min(720, Number(params.ttl_min || 30) || 30));
    const php = `<?php
function ${key}_get( callable $producer ) {
    $cached = get_transient( '${key}' );
    if ( false !== $cached ) {
        return $cached;
    }
    $fresh = $producer();
    set_transient( '${key}', $fresh, ${mins} * MINUTE_IN_SECONDS );
    return $fresh;
}
add_action( 'save_post', function() { delete_transient( '${key}' ); } );
`;
    return finishCode('transient-cache.php', php, 'php', `Generated transient cache helper "${key}" (TTL ${mins}m).`, [
      { label: 'Key', value: key },
      { label: 'TTL', value: `${mins} min` },
    ]);
  }

  if (toolId === 'wp_wp_config_hardener') {
    const dis = String(params.disallow_edit ?? 'yes') === 'yes';
    const sslAdmin = String(params.ssl_admin ?? 'yes') === 'yes';
    const salts = ['AUTH_KEY', 'SECURE_AUTH_KEY', 'LOGGED_IN_KEY', 'NONCE_KEY'].map(
      (k) => `define( '${k}', '${crypto.randomBytes(36).toString('base64url')}' );`
    );
    const flags = [
      `define( 'DISALLOW_FILE_EDIT', ${dis ? 'true' : 'false'} );`,
      `define( 'FORCE_SSL_ADMIN', ${sslAdmin ? 'true' : 'false'} );`,
      "define( 'WP_DEBUG', false );",
      "define( 'WP_POST_REVISIONS', 5 );",
    ];
    const php = `<?php\n// Fresh CSPRNG Salts + Hardening Constants\n${[...salts, ...flags].join('\n')}\n`;
    return finishCode('wp-config-hardened.php', php, 'php', 'Generated fresh CSPRNG salts and hardened wp-config.php flags.', [
      { label: 'Salts', value: 'Fresh CSPRNG' },
      { label: 'File Edit', value: dis ? 'Disabled' : 'Enabled' },
    ]);
  }

  if (toolId === 'wp_multisite_htaccess_kit') {
    const sub = String(params.topology || 'subdomain') === 'subdomain';
    const dom = String(params.domain || 'example.com').toLowerCase().replace(/[^a-z0-9.-]/g, '') || 'example.com';
    const snippet = `# wp-config.php
define( 'WP_ALLOW_MULTISITE', true );
define( 'MULTISITE', true );
define( 'SUBDOMAIN_INSTALL', ${sub ? 'true' : 'false'} );
define( 'DOMAIN_CURRENT_SITE', '${dom}' );

# .htaccess
RewriteEngine On
RewriteBase /
RewriteRule ^index\\.php$ - [L]
RewriteRule ^${sub ? '' : '([_0-9a-zA-Z-]+/)?'}wp-admin$ ${sub ? '' : '$1'}wp-admin/ [R=301,L]
`;
    return finishCode('multisite-kit.txt', snippet, 'apacheconf', `Generated WordPress Multisite ${sub ? 'Subdomain' : 'Subdirectory'} config for ${dom}.`, [
      { label: 'Topology', value: sub ? 'Subdomain' : 'Subdirectory' },
      { label: 'Domain', value: dom },
    ]);
  }

  if (toolId === 'wp_robots_sitemap_tuning') {
    const orig = String(params.origin || 'https://example.com').trim().replace(/\/+$/, '');
    const txt = `User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\nDisallow: /?s=\nDisallow: /search/\n\nSitemap: ${orig}/wp-sitemap.xml\n`;
    return finishCode('robots.txt', txt, 'text', `Generated WordPress robots.txt referencing ${orig}/wp-sitemap.xml.`, [
      { label: 'Sitemap', value: 'wp-sitemap.xml' },
      { label: 'Admin AJAX', value: 'Allowed' },
    ]);
  }

  if (toolId === 'wp_woocommerce_snippet_kit') {
    const amt = Math.max(10, Math.min(5000, Number(params.threshold || 75) || 75));
    const php = `<?php
add_action( 'woocommerce_before_cart', function() {
    if ( ! function_exists( 'WC' ) || ! WC()->cart ) { return; }
    $rem = max( 0, ${amt} - (float) WC()->cart->get_subtotal() );
    if ( $rem > 0 ) {
        wc_print_notice( sprintf( esc_html__( 'Add $%s more for complimentary shipping.', 'acme' ), number_format_i18n( $rem, 2 ) ), 'notice' );
    }
} );
`;
    return finishCode('woo-cart-notice.php', php, 'php', `Generated lightweight WooCommerce $${amt} shipping threshold hook.`, [
      { label: 'Threshold', value: `$${amt}` },
      { label: 'Overhead', value: 'Zero extra DB' },
    ]);
  }

  if (toolId === 'wp_enqueue_script_style_kit') {
    const handle = slugify(params.handle || 'acme-app', 'acme-app');
    const strat = params.strategy === 'async' ? 'async' : 'defer';
    const php = `<?php
add_action( 'wp_enqueue_scripts', function() {
    $path = get_stylesheet_directory() . '/assets/app.js';
    $ver  = file_exists( $path ) ? (string) filemtime( $path ) : '1.0.0';
    wp_enqueue_script( '${handle}', get_stylesheet_directory_uri() . '/assets/app.js', array(), $ver, array( 'strategy' => '${strat}', 'in_footer' => true ) );
} );
`;
    return finishCode('enqueue-assets.php', php, 'php', `Generated cache-busted ${strat} enqueue hook for "${handle}".`, [
      { label: 'Handle', value: handle },
      { label: 'Strategy', value: strat },
    ]);
  }

  if (toolId === 'wp_shortcode_card_builder') {
    const tag = phpSlug(slugify(params.tag || 'acme_callout', 'acme_callout'));
    const php = `<?php
add_shortcode( '${tag}', function( array $atts = array() ): string {
    $a = shortcode_atts( array( 'title' => 'Notice', 'url' => 'https://example.com' ), $atts, '${tag}' );
    return '<div class="acme-callout"><a href="' . esc_url( $a['url'] ) . '">' . esc_html( $a['title'] ) . '</a></div>';
} );
`;
    return finishCode(`${tag}-shortcode.php`, php, 'php', `Generated escaped [${tag}] WordPress shortcode.`, [
      { label: 'Tag', value: `[${tag}]` },
      { label: 'Escaping', value: 'esc_url + esc_html' },
    ]);
  }

  if (toolId === 'wp_child_theme_generator') {
    const parent = slugify(params.parent_slug || 'twentytwentyfour', 'twentytwentyfour');
    const cname = String(params.child_name || 'Acme Child').trim().slice(0, 60) || 'Acme Child';
    const cslug = slugify(cname, 'acme-child');
    const style = `/*\nTheme Name: ${cname}\nTemplate: ${parent}\nVersion: 1.0.0\n*/\n`;
    const fnPhp = "<?php\nadd_action( 'wp_enqueue_scripts', function() {\n    wp_enqueue_style( 'parent-style', get_template_directory_uri() . '/style.css' );\n} );\n";
    const zipName = `${cslug}-child.zip`;
    const zipBuf = buildZipBuffer([
      { path: `${cslug}/style.css`, content: style },
      { path: `${cslug}/functions.php`, content: fnPhp },
    ]);
    return finishCode(
      'style.css',
      `${style}\n${fnPhp}`,
      'php',
      `Built Child Theme "${cname}" for parent "${parent}" (${zipName}).`,
      [{ label: 'Parent', value: parent }, { label: 'Child Slug', value: cslug }],
      'Packaging child theme archive',
      [{ filename: zipName, content: zipBuf, mimeType: 'application/zip', previewKind: 'binary', label: `Child ZIP (${zipName})` }]
    );
  }

  if (toolId === 'wp_database_prefix_migrator') {
    const raw = String(params.new_prefix || 'acme_8k_').toLowerCase().replace(/[^a-z0-9_]/g, '');
    let pfx = raw.endsWith('_') ? raw : `${raw}_`;
    if (!pfx || pfx === '_' || pfx === 'wp_') pfx = 'acme_8k_';
    const tables = ['commentmeta', 'comments', 'links', 'options', 'postmeta', 'posts', 'terms', 'termmeta', 'term_taxonomy', 'term_relationships', 'usermeta', 'users'];
    const renames = tables.map((t) => `RENAME TABLE \`wp_${t}\` TO \`${pfx}${t}\`;`).join('\n');
    const sql = `-- Back up your database before running!\n${renames}\nUPDATE \`${pfx}options\` SET option_name = REPLACE(option_name, 'wp_', '${pfx}') WHERE option_name LIKE 'wp_%';\nUPDATE \`${pfx}usermeta\` SET meta_key = REPLACE(meta_key, 'wp_', '${pfx}') WHERE meta_key LIKE 'wp_%';\n`;
    return finishCode('rename-wp-prefix.sql', sql, 'sql', `Generated SQL prefix migration plan (wp_ -> ${pfx}).`, [
      { label: 'Tables', value: String(tables.length) },
      { label: 'New Prefix', value: pfx },
    ]);
  }

  // =========================================================================
  // CATEGORY 08: FULL-STACK & PWA SCAFFOLDER (20 TOOLS)
  // =========================================================================
  if (toolId === 'fastapi_crud_starter') {
    const res = phpSlug(slugify(params.resource || 'item', 'item'));
    const cls = res.charAt(0).toUpperCase() + res.slice(1);
    const port = Math.max(3000, Math.min(9000, Number(params.port || 8000) || 8000));
    const py = `from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="${cls} Service")
STORE: dict[int, dict] = {}

class ${cls}Create(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)

@app.get("/healthz")
def healthz():
    return {"ok": True}

@app.post("/${res}s", status_code=201)
def create_${res}(payload: ${cls}Create):
    nid = len(STORE) + 1
    STORE[nid] = {"id": nid, **payload.model_dump()}
    return STORE[nid]

@app.get("/${res}s/{item_id}")
def get_${res}(item_id: int):
    if item_id not in STORE:
        raise HTTPException(status_code=404, detail="${cls} not found")
    return STORE[item_id]
# Run: uvicorn main:app --host 0.0.0.0 --port ${port}
`;
    return finishCode('main.py', py, 'python', `Generated FastAPI + Pydantic v2 CRUD starter for "${res}" on port ${port}.`, [
      { label: 'Resource', value: res },
      { label: 'Port', value: String(port) },
    ]);
  }

  if (toolId === 'express_ts_api_starter') {
    const rt = '/' + String(params.route || '/api/records').replace(/^\/+/, '');
    const ts = `import express, { type Request, type Response } from 'express';

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/healthz', (_req: Request, res: Response) => res.json({ ok: true }));

app.post('${rt}', (req: Request, res: Response) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  if (!name) return res.status(400).json({ error: 'name is required' });
  return res.status(201).json({ id: crypto.randomUUID(), name });
});

app.listen(Number(process.env.PORT || 3000), '0.0.0.0');
`;
    return finishCode('server.ts', ts, 'typescript', `Generated Express + TypeScript API starter (${rt}).`, [
      { label: 'Route', value: rt },
      { label: 'Port', value: '3000' },
    ]);
  }

  if (toolId === 'pwa_manifest_sw_kit') {
    const name = String(params.app_name || 'Acme Workspace').trim().slice(0, 60) || 'Acme Workspace';
    const tc = safeHex(params.theme_color, '#060C1A');
    const cacheSlug = slugify(name, 'acme-workspace');
    const manifest = JSON.stringify(
      {
        id: '/',
        name,
        short_name: name.slice(0, 16),
        start_url: '/',
        display: 'standalone',
        background_color: tc,
        theme_color: tc,
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      null,
      2
    );
    const sw = `const CACHE = '${cacheSlug}-v1';
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/']))));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
`;
    return finishCode(
      'manifest.webmanifest',
      manifest,
      'json',
      `Generated installable PWA kit for "${name}" (manifest.webmanifest + sw.js).`,
      [
        { label: 'Display', value: 'standalone' },
        { label: 'Cache Key', value: `${cacheSlug}-v1` },
      ],
      'Generating PWA manifest and Service Worker',
      [{ filename: 'sw.js', content: sw, mimeType: 'application/javascript', previewKind: 'text', label: 'Service Worker (sw.js)' }]
    );
  }

  if (toolId === 'openapi_31_spec_builder') {
    const title = String(params.title || 'Acme Core API').trim().slice(0, 60) || 'Acme Core API';
    const srv = String(params.server_url || 'https://api.example.com').trim();
    const yaml = `openapi: 3.1.0
info:
  title: ${title}
  version: 1.0.0
servers:
  - url: ${srv}
paths:
  /healthz:
    get:
      summary: Health check
      responses:
        '200':
          description: Service operational
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
`;
    return finishCode('openapi.yaml', yaml, 'yaml', `Compiled OpenAPI 3.1.0 spec for "${title}".`, [
      { label: 'Spec', value: 'OpenAPI 3.1.0' },
      { label: 'Origin', value: srv },
    ]);
  }

  if (toolId === 'docker_compose_prod_stack') {
    const svc = slugify(params.app_slug || 'solviqua-app', 'solviqua-app');
    const redis = String(params.include_redis ?? 'yes') === 'yes';
    const extra = redis ? '\n  redis:\n    image: redis:7-alpine\n    restart: unless-stopped\n' : '\n';
    const yaml = `services:
  ${svc}:
    build: .
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgres://app:\${POSTGRES_PASSWORD}@db:5432/app
    depends_on:
      db:
        condition: service_healthy
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD}
      POSTGRES_DB: app
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app"]
      interval: 5s
      retries: 5${extra}`;
    return finishCode('compose.yaml', yaml, 'yaml', `Generated production compose.yaml for "${svc}".`, [
      { label: 'DB', value: 'Postgres 16' },
      { label: 'Redis', value: redis ? 'Included' : 'Omitted' },
    ]);
  }

  if (toolId === 'nginx_reverse_proxy_tls') {
    const dom = String(params.domain || 'example.com').toLowerCase().replace(/[^a-z0-9.-]/g, '') || 'example.com';
    const port = Math.max(3000, Math.min(9000, Number(params.upstream_port || 3000) || 3000));
    const conf = `server {
    listen 443 ssl http2;
    server_name ${dom};
    ssl_protocols TLSv1.2 TLSv1.3;
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains" always;

    location /api/job/ {
        proxy_pass http://127.0.0.1:${port};
        proxy_http_version 1.1;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 300s;
    }
    location / {
        proxy_pass http://127.0.0.1:${port};
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
`;
    return finishCode(`${dom}.nginx.conf`, conf, 'nginx', `Generated TLS + SSE Nginx config for ${dom}:${port}.`, [
      { label: 'SSE Buffering', value: 'Disabled' },
      { label: 'TLS', value: '1.2 + 1.3' },
    ]);
  }

  if (toolId === 'caddyfile_auto_https') {
    const dom = String(params.domain || 'example.com').toLowerCase().replace(/[^a-z0-9.-]/g, '') || 'example.com';
    const port = Math.max(3000, Math.min(9000, Number(params.port || 3000) || 3000));
    const cfg = `${dom} {
    encode zstd gzip
    header {
        Strict-Transport-Security "max-age=63072000; includeSubDomains"
        X-Content-Type-Options "nosniff"
        Referrer-Policy "strict-origin-when-cross-origin"
    }
    reverse_proxy 127.0.0.1:${port}
}
`;
    return finishCode('Caddyfile', cfg, 'caddyfile', `Generated Auto-HTTPS Caddyfile for ${dom} -> :${port}.`, [
      { label: 'Compression', value: 'Zstd + Gzip' },
      { label: 'Target', value: `:${port}` },
    ]);
  }

  if (toolId === 'drizzle_postgres_schema') {
    const tbl = phpSlug(slugify(params.table || 'workspaces', 'workspaces'));
    const ts = `import { pgTable, uuid, text, timestamp, index } from 'drizzle-orm/pg-core';

export const ${tbl} = pgTable('${tbl}', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  ownerId: text('owner_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index('${tbl}_owner_idx').on(t.ownerId)]);
`;
    return finishCode('schema.ts', ts, 'typescript', `Generated Drizzle pgTable schema for "${tbl}".`, [
      { label: 'Table', value: tbl },
      { label: 'PK', value: 'UUID' },
    ]);
  }

  if (toolId === 'prisma_schema_architect') {
    const mdl = String(params.model || 'Project').replace(/[^A-Za-z0-9]/g, '') || 'Project';
    const prisma = `datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
generator client {
  provider = "prisma-client-js"
}
model ${mdl} {
  id        String   @id @default(cuid())
  title     String
  status    String   @default("ACTIVE")
  createdAt DateTime @default(now())
  @@index([status])
}
`;
    return finishCode('schema.prisma', prisma, 'prisma', `Generated Prisma schema with indexed "${mdl}" model.`, [
      { label: 'Model', value: mdl },
      { label: 'Datasource', value: 'PostgreSQL' },
    ]);
  }

  if (toolId === 'multi_stage_dockerfile') {
    const rt = params.runtime === 'python' ? 'python' : 'node';
    const df =
      rt === 'node'
        ? `FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
USER app
EXPOSE 3000
CMD ["node", "dist/server.js"]
`
        : `FROM python:3.12-slim AS builder
WORKDIR /app
COPY requirements.txt .
RUN pip wheel --no-cache-dir --wheel-dir /wheels -r requirements.txt

FROM python:3.12-slim
WORKDIR /app
RUN useradd --create-home app
COPY --from=builder /wheels /wheels
RUN pip install --no-cache-dir /wheels/* && rm -rf /wheels
COPY . .
USER app
EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
`;
    return finishCode('Dockerfile', df, 'dockerfile', `Generated hardened multi-stage ${rt === 'node' ? 'Node' : 'Python'} Dockerfile.`, [
      { label: 'Runtime', value: rt === 'node' ? 'Node 22' : 'Python 3.12' },
      { label: 'User', value: 'Non-root app' },
    ]);
  }

  if (toolId === 'sse_telemetry_pipeline_kit') {
    const pth = '/' + String(params.path || '/api/job/stream').replace(/^\/+/, '');
    const ts = `export function subscribeStream(onUpdate: (data: unknown) => void, onError: () => void) {
  const es = new EventSource('${pth}');
  es.addEventListener('progress', (e) => onUpdate(JSON.parse((e as MessageEvent).data)));
  es.onerror = () => {
    es.close();
    onError();
  };
  return () => es.close();
}
`;
    return finishCode('sse-client.ts', ts, 'typescript', `Generated EventSource SSE hook bound to ${pth}.`, [
      { label: 'Transport', value: 'SSE' },
      { label: 'Fallback', value: 'Ready' },
    ]);
  }

  if (toolId === 'env_schema_validator') {
    const rawKeys = String(params.keys || 'PORT,DATABASE_URL,SESSION_SECRET')
      .split(',')
      .map((k) => k.trim().toUpperCase().replace(/[^A-Z0-9_]/g, ''))
      .filter(Boolean);
    const keys = rawKeys.length ? rawKeys : ['PORT', 'DATABASE_URL'];
    const example = keys.map((k) => `${k}=""`).join('\n') + '\n';
    const checks = keys.map((k) => `  if (!process.env.${k}) missing.push('${k}');`).join('\n');
    const validator = `export function assertEnv(): void {
  const missing: string[] = [];
${checks}
  if (missing.length) throw new Error(\`Missing required env vars: \${missing.join(', ')}\`);
}
`;
    return finishCode(
      'env.ts',
      validator,
      'typescript',
      `Generated boot validator enforcing ${keys.length} env variable(s).`,
      [{ label: 'Keys', value: String(keys.length) }],
      'Generating validator and .env.example',
      [{ filename: '.env.example', content: example, mimeType: 'text/plain', previewKind: 'text', label: '.env.example' }]
    );
  }

  if (toolId === 'cors_csp_header_builder') {
    const orig = String(params.origin || 'https://example.com').trim();
    const ts = `import type { NextFunction, Request, Response } from 'express';

const ALLOWED = new Set(['${orig}']);
export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  if (origin && ALLOWED.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; frame-ancestors 'self'");
  next();
}
`;
    return finishCode('security-headers.ts', ts, 'typescript', `Generated strict CORS & CSP middleware for ${orig}.`, [
      { label: 'Wildcard CORS', value: 'Blocked' },
      { label: 'CSP', value: 'Strict' },
    ]);
  }

  if (toolId === 'makefile_task_runner') {
    const node = String(params.stack || 'node') === 'node';
    const mk = node
      ? '.PHONY: dev test lint build\ndev:\n\tnpm run dev\ntest:\n\tnpx tsx --test src/**/*.test.ts\nlint:\n\tnpm run lint\nbuild:\n\tnpm run build\n'
      : '.PHONY: dev test lint\ndev:\n\tuvicorn main:app --reload\ntest:\n\tpytest -q\nlint:\n\truff check .\n';
    return finishCode('Makefile', mk, 'makefile', `Generated Makefile for ${node ? 'Node/TypeScript' : 'Python/FastAPI'}.`, [
      { label: 'Targets', value: 'dev, test, lint' },
    ]);
  }

  if (toolId === 'sqlite_fastapi_async_repo') {
    const tbl = phpSlug(slugify(params.entity || 'tasks', 'tasks'));
    const py = `import aiosqlite

async def create_record(db_path: str, title: str) -> int:
    async with aiosqlite.connect(db_path) as db:
        cur = await db.execute("INSERT INTO ${tbl} (title) VALUES (?)", (title,))
        await db.commit()
        return cur.lastrowid or 0
`;
    return finishCode(`${tbl}_repo.py`, py, 'python', `Generated parameterized aiosqlite repository for "${tbl}".`, [
      { label: 'Table', value: tbl },
      { label: 'SQLi Safe', value: 'Bound Params' },
    ]);
  }

  if (toolId === 'nextjs_app_router_api_kit') {
    const res = slugify(params.resource || 'metrics', 'metrics');
    const ts = `import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({ resource: '${res}', items: [] });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body.name !== 'string') {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }
  return NextResponse.json({ created: true, name: body.name.trim() }, { status: 201 });
}
`;
    return finishCode('route.ts', ts, 'typescript', `Generated Next.js App Router GET/POST handler for "${res}".`, [
      { label: 'Methods', value: 'GET, POST' },
      { label: 'Validation', value: 'Strict 400' },
    ]);
  }

  if (toolId === 'rate_limiter_token_bucket') {
    const rpm = Math.max(10, Math.min(2000, Number(params.rpm || 60) || 60));
    const ts = `import type { NextFunction, Request, Response } from 'express';

const buckets = new Map<string, { count: number; resetAt: number }>();
export function rateLimit(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || 'anon';
  const now = Date.now();
  const cur = buckets.get(key);
  if (!cur || now > cur.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  if (cur.count >= ${rpm}) {
    res.setHeader('Retry-After', String(Math.ceil((cur.resetAt - now) / 1000)));
    return res.status(429).json({ error: 'Rate limit exceeded' });
  }
  cur.count += 1;
  next();
}
`;
    return finishCode('rate-limit.ts', ts, 'typescript', `Generated ${rpm} req/min Express rate-limiter middleware.`, [
      { label: 'Limit', value: `${rpm} RPM` },
      { label: 'Status', value: 'HTTP 429' },
    ]);
  }

  if (toolId === 'pwa_offline_cache_auditor') {
    const raw = getUploadedText(params) ?? String(params.manifest_json || '{}');
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      throw new ToolEngineError('Invalid JSON inside manifest.webmanifest.', 'INVALID_JSON', 'Fix JSON syntax errors and retry.');
    }
    const icons = Array.isArray(data.icons) ? (data.icons as Array<Record<string, unknown>>) : [];
    const sizes = new Set(icons.map((i) => String(i?.sizes || '')));
    const checks: Array<[string, boolean]> = [
      ['name / short_name', Boolean(data.name || data.short_name)],
      ['start_url', Boolean(data.start_url)],
      ['display = standalone/minimal-ui', ['standalone', 'minimal-ui', 'fullscreen'].includes(String(data.display || ''))],
      ['192x192 icon', sizes.has('192x192')],
      ['512x512 icon', sizes.has('512x512')],
    ];
    const passed = checks.filter(([, ok]) => ok).length;
    const md = `# PWA Installability Audit (${passed}/${checks.length})\n\n` + checks.map(([lbl, ok]) => `- [${ok ? 'PASS' : 'FAIL'}] ${lbl}`).join('\n');
    return {
      stages: [
        { key: 'parse', label: 'Parsing manifest.webmanifest JSON' },
        { key: 'check', label: 'Verifying installability prerequisites' },
      ],
      artifacts: [{ filename: 'pwa-audit.md', content: md, mimeType: 'text/markdown', previewKind: 'markdown', label: 'PWA Audit Report' }],
      result: {
        summary: `PWA Manifest scored ${passed}/${checks.length} installability checks.`,
        preview_kind: 'markdown',
        markdown: md,
        metrics: [
          { label: 'Score', value: `${passed}/${checks.length}` },
          { label: 'Installable', value: passed === checks.length ? 'Yes' : 'Partial' },
        ],
      },
    };
  }

  if (toolId === 'systemd_uvicorn_service') {
    const svc = slugify(params.service_name || 'solviqua', 'solviqua');
    const port = Math.max(3000, Math.min(9000, Number(params.port || 8000) || 8000));
    const unit = `[Unit]
Description=${svc} Web Application
After=network.target

[Service]
User=www-data
WorkingDirectory=/opt/${svc}
ExecStart=/opt/${svc}/.venv/bin/uvicorn main:app --host 127.0.0.1 --port ${port}
Restart=always
NoNewPrivileges=true
ProtectSystem=strict

[Install]
WantedBy=multi-user.target
`;
    return finishCode(`${svc}.service`, unit, 'ini', `Generated hardened systemd unit "${svc}.service" on port ${port}.`, [
      { label: 'Sandbox', value: 'NoNewPrivileges' },
      { label: 'Port', value: String(port) },
    ]);
  }

  if (toolId === 'playwright_e2e_smoke_suite') {
    const safeUrl = validatePublicUrl(String(params.target_url || 'https://example.com'));
    const spec = `import { test, expect } from '@playwright/test';

test('critical route renders without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const res = await page.goto('${safeUrl}');
  expect(res?.status()).toBeLessThan(400);
  await expect(page.locator('h1').first()).toBeVisible();
  expect(errors).toEqual([]);
});
`;
    return finishCode('smoke.spec.ts', spec, 'typescript', `Generated Playwright smoke test targeting ${safeUrl}.`, [
      { label: 'Assertions', value: 'HTTP + H1 + Errors' },
    ]);
  }

  // =========================================================================
  // CATEGORY 09: TECHNICAL SEO & CRAWL AUDITORS (19 NEW TOOLS)
  // =========================================================================
  if (toolId === 'concurrent_broken_link_crawler') {
    reportStage?.('guard', 20, 'Validating target URL against SSRF rules');
    const diag = await guardFetch(String(params.url || ''), fetcher);
    const maxLinks = Math.max(1, Math.min(25, Number(params.max_links || 12) || 12));

    const uniqueUrls: string[] = [];
    const seen = new Set<string>();
    const hrefRe = /<a\b[^>]*href=["']([^"'#]+)["']/gi;
    let m: RegExpExecArray | null;
    while ((m = hrefRe.exec(diag.bodyText)) !== null) {
      const href = m[1].trim();
      if (!href || /^(mailto:|tel:|javascript:|data:)/i.test(href)) continue;
      const abs = resolveRelativeUrl(diag.finalUrl, href);
      if (abs && /^https?:/i.test(abs) && !seen.has(abs)) {
        seen.add(abs);
        uniqueUrls.push(abs);
        if (uniqueUrls.length >= maxLinks) break;
      }
    }

    reportStage?.('probe', 58, `Probing ${uniqueUrls.length} discovered link(s)`);
    const linkResults = await Promise.all(
      uniqueUrls.map(async (target) => {
        try {
          const r = await guardFetch(target, fetcher);
          return { target, status: String(r.statusCode), state: r.statusCode < 400 ? 'OK' : 'BROKEN' };
        } catch (err) {
          const code = err instanceof ToolEngineError ? err.code : 'ERROR';
          return { target, status: code, state: 'BLOCKED' };
        }
      })
    );

    const broken = linkResults.filter((r) => r.state === 'BROKEN');
    const mdLines = [
      `# Broken Link Crawl: ${diag.finalUrl}`,
      '',
      `- **Seed HTTP Status:** ${diag.statusCode} (Confidence: ${diag.confidence})`,
      `- **Unique HTTP(S) Links Probed:** ${linkResults.length}`,
      `- **Broken (4xx/5xx):** ${broken.length}`,
      '',
      '## Probed Links',
      ...(linkResults.length
        ? linkResults.map((r) => `- [${r.state}] \`${r.status}\` -> ${r.target}`)
        : ['- No outbound or internal HTTP(S) anchor links found in initial HTML.']),
    ];

    return seoReport(
      'broken-links-report.md',
      mdLines,
      `Crawled ${linkResults.length} link(s) on ${diag.finalUrl}; ${broken.length} broken (Confidence: ${diag.confidence}).`,
      [
        { label: 'Links Probed', value: String(linkResults.length) },
        { label: 'Broken Links', value: String(broken.length) },
        { label: 'Confidence', value: diag.confidence },
      ],
      diag
    );
  }

  if (toolId === 'robots_sitemap_cross_validator') {
    const safe = validatePublicUrl(String(params.url || ''));
    const robotsUrl = safe.replace(/\/+$/, '').endsWith('robots.txt') ? safe : `${originRoot(safe)}/robots.txt`;
    const diag = await guardFetch(robotsUrl, fetcher);
    const rules = diag.bodyText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));
    const disallows = rules.filter((l) => /^disallow:/i.test(l)).map((l) => l.split(':').slice(1).join(':').trim());
    const sitemaps = rules.filter((l) => /^sitemap:/i.test(l)).map((l) => l.split(':').slice(1).join(':').trim());
    const blocksAll = disallows.includes('/');

    const mdLines = [
      `# Robots.txt Audit: ${robotsUrl}`,
      '',
      `- **HTTP Status:** ${diag.statusCode} (Confidence: ${diag.confidence})`,
      `- **Disallow Rules:** ${disallows.length}`,
      `- **Declared Sitemaps:** ${sitemaps.length}`,
      `- **Sitewide Block (\`Disallow: /\`):** ${blocksAll ? 'YES (CRITICAL)' : 'No'}`,
      '',
      '## Rules Detected',
      ...(rules.length ? rules.slice(0, 35).map((r) => `- \`${r}\``) : ['- Empty or non-standard robots.txt payload.']),
    ];
    return seoReport(
      'robots-audit.md',
      mdLines,
      `Audited ${robotsUrl} (${diag.statusCode}) — ${disallows.length} Disallow rule(s), ${sitemaps.length} Sitemap(s).`,
      [
        { label: 'HTTP Status', value: String(diag.statusCode) },
        { label: 'Disallows', value: String(disallows.length) },
        { label: 'Sitemaps', value: String(sitemaps.length) },
        { label: 'Confidence', value: diag.confidence },
      ],
      diag
    );
  }

  if (toolId === 'redirect_chain_loop_inspector') {
    let cur = validatePublicUrl(String(params.url || ''));
    const hops: Array<{ code: number; src: string; dst: string }> = [];
    let loopDetected = false;
    let lastDiag: PublicFetchResult;

    if (fetcher) {
      lastDiag = await guardFetch(cur, fetcher);
      hops.push({ code: lastDiag.statusCode, src: cur, dst: lastDiag.finalUrl !== cur ? lastDiag.finalUrl : '' });
      cur = lastDiag.finalUrl;
    } else {
      const seen = new Set<string>();
      let lastHeaders: Record<string, string> = {};
      let lastStatus = 200;
      let lastBody = '';
      let t0 = Date.now();
      for (let i = 0; i < 8; i++) {
        if (seen.has(cur)) {
          loopDetected = true;
          break;
        }
        seen.add(cur);
        validatePublicUrl(cur);
        await assertPublicDns(cur);
        t0 = Date.now();
        const resp = await fetch(cur, { redirect: 'manual', headers: { 'User-Agent': 'Solviqua/1.0' } });
        lastStatus = resp.status;
        lastHeaders = {};
        resp.headers.forEach((v, k) => {
          lastHeaders[k] = v;
        });
        const loc = resp.headers.get('location');
        if (resp.status >= 300 && resp.status < 400 && loc) {
          const nxt = validatePublicUrl(new URL(loc, cur).toString());
          hops.push({ code: resp.status, src: cur, dst: nxt });
          cur = nxt;
          continue;
        }
        lastBody = (await resp.text()).slice(0, 60_000);
        hops.push({ code: resp.status, src: cur, dst: '' });
        break;
      }
      const { confidence } = analyzeAdversarialResponse(cur, lastStatus, lastHeaders, lastBody);
      lastDiag = { finalUrl: cur, statusCode: lastStatus, elapsedMs: Date.now() - t0, headers: lastHeaders, bodyText: lastBody, confidence };
    }

    const mdLines = [
      `# Redirect Trace (${hops.length} Hop(s))`,
      '',
      `- **Final Destination:** ${cur} (\`HTTP ${lastDiag.statusCode}\`)`,
      `- **Loop Detected:** ${loopDetected ? 'YES' : 'No'}`,
      `- **Confidence:** ${lastDiag.confidence}`,
      '',
      '## Hop Sequence',
      ...hops.map((h) => `- \`${h.code}\` ${h.src}${h.dst ? ` -> \`${h.dst}\`` : ' (Terminal)'}`),
    ];
    return seoReport(
      'redirect-trace.md',
      mdLines,
      `Traced ${hops.length} hop(s) ending at HTTP ${lastDiag.statusCode} (${loopDetected ? 'LOOP' : 'Clean'}).`,
      [
        { label: 'Hops', value: String(hops.length) },
        { label: 'Final HTTP', value: String(lastDiag.statusCode) },
        { label: 'Loop', value: loopDetected ? 'Yes' : 'No' },
      ],
      lastDiag
    );
  }

  if (toolId === 'tls_ssl_certificate_grader') {
    const safe = validatePublicUrl(String(params.url || ''));
    const parsed = new URL(safe);
    const host = parsed.hostname;
    const port = Number(parsed.port || 443);

    const diag = await guardFetch(`https://${host}`, fetcher);
    let tlsInfo: TlsProbeInfo;
    if (probes?.tlsInspect) {
      tlsInfo = await probes.tlsInspect(host, port);
    } else if (fetcher) {
      tlsInfo = { protocol: 'TLSv1.3', cipher: 'TLS_AES_256_GCM_SHA384', validTo: 'Mocked Offline', daysLeft: 90, subjectAltNames: [host], issuer: 'Mocked CA' };
    } else {
      await assertPublicDns(safe);
      tlsInfo = await liveTlsProbe(host, port);
    }

    const hsts = Object.entries(diag.headers).find(([k]) => k.toLowerCase() === 'strict-transport-security')?.[1] || 'Missing';
    const mdLines = [
      `# TLS Certificate Grade: ${host}`,
      '',
      `- **Protocol:** ${tlsInfo.protocol}`,
      `- **Cipher:** ${tlsInfo.cipher}`,
      `- **Days Remaining:** ${tlsInfo.daysLeft}`,
      `- **Issuer:** ${tlsInfo.issuer}`,
      `- **SAN Entries (${tlsInfo.subjectAltNames.length}):** ${tlsInfo.subjectAltNames.slice(0, 6).join(', ') || 'None'}`,
      `- **HSTS Header:** \`${hsts}\``,
    ];
    return seoReport(
      'tls-grade.md',
      mdLines,
      `TLS ${tlsInfo.protocol} verified on ${host} — ${tlsInfo.daysLeft} day(s) remaining.`,
      [
        { label: 'Protocol', value: tlsInfo.protocol },
        { label: 'Days Left', value: String(tlsInfo.daysLeft) },
        { label: 'HSTS', value: hsts === 'Missing' ? 'Missing' : 'Present' },
      ],
      diag
    );
  }

  if (toolId === 'core_web_vitals_dom_profiler') {
    const diag = await guardFetch(String(params.url || ''), fetcher);
    const htmlKb = Math.round((Buffer.byteLength(diag.bodyText, 'utf-8') / 1024) * 10) / 10;
    const domNodes = (diag.bodyText.match(/<[a-zA-Z][a-zA-Z0-9-]*\b/g) || []).length;
    const headMatch = diag.bodyText.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
    const headHtml = headMatch ? headMatch[1] : '';
    const headScripts = headHtml.match(/<script\b[^>]*src=/gi) || [];
    const blocking = headScripts.filter((s) => !/defer|async|type=["']module["']/i.test(s)).length;
    const stylesheets = (headHtml.match(/<link\b[^>]*rel=["']stylesheet["']/gi) || []).length;

    const mdLines = [
      `# Core Web Vitals DOM Profile: ${diag.finalUrl}`,
      '',
      `- **HTML Payload:** ${htmlKb} KB (${diag.elapsedMs} ms TTFB)`,
      `- **DOM Element Count:** ${domNodes} (Recommended < 1,500)`,
      `- **Blocking Head Scripts:** ${blocking}`,
      `- **Head Stylesheets:** ${stylesheets}`,
      `- **Confidence:** ${diag.confidence}`,
    ];
    return seoReport(
      'cwv-dom-profile.md',
      mdLines,
      `Profiled ${domNodes} DOM nodes (${htmlKb} KB, ${blocking} blocking head script(s)).`,
      [
        { label: 'DOM Nodes', value: String(domNodes) },
        { label: 'Blocking JS', value: String(blocking) },
        { label: 'HTML KB', value: `${htmlKb} KB` },
      ],
      diag
    );
  }

  if (toolId === 'canonical_hreflang_matrix') {
    const diag = await guardFetch(String(params.url || ''), fetcher);
    const canonicals = [...diag.bodyText.matchAll(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']*)["']/gi)].map((x) => x[1]);
    const hreflangs = [...diag.bodyText.matchAll(/<link\b[^>]*hreflang=["']([^"']+)["'][^>]*href=["']([^"']+)["']/gi)].map((x) => ({ code: x[1], href: x[2] }));
    const selfMatch = Boolean(canonicals[0] && canonicals[0].replace(/\/+$/, '') === diag.finalUrl.replace(/\/+$/, ''));
    const hasXDefault = hreflangs.some((h) => h.code.toLowerCase() === 'x-default');

    const mdLines = [
      `# Canonical & Hreflang Matrix: ${diag.finalUrl}`,
      '',
      `- **Canonical Declared:** ${canonicals[0] || 'Missing'}`,
      `- **Self-Referencing Match:** ${selfMatch ? 'Yes' : 'No'}`,
      `- **Hreflang Alternates:** ${hreflangs.length} (${hasXDefault ? 'Includes x-default' : 'No x-default'})`,
      '',
      ...hreflangs.slice(0, 20).map((h) => `- \`${h.code}\` -> ${h.href}`),
    ];
    return seoReport(
      'canonical-hreflang.md',
      mdLines,
      `Canonical ${selfMatch ? 'matches self' : 'differs/missing'}; ${hreflangs.length} hreflang alternate(s).`,
      [
        { label: 'Canonicals', value: String(canonicals.length) },
        { label: 'Self Match', value: selfMatch ? 'Yes' : 'No' },
        { label: 'Hreflangs', value: String(hreflangs.length) },
      ],
      diag
    );
  }

  if (toolId === 'http_security_headers_grader') {
    const diag = await guardFetch(String(params.url || ''), fetcher);
    const analyzed = analyzeAdversarialResponse(diag.finalUrl, diag.statusCode, diag.headers, diag.bodyText);
    const lowerH: Record<string, string> = {};
    for (const [k, v] of Object.entries(diag.headers)) lowerH[k.toLowerCase()] = v;

    const checks = [
      'strict-transport-security',
      'content-security-policy',
      'x-content-type-options',
      'referrer-policy',
      'permissions-policy',
      'x-frame-options',
    ];
    const present = checks.filter((k) => Boolean(lowerH[k])).length;
    const gradeMap: Record<number, string> = { 6: 'A+', 5: 'A', 4: 'B', 3: 'C', 2: 'D' };
    const grade = analyzed.auditStatus === 'blocked_by_waf' ? 'Withheld (blocked_by_waf)' : (gradeMap[present] || 'F');
    const remediation = [
      'Strict-Transport-Security: max-age=63072000; includeSubDomains',
      'X-Content-Type-Options: nosniff',
      'Referrer-Policy: strict-origin-when-cross-origin',
      "Content-Security-Policy: default-src 'self'; object-src 'none'",
    ].join('\n');

    const mdLines = [
      `# Security Headers Grade ${grade}: ${diag.finalUrl}`,
      '',
      ...(analyzed.auditStatus === 'blocked_by_waf'
        ? [`> **Score Withheld (\`blocked_by_waf\`):** Origin returned HTTP ${diag.statusCode} bot-wall challenge. Re-run with Playwright or an allowlisted header to grade real origin headers.`, '']
        : []),
      ...checks.map((k) => `- [${lowerH[k] ? 'PASS' : 'MISSING'}] \`${k}\`: ${lowerH[k] || 'Not Sent'}`),
    ];
    return seoReport(
      'security-headers-grade.md',
      mdLines,
      analyzed.auditStatus === 'blocked_by_waf'
        ? `Security headers grade withheld (blocked_by_waf, HTTP ${diag.statusCode}) on ${diag.finalUrl}.`
        : `Security Headers Grade ${grade} (${present}/6 headers active on ${diag.finalUrl}).`,
      [
        { label: 'Grade', value: grade },
        { label: 'Present', value: analyzed.auditStatus === 'blocked_by_waf' ? 'Withheld' : `${present}/6` },
        { label: 'Audit Status', value: analyzed.auditStatus },
        { label: 'Confidence', value: analyzed.confidence },
      ],
      diag,
      remediation,
      'http'
    );
  }

  if (toolId === 'meta_robots_noindex_detector') {
    const diag = await guardFetch(String(params.url || ''), fetcher);
    const metaTags = [...diag.bodyText.matchAll(/<meta\b[^>]*name=["'](?:robots|googlebot)["'][^>]*content=["']([^"']*)["']/gi)].map((x) => x[1]);
    const xRobots = Object.entries(diag.headers).find(([k]) => k.toLowerCase() === 'x-robots-tag')?.[1] || '';
    const combined = `${metaTags.join(' ')} ${xRobots}`.toLowerCase();
    const noindex = combined.includes('noindex');
    const nofollow = combined.includes('nofollow');

    const mdLines = [
      `# Indexability Audit: ${diag.finalUrl}`,
      '',
      `- **Indexable:** ${noindex ? 'BLOCKED (noindex found)' : 'Yes (No noindex directive)'}`,
      `- **Meta Robots Tags:** ${metaTags.join(', ') || 'None'}`,
      `- **X-Robots-Tag Header:** ${xRobots || 'Not Sent'}`,
      `- **nofollow Present:** ${nofollow ? 'Yes' : 'No'}`,
    ];
    return seoReport(
      'noindex-audit.md',
      mdLines,
      `${diag.finalUrl} is ${noindex ? 'BLOCKED by noindex' : 'Indexable'} (Confidence: ${diag.confidence}).`,
      [
        { label: 'Indexable', value: noindex ? 'No' : 'Yes' },
        { label: 'nofollow', value: nofollow ? 'Yes' : 'No' },
      ],
      diag
    );
  }

  if (toolId === 'mobile_viewport_tap_auditor') {
    const diag = await guardFetch(String(params.url || ''), fetcher);
    const vp = diag.bodyText.match(/<meta\b[^>]*name=["']viewport["'][^>]*content=["']([^"']*)["']/i)?.[1] || '';
    const hasDeviceWidth = vp.toLowerCase().includes('width=device-width');
    const zoomLocked = /(user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b)/i.test(vp);

    const mdLines = [
      `# Mobile Viewport Audit: ${diag.finalUrl}`,
      '',
      `- **Viewport Tag:** \`${vp || 'Missing'}\``,
      `- **Responsive \`width=device-width\`:** ${hasDeviceWidth ? 'Pass' : 'Missing'}`,
      `- **Pinch-Zoom Accessibility:** ${zoomLocked ? 'FAIL (Zoom disabled)' : 'Pass'}`,
    ];
    return seoReport(
      'mobile-viewport-audit.md',
      mdLines,
      `Viewport ${hasDeviceWidth && !zoomLocked ? 'valid' : 'needs attention'} on ${diag.finalUrl}.`,
      [
        { label: 'Device Width', value: hasDeviceWidth ? 'Yes' : 'No' },
        { label: 'Zoom Lock', value: zoomLocked ? 'Blocked' : 'Free' },
      ],
      diag
    );
  }

  if (toolId === 'structured_data_rich_result_lint') {
    const diag = await guardFetch(String(params.url || ''), fetcher);
    const blocks = [...diag.bodyText.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((x) => x[1]);
    const types: string[] = [];
    const errors: string[] = [];
    blocks.forEach((raw, idx) => {
      try {
        const parsed = JSON.parse(raw.trim()) as unknown;
        if (Array.isArray(parsed)) types.push(`Graph[${parsed.length}]`);
        else if (parsed && typeof parsed === 'object') types.push(String((parsed as Record<string, unknown>)['@type'] || 'Unknown'));
      } catch (err) {
        errors.push(`Block #${idx + 1}: ${err instanceof Error ? err.message : 'Invalid JSON'}`);
      }
    });

    const mdLines = [
      `# JSON-LD Structured Data Lint: ${diag.finalUrl}`,
      '',
      `- **JSON-LD Blocks Found:** ${blocks.length}`,
      `- **Schema Types:** ${types.join(', ') || 'None'}`,
      `- **Syntax Errors:** ${errors.length}`,
      ...errors.map((e) => `- Error: ${e}`),
    ];
    return seoReport(
      'jsonld-lint.md',
      mdLines,
      `Found ${blocks.length} JSON-LD block(s) (${errors.length} syntax error(s)) on ${diag.finalUrl}.`,
      [
        { label: 'Blocks', value: String(blocks.length) },
        { label: 'Syntax Errors', value: String(errors.length) },
      ],
      diag
    );
  }

  if (toolId === 'open_graph_card_validator') {
    const diag = await guardFetch(String(params.url || ''), fetcher);
    const props = ['og:title', 'og:description', 'og:image', 'og:url', 'twitter:card'];
    const found: Record<string, string> = {};
    for (const p of props) {
      const m = diag.bodyText.match(new RegExp(`<meta\\b[^>]+(?:property|name)=["']${p}["'][^>]+content=["']([^"']*)["']`, 'i'));
      if (m) found[p] = unescapeHtml(m[1]);
    }
    const count = Object.keys(found).length;
    const mdLines = [
      `# Open Graph & Twitter Card Audit: ${diag.finalUrl}`,
      '',
      ...props.map((p) => `- \`${p}\`: ${found[p] || 'Missing'}`),
    ];
    return seoReport(
      'opengraph-audit.md',
      mdLines,
      `Validated ${count}/5 social preview tags on ${diag.finalUrl}.`,
      [
        { label: 'Tags Present', value: `${count}/5` },
        { label: 'Confidence', value: diag.confidence },
      ],
      diag
    );
  }

  if (toolId === 'soft_404_thin_content_detector') {
    const diag = await guardFetch(String(params.url || ''), fetcher);
    const { words } = stripTagsWords(diag.bodyText);
    const analyzed = analyzeAdversarialResponse(diag.finalUrl, diag.statusCode, diag.headers, diag.bodyText);
    const isPortal = analyzed.findings.some((f) => f.code === 'MINIMAL_SEARCH_PORTAL');
    const thin = words < 120 && !isPortal;

    const mdLines = [
      `# Soft-404 & Content Depth Check: ${diag.finalUrl}`,
      '',
      `- **HTTP Status:** ${diag.statusCode}`,
      `- **Visible Words:** ${words}`,
      `- **Thin Editorial Warning:** ${thin ? 'Yes (<120 words)' : 'Contextually Normal'}`,
      `- **Confidence Badge:** ${analyzed.confidence}`,
    ];
    return seoReport(
      'soft404-check.md',
      mdLines,
      `Measured ${words} visible word(s) on ${diag.finalUrl} (Confidence: ${analyzed.confidence}).`,
      [
        { label: 'Visible Words', value: String(words) },
        { label: 'HTTP Status', value: String(diag.statusCode) },
        { label: 'Confidence', value: analyzed.confidence },
      ],
      { ...diag, confidence: analyzed.confidence, findings: analyzed.findings }
    );
  }

  if (toolId === 'dns_spf_dmarc_seo_probe') {
    const safe = validatePublicUrl(String(params.url || ''));
    const host = new URL(safe).hostname;

    let info: DnsAuthProbeInfo;
    if (probes?.dnsAuthProbe) {
      info = await probes.dnsAuthProbe(host);
    } else if (fetcher) {
      await guardFetch(safe, fetcher);
      info = { ipv4: ['93.184.216.34'], ipv6: [], spfRecords: ['v=spf1 -all'], dmarcRecords: ['v=DMARC1; p=reject'] };
    } else {
      await assertPublicDns(safe);
      const [v4, v6, txtRoot, txtDmarc] = await Promise.all([
        dns.resolve4(host).catch(() => [] as string[]),
        dns.resolve6(host).catch(() => [] as string[]),
        dns.resolveTxt(host).catch(() => [] as string[][]),
        dns.resolveTxt(`_dmarc.${host}`).catch(() => [] as string[][]),
      ]);
      const spf = txtRoot.map((chunks) => chunks.join('')).filter((s) => s.toLowerCase().startsWith('v=spf1'));
      const dmarc = txtDmarc.map((chunks) => chunks.join('')).filter((s) => s.toLowerCase().startsWith('v=dmarc1'));
      info = { ipv4: v4, ipv6: v6, spfRecords: spf, dmarcRecords: dmarc };
    }

    const mdLines = [
      `# Public DNS Dual-Stack & Auth Probe: ${host}`,
      '',
      `- **IPv4 Records (${info.ipv4.length}):** ${info.ipv4.join(', ') || 'None'}`,
      `- **IPv6 Records (${info.ipv6.length}):** ${info.ipv6.join(', ') || 'None'}`,
      `- **SPF Record:** \`${info.spfRecords[0] || 'Missing'}\``,
      `- **DMARC Policy:** \`${info.dmarcRecords[0] || 'Missing'}\``,
      `- **SSRF Public Route Guard:** Verified Public`,
    ];
    return seoReport('dns-probe.md', mdLines, `Resolved ${info.ipv4.length} IPv4 and ${info.ipv6.length} IPv6 record(s) for ${host}.`, [
      { label: 'IPv4', value: String(info.ipv4.length) },
      { label: 'IPv6', value: String(info.ipv6.length) },
      { label: 'SPF', value: info.spfRecords.length ? 'Present' : 'Missing' },
      { label: 'DMARC', value: info.dmarcRecords.length ? 'Present' : 'Missing' },
    ]);
  }

  if (toolId === 'xml_sitemap_health_validator') {
    const raw = String(params.url || '').trim();
    let xmlBody = '';
    let label = 'Uploaded XML Sitemap';
    let diag: PublicFetchResult | undefined;

    if (raw.startsWith('<')) {
      xmlBody = raw;
    } else {
      const safe = validatePublicUrl(raw);
      const smUrl = safe.toLowerCase().endsWith('.xml') ? safe : `${originRoot(safe)}/sitemap.xml`;
      diag = await guardFetch(smUrl, fetcher);
      xmlBody = diag.bodyText;
      label = smUrl;
    }

    const hasRoot = /<(urlset|sitemapindex)\b/i.test(xmlBody);
    const locs = [...xmlBody.matchAll(/<loc[^>]*>([\s\S]*?)<\/loc>/gi)].map((m) => m[1].trim()).filter(Boolean);
    const dups = Math.max(0, locs.length - new Set(locs).size);
    const mdLines = [
      `# XML Sitemap Validation: ${label}`,
      '',
      `- **Valid Sitemap Container:** ${hasRoot ? 'Yes' : 'No'}`,
      `- **Total \`<loc>\` URLs:** ${locs.length}`,
      `- **Duplicate URLs:** ${dups}`,
    ];
    return seoReport(
      'sitemap-health.md',
      mdLines,
      `Validated sitemap (${locs.length} URL(s), ${hasRoot ? 'Valid XML' : 'Non-XML / Missing'}).`,
      [
        { label: 'XML Valid', value: hasRoot ? 'Yes' : 'No' },
        { label: 'URLs', value: String(locs.length) },
        { label: 'Duplicates', value: String(dups) },
      ],
      diag
    );
  }

  if (toolId === 'image_alt_lazy_lcp_auditor') {
    const diag = await guardFetch(String(params.url || ''), fetcher);
    const imgs = [...diag.bodyText.matchAll(/<img\b([^>]*)>/gi)].map((m) => m[1]);
    const missingAlt = imgs.filter((a) => !/\balt\s*=/i.test(a)).length;
    const missingDims = imgs.filter((a) => !(/\bwidth\s*=/i.test(a) && /\bheight\s*=/i.test(a))).length;
    const heroLazy = Boolean(imgs[0] && /loading\s*=\s*["']lazy["']/i.test(imgs[0]));

    const mdLines = [
      `# Image Accessibility & LCP Audit: ${diag.finalUrl}`,
      '',
      `- **Total \`<img>\` Elements:** ${imgs.length}`,
      `- **Missing \`alt\` Attribute:** ${missingAlt}`,
      `- **Missing \`width\`/\`height\` (CLS Risk):** ${missingDims}`,
      `- **First Image Lazy-Loaded (LCP Risk):** ${heroLazy ? 'Yes (Warning)' : 'No'}`,
    ];
    return seoReport(
      'image-lcp-audit.md',
      mdLines,
      `Inspected ${imgs.length} image(s): ${missingAlt} missing alt, ${missingDims} missing dimensions.`,
      [
        { label: 'Images', value: String(imgs.length) },
        { label: 'Missing Alt', value: String(missingAlt) },
        { label: 'CLS Risk', value: String(missingDims) },
      ],
      diag
    );
  }

  if (toolId === 'spa_ssr_hydration_detector') {
    const diag = await guardFetch(String(params.url || ''), fetcher);
    const { words } = stripTagsWords(diag.bodyText);
    const analyzed = analyzeAdversarialResponse(diag.finalUrl, diag.statusCode, diag.headers, diag.bodyText);
    const hasNext = diag.bodyText.includes('__NEXT_DATA__') || diag.bodyText.includes('id="__next"');
    const isCsr = analyzed.findings.some((f) => f.code === 'UNRENDERED_JS_SPA');
    const mode = isCsr ? 'Client-Side JS Shell (CSR)' : hasNext ? 'SSR / Hydrated Next.js' : 'Server HTML / Static';

    const mdLines = [
      `# Rendering Architecture Inspection: ${diag.finalUrl}`,
      '',
      `- **Detected Mode:** ${mode}`,
      `- **Initial HTML Words:** ${words}`,
      `- **Confidence:** ${analyzed.confidence}`,
    ];
    return seoReport(
      'spa-ssr-report.md',
      mdLines,
      `Detected ${mode} (${words} initial server words).`,
      [
        { label: 'Architecture', value: mode },
        { label: 'SSR Words', value: String(words) },
        { label: 'Confidence', value: analyzed.confidence },
      ],
      { ...diag, confidence: analyzed.confidence, findings: analyzed.findings }
    );
  }

  if (toolId === 'duplicate_title_meta_scanner') {
    const diag = await guardFetch(String(params.url || ''), fetcher);
    const titles = [...diag.bodyText.matchAll(/<title[^>]*>([\s\S]*?)<\/title>/gi)].map((m) => unescapeHtml(m[1].replace(/\s+/g, ' ')));
    const descs = [...diag.bodyText.matchAll(/<meta\b[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/gi)].map((m) => unescapeHtml(m[1]));
    const t0 = titles[0] || '';
    const d0 = descs[0] || '';

    const mdLines = [
      `# Title & Meta Tag Audit: ${diag.finalUrl}`,
      '',
      `- **Title Count:** ${titles.length} (${titles.length > 1 ? 'Duplicate warning' : 'Unique'})`,
      `- **Primary Title (${t0.length} chars):** ${t0 || 'Missing'}`,
      `- **Meta Descriptions:** ${descs.length}`,
      `- **Primary Description (${d0.length} chars):** ${d0 || 'Missing'}`,
    ];
    return seoReport(
      'title-meta-audit.md',
      mdLines,
      `Title ${t0.length} chars, Description ${d0.length} chars on ${diag.finalUrl}.`,
      [
        { label: 'Title Chars', value: String(t0.length) },
        { label: 'Desc Chars', value: String(d0.length) },
        { label: 'Duplicates', value: String(Math.max(0, titles.length - 1)) },
      ],
      diag
    );
  }

  if (toolId === 'trailing_slash_www_canonicalizer') {
    const safe = validatePublicUrl(String(params.url || ''));
    const host = new URL(safe).hostname;
    const altHost = host.startsWith('www.') ? host.slice(4) : `www.${host}`;
    const dMain = await guardFetch(`https://${host}/`, fetcher);

    let altStatus = 'Unreachable';
    let altFinal = '';
    try {
      const dAlt = await guardFetch(`https://${altHost}/`, fetcher);
      altStatus = String(dAlt.statusCode);
      altFinal = dAlt.finalUrl;
    } catch (err) {
      altStatus = err instanceof ToolEngineError ? err.code : 'ERR';
    }
    const consolidated = Boolean(altFinal && new URL(altFinal).hostname !== altHost);

    const mdLines = [
      `# Host Canonicalization Probe: ${host}`,
      '',
      `- **Apex / Given Variant:** \`https://${host}/\` -> HTTP ${dMain.statusCode} (${dMain.finalUrl})`,
      `- **Alternate Variant:** \`https://${altHost}/\` -> ${altStatus} ${altFinal ? `(${altFinal})` : ''}`,
      `- **Consolidation:** ${consolidated ? 'Consolidated via redirect' : 'Check 301 redirect or rel=canonical'}`,
    ];
    return seoReport(
      'host-canonicalization.md',
      mdLines,
      `Checked ${host} (HTTP ${dMain.statusCode}) vs ${altHost} (${altStatus}).`,
      [
        { label: host, value: `HTTP ${dMain.statusCode}` },
        { label: altHost, value: altStatus },
      ],
      dMain
    );
  }

  if (toolId === 'crawler_budget_param_audit') {
    const diag = await guardFetch(String(params.url || ''), fetcher);
    const hrefs = [...diag.bodyText.matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)].map((m) => m[1]);
    const paramLinks: string[] = [];
    const trapKeys = new Set<string>();
    for (const h of hrefs) {
      const abs = resolveRelativeUrl(diag.finalUrl, h.trim());
      if (!abs) continue;
      const u = new URL(abs);
      if (u.search) {
        paramLinks.push(abs);
        u.searchParams.forEach((_v, k) => {
          if (/^(utm_|sort|filter|session|fbclid|gclid|page)/i.test(k)) trapKeys.add(k);
        });
      }
    }

    const mdLines = [
      `# Crawl Budget & Parameter Audit: ${diag.finalUrl}`,
      '',
      `- **Total Links Inspected:** ${hrefs.length}`,
      `- **Parameterized Links:** ${paramLinks.length}`,
      `- **Potentially Wasted Parameter Keys:** ${[...trapKeys].sort().join(', ') || 'None Detected'}`,
    ];
    return seoReport(
      'crawl-budget-audit.md',
      mdLines,
      `Inspected ${hrefs.length} link(s); detected ${paramLinks.length} parameterized URL(s).`,
      [
        { label: 'Total Links', value: String(hrefs.length) },
        { label: 'With Params', value: String(paramLinks.length) },
        { label: 'Trap Keys', value: String(trapKeys.size) },
      ],
      diag
    );
  }

  return null;
}
