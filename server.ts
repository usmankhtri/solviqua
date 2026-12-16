import express from 'express';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createServer as createViteServer } from 'vite';

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const TOOLS_DIR = path.join(ROOT, 'tools');
const TEMPLATES_DIR = path.join(ROOT, 'templates');
const STATIC_DIR = path.join(ROOT, 'static');
const DEFAULT_PUBLIC_BASE_URL = 'https://solviqua.vercel.app';

interface RegistrySnapshot {
  live_count: number;
  sub_tool_count: number;
  categories: Array<{
    slug: string;
    name: string;
    description: string;
    icon: string;
    studio_count: number;
    emergent: boolean;
  }>;
  studios: Array<{
    slug: string;
    name: string;
    url: string;
    source_file?: string;
    primary_category?: string;
    secondary_categories?: string[];
    sub_tool_count?: number;
    cross_origin_isolated?: boolean;
    [key: string]: unknown;
  }>;
  search_index: {
    live_count: number;
    sub_tool_count: number;
    active_categories: number;
    items: unknown[];
  };
  redirects: Record<string, string>;
}

let cachedFingerprint = '';
let cachedSnapshot: RegistrySnapshot | null = null;

function computeToolsFingerprint(): string {
  if (!fs.existsSync(TOOLS_DIR)) return '';
  return fs
    .readdirSync(TOOLS_DIR)
    .filter((f) => f.endsWith('.py') && !f.startsWith('_'))
    .sort()
    .map((f) => {
      const stat = fs.statSync(path.join(TOOLS_DIR, f));
      return `${f}:${stat.mtimeMs}:${stat.size}`;
    })
    .join('|');
}

async function getRegistrySnapshot(): Promise<RegistrySnapshot> {
  const fp = computeToolsFingerprint();
  if (cachedSnapshot && fp === cachedFingerprint) {
    return cachedSnapshot;
  }
  const { stdout } = await execFileAsync('python3', ['-m', 'core.registry'], {
    cwd: ROOT,
    maxBuffer: 10 * 1024 * 1024,
  });
  cachedSnapshot = JSON.parse(stdout) as RegistrySnapshot;
  cachedFingerprint = fp;
  return cachedSnapshot;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getPublicOrigin(): string {
  const raw = (process.env.PUBLIC_BASE_URL || process.env.SOLVIQUA_BASE_URL || '').trim();
  if (!raw) return DEFAULT_PUBLIC_BASE_URL;
  let candidate = raw.replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  } else if (/^http:\/\//i.test(candidate)) {
    candidate = `https://${candidate.slice(7)}`;
  }
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1') {
      return DEFAULT_PUBLIC_BASE_URL;
    }
    return `https://${parsed.host}`;
  } catch {
    return DEFAULT_PUBLIC_BASE_URL;
  }
}

