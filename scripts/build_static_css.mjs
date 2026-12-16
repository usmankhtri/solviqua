#!/usr/bin/env node
/**
 * Solviqua Static Asset Builder (`scripts/build_static_css.mjs`)
 *
 * 1. Bundles `src/static-entry/solviqua.ts` (including MiniSearch + Fuse.js)
 *    into `static/solviqua.js` via esbuild (zero runtime CDN dependencies).
 * 2. Scans `templates/*.html` and `static/solviqua.js` and compiles all used
 *    Tailwind CSS utilities + `static/solviqua.css` into `static/solviqua.min.css`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from 'tailwindcss';
import { build, transform } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATES_DIR = path.join(ROOT, 'templates');
const STATIC_DIR = path.join(ROOT, 'static');
const CSS_IN = path.join(STATIC_DIR, 'solviqua.css');
const CSS_OUT = path.join(STATIC_DIR, 'solviqua.min.css');
const JS_IN = path.join(ROOT, 'src/static-entry/solviqua.ts');
const JS_OUT = path.join(STATIC_DIR, 'solviqua.js');

function extractCandidateTokens(source) {
  const tokens = new Set();
  const regex = /[A-Za-z0-9_:\-\/\[\]\(\)\.#%!,]+/g;
  let m;
  while ((m = regex.exec(source)) !== null) {
    const tok = m[0];
    if (tok.length >= 2 && tok.length <= 96) {
      tokens.add(tok);
    }
  }
  return tokens;
}

async function buildStaticJs() {
  if (!fs.existsSync(JS_IN)) return;
  await build({
    entryPoints: [JS_IN],
    outfile: JS_OUT,
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['chrome100', 'firefox100', 'safari15'],
    banner: {
      js: '/* Solviqua Unified Search, Smart Assist & Studio Shell */',
    },
  });
  const kb = (fs.statSync(JS_OUT).size / 1024).toFixed(1);
  console.log(`Built ${path.relative(ROOT, JS_OUT)} (${kb} KB minified)`);
}

async function buildStudioBundles() {
  const srcStudiosDir = path.join(ROOT, 'src/studios');
  const outStudiosDir = path.join(STATIC_DIR, 'studios');
  if (!fs.existsSync(srcStudiosDir)) return;
  fs.mkdirSync(outStudiosDir, { recursive: true });

  for (const name of fs.readdirSync(srcStudiosDir).sort()) {
    if (!name.endsWith('.ts') && !name.endsWith('.js')) continue;
    const entry = path.join(srcStudiosDir, name);
    const outName = name.replace(/\.(ts|js)$/, '.js');
    const outPath = path.join(outStudiosDir, outName);
    await build({
      entryPoints: [entry],
      outfile: outPath,
      bundle: true,
      minify: true,
      format: 'iife',
      target: ['chrome100', 'firefox100', 'safari15'],
    });
    const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
    console.log(`Built ${path.relative(ROOT, outPath)} (${kb} KB minified)`);
  }
}

async function buildStaticCss() {
  const candidates = new Set();

  for (const name of fs.readdirSync(TEMPLATES_DIR)) {
    if (!name.endsWith('.html')) continue;
    const raw = fs.readFileSync(path.join(TEMPLATES_DIR, name), 'utf-8');
    for (const tok of extractCandidateTokens(raw)) candidates.add(tok);
  }

  for (const jsPath of [JS_IN, JS_OUT]) {
    if (fs.existsSync(jsPath)) {
      const jsSrc = fs.readFileSync(jsPath, 'utf-8');
      for (const tok of extractCandidateTokens(jsSrc)) candidates.add(tok);
    }
  }

  const srcStudiosDir = path.join(ROOT, 'src/studios');
  if (fs.existsSync(srcStudiosDir)) {
    for (const name of fs.readdirSync(srcStudiosDir)) {
      if (!name.endsWith('.ts') && !name.endsWith('.js')) continue;
      const src = fs.readFileSync(path.join(srcStudiosDir, name), 'utf-8');
      for (const tok of extractCandidateTokens(src)) candidates.add(tok);
    }
  }

  const customCss = fs.readFileSync(CSS_IN, 'utf-8');
  const tailwindIndexCss = fs.readFileSync(path.join(ROOT, 'node_modules/tailwindcss/index.css'), 'utf-8');

  const inputCss = [
    '@import "tailwindcss";',
    '@custom-variant dark (&:where(.dark, .dark *));',
    '@theme {',
    '  --font-display: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif;',
    '  --font-sans: "DM Sans", system-ui, -apple-system, sans-serif;',
    '  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;',
    '}',
    customCss,
  ].join('\n');

  const compiler = await compile(inputCss, {
    loadStylesheet: async (id, base) => {
      if (id === 'tailwindcss') {
        return {
          path: path.join(ROOT, 'node_modules/tailwindcss/index.css'),
          base: path.join(ROOT, 'node_modules/tailwindcss'),
          content: tailwindIndexCss,
        };
      }
      const resolved = path.resolve(base || ROOT, id);
      return {
        path: resolved,
        base: path.dirname(resolved),
        content: fs.readFileSync(resolved, 'utf-8'),
      };
    },
  });

  const builtCss = compiler.build(Array.from(candidates));
  const minified = await transform(builtCss, {
    loader: 'css',
    minify: true,
    target: ['chrome100', 'firefox100', 'safari15'],
  });

  const banner = '/* Solviqua Pre-Compiled Design System & Utility Bundle */\n';
  fs.writeFileSync(CSS_OUT, banner + minified.code, 'utf-8');
  const kb = (Buffer.byteLength(banner + minified.code, 'utf-8') / 1024).toFixed(1);
  console.log(`Built ${path.relative(ROOT, CSS_OUT)} (${kb} KB minified, ${candidates.size} tokens scanned)`);
}

async function run() {
  await buildStaticJs();
  await buildStudioBundles();
  await buildStaticCss();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
