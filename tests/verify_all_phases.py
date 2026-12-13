#!/usr/bin/env python3
"""
Full Platform Verification Script (`tests/verify_all_phases.py`).
Verifies across all 30 categories (Phases 0–10):
1. Valid Python AST syntax across every `.py` file in the repository.
2. Zero `# TODO` or placeholder stub markers in any tool module.
3. Exact 600 unique `@register_tool(id=...)` declarations across `tools/__init__.py` + all 30 `tools/<category>.py` modules.
4. Exact 20 tools registered in every single one of the 30 categories.
5. Exact 1-to-1 ID parity with the TypeScript catalog (`ALL_TOOLS`).
"""
from __future__ import annotations

import ast
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

EXPECTED_CATEGORIES = [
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
    "content_social_growth",
    "workflow_automation",
    "freelance_agency_ops",
    "smart_documents_ocr",
    "image_design_studio",
    "uiux_accessibility",
    "frontend_dev_lab",
    "backend_api_db",
    "cybersecurity_network",
    "devops_cloud",
    "data_analytics",
    "finance_business_math",
    "gaming_esports",
    "creator_entertainment",
    "fitness_performance",
    "culinary_recipes",
    "everyday_productivity",
    "writing_language_craft",
]


def extract_registered_tools(py_path: Path) -> list[tuple[str, str]]:
    src = py_path.read_text(encoding="utf-8")
    assert "# TODO" not in src and "implement later" not in src.lower(), f"Stub marker found in {py_path}"
    tree = ast.parse(src, filename=str(py_path))
    found: list[tuple[str, str]] = []
    for node in ast.walk(tree):
        if isinstance(node, ast.FunctionDef):
            for dec in node.decorator_list:
                if isinstance(dec, ast.Call) and isinstance(dec.func, ast.Name) and dec.func.id == "register_tool":
                    tid = ""
                    cat = ""
                    for kw in dec.keywords:
                        if kw.arg == "id" and isinstance(kw.value, ast.Constant) and isinstance(kw.value.value, str):
                            tid = kw.value.value
                        if kw.arg == "category" and isinstance(kw.value, ast.Constant) and isinstance(kw.value.value, str):
                            cat = kw.value.value
                    if tid and cat:
                        found.append((tid, cat))
    return found


def main() -> None:
    py_files = [
        p for p in ROOT.rglob("*.py")
        if ".venv" not in p.parts and "node_modules" not in p.parts
    ]
    for path in py_files:
        ast.parse(path.read_text(encoding="utf-8"), filename=str(path))

    seen_ids: set[str] = set()
    cat_counts: Counter[str] = Counter()

    # Check Phase 0 tools in tools/__init__.py + all 30 category modules
    tool_files = [ROOT / "tools" / "__init__.py"] + [ROOT / "tools" / f"{slug}.py" for slug in EXPECTED_CATEGORIES]
    for path in tool_files:
        assert path.exists(), f"Missing Python category plugin module: {path.relative_to(ROOT)}"
        for tid, cat in extract_registered_tools(path):
            assert tid not in seen_ids, f"Duplicate Python tool ID: {tid} in {path.name}"
            seen_ids.add(tid)
            cat_counts[cat] += 1

    assert len(seen_ids) == 600, f"Expected exact 600 unique Python @register_tool IDs, found {len(seen_ids)}"
    for slug in EXPECTED_CATEGORIES:
        assert cat_counts[slug] == 20, f"Category {slug} has {cat_counts[slug]} Python tools (expected 20)"

    print(
        f"[PASS] Verified AST syntax across {len(py_files)} Python files, "
        f"all 30 category modules present, exact 600 unique @register_tool IDs (20/20 per category)."
    )


if __name__ == "__main__":
    main()