function isoLastmod(paths: string[]): string {
  let maxMs = 0;
  for (const p of paths) {
    try {
      if (fs.existsSync(p)) {
        const ms = fs.statSync(p).mtimeMs;
        if (ms > maxMs) maxMs = ms;
      }
    } catch {
      // Ignore unreadable file stat
    }
  }
  const dt = maxMs > 0 ? new Date(maxMs) : new Date();
  return dt.toISOString().slice(0, 10);
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '4mb' }));

  // Baseline security headers + 301 redirect map + selective COOP/COEP on isolated WASM studios
  app.use(async (req, res, next) => {
    try {
      const snap = await getRegistrySnapshot();
      const cleanPath = req.path.replace(/\/+$/, '') || '/';
      const redirectTarget = snap.redirects[req.path] || snap.redirects[cleanPath];
      if (redirectTarget && redirectTarget !== req.path) {
        res.redirect(301, redirectTarget);
        return;
      }

      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');

      if (req.path.startsWith('/tool/')) {
        const slug = req.path.slice('/tool/'.length).split('/')[0]?.toLowerCase();
        const studio = snap.studios.find((s) => s.slug === slug);
        if (studio?.cross_origin_isolated) {
          res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
          res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
        }
      }
      next();
    } catch (err) {
      next(err);
    }
  });

  if (fs.existsSync(STATIC_DIR)) {
    app.use('/static', express.static(STATIC_DIR));
  }

  app.get('/health', async (_req, res) => {
    const snap = await getRegistrySnapshot();
    const isVercel = Boolean(process.env.VERCEL);
    const storageRoot = isVercel ? '/tmp/solviqua' : '/app/storage';
    res.json({
      status: 'ok',
      app: 'Solviqua',
      brand: 'Solviqua',
      runtime_mode: isVercel ? 'serverless' : 'container',
      runtime: isVercel ? 'vercel' : 'preview',
      max_upload_mb: Number(process.env.MAX_UPLOAD_MB || (isVercel ? 4 : 500)),
      heavy_worker_configured: Boolean((process.env.HEAVY_WORKER_URL || '').trim()),
      storage_root: storageRoot,
      categories_active: snap.categories.length,
      active_categories: snap.categories.length,
      studios_live: snap.live_count,
      live_count: snap.live_count,
      sub_tool_count: snap.sub_tool_count,
    });
  });

  app.get('/api/catalog', async (_req, res) => {
    const snap = await getRegistrySnapshot();
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.json({
      live_count: snap.live_count,
      sub_tool_count: snap.sub_tool_count,
      categories: snap.categories,
      studios: snap.studios,
    });
  });

  app.get('/api/search-index.json', async (_req, res) => {
    const snap = await getRegistrySnapshot();
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.json(snap.search_index);
  });

  app.get('/sitemap.xml', async (_req, res) => {
    const snap = await getRegistrySnapshot();
    const origin = getPublicOrigin();
    const toolPaths = snap.studios
      .filter((s) => s.source_file)
      .map((s) => path.join(TOOLS_DIR, String(s.source_file)));

    const rows: Array<[string, string, string, string]> = [
      ['/', isoLastmod([path.join(TEMPLATES_DIR, 'index.html'), ...toolPaths]), 'daily', '1.0'],
      ['/categories', isoLastmod([path.join(TEMPLATES_DIR, 'categories.html'), ...toolPaths]), 'daily', '0.9'],
      ['/docs', isoLastmod([path.join(TEMPLATES_DIR, 'docs.html')]), 'weekly', '0.8'],
      ['/privacy', isoLastmod([path.join(TEMPLATES_DIR, 'legal.html')]), 'monthly', '0.4'],
      ['/terms', isoLastmod([path.join(TEMPLATES_DIR, 'legal.html')]), 'monthly', '0.4'],
      ['/cookies', isoLastmod([path.join(TEMPLATES_DIR, 'legal.html')]), 'monthly', '0.3'],
      ['/dmca', isoLastmod([path.join(TEMPLATES_DIR, 'legal.html')]), 'monthly', '0.3'],
      ['/accessibility', isoLastmod([path.join(TEMPLATES_DIR, 'legal.html')]), 'monthly', '0.4'],
    ];

    for (const cat of snap.categories) {
      if (cat.studio_count < 1) continue;
      const catTools = snap.studios
        .filter(
          (s) =>
            s.source_file &&
            (s.primary_category === cat.slug || (s.secondary_categories || []).includes(cat.slug)),
        )
        .map((s) => path.join(TOOLS_DIR, String(s.source_file)));
      rows.push([
        `/category/${cat.slug}`,
        isoLastmod([path.join(TEMPLATES_DIR, 'category.html'), ...catTools]),
        'daily',
        '0.8',
      ]);
    }

    for (const studio of snap.studios) {
      const srcPath = studio.source_file
        ? path.join(TOOLS_DIR, String(studio.source_file))
        : path.join(TEMPLATES_DIR, 'tool.html');
      rows.push([studio.url, isoLastmod([srcPath]), 'weekly', '0.9']);
    }

    const body = rows
      .map(
        ([rel, lastmod, freq, prio]) =>
          `  <url>\n    <loc>${escapeXml(origin + rel)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${freq}</changefreq>\n    <priority>${prio}</priority>\n  </url>`,
      )
      .join('\n');
    res
      .type('application/xml; charset=utf-8')
      .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
  });

  app.get('/robots.txt', (_req, res) => {
    const origin = getPublicOrigin();
    res
      .type('text/plain; charset=utf-8')
      .send(`User-agent: *\nAllow: /\nAllow: /static/\nDisallow: /api/run/\nDisallow: /_generated/\nSitemap: ${origin}/sitemap.xml\n`);
  });

  app.get('/manifest.webmanifest', (_req, res) => {
    res.type('application/manifest+json; charset=utf-8').json({
      name: 'Solviqua',
      short_name: 'Solviqua',
      description: 'All-in-one private workspace uniting multi-tab studios in your browser.',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#060C1A',
      theme_color: '#2563EB',
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
        { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    });
  });

  app.get('/sw.js', async (_req, res) => {
    const swPath = path.join(STATIC_DIR, 'sw.js');
    if (!fs.existsSync(swPath)) {
      res.status(404).send('Missing sw.js');
      return;
    }
    const snap = await getRegistrySnapshot();
    const digest = crypto
      .createHash('sha256')
      .update(JSON.stringify(snap.studios.map((s) => [s.slug, s.sub_tool_count, s.primary_category])))
      .digest('hex')
      .slice(0, 8);
    const cacheName = `solviqua-cache-${snap.live_count}-${digest}`;
    const script = fs.readFileSync(swPath, 'utf-8').replace('__SOLVIQUA_CACHE_NAME__', cacheName);
    res.setHeader('Service-Worker-Allowed', '/');
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.type('application/javascript; charset=utf-8').send(script);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Solviqua server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
