#!/usr/bin/env python3
"""
Phase 1 Automated Verification Script (`tests/verify_phase1.py`).
Checks:
1. AST syntax of all Python source files (including Categories 01, 02, 03)
2. Zero TODO/stub markers in tools/*.py
3. Structural audit of all 60 Phase 1 tools (20 each in Categories 01, 02, 03)
4. Full runtime registration & handler execution (SVG, HTML motion, 16-bit PCM WAV) when pydantic is installed
"""
from __future__ import annotations

import ast
import asyncio
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

PHASE1_FILES = [
    ROOT / "tools" / "ai_visual_studio.py",
    ROOT / "tools" / "ai_video_motion.py",
    ROOT / "tools" / "voice_audio_mastering.py",
]


def check_ast_and_static_counts() -> None:
    py_files = [
        p for p in ROOT.rglob("*.py")
        if ".venv" not in p.parts and "node_modules" not in p.parts
    ]
    assert len(py_files) >= 11, f"Expected >=11 Python files, found {len(py_files)}"
    for path in py_files:
        source = path.read_text(encoding="utf-8")
        ast.parse(source, filename=str(path))

    seen_ids: set[str] = set()
    for path in PHASE1_FILES:
        src = path.read_text(encoding="utf-8")
        assert "# TODO" not in src and "implement later" not in src.lower(), f"Found stub marker in {path.name}"
        tree = ast.parse(src, filename=str(path))
        tool_ids: list[str] = []
        for node in ast.walk(tree):
            if isinstance(node, ast.FunctionDef):
                for dec in node.decorator_list:
                    if isinstance(dec, ast.Call) and isinstance(dec.func, ast.Name) and dec.func.id == "register_tool":
                        for kw in dec.keywords:
                            if kw.arg == "id" and isinstance(kw.value, ast.Constant) and isinstance(kw.value.value, str):
                                tool_ids.append(kw.value.value)
        assert len(tool_ids) == 20, f"Expected 20 tools in {path.name}, found {len(tool_ids)}"
        for tid in tool_ids:
            assert tid not in seen_ids, f"Duplicate tool ID across modules: {tid}"
            seen_ids.add(tid)

    assert len(seen_ids) == 60, f"Expected 60 unique Phase 1 tool IDs, got {len(seen_ids)}"
    print(f"[PASS] AST syntax verified across {len(py_files)} Python files and 60 unique Phase 1 tools (20+20+20).")


def check_runtime_registration() -> None:
    from core.registry import REGISTRY
    from tools import load_all_tool_modules

    load_all_tool_modules()
    all_tools = REGISTRY.list_all()
    assert len(all_tools) >= 64, f"Expected >=64 total tools (4 Phase 0 + 60 Phase 1), got {len(all_tools)}"

    for cat_slug in ("ai_visual_studio", "ai_video_motion", "voice_audio_mastering"):
        cat_tools = REGISTRY.list_by_category(cat_slug)
        assert len(cat_tools) == 20, f"Expected 20 tools in {cat_slug}, got {len(cat_tools)}"
        for spec in cat_tools:
            assert re.fullmatch(r"[a-z0-9_]+", spec.id), f"Invalid tool ID: {spec.id}"
            assert len(spec.steps) >= 1, f"Tool {spec.id} missing interactive steps"
    print("[PASS] Runtime REGISTRY loaded 20 tools each for Categories 01, 02, and 03.")


async def check_sample_executions() -> None:
    from core.jobs import JobManager
    from core.registry import REGISTRY

    mgr = JobManager(base_dir=ROOT / ".tmp_verify_phase1")
    sample_runs = [
        ("vector_logo_monogram_kit", {"brand": "Acme Studio", "emblem": "prism", "accent": "#2563EB"}, "svg"),
        ("kinetic_typography_reel", {"script": "Build Faster. Own Your Stack.", "accent": "#60A5FA", "pace": "snappy"}, "html"),
        ("binaural_focus_tone_synth", {"band": "alpha", "carrier": 200, "seconds": 2}, "audio"),
        ("ebu_r128_loudness_normalizer", {"target_lufs": "-16"}, "audio"),
    ]
    for tid, params, expected_preview in sample_runs:
        reg = REGISTRY.get(tid)
        assert reg is not None, f"Missing tool {tid}"
        rec = mgr.submit(tool_id=tid, handler=reg.handler, params=params)
        events: list[str] = []
        async for ev in mgr.subscribe_sse(rec.id):
            events.append(ev)
        assert rec.status == "completed", f"{tid} failed: {rec.error}"
        assert rec.result and rec.result.get("preview_kind") == expected_preview, f"{tid} unexpected preview_kind"
        assert len(rec.artifacts) >= 1, f"{tid} produced no downloadable artifact"
    shutil.rmtree(ROOT / ".tmp_verify_phase1", ignore_errors=True)
    print("[PASS] Executed real Phase 1 handlers across Visual, Motion, and Audio categories.")


def main() -> None:
    check_ast_and_static_counts()
    try:
        import pydantic  # noqa: F401
    except ImportError:
        print("[INFO] pydantic not installed in container Python — AST & 60-tool decorator verification passed.")
        return
    check_runtime_registration()
    asyncio.run(check_sample_executions())


if __name__ == "__main__":
    main()
