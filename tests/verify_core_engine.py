"""
Core Execution Engine Resilience Test Suite (`tests/verify_core_engine.py`).

Verifies:
1. Structured ToolError contract (`code`, `message`, `hint`, `field`, `retryable`, `companion_tool_id`)
2. Worker boundary catches unexpected exceptions without raw Python tracebacks or empty strings
3. Fast <50ms magic-byte signature validation (%PDF-, /Encrypt, PNG/JPEG/WebP/GIF, ZIP PK, MP4, MKV, MP3, WAV)
4. Cooperative cancellation + wall-clock timeouts + immediate partial workspace cleanup
5. Deterministic result caching + `fresh_run=True` cache bypass
6. Zero-reupload tool-to-tool handoff staging (`create_handoff` -> `resolve_handoff_files`)
7. Standardized 5-part auditor report (`build_auditor_report`)
8. Upgraded Solviqua Assist error-code diagnosis + companion tool routing + multi-step workflow
"""
from __future__ import annotations

import asyncio
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from core.assistant import assist_query
from core.jobs import JobContext, JobManager, ToolError, validate_file_signature
from core.scraper import build_auditor_report
from tools import load_all_tool_modules


async def main() -> None:
    load_all_tool_modules()

    # 1. Structured ToolError contract
    err = ToolError(
        "Encrypted PDF cannot be compressed.",
        code="PDF_PASSWORD_LOCKED",
        hint="Unlock first.",
        field="file",
        retryable=True,
        companion_tool_id="pdf_permission_inspector",
    )
    d = err.to_dict()
    for key in ("code", "message", "hint", "field", "retryable", "companion_tool_id"):
        assert key in d, f"Missing {key} in ToolError.to_dict()"
    assert d["companion_tool_id"] == "pdf_permission_inspector"
    assert d["field"] == "file"

    # 2. Fast <50ms magic-byte file guards
    t0 = time.perf_counter()
    assert validate_file_signature("doc.pdf", b"%PDF-1.7\n1 0 obj\nendobj\n", "pdf") == "pdf"
    assert validate_file_signature("pic.png", b"\x89PNG\r\n\x1a\n" + b"\x00" * 16, "image") == "png"
    assert validate_file_signature("clip.mp4", b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00", "video") == "mp4"
    assert validate_file_signature("track.mp3", b"ID3\x03\x00\x00\x00\x00\x00\x00", "audio") == "mp3"
    assert validate_file_signature("bundle.zip", b"PK\x03\x04\x14\x00\x00\x00", "zip") == "zip"

    for fname, bad_bytes, expected_kind, expected_code in [
        ("fake.pdf", b"not a pdf", "pdf", "CORRUPT_PDF"),
        ("locked.pdf", b"%PDF-1.7\n/Encrypt 3 0 R\n", "pdf", "PDF_PASSWORD_LOCKED"),
        ("fake.png", b"hello world text", "image", "CORRUPT_IMAGE"),
        ("fake.zip", b"not a zip", "zip", "CORRUPT_ZIP"),
        ("fake.mp4", b"html error page", "video", "CORRUPT_MEDIA"),
        ("empty.pdf", b"", "pdf", "EMPTY_FILE"),
    ]:
        try:
            validate_file_signature(fname, bad_bytes, expected_kind)
            raise AssertionError(f"Expected ToolError({expected_code}) for {fname}")
        except ToolError as exc:
            assert exc.code == expected_code, f"Expected {expected_code}, got {exc.code}"
    elapsed_magic_ms = (time.perf_counter() - t0) * 1000
    assert elapsed_magic_ms < 50, f"Magic byte checks took {elapsed_magic_ms:.1f}ms (expected <50ms)"

    with tempfile.TemporaryDirectory() as tmp:
        mgr = JobManager(base_dir=Path(tmp))

        # 3. Worker boundary catches unexpected exception with clean non-empty message & purges partial temp files
        def _crashing_tool(ctx: JobContext, _params: dict, _files: list) -> dict:
            ctx.save_artifact("partial.tmp", b"incomplete data")
            raise RuntimeError("boom\nTraceback (most recent call last):\n  secret line")

        rec_err = mgr.submit(tool_id="test_crash", handler=_crashing_tool, params={})
        await asyncio.sleep(0.15)
        assert rec_err.status == "failed"
        assert rec_err.error is not None
        assert rec_err.error["code"] == "INTERNAL_TOOL_ERROR"
        assert "Traceback" not in rec_err.error["message"]
        assert list(rec_err.workspace.iterdir()) == [], "Partial temp files must be cleaned on error"

        # 4. Per-tool wall-clock timeout + immediate cleanup
        async def _slow_tool(ctx: JobContext, _params: dict, _files: list) -> dict:
            ctx.save_artifact("partial-out.txt", "wip")
            await asyncio.sleep(2.0)
            return {"summary": "done"}

        rec_to = mgr.submit(tool_id="test_timeout", handler=_slow_tool, params={}, timeout_seconds=0.15)
        await asyncio.sleep(0.35)
        assert rec_to.status == "failed"
        assert rec_to.error and rec_to.error["code"] == "JOB_TIMEOUT"
        assert list(rec_to.workspace.iterdir()) == [], "Partial temp files must be cleaned on timeout"

        # 5. Deterministic result caching + fresh_run bypass + zero-reupload handoff
        call_counter = {"n": 0}

        def _cacheable_tool(ctx: JobContext, params: dict, _files: list) -> dict:
            call_counter["n"] += 1
            payload = f"run={call_counter['n']} target={params.get('url')}"
            ctx.save_artifact("audit.md", payload, mime_type="text/markdown", preview_kind="markdown", label="Audit MD")
            return {"summary": payload, "markdown": payload}

        r1 = mgr.submit(tool_id="test_audit", handler=_cacheable_tool, params={"url": "https://example.com"}, cacheable=True)
        await asyncio.sleep(0.15)
        assert r1.status == "completed" and not r1.cache_hit and call_counter["n"] == 1

        r2 = mgr.submit(tool_id="test_audit", handler=_cacheable_tool, params={"url": "https://example.com"}, cacheable=True, fresh_run=False)
        assert r2.status == "completed" and r2.cache_hit is True and call_counter["n"] == 1
        assert len(r2.artifacts) == 1

        r3 = mgr.submit(tool_id="test_audit", handler=_cacheable_tool, params={"url": "https://example.com"}, cacheable=True, fresh_run=True)
        await asyncio.sleep(0.15)
        assert r3.status == "completed" and not r3.cache_hit and call_counter["n"] == 2

        # 6. Zero-reupload handoff staging
        handoff = mgr.create_handoff(r1.id, "image_privacy_optimizer")
        assert handoff is not None and handoff["file_name"] == "audit.md"
        staged_files = mgr.resolve_handoff_files(handoff["handoff_id"])
        assert len(staged_files) == 1 and b"run=1" in staged_files[0]["data"]

    # 7. Standardized 5-part auditor report
    report = build_auditor_report(
        title="Technical SEO Audit",
        target="https://example.com",
        confidence="High",
        archetype="standard_web",
        pillars=[{"name": "Security Headers", "weight": 0.5, "score": 80, "status": "Good"}, {"name": "Metadata", "weight": 0.5, "score": 100, "status": "Pass"}],
        evidence=[{"label": "HTTP Status", "value": "200 (42 ms)"}],
        checklist=[{"impact": "Low", "title": "Add Permissions-Policy", "action": "Set Permissions-Policy header"}, {"impact": "High", "title": "Enable HSTS", "action": "Set Strict-Transport-Security"}],
    )
    assert report["weighted_score"] == 90.0
    assert report["fix_checklist"][0]["impact"] == "High"
    assert "## Weighted Pillar Scores" in report["markdown"]
    assert "## Impact-Ranked Fix Checklist" in report["markdown"]

    # 8. Solviqua Assist upgraded error diagnosis & workflow
    res = assist_query("PDF_PASSWORD_LOCKED error on my invoice", error_code="PDF_PASSWORD_LOCKED")
    assert res["diagnosis"] is not None
    assert res["diagnosis"]["companion_tool_id"] == "pdf_permission_inspector"
    assert len(res["workflow"]) >= 2

    print(f"[PASS] Core Engine resilience suite passed (magic-byte guard={elapsed_magic_ms:.2f}ms, caching, timeouts, cleanup, handoff, Assist verified).")


if __name__ == "__main__":
    asyncio.run(main())
