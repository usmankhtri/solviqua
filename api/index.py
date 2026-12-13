"""Vercel ASGI entrypoint for Solviqua FastAPI application."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from main import app  # noqa: E402
from tools import discover_tools  # noqa: E402

# Ensure all 600 tools are registered even if a serverless runtime skips ASGI lifespan hooks.
discover_tools("tools")

__all__ = ["app"]
