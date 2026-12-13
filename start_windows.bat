@echo off
title Solviqua
setlocal enabledelayedexpansion

echo ============================================================
echo   Solviqua - Local Self-Hosted Launcher (Windows)
echo ============================================================

where python >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Python is not installed or not on PATH. Install Python 3.11+ and retry.
    pause
    exit /b 1
)

if not exist ".venv" (
    echo [1/4] Creating isolated virtual environment...
    python -m venv .venv
)

call .venv\Scripts\activate.bat

echo [2/4] Installing dependencies with binary wheel preference...
python -m pip install --upgrade pip --quiet
python -m pip install --prefer-binary -r requirements.txt

echo [3/4] Ensuring PWA icon assets and Playwright Chromium...
python scripts\generate_icons.py
python -m playwright install chromium

echo [4/4] Starting Solviqua on http://127.0.0.1:8000 ...
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
endlocal
