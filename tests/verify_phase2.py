#!/usr/bin/env python3
"""
Phase 2 Automated Verification Script (`tests/verify_phase2.py`).
Checks:
1. AST syntax across all Python files (including Categories 04, 05, 06)
2. Zero TODO/stub markers in Phase 2 modules
3. Structural audit of 59 new Phase 2 tools (20 Cat 04 + 20 Cat 05 + 19 Cat 06 complementing landing_blueprint_builder = 60 across Categories 04–06)
4. Runtime registration (123 live tools, 20/20 each for Categories 01–06) + DRM/HTML5 handler checks when pydantic is installed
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

PHASE2_EXPECTED = {
    ROOT / "tools" / "video_stream_downloader.py": 20,
    ROOT / "tools" / "web_intelligence.py": 20,
    ROOT / "tools" / "website_builder.py": 19,  # + landing_blueprint_builder in tools/__init__.py = 20
}


def check_ast_and_static_counts() -> None:
    py_files = [
        p for p in ROOT.rglob("*.py")
        if ".venv" not in p.parts and "node_modules" not in p.parts
    ]
    for path in py_files:
        ast.parse(path.read_text(encoding="utf-8"), filename=str(path))

    seen_ids: set[str] = set()
    for path, expected in PHASE2_EXPECTED.items():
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
        assert len(tool_ids) == expected, f"Expected {expected} tools in {path.name}, found {len(tool_ids)}"
        for tid in tool_ids:
            assert tid not in seen_ids, f"Duplicate tool ID across Phase 2 modules: {tid}"
            seen_ids.add(tid)

    assert len(seen_ids) == 59, f"Expected 59 new Phase 2 tool IDs, got {len(seen_ids)}"
    print(f"[PASS] AST syntax verified across {len(py_files)} Python files and 59 unique Phase 2 tools (20+20+19).")


def check_runtime_registration() -> None:
    from core.registry import REGISTRY
    from tools import load_all_tool_modules

    load_all_tool_modules()
    all_tools = REGISTRY.list_all()
    assert len(all_tools) >= 123, f"Expected >=123 total tools (4 Phase 0 + 60 Phase 1 + 59 Phase 2), got {len(all_tools)}"

    for cat_slug in (
        "ai_visual_studio",
        "ai_video_motion",
        "voice_audio_mastering",
        "video_stream_downloader",
        "web_intelligence",
        "website_builder",
    ):
        cat_tools = REGISTRY.list_by_category(cat_slug)
        assert len(cat_tools) == 20, f"Expected 20 tools in {cat_slug}, got {len(cat_tools)}"
        for spec in cat_tools:
            assert re.fullmatch(r"[a-z0-9_]+", spec.id), f"Invalid tool ID: {spec.id}"
            assert len(spec.steps) >= 1, f"Tool {spec.id} missing interactive steps"
    print("[PASS] Runtime REGISTRY loaded 20 tools each across Categories 01–06 (123 live tools).")


async def check_sample_executions() -> None:
    from core.jobs import JobManager
    from core.registry import REGISTRY

    mgr = JobManager(base_dir=ROOT / ".tmp_verify_phase2")
    # 1. Valid HLS manifest
    reg_hls = REGISTRY.get("hls_dash_stream_sniffer")
    assert reg_hls is not None
    rec1 = mgr.submit(tool_id="hls_dash_stream_sniffer", handler=reg_hls.handler, params={"manifest": "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2400000\n720p.m3u8"})
    async for _ in mgr.subscribe_sse(rec1.id):
        pass
    assert rec1.status == "completed"

    # 2. Strict DRM refusal
    rec_drm = mgr.submit(tool_id="hls_dash_stream_sniffer", handler=reg_hls.handler, params={"manifest": '#EXT-X-KEY:METHOD=SAMPLE-AES,KEYFORMAT="urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed"'})
    async for _ in mgr.subscribe_sse(rec_drm.id):
        pass
    assert rec_drm.status == "failed" and rec_drm.error and rec_drm.error["code"] == "DRM_PROTECTED"

    # 3. Multilingual RTL site builder
    reg_rtl = REGISTRY.get("multilingual_rtl_ltr_microsite")
    assert reg_rtl is not None
    rec_rtl = mgr.submit(tool_id="multilingual_rtl_ltr_microsite", handler=reg_rtl.handler, params={"lang": "ar", "brand": "Acme Studio"})
    async for _ in mgr.subscribe_sse(rec_rtl.id):
        pass
    assert rec_rtl.status == "completed" and rec_rtl.result and 'dir="rtl"' in str(rec_rtl.result.get("preview_html", ""))

    shutil.rmtree(ROOT / ".tmp_verify_phase2", ignore_errors=True)
    print("[PASS] Executed Phase 2 DRM refusal, HLS parser, and RTL site builder handlers cleanly.")


def main() -> None:
    check_ast_and_static_counts()
    try:
        import pydantic  # noqa: F401
    except ImportError:
        print("[INFO] pydantic not installed in container Python — AST & 59-tool decorator verification passed.")
        return
    check_runtime_registration()
    asyncio.run(check_sample_executions())


if __name__ == "__main__":
    main()
