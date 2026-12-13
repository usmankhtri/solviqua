#!/usr/bin/env node
/**
 * Solviqua Pre-Compiled Static CSS Builder (`scripts/build_static_css.mjs`)
 *
 * Eliminates the runtime Tailwind Play CDN (`cdn.tailwindcss.com`) completely.
 * Scans all Jinja2 templates (`templates/*.html`) and static JS (`static/app.js`),
 * compiles all used Tailwind v4 utilities + Solviqua luxury glassmorphism tokens
 * (`static/app.css`), and minifies via esbuild into `static/solviqua.min.css`.
 *
 * Equivalent standalone Tailwind CLI v4 command:
 *   npx @tailwindcss/cli -i static/app.css -o static/solviqua.min.css --minify
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from 'tailwindcss';
import { transform } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATES_DIR = path.join(ROOT, 'templates');
const STATIC_DIR = path.join(ROOT, 'static');
const APP_CSS_PATH = fs.existsSync(path.join(STATIC_DIR, 'solviqua.css'))
  ? path.join(STATIC_DIR, 'solviqua.css')
  : path.join(STATIC_DIR, 'app.css');
const OUT_PATH = path.join(STATIC_DIR, 'solviqua.min.css');

function extractCandidateTokens(source) {
  const tokens = new Set();
  // Match class-like tokens from HTML attributes and JS template literals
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

async function buildStaticCss() {
  const candidates = new Set();

  // Scan all Jinja2 templates
  for (const name of fs.readdirSync(TEMPLATES_DIR)) {
    if (!name.endsWith('.html')) continue;
    const raw = fs.readFileSync(path.join(TEMPLATES_DIR, name), 'utf-8');
    for (const tok of extractCandidateTokens(raw)) candidates.add(tok);
  }

  // Scan static JS files for dynamically injected utility classes
  for (const jsName of ['solviqua.js', 'app.js']) {
    const jsPath = path.join(STATIC_DIR, jsName);
    if (fs.existsSync(jsPath)) {
      const jsSrc = fs.readFileSync(jsPath, 'utf-8');
      for (const tok of extractCandidateTokens(jsSrc)) candidates.add(tok);
    }
  }

  const customCss = fs.readFileSync(APP_CSS_PATH, 'utf-8');
  const tailwindIndexCss = fs.readFileSync(path.join(ROOT, 'node_modules/tailwindcss/index.css'), 'utf-8');

  const inputCss = [
    '@import "tailwindcss";',
    '@custom-variant dark (&:where(.dark, .dark *));',
    '@theme {',
    '  --font-display: "Outfit", system-ui, -apple-system, sans-serif;',
    '  --font-sans: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif;',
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

  const banner = '/* Solviqua Pre-Compiled Design System & Utility Bundle (Zero Runtime CDN) */\n';
  fs.writeFileSync(OUT_PATH, banner + minified.code, 'utf-8');
  const kb = (Buffer.byteLength(banner + minified.code, 'utf-8') / 1024).toFixed(1);
  console.log(`Built ${path.relative(ROOT, OUT_PATH)} (${kb} KB minified, ${candidates.size} tokens scanned)`);
}

buildStaticCss().catch((err) => {
  console.error(err);
  process.exit(1);
});
