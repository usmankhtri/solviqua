#!/usr/bin/env python3
"""
Phase 4 Automated Verification Script (`tests/verify_phase4.py`).
Checks:
1. AST syntax across all Python files (including Categories 10, 11, 12)
2. Zero TODO/stub markers in Phase 4 modules
3. Structural audit of 60 new Phase 4 tools (20 Cat 10 + 20 Cat 11 + 20 Cat 12)
4. Runtime registration (242 live tools, 20/20 each for Categories 01-12) + sample executions when pydantic is installed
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

PHASE4_EXPECTED = {
    ROOT / "tools" / "seo_research_growth.py": 20,
    ROOT / "tools" / "deep_research.py": 20,
    ROOT / "tools" / "study_memory_lab.py": 20,
}


def check_ast_and_static_counts() -> None:
    py_files = [
        p for p in ROOT.rglob("*.py")
        if ".venv" not in p.parts and "node_modules" not in p.parts
    ]
    for path in py_files:
        ast.parse(path.read_text(encoding="utf-8"), filename=str(path))

    seen_ids: set[str] = set()
    for path, expected in PHASE4_EXPECTED.items():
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
            assert tid not in seen_ids, f"Duplicate tool ID across Phase 4 modules: {tid}"
            seen_ids.add(tid)

    assert len(seen_ids) == 60, f"Expected 60 new Phase 4 tool IDs, got {len(seen_ids)}"
    print(f"[PASS] AST syntax verified across {len(py_files)} Python files and 60 unique Phase 4 tools (20+20+20).")


def check_runtime_registration() -> None:
    from core.registry import REGISTRY
    from tools import load_all_tool_modules

    load_all_tool_modules()
    all_tools = REGISTRY.list_all()
    assert len(all_tools) >= 242, f"Expected >=242 total tools, got {len(all_tools)}"

    for cat_slug in (
        "ai_visual_studio",
        "ai_video_motion",
        "voice_audio_mastering",
        "video_stream_downloader",
        "web_intelligence",
        "website_builder",
        "wordpress_cms",
        "fullstack_pwa",
        "technical_seo_auditors",
        "seo_research_growth",
        "deep_research",
        "study_memory_lab",
    ):
        cat_tools = REGISTRY.list_by_category(cat_slug)
        assert len(cat_tools) == 20, f"Expected 20 tools in {cat_slug}, got {len(cat_tools)}"
        for spec in cat_tools:
            assert re.fullmatch(r"[a-z0-9_]+", spec.id), f"Invalid tool ID: {spec.id}"
            assert len(spec.steps) >= 1, f"Tool {spec.id} missing interactive steps"
    print("[PASS] Runtime REGISTRY loaded 20 tools each across Categories 01-12 (242 live tools).")


async def check_sample_executions() -> None:
    from core.jobs import JobManager
    from core.registry import REGISTRY

    mgr = JobManager(base_dir=ROOT / ".tmp_verify_phase4")

    # 1. SEO JSON-LD Rich Snippet generator
    reg_seo = REGISTRY.get("jsonld_rich_snippet_studio")
    assert reg_seo is not None
    rec1 = mgr.submit(tool_id="jsonld_rich_snippet_studio", handler=reg_seo.handler, params={"schema_type": "Product", "title": "Acme Analytics"})
    async for _ in mgr.subscribe_sse(rec1.id):
        pass
    assert rec1.status == "completed" and rec1.result and "application/ld+json" in str(rec1.result.get("code", ""))

    # 2. Deep Research PRISMA SVG generator + SSRF guard check on heading mapper
    reg_prisma = REGISTRY.get("prisma_flow_diagram_svg")
    assert reg_prisma is not None
    rec2 = mgr.submit(tool_id="prisma_flow_diagram_svg", handler=reg_prisma.handler, params={"identified": 500, "screened": 320, "included": 35})
    async for _ in mgr.subscribe_sse(rec2.id):
        pass
    assert rec2.status == "completed" and rec2.result and "<svg" in str(rec2.result.get("preview_svg", ""))

    reg_ssrf = REGISTRY.get("heading_outline_gap_mapper")
    assert reg_ssrf is not None
    rec3 = mgr.submit(tool_id="heading_outline_gap_mapper", handler=reg_ssrf.handler, params={"url": "http://127.0.0.1/internal"})
    async for _ in mgr.subscribe_sse(rec3.id):
        pass
    assert rec3.status == "failed" and rec3.error and rec3.error["code"] == "SSRF_BLOCKED"

    # 3. Study Lab CSS Flip-Card deck with XSS escaping
    reg_flip = REGISTRY.get("interactive_flip_card_deck")
    assert reg_flip is not None
    rec4 = mgr.submit(tool_id="interactive_flip_card_deck", handler=reg_flip.handler, params={"cards_text": "<script>alert(1)</script> | Safe Explanation"})
    async for _ in mgr.subscribe_sse(rec4.id):
        pass
    assert rec4.status == "completed" and rec4.result and "<script>alert(1)</script>" not in str(rec4.result.get("preview_html", ""))

    shutil.rmtree(ROOT / ".tmp_verify_phase4", ignore_errors=True)
    print("[PASS] Executed Phase 4 JSON-LD, PRISMA SVG, SSRF guard, and CSS flip-card deck cleanly.")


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
