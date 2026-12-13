#!/usr/bin/env python3
"""
Phase 3 Automated Verification Script (`tests/verify_phase3.py`).
Checks:
1. AST syntax across all Python files (including Categories 07, 08, 09)
2. Zero TODO/stub markers in Phase 3 modules
3. Structural audit of 59 new Phase 3 tools (20 Cat 07 + 20 Cat 08 + 19 Cat 09 complementing smart_url_auditor = 60 across Categories 07-09)
4. Runtime registration (182 live tools, 20/20 each for Categories 01-09) + WordPress ZIP/auditor/SEO SSRF checks when pydantic is installed
"""
from __future__ import annotations

import ast
import asyncio
import re
import shutil
import sys
import zipfile
from io import BytesIO
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

PHASE3_EXPECTED = {
    ROOT / "tools" / "wordpress_cms.py": 20,
    ROOT / "tools" / "fullstack_pwa.py": 20,
    ROOT / "tools" / "technical_seo_auditors.py": 19,  # + smart_url_auditor in tools/__init__.py = 20
}


def check_ast_and_static_counts() -> None:
    py_files = [
        p for p in ROOT.rglob("*.py")
        if ".venv" not in p.parts and "node_modules" not in p.parts
    ]
    for path in py_files:
        ast.parse(path.read_text(encoding="utf-8"), filename=str(path))

    seen_ids: set[str] = set()
    for path, expected in PHASE3_EXPECTED.items():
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
            assert tid not in seen_ids, f"Duplicate tool ID across Phase 3 modules: {tid}"
            seen_ids.add(tid)

    assert len(seen_ids) == 59, f"Expected 59 new Phase 3 tool IDs, got {len(seen_ids)}"
    print(f"[PASS] AST syntax verified across {len(py_files)} Python files and 59 unique Phase 3 tools (20+20+19).")


def check_runtime_registration() -> None:
    from core.registry import REGISTRY
    from tools import load_all_tool_modules

    load_all_tool_modules()
    all_tools = REGISTRY.list_all()
    assert len(all_tools) >= 182, f"Expected >=182 total tools, got {len(all_tools)}"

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
    ):
        cat_tools = REGISTRY.list_by_category(cat_slug)
        assert len(cat_tools) == 20, f"Expected 20 tools in {cat_slug}, got {len(cat_tools)}"
        for spec in cat_tools:
            assert re.fullmatch(r"[a-z0-9_]+", spec.id), f"Invalid tool ID: {spec.id}"
            assert len(spec.steps) >= 1, f"Tool {spec.id} missing interactive steps"
    print("[PASS] Runtime REGISTRY loaded 20 tools each across Categories 01-09 (182 live tools).")


async def check_sample_executions() -> None:
    from core.jobs import JobManager
    from core.registry import REGISTRY

    mgr = JobManager(base_dir=ROOT / ".tmp_verify_phase3")

    # 1. WordPress theme ZIP archive generation
    reg_theme = REGISTRY.get("wp_installable_theme_zip")
    assert reg_theme is not None
    rec1 = mgr.submit(tool_id="wp_installable_theme_zip", handler=reg_theme.handler, params={"theme_name": "Acme Editorial"})
    async for _ in mgr.subscribe_sse(rec1.id):
        pass
    assert rec1.status == "completed"
    zip_artifacts = [a for a in rec1.artifacts if a.filename.endswith(".zip")]
    assert len(zip_artifacts) == 1
    zf = zipfile.ZipFile(BytesIO((rec1.workspace / zip_artifacts[0].filename).read_bytes()))
    assert any(name.endswith("theme.json") for name in zf.namelist())

    # 2. WordPress PHP nonce auditor detects missing nonce & unescaped echo
    reg_aud = REGISTRY.get("wp_nonce_capability_auditor")
    assert reg_aud is not None
    rec2 = mgr.submit(tool_id="wp_nonce_capability_auditor", handler=reg_aud.handler, params={"php_code": "<?php\n$x = $_POST['a'];\necho $x;\n"})
    async for _ in mgr.subscribe_sse(rec2.id):
        pass
    assert rec2.status == "completed" and rec2.result and "CRITICAL" in str(rec2.result.get("markdown", ""))

    # 3. Technical SEO SSRF guard check
    reg_seo = REGISTRY.get("concurrent_broken_link_crawler")
    assert reg_seo is not None
    rec3 = mgr.submit(tool_id="concurrent_broken_link_crawler", handler=reg_seo.handler, params={"url": "http://127.0.0.1/admin"})
    async for _ in mgr.subscribe_sse(rec3.id):
        pass
    assert rec3.status == "failed" and rec3.error and rec3.error["code"] == "SSRF_BLOCKED"

    shutil.rmtree(ROOT / ".tmp_verify_phase3", ignore_errors=True)
    print("[PASS] Executed Phase 3 WP ZIP builder, PHP auditor, and SEO SSRF guard cleanly.")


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
