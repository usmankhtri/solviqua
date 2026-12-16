# Solviqua

All-in-one private studios built for calm, fast work across documents, images, media, data, code, and everyday tasks.

## Architecture

- **Dynamic Single-File Drop-In Discovery (`core/registry.py`):** Automatically discovers studio files placed in `tools/`, extracts manifests safely via Python AST, caches compiled metadata, and exposes live dynamic counts across pages, sitemaps, and search.
- **Hybrid Auto-Categorizer (`core/categorizer.py`):** Classifies live studios across 22 organic domain anchors, surfaces only non-empty domains, auto-spawns emergent categories when needed, and logs 301 redirects for moved paths.
- **Centralized Security Layer (`core/security.py`):** Guards outbound fetches against SSRF/DNS rebinding, protects regular expressions against backtracking, blocks XXE/XML bombs, sanitizes untrusted HTML, validates upload magic bytes, and blocks Zip-Slip/Zip-Bomb archives.
- **Dual-Runtime Deployment:** Lean FastAPI SSR on Vercel (`requirements.txt`, `api/index.py`, `vercel.json`) paired with optional heavy binary processing on Google Cloud Run (`requirements-full.txt`, `Dockerfile`).

## Verification

```bash
node scripts/build_static_css.mjs
python3 tests/test_phase0_foundation.py
npx --yes tsx --test src/lib/phase0_search.test.ts
```
