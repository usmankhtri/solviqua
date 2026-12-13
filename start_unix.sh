#!/usr/bin/env bash
set -euo pipefail

if [ -t 1 ]; then
  printf '\033]0;Solviqua\007'
fi

echo "============================================================"
echo "  Solviqua - Local Self-Hosted Launcher (macOS / Linux)"
echo "============================================================"

PYTHON_BIN="${PYTHON_BIN:-python3}"
if ! command -v "$PYTHON_BIN" >/dev/null 2>&1; then
  echo "[ERROR] python3 is not installed or not on PATH."
  exit 1
fi

if [ ! -d ".venv" ]; then
  echo "[1/4] Creating isolated virtual environment..."
  "$PYTHON_BIN" -m venv .venv
fi

# shellcheck disable=SC1091
source .venv/bin/activate

echo "[2/4] Installing dependencies with binary wheel preference..."
python -m pip install --upgrade pip --quiet
python -m pip install --prefer-binary -r requirements.txt

echo "[3/4] Ensuring PWA icon assets and Playwright Chromium..."
python scripts/generate_icons.py
python -m playwright install chromium

echo "[4/4] Starting Solviqua on http://127.0.0.1:8000 ..."
exec python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
