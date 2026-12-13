# Solviqua

A modular, self-hosted, installable Progressive Web App (PWA) engineered to house **600 interactive utility tools across 30 real-world categories** (20 high-value tools per category).

## Architecture Overview

- **Backend (Python / FastAPI):** Async job execution pool with real-time Server-Sent Events (`/api/job/{id}/stream`), adaptive polling fallback (`/api/job/{id}`), cooperative job cancellation (`POST /api/job/{id}/cancel`), tool-to-tool output handoff (`POST /api/job/{id}/handoff`), and automatic 60-minute workspace TTL cleanup.
- **Interactive-First Frontend:** Four dedicated tool UX modes (`guided_wizard`, `drop_canvas`, `spotlight_bar`, `live_workbench`), zero raw form walls, Prism Telemetry SSE Loader, inline media/iframe result previews, Dark/Light themes, and 5 languages (`EN`, `AR`, `UR`, `ES`, `FR`) with automatic RTL/LTR layout switching.
- **Security & Adversarial Guardrails:** Public-URL validation blocking loopback, private RFC1918, and cloud metadata IP ranges (SSRF guard), strict DRM refusal for protected streams, Windows `ProactorEventLoop` thread isolation for Playwright, and `shell=False` / `-nostdin` subprocess execution for FFmpeg.
- **Installable PWA:** Dynamic `/manifest.webmanifest`, offline-resilient `/sw.js`, vector `static/logo.svg`, and generated PNG icons (`192x192`, `512x512`, `maskable`, and `apple-touch-icon`).

## Quick Start (Self-Hosted Python / FastAPI)

### Windows
```bat
start_windows.bat
```

### macOS / Linux
```bash
chmod +x start_unix.sh
./start_unix.sh
```

### Manual Launch
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install --prefer-binary -r requirements.txt
python scripts/generate_icons.py
uvicorn main:app --host 127.0.0.1 --port 8000
```

## Modular Expansion Architecture

- **Core Tool Registry (`core/registry.py`):** Auto-discovers all 30 category modules (`tools/<category>.py`, 600 tools total) alongside isolated top-level product hub descriptors (`ProductHubSpec` / `register_hub`).
- **Isolated Hub Mounting (`main.py` & `templates/base.html`):** Mount future top-level product hubs via `mount_product_hub(router, hub)` (or an optional `hubs/` package) so new hubs plug cleanly into navigation and `/sitemap.xml` without modifying existing tool routes or Solviqua's core branding.

## Verification

Run the automated QA and Lighthouse readiness checks:
```bash
python3 tests/qa_master.py
python3 tests/verify_lighthouse_ready.py
```
