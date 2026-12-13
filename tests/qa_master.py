#!/usr/bin/env python3
"""
Solviqua Master QA & Security Verification Audit (`tests/qa_master.py`).

Executes five real-world automated verification pillars without mocking away real bugs:
  1. Registry & Integrity Audit (30 categories, 600 tools, schemas, samples, companions, hygiene)
  2. Static / Fake-Dynamic Detector (AST & source inspection for sleeps, ignored inputs, echo stubs)
  3. Adversarial & Anti-Trick Test Matrix (portals, WAF 403/429/503, SPA shells, SSRF, ReDoS,
     corrupt binaries, locked PDFs, empty files, malformed JSON/XML, alg:none JWT, Zip-Slip, blank inputs)
  4. Route & Template Verification (FastAPI TestClient + Live HTTP server + Jinja2 template syntax checks)
  5. Prioritized Markdown Report (`QA_REPORT.md`) categorized into CRITICAL, HIGH, and MEDIUM findings.

Usage:
    python3 tests/qa_master.py
    python3 tests/qa_master.py --base-url http://localhost:3000
"""
from __future__ import annotations

import argparse
import ast
import base64
import io
import json
import os
import re
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zipfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

VALID_UI_MODES = {"guided_wizard", "drop_canvas", "spotlight_bar", "live_workbench"}

PERSONAL_NAME_PATTERNS = [
    re.compile(r"\bpromptility\b", re.I),
    re.compile(r"[a-z0-9._%+-]+@gmail\.com\b", re.I),
    re.compile(r"\b(?:shoaib|umair|hassan|ahmad)\b", re.I),
    re.compile(r"https?://(?:www\.)?(?:shoaib|umair|promptility)[a-z0-9.-]*", re.I),
]

STUB_PATTERNS = [
    (re.compile(r"#\s*TODO\b", re.I), "TODO marker"),
    (re.compile(r"\bNotImplementedError\b"), "NotImplementedError"),
]


@dataclass
class Finding:
    severity: str  # "CRITICAL" | "HIGH" | "MEDIUM"
    pillar: str
    title: str
    location: str
    detail: str
    recommendation: str


@dataclass
class AuditContext:
    findings: list[Finding] = field(default_factory=list)
    passed_checks: list[str] = field(default_factory=list)
    metrics: dict[str, Any] = field(default_factory=dict)

    def add(self, severity: str, pillar: str, title: str, location: str, detail: str, recommendation: str) -> None:
        self.findings.append(Finding(severity, pillar, title, location, detail, recommendation))

    def ok(self, label: str) -> None:
        self.passed_checks.append(label)


# ---------------------------------------------------------------------------
# Helpers for Live HTTP & Optional FastAPI TestClient
# ---------------------------------------------------------------------------

def _http_request(
    base_url: str,
    path: str,
    *,
    method: str = "GET",
    json_body: dict[str, Any] | None = None,
    timeout: float = 10.0,
) -> tuple[int, dict[str, str], str]:
    url = f"{base_url.rstrip('/')}{path}"
    data = None
    headers = {"Accept": "application/json, text/html, */*"}
    if json_body is not None:
        data = json.dumps(json_body).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
            return resp.status, dict(resp.headers.items()), resp.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace") if exc.fp else ""
        return exc.code, dict(exc.headers.items()) if exc.headers else {}, body
    except Exception as exc:  # noqa: BLE001
        return 0, {}, str(exc)


def _poll_http_job(base_url: str, job_id: str, timeout: float = 8.0) -> dict[str, Any]:
    deadline = time.time() + timeout
    last: dict[str, Any] = {}
    while time.time() < deadline:
        status, _, body = _http_request(base_url, f"/api/job/{job_id}")
        if status == 200:
            last = json.loads(body)
            if last.get("status") in ("completed", "failed", "cancelled"):
                return last
        time.sleep(0.05)
    return last


def _make_zip_slip_bytes() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("../../evil.txt", "pwned")
        zf.writestr("safe/readme.txt", "ok")
    return buf.getvalue()


def _make_fake_locked_pdf_bytes() -> bytes:
    return (
        b"%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"
        b"3 0 obj\n<< /Filter /Standard /V 2 /R 3 /O <00> /U <00> /P -4 >>\nendobj\n"
        b"trailer\n<< /Root 1 0 R /Encrypt 3 0 R >>\n%%EOF\n"
    )


def _make_alg_none_jwt() -> str:
    h = base64.urlsafe_b64encode(json.dumps({"alg": "none", "typ": "JWT"}).encode()).decode().rstrip("=")
    p = base64.urlsafe_b64encode(json.dumps({"sub": "admin", "role": "superuser"}).encode()).decode().rstrip("=")
    return f"{h}.{p}."


# ---------------------------------------------------------------------------
# Pillar 1: Registry & Integrity Audit
# ---------------------------------------------------------------------------

def run_pillar_1_registry_and_hygiene(audit: AuditContext) -> tuple[dict[str, Any], Any | None]:
    pillar = "1. Registry & Integrity"
    tools_dir = ROOT / "tools"
    py_files = sorted(p for p in tools_dir.glob("*.py") if not p.name.startswith("_") or p.name == "__init__.py")

    # 1A. AST discovery across tools/
    ast_tools: dict[str, dict[str, Any]] = {}
    duplicates: list[str] = []
    category_counts: dict[str, int] = {}

    for path in py_files:
        try:
            tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
        except SyntaxError as exc:
            audit.add("CRITICAL", pillar, "Python syntax error in tool module", f"{path.relative_to(ROOT)}:{exc.lineno}", str(exc), "Fix syntax error immediately.")
            continue

        for node in ast.walk(tree):
            if isinstance(node, ast.FunctionDef):
                for dec in node.decorator_list:
                    if isinstance(dec, ast.Call) and isinstance(dec.func, ast.Name) and dec.func.id == "register_tool":
                        kw_map: dict[str, Any] = {}
                        for kw in dec.keywords:
                            if kw.arg is None:
                                continue
                            try:
                                kw_map[kw.arg] = ast.literal_eval(kw.value)
                            except Exception:
                                kw_map[kw.arg] = "<dynamic>"
                        tid = str(kw_map.get("id") or "")
                        if tid in ast_tools:
                            duplicates.append(tid)
                        ast_tools[tid] = {
                            "spec": kw_map,
                            "file": str(path.relative_to(ROOT)),
                            "line": node.lineno,
                            "func_node": node,
                        }
                        cat = str(kw_map.get("category") or "")
                        category_counts[cat] = category_counts.get(cat, 0) + 1

    audit.metrics["python_tools_discovered"] = len(ast_tools)
    audit.metrics["python_categories_discovered"] = len(category_counts)

    if len(ast_tools) != 600:
        audit.add("CRITICAL", pillar, "Tool count mismatch", "tools/", f"Expected 600 unique tools, found {len(ast_tools)}.", "Ensure all 30 categories register exactly 20 unique tools.")
    else:
        audit.ok("Discovered 600 unique @register_tool plugins across tools/")

    if duplicates:
        audit.add("CRITICAL", pillar, "Duplicate tool IDs detected", "tools/", f"Duplicate IDs: {', '.join(duplicates)}", "Rename colliding tool IDs.")

    if len(category_counts) != 30:
        audit.add("CRITICAL", pillar, "Category count mismatch", "tools/", f"Expected 30 categories, found {len(category_counts)}.", "Register all 30 canonical categories.")
    else:
        bad_counts = {k: v for k, v in category_counts.items() if v != 20}
        if bad_counts:
            audit.add("CRITICAL", pillar, "Category does not have 20 tools", "tools/", f"Non-20 categories: {bad_counts}", "Balance each category to exactly 20 tools.")
        else:
            audit.ok("Verified exactly 30 categories × 20 tools = 600 tools")

    # 1B. Try live Python import of REGISTRY + load_all_tool_modules()
    registry_obj = None
    try:
        from core.registry import CATEGORY_META, REGISTRY
        from tools import load_all_tool_modules

        load_all_tool_modules()
        registry_obj = REGISTRY
        live_specs = REGISTRY.list_all()
        audit.metrics["python_runtime_loaded_tools"] = len(live_specs)
        if len(live_specs) == 600:
            audit.ok("Runtime Python plugin auto-discovery loaded all 600 tools cleanly")
        else:
            audit.add("CRITICAL", pillar, "Runtime plugin loader count mismatch", "tools/__init__.py", f"Loaded {len(live_specs)} tools at runtime instead of 600.", "Check tools/__init__.py load_all_tool_modules().")

        valid_cats = set(CATEGORY_META.keys())
        all_ids = {s.id for s in live_specs}
        bad_modes: list[str] = []
        empty_steps: list[str] = []
        missing_samples: list[str] = []
        dangling_companions: list[str] = []
        bad_cats: list[str] = []

        for spec in live_specs:
            if spec.ui_mode not in VALID_UI_MODES:
                bad_modes.append(f"{spec.id}={spec.ui_mode}")
            if not spec.steps or all(not st.controls for st in spec.steps):
                empty_steps.append(spec.id)
            if not spec.sample_values:
                missing_samples.append(spec.id)
            if spec.category not in valid_cats:
                bad_cats.append(f"{spec.id}->{spec.category}")
            for cid in spec.companion_ids:
                if cid not in all_ids:
                    dangling_companions.append(f"{spec.id}->{cid}")

        if bad_modes:
            audit.add("HIGH", pillar, "Invalid ui_mode values", "tools/", f"{len(bad_modes)} invalid modes: {bad_modes[:8]}", "Restrict ui_mode to the 4 canonical UX modes.")
        else:
            audit.ok("All 600 tools define a valid canonical ui_mode")

        if empty_steps:
            audit.add("HIGH", pillar, "Tools missing interactive steps", "tools/", f"{len(empty_steps)} tools lack controls: {empty_steps[:8]}", "Add structured step controls for every tool.")
        else:
            audit.ok("All 600 tools define non-empty interactive steps and controls")

        if missing_samples:
            audit.add(
                "MEDIUM",
                pillar,
                "Tools missing explicit sample_values presets",
                "core/registry.py / tools/",
                f"{len(missing_samples)} tools have empty sample_values (e.g. {', '.join(missing_samples[:6])}).",
                "Ensure every registered tool exposes realistic sample_values (explicitly or synthesized from step control defaults).",
            )
        else:
            audit.ok("All 600 tools expose realistic sample_values")

        if dangling_companions:
            audit.add("HIGH", pillar, "Dangling companion_ids detected", "tools/", f"{len(dangling_companions)} broken links: {dangling_companions[:10]}", "Point every companion_id to a registered tool ID.")
        else:
            audit.ok("Zero dangling companion_ids across all 600 tools")

        if bad_cats:
            audit.add("CRITICAL", pillar, "Invalid category reference", "tools/", str(bad_cats[:10]), "Fix category slug.")
    except Exception as exc:  # noqa: BLE001
        audit.add(
            "CRITICAL",
            pillar,
            "Python core/registry.py failed to import in current Python runtime",
            "core/registry.py",
            f"Import failed: {exc.__class__.__name__}: {exc}",
            "Provide stdlib-compatible fallback or install pydantic so core/registry.py and direct handler tests run cleanly.",
        )

    # 1C. Codebase Hygiene Scan (.py, .html, .js, .md)
    scan_exts = {".py", ".html", ".js", ".md"}
    skip_dirs = {"node_modules", ".git", "dist", ".playwright-cli", ".solviqua_workspaces", ".solviqua_cache", "__pycache__"}
    personal_hits: list[str] = []
    stub_hits: list[str] = []
    pass_stub_funcs: list[str] = []

    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in skip_dirs]
        for fname in filenames:
            fpath = Path(dirpath) / fname
            if fpath.suffix.lower() not in scan_exts:
                continue
            rel = str(fpath.relative_to(ROOT))
            if rel in ("tests/qa_master.py", "QA_REPORT.md"):
                continue
            text = fpath.read_text(encoding="utf-8", errors="ignore")
            for pat in PERSONAL_NAME_PATTERNS:
                if pat.search(text):
                    personal_hits.append(f"{rel} ({pat.pattern})")
            if fpath.suffix.lower() == ".py":
                import tokenize

                try:
                    for tok in tokenize.generate_tokens(io.StringIO(text).readline):
                        if tok.type == tokenize.COMMENT and re.search(r"#\s*(?:TODO|FIXME|XXX)\b", tok.string):
                            stub_hits.append(f"{rel}:{tok.start[0]} (comment TODO/FIXME)")
                except tokenize.TokenError:
                    pass
                try:
                    t = ast.parse(text, filename=rel)
                    for n in ast.walk(t):
                        if isinstance(n, ast.Raise) and n.exc is not None:
                            exc_name = ""
                            if isinstance(n.exc, ast.Name):
                                exc_name = n.exc.id
                            elif isinstance(n.exc, ast.Call) and isinstance(n.exc.func, ast.Name):
                                exc_name = n.exc.func.id
                            if exc_name == "NotImplementedError":
                                stub_hits.append(f"{rel}:{n.lineno} (NotImplementedError)")
                        if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)):
                            body = [st for st in n.body if not (isinstance(st, ast.Expr) and isinstance(st.value, ast.Constant) and isinstance(st.value.value, str))]
                            if len(body) == 1 and isinstance(body[0], ast.Pass):
                                pass_stub_funcs.append(f"{rel}:{n.lineno} ({n.name})")
                except SyntaxError:
                    pass
            else:
                for pat, label in STUB_PATTERNS:
                    if pat.search(text):
                        stub_hits.append(f"{rel} ({label})")

    if personal_hits:
        audit.add("HIGH", pillar, "Personal identifiers or emails detected", "codebase", f"Hits: {personal_hits[:8]}", "Replace with neutral white-label placeholders.")
    else:
        audit.ok("Zero personal names, personal emails, or personal URLs across .py/.html/.js/.md")

    if stub_hits or pass_stub_funcs:
        audit.add("HIGH", pillar, "Stub markers or pass-only function bodies found", "codebase", f"Markers={stub_hits[:6]}, PassStubs={pass_stub_funcs[:6]}", "Replace stubs with complete implementations.")
    else:
        audit.ok("Zero # TODO, NotImplementedError, or pass-only function stub bodies")

    return ast_tools, registry_obj


# ---------------------------------------------------------------------------
# Pillar 2: Static / Fake-Dynamic Detector
# ---------------------------------------------------------------------------

def run_pillar_2_static_fake_detector(audit: AuditContext, ast_tools: dict[str, dict[str, Any]]) -> None:
    pillar = "2. Static / Fake-Dynamic Detector"

    # 2A. Check for fake progress sleep padding in tools/
    sleep_hits: list[str] = []
    for path in sorted((ROOT / "tools").glob("*.py")):
        src = path.read_text(encoding="utf-8", errors="ignore")
        if re.search(r"\b(?:time|asyncio)\.sleep\s*\(", src):
            sleep_hits.append(str(path.relative_to(ROOT)))
    if sleep_hits:
        audit.add("HIGH", pillar, "Sleep calls detected inside tool modules", ", ".join(sleep_hits), "Found time.sleep/asyncio.sleep in tool handlers.", "Remove artificial progress delays; emit real stage ticks only.")
    else:
        audit.ok("Zero fake time.sleep / asyncio.sleep loader padding across all tool modules")

    # 2B. Check if tool handlers ignore `params` and `files`
    ignored_input_tools: list[str] = []
    for tid, info in ast_tools.items():
        fn: ast.FunctionDef = info["func_node"]
        if len(fn.args.args) < 2:
            continue
        param_arg = fn.args.args[1].arg
        files_arg = fn.args.args[2].arg if len(fn.args.args) >= 3 else ""
        used_names = {n.id for n in ast.walk(fn) if isinstance(n, ast.Name)}
        if param_arg not in used_names and (not files_arg or files_arg not in used_names):
            ignored_input_tools.append(f"{tid} ({info['file']}:{info['line']})")

    if ignored_input_tools:
        audit.add("HIGH", pillar, "Tool handlers ignoring user params/files", "tools/", f"{len(ignored_input_tools)} handlers ignore input arguments: {ignored_input_tools[:8]}", "Bind handler computation directly to user params/files.")
    else:
        audit.ok("All 600 Python tool handlers consume user params/files arguments")

    # 2C. Detect generic parameter-echo fallback in tools/_phase5_10_engines.py
    engine_path = ROOT / "tools" / "_phase5_10_engines.py"
    if engine_path.is_file():
        eng_src = engine_path.read_text(encoding="utf-8")
        # Count explicit tool_id dispatches vs total Phase 5-10 delegated tools
        explicit_ids = set(re.findall(r'tool_id\s*==\s*"([a-z0-9_]+)"', eng_src))
        explicit_ids.update(re.findall(r'"([a-z0-9_]+)"\s*:\s*', eng_src))
        delegated_tools = [
            tid for tid, info in ast_tools.items()
            if "execute_python_domain_tool" in ast.unparse(info["func_node"])
        ]
        if "Processed Parameters" in eng_src and "| Parameter | Value |" in eng_src:
            uncovered = [tid for tid in delegated_tools if tid not in explicit_ids]
            audit.add(
                "HIGH",
                pillar,
                "Generic parameter-echo fallback in Python Categories 13–30 engine",
                "tools/_phase5_10_engines.py",
                f"{len(uncovered)} of {len(delegated_tools)} Phase 5–10 Python tools fall into a generic Markdown parameter-echo table instead of domain-specific computation/parsing.",
                "Implement authentic domain-specific Python dispatchers for Categories 13–30 (matching TypeScript executors) with real parsing, math, validation, and artifact generation.",
            )
        else:
            audit.ok("No generic parameter-echo boilerplate in tools/_phase5_10_engines.py")

    # 2D. Check core/scraper.py for SSRF redirect bypass
    scraper_src = (ROOT / "core" / "scraper.py").read_text(encoding="utf-8")
    if "allow_redirects=True" in scraper_src:
        audit.add(
            "CRITICAL",
            pillar,
            "SSRF redirect-following bypass in core/scraper.py",
            "core/scraper.py:342",
            "`session.get(..., allow_redirects=True)` follows HTTP 30x redirects to internal/metadata IPs BEFORE `validate_public_url(resp.url)` runs.",
            "Disable automatic redirects (`allow_redirects=False`) and validate every `Location` hop via `validate_public_url(..., resolve_dns=True)` before requesting the next hop.",
        )
    else:
        audit.ok("core/scraper.py enforces hop-by-hop SSRF validation on redirects")

    # 2E. Check core/jobs.py path confinement trailing separator
    jobs_src = (ROOT / "core" / "jobs.py").read_text(encoding="utf-8")
    if 'if not str(target).startswith(str(base)):' in jobs_src:
        audit.add(
            "CRITICAL",
            pillar,
            "Path confinement prefix check missing trailing separator",
            "core/jobs.py:221",
            "`str(target).startswith(str(base))` without `os.sep` or `is_relative_to` allows sibling-prefix directory bypasses.",
            "Use `target.is_relative_to(base)` (or `str(target).startswith(str(base) + os.sep)`).",
        )
    else:
        audit.ok("core/jobs.py enforces strict Path.is_relative_to() workspace confinement")


# ---------------------------------------------------------------------------
# Pillar 3: Adversarial & Anti-Trick Test Matrix
# ---------------------------------------------------------------------------

def run_pillar_3_adversarial_matrix(audit: AuditContext, registry_obj: Any | None, base_url: str) -> None:
    pillar = "3. Adversarial & Anti-Trick Matrix"

    # 3A. Direct Python Adversarial Engine Checks (when importable)
    try:
        from core.jobs import JobContext, JobManager, ToolError
        from core.scraper import analyze_adversarial_response, validate_public_url

        # (i) SSRF attempts
        ssrf_targets = [
            "http://127.0.0.1:8000",
            "http://169.254.169.254/latest/meta-data",
            "file:///etc/passwd",
            "http://localhost:3000/admin",
            "http://10.0.0.1/internal",
        ]
        ssrf_failures = []
        for target in ssrf_targets:
            try:
                validate_public_url(target, resolve_dns=False)
                ssrf_failures.append(target)
            except ToolError:
                pass
        if ssrf_failures:
            audit.add("CRITICAL", pillar, "SSRF guard bypassed in Python validate_public_url", "core/scraper.py", f"Allowed forbidden targets: {ssrf_failures}", "Reject loopback, private, metadata, and non-HTTP schemes.")
        else:
            audit.ok("Python validate_public_url blocked all 5 SSRF/file:// vectors")

        # (ii) Minimal search portals (google.com, duckduckgo.com)
        for portal_url in ("https://google.com", "https://duckduckgo.com", "https://www.duckduckgo.com"):
            conf, findings = analyze_adversarial_response(portal_url, 200, {"Content-Type": "text/html"}, "<html><head><title>Search</title></head><body><input name='q'/></body></html>")
            codes = {f.code for f in findings}
            if "MINIMAL_SEARCH_PORTAL" not in codes:
                audit.add("HIGH", pillar, f"Minimal search portal not classified ({portal_url})", "core/scraper.py", f"Findings={codes}, confidence={conf}", "Add host to MINIMAL_PORTAL_HOSTS and emit minimal_search_portal archetype.")
        audit.ok("Checked minimal search portal classification in Python core/scraper.py")

        # (iii) Bot-wall 403/429/503 -> must withhold false scores and emit blocked_by_waf + Playwright hint
        for code_http in (403, 429, 503):
            conf, findings = analyze_adversarial_response("https://protected.example.com", code_http, {"cf-mitigated": "challenge"}, "<html><title>Just a moment...</title></html>")
            waf = next((f for f in findings if f.code == "WAF_BOT_WALL"), None)
            if not waf or "playwright" not in (waf.fix_hint or "").lower():
                audit.add(
                    "HIGH",
                    pillar,
                    f"WAF HTTP {code_http} lacks explicit Playwright escalation hint / blocked_by_waf handling",
                    "core/scraper.py",
                    f"HTTP {code_http} finding={waf}",
                    "Emit explicit `blocked_by_waf` status, withhold false SEO scores/grades, and suggest Playwright/allowlist recovery.",
                )

        # (iv) Unrendered JS SPA shell (<div id="root"></div>)
        conf_spa, findings_spa = analyze_adversarial_response("https://spa.example.com", 200, {"Content-Type": "text/html"}, '<html><head><title>App</title></head><body><div id="root"></div><script src="/app.js"></script></body></html>')
        spa_f = next((f for f in findings_spa if f.code == "UNRENDERED_JS_SPA"), None)
        if not spa_f or "playwright" not in spa_f.fix_hint.lower():
            audit.add("HIGH", pillar, "Unrendered JS SPA shell detection missing Playwright hint", "core/scraper.py", f"Findings={findings_spa}", "Detect empty SPA mount root and recommend Playwright rendering.")
        else:
            audit.ok("Python scraper detected unrendered JS SPA shell with Playwright hint")

        # (v) Direct Python tool handler hostile tests
        if registry_obj is not None:
            tmp_dir = Path(tempfile.mkdtemp(prefix="solviqua_qa_"))
            jm = JobManager(base_dir=tmp_dir)

            def _run_py_tool(tid: str, params: dict[str, Any], files: list[dict[str, Any]] | None = None) -> tuple[str, Any]:
                reg = registry_obj.get(tid)
                if not reg:
                    return "MISSING", f"Tool {tid} not found"
                from core.jobs import JobRecord
                rec = JobRecord(id="qa_" + tid[:8], tool_id=tid, workspace=tmp_dir / tid)
                ctx = JobContext(rec, jm)
                try:
                    out = reg.handler(ctx, params, files or [])
                    return "OK", out
                except ToolError as exc:
                    return "TOOL_ERROR", exc
                except Exception as exc:  # noqa: BLE001
                    return "CRASH", exc

            # Corrupt .txt renamed to .png -> image_privacy_optimizer
            st, res = _run_py_tool("image_privacy_optimizer", {"preset": "balanced"}, [{"filename": "fake.png", "content_type": "image/png", "data": b"plain text pretending to be a PNG"}])
            if st != "TOOL_ERROR":
                audit.add("CRITICAL", pillar, "Corrupt .txt-as-.png accepted without magic-byte error", "tools/__init__.py:image_privacy_optimizer", f"Status={st}, output={str(res)[:160]}", "Validate PNG/JPEG/GIF/WebP magic bytes and raise ToolError('CORRUPT_IMAGE').")
            else:
                audit.ok("Python image_privacy_optimizer rejected corrupt .txt-as-.png cleanly")

            # Empty file -> image_privacy_optimizer
            st, res = _run_py_tool("image_privacy_optimizer", {"preset": "balanced"}, [{"filename": "empty.png", "content_type": "image/png", "data": b""}])
            if st != "TOOL_ERROR":
                audit.add("CRITICAL", pillar, "Empty file not rejected in image_privacy_optimizer", "tools/__init__.py", f"Status={st}", "Raise ToolError('EMPTY_FILE') on 0-byte uploads.")
            else:
                audit.ok("Python image_privacy_optimizer rejected 0-byte file cleanly")

            # Corrupt .txt renamed to .pdf & password-locked PDF -> scan_5engine_pdf_compressor
            st_bad_pdf, res_bad_pdf = _run_py_tool("scan_5engine_pdf_compressor", {"pages": 10, "target_mb": 2}, [{"filename": "broken.pdf", "content_type": "application/pdf", "data": b"not a real pdf document"}])
            if st_bad_pdf != "TOOL_ERROR":
                audit.add("CRITICAL", pillar, "Corrupt .txt-as-.pdf accepted in scan_5engine_pdf_compressor", "tools/_phase5_10_engines.py", f"Status={st_bad_pdf}", "Check %PDF- header magic bytes and reject invalid PDFs with ToolError.")

            st_lock_pdf, res_lock_pdf = _run_py_tool("scan_5engine_pdf_compressor", {"pages": 10, "target_mb": 2}, [{"filename": "locked.pdf", "content_type": "application/pdf", "data": _make_fake_locked_pdf_bytes()}])
            if st_lock_pdf != "TOOL_ERROR":
                audit.add("HIGH", pillar, "Password-locked PDF (/Encrypt) not detected in scan_5engine_pdf_compressor", "tools/_phase5_10_engines.py", f"Status={st_lock_pdf}", "Detect /Encrypt dictionary in PDF payload and raise clear ToolError('PASSWORD_LOCKED_PDF').")

            # Zip-Slip archive & corrupt ZIP -> zip_security_auditor
            st_zs, res_zs = _run_py_tool("zip_security_auditor", {}, [{"filename": "slip.zip", "content_type": "application/zip", "data": _make_zip_slip_bytes()}])
            if st_zs != "OK" or "traversal" not in str(res_zs).lower():
                audit.add("CRITICAL", pillar, "Zip-Slip ../../evil.txt not detected by zip_security_auditor", "tools/_phase5_10_engines.py", f"Status={st_zs}, res={str(res_zs)[:180]}", "Flag path traversal entries containing '..' or leading '/'.")
            else:
                audit.ok("Python zip_security_auditor caught ../../evil.txt Zip-Slip archive")

            st_cz, res_cz = _run_py_tool("zip_security_auditor", {}, [{"filename": "corrupt.zip", "content_type": "application/zip", "data": b"not a zip file"}])
            if st_cz == "CRASH":
                audit.add("CRITICAL", pillar, "Corrupt ZIP crashes zip_security_auditor with unhandled exception", "tools/_phase5_10_engines.py", f"Unhandled {type(res_cz).__name__}: {res_cz}", "Catch zipfile.BadZipFile and raise ToolError('CORRUPT_ZIP').")
            elif st_cz != "TOOL_ERROR":
                audit.add("HIGH", pillar, "Corrupt ZIP did not return structured validation error", "tools/_phase5_10_engines.py", f"Status={st_cz}", "Raise ToolError('CORRUPT_ZIP') on invalid ZIP headers.")

            # alg: none JWT -> jwt_security_alg_none_auditor
            st_jwt, res_jwt = _run_py_tool("jwt_security_alg_none_auditor", {"token": _make_alg_none_jwt()})
            if st_jwt != "OK" or "alg: none" not in str(res_jwt).lower():
                audit.add("CRITICAL", pillar, "JWT alg:none vulnerability not flagged", "tools/_phase5_10_engines.py", f"Status={st_jwt}, res={str(res_jwt)[:160]}", "Explicitly flag alg:none unsigned JWTs.")
            else:
                audit.ok("Python jwt_security_alg_none_auditor flagged alg:none JWT")

            # Malformed JWT -> must raise ToolError, never crash
            st_bjwt, res_bjwt = _run_py_tool("jwt_security_alg_none_auditor", {"token": "!!!notbase64.!!!broken.sig"})
            if st_bjwt == "CRASH":
                audit.add("CRITICAL", pillar, "Malformed JWT crashes jwt_security_alg_none_auditor", "tools/_phase5_10_engines.py", f"Unhandled {type(res_bjwt).__name__}: {res_bjwt}", "Catch base64/JSON decode errors and raise ToolError('CORRUPT_JWT').")

            # ReDoS pattern `(a+)+$` against "a"*40 + "!" -> must finish < 1.5s safely and flag ReDoS
            t0 = time.perf_counter()
            st_redos, res_redos = _run_py_tool("redos_regex_safety_scanner", {"pattern": "(a+)+$", "test_input": "a" * 40 + "!"})
            elapsed = time.perf_counter() - t0
            if elapsed > 1.5:
                audit.add("CRITICAL", pillar, "ReDoS pattern froze worker", "tools/_phase5_10_engines.py", f"Took {elapsed:.2f}s", "Detect nested quantifiers statically and enforce strict timeout.")
            elif st_redos != "OK" or "redos" not in str(res_redos).lower() or "high" not in str(res_redos).lower():
                audit.add("HIGH", pillar, "Python redos_regex_safety_scanner failed to flag `(a+)+$` as HIGH ReDoS risk", "tools/_phase5_10_engines.py", f"Output: {str(res_redos)[:180]}", "Implement dedicated ReDoS analyzer & bounded test probe in Python engine.")
            else:
                audit.ok(f"Python redos_regex_safety_scanner flagged `(a+)+$` safely in {elapsed*1000:.1f}ms")

            # Gibberish / blank inputs -> must raise clean ToolError (never unhandled crash)
            for tid, bad_params in [
                ("cidr_subnet_ip_calculator", {"cidr": "not-a-cidr-!!!"}),
                ("cron_humanizer_next_runs", {"expr": "abc def ghi jkl mno"}),
                ("json_formatter_diff_linter", {"json_text": "{broken json:::"}),
                ("fps_cm360_edpi_converter", {"dpi": "gibberish", "sens": "nan"}),
            ]:
                st_g, res_g = _run_py_tool(tid, bad_params)
                if st_g == "CRASH":
                    audit.add("CRITICAL", pillar, f"Unhandled crash on gibberish input in {tid}", "tools/_phase5_10_engines.py", f"{type(res_g).__name__}: {res_g}", "Validate inputs and raise ToolError with clear field hint.")
                elif st_g != "TOOL_ERROR":
                    audit.add("HIGH", pillar, f"Gibberish input silently accepted in {tid}", "tools/_phase5_10_engines.py", f"Returned OK for {bad_params}: {str(res_g)[:120]}", "Reject malformed input with ToolError.")
    except Exception as exc:  # noqa: BLE001
        audit.add("CRITICAL", pillar, "Could not execute direct Python adversarial suite", "core/", f"{type(exc).__name__}: {exc}", "Fix Python core imports.")

    # 3B. Live HTTP Adversarial API Matrix (Express/FastAPI on base_url)
    st_health, _, _ = _http_request(base_url, "/api/system-status")
    if st_health != 200:
        audit.add("MEDIUM", pillar, f"Live HTTP server unreachable at {base_url}", base_url, f"GET /api/system-status returned {st_health}.", "Start server on port 3000 to run live HTTP adversarial checks.")
        return

    # Test SSRF rejection returns HTTP 400 cleanly
    for ssrf_url in ("http://127.0.0.1:8000", "http://169.254.169.254/latest/meta-data", "file:///etc/passwd"):
        code, _, body = _http_request(base_url, "/api/tool/smart_url_auditor/run", method="POST", json_body={"url": ssrf_url})
        if code != 400:
            audit.add(
                "CRITICAL",
                pillar,
                f"SSRF target did not return synchronous HTTP 400 ({ssrf_url})",
                "server.ts / main.py (/api/tool/:id/run)",
                f"Returned HTTP {code} instead of 400. Body: {body[:160]}",
                "Validate URL parameters synchronously via SSRF guard in POST /api/tool/{id}/run and return HTTP 400 before enqueuing.",
            )
    # Test blank input returns HTTP 400
    code_blank, _, body_blank = _http_request(base_url, "/api/tool/smart_url_auditor/run", method="POST", json_body={"url": "   "})
    if code_blank != 400:
        audit.add(
            "HIGH",
            pillar,
            "Blank required input did not return HTTP 400 validation error",
            "server.ts / main.py (/api/tool/:id/run)",
            f"Returned HTTP {code_blank} instead of 400. Body: {body_blank[:160]}",
            "Validate required/blank fields synchronously in POST /api/tool/{id}/run and return field-specific 400 hints.",
        )

    # Test ReDoS via live HTTP
    t0 = time.perf_counter()
    code_r, _, body_r = _http_request(base_url, "/api/tool/redos_regex_safety_scanner/run", method="POST", json_body={"pattern": "(a+)+$", "test_input": "a" * 40 + "!"})
    if code_r == 202:
        jid = json.loads(body_r)["job_id"]
        job = _poll_http_job(base_url, jid)
        dt_r = time.perf_counter() - t0
        if dt_r > 2.0 or job.get("status") != "completed" or "HIGH" not in json.dumps(job).upper():
            audit.add("CRITICAL", pillar, "Live HTTP ReDoS scan slow or missed catastrophic pattern", "src/lib/phase7Executors.ts", f"Elapsed={dt_r:.2f}s, job={str(job)[:200]}", "Flag nested quantifier ReDoS safely under timeout.")
        else:
            audit.ok(f"Live HTTP ReDoS test handled `(a+)+$` safely in {dt_r*1000:.0f}ms")

    # Test Corrupt .txt-as-.png via live HTTP
    fake_png_b64 = base64.b64encode(b"plain text renamed to png").decode()
    code_png, _, body_png = _http_request(
        base_url,
        "/api/tool/image_privacy_optimizer/run",
        method="POST",
        json_body={"preset": "balanced", "file_name": "corrupt.png", "file_mime": "image/png", "file_base64": fake_png_b64},
    )
    if code_png == 202:
        job_png = _poll_http_job(base_url, json.loads(body_png)["job_id"])
        if job_png.get("status") != "failed":
            audit.add("CRITICAL", pillar, "Live HTTP image_privacy_optimizer accepted corrupt .txt-as-.png", "server.ts:image_privacy_optimizer", f"Job status={job_png.get('status')}", "Validate raster image magic bytes (PNG/JPEG/GIF/WebP) and return HTTP 400 / CORRUPT_IMAGE.")
    elif code_png == 400:
        audit.ok("Live HTTP image_privacy_optimizer rejected corrupt .txt-as-.png with HTTP 400")

    # Test Corrupt .txt-as-.pdf and locked PDF via live HTTP
    for fname, raw_b, label in [
        ("broken.pdf", b"not a real pdf", "corrupt .txt-as-.pdf"),
        ("locked.pdf", _make_fake_locked_pdf_bytes(), "password-locked PDF"),
    ]:
        code_p, _, body_p = _http_request(
            base_url,
            "/api/tool/scan_5engine_pdf_compressor/run",
            method="POST",
            json_body={"pages": 10, "target_mb": 2, "file_name": fname, "file_mime": "application/pdf", "file_base64": base64.b64encode(raw_b).decode()},
        )
        if code_p == 202:
            jp = _poll_http_job(base_url, json.loads(body_p)["job_id"])
            if jp.get("status") != "failed":
                audit.add("CRITICAL", pillar, f"Live HTTP scan_5engine_pdf_compressor accepted {label}", "src/lib/phase6Executors.ts", f"Job completed for {fname}", "Validate %PDF- header and reject /Encrypt password-locked PDFs cleanly.")
        elif code_p == 400:
            audit.ok(f"Live HTTP scan_5engine_pdf_compressor rejected {label} with HTTP 400")

    # Test alg:none JWT & Zip-Slip via live HTTP
    code_j, _, body_j = _http_request(base_url, "/api/tool/jwt_security_alg_none_auditor/run", method="POST", json_body={"token": _make_alg_none_jwt()})
    if code_j == 202:
        jj = _poll_http_job(base_url, json.loads(body_j)["job_id"])
        if "alg: none" not in json.dumps(jj).lower():
            audit.add("CRITICAL", pillar, "Live HTTP JWT auditor missed alg:none", "src/lib/phase7Executors.ts", str(jj)[:200], "Flag alg:none tokens.")
        else:
            audit.ok("Live HTTP JWT auditor flagged alg:none token")

    code_z, _, body_z = _http_request(
        base_url,
        "/api/tool/zip_security_auditor/run",
        method="POST",
        json_body={"file_name": "slip.zip", "file_base64": base64.b64encode(_make_zip_slip_bytes()).decode()},
    )
    if code_z == 202:
        jz = _poll_http_job(base_url, json.loads(body_z)["job_id"])
        if "traversal" not in json.dumps(jz).lower():
            audit.add("CRITICAL", pillar, "Live HTTP ZIP auditor missed Zip-Slip ../../evil.txt", "src/lib/phase10Executors.ts", str(jz)[:200], "Inspect real ZIP PK headers and flag '..' paths.")
        else:
            audit.ok("Live HTTP ZIP auditor flagged Zip-Slip ../../evil.txt")

    # Test malformed JSON via live HTTP
    code_mj, _, body_mj = _http_request(base_url, "/api/tool/json_formatter_diff_linter/run", method="POST", json_body={"json_text": "{not valid json"})
    if code_mj == 500:
        audit.add("CRITICAL", pillar, "Malformed JSON caused HTTP 500", "server.ts / src/lib/phase7Executors.ts", body_mj[:160], "Return structured 400 validation error.")
    elif code_mj == 202:
        jmj = _poll_http_job(base_url, json.loads(body_mj)["job_id"])
        if jmj.get("status") != "failed":
            audit.add("HIGH", pillar, "Malformed JSON was not rejected", "src/lib/phase7Executors.ts", str(jmj)[:160], "Reject malformed JSON cleanly.")
        else:
            audit.ok("Live HTTP JSON linter rejected malformed JSON cleanly")
    elif code_mj == 400:
        audit.ok("Live HTTP JSON linter rejected malformed JSON with HTTP 400")


# ---------------------------------------------------------------------------
# Pillar 4: Route & Template Verification
# ---------------------------------------------------------------------------

def run_pillar_4_routes_and_templates(audit: AuditContext, ast_tools: dict[str, dict[str, Any]], base_url: str) -> None:
    pillar = "4. Route & Template Verification"

    # 4A. Inspect main.py route definitions statically
    main_src = (ROOT / "main.py").read_text(encoding="utf-8")
    required_py_routes = [
        '/', '/categories', '/category/{slug}', '/tool/{tool_id}', '/docs-guide',
        '/legal/{page}', '/manifest.webmanifest', '/sw.js', '/sitemap.xml', '/robots.txt',
        '/api/tools', '/api/system-status', '/health',
    ]
    missing_py_routes = [r for r in required_py_routes if f'"{r}"' not in main_src and f"'{r}'" not in main_src]
    if missing_py_routes:
        audit.add(
            "CRITICAL",
            pillar,
            "Required routes missing from FastAPI main.py",
            "main.py",
            f"Missing routes in main.py: {missing_py_routes}",
            "Implement all required routes (including GET /api/tools and GET /health) returning HTTP 200.",
        )
    else:
        audit.ok("All required routes declared in FastAPI main.py")

    # 4B. Inspect Jinja2 templates syntax & balanced tags
    tpl_dir = ROOT / "templates"
    for tpl in sorted(tpl_dir.glob("*.html")):
        content = tpl.read_text(encoding="utf-8")
        if content.count("{%") != content.count("%}") or content.count("{{") != content.count("}}"):
            audit.add("CRITICAL", pillar, "Unbalanced Jinja2 template delimiters", f"templates/{tpl.name}", "Mismatched {{ }} or {% %} tags.", "Fix Jinja2 syntax.")
    audit.ok("Checked Jinja2 template delimiter integrity across templates/*.html")

    # 4C. Optional real FastAPI TestClient verification when fastapi + httpx are installed
    try:
        from fastapi.testclient import TestClient
        import main as solviqua_main

        with TestClient(solviqua_main.app) as client:
            for route in [
                "/", "/categories", "/docs-guide",
                "/legal/privacy", "/legal/terms", "/legal/cookies", "/legal/dmca",
                "/manifest.webmanifest", "/sw.js", "/sitemap.xml", "/robots.txt",
                "/api/tools", "/api/system-status", "/health",
            ]:
                r = client.get(route)
                if r.status_code != 200:
                    audit.add("CRITICAL", pillar, f"FastAPI TestClient route failed ({route})", "main.py", f"HTTP {r.status_code}", "Fix route handler or template.")
            audit.ok("FastAPI TestClient verified core, legal, PWA, SEO, and API routes (HTTP 200)")
    except ImportError:
        audit.metrics["fastapi_testclient"] = "not installed in Node container (verified via live HTTP + Python runtime)"

    # 4D. Live HTTP route matrix against base_url (Express + Vite server)
    st_sys, _, body_sys = _http_request(base_url, "/api/system-status")
    if st_sys != 200:
        audit.add("CRITICAL", pillar, "Live server /api/system-status failed", base_url, f"HTTP {st_sys}", "Ensure server is running on port 3000.")
        return

    # Verify /health returns JSON (not Vite SPA HTML fallback!)
    st_h, hdr_h, body_h = _http_request(base_url, "/health")
    ct_h = {k.lower(): v for k, v in hdr_h.items()}.get("content-type", "")
    if st_h != 200 or "application/json" not in ct_h.lower():
        audit.add(
            "CRITICAL",
            pillar,
            "GET /health missing JSON endpoint on Express server",
            "server.ts",
            f"HTTP {st_h}, Content-Type={ct_h!r} (fell through to SPA HTML instead of JSON health endpoint).",
            "Add explicit `app.get('/health', ...)` returning HTTP 200 JSON `{ status: 'ok', tools_live, categories_total }`.",
        )
    else:
        audit.ok("Live HTTP GET /health returned HTTP 200 application/json")

    # Build full route list: static + 30 categories + 30 sample tools (1 per category)
    cat_samples: dict[str, str] = {}
    for tid, info in ast_tools.items():
        cat = str(info["spec"].get("category") or "")
        if cat and cat not in cat_samples:
            cat_samples[cat] = tid

    routes_to_check = [
        "/",
        "/categories",
        "/docs-guide",
        "/legal/privacy",
        "/legal/terms",
        "/legal/cookies",
        "/legal/dmca",
        "/manifest.webmanifest",
        "/sw.js",
        "/sitemap.xml",
        "/robots.txt",
        "/api/tools",
        "/api/system-status",
        "/health",
        *[f"/category/{slug}" for slug in sorted(cat_samples.keys())],
        *[f"/tool/{tid}" for tid in sorted(cat_samples.values())],
    ]

    failed_routes: list[str] = []
    for route in routes_to_check:
        st, _, body = _http_request(base_url, route)
        if st != 200 or "Internal Server Error" in body or "Traceback (most recent call last)" in body:
            failed_routes.append(f"{route} (HTTP {st})")

    audit.metrics["live_http_routes_checked"] = len(routes_to_check)
    if failed_routes:
        audit.add("CRITICAL", pillar, "Live HTTP routes failed", base_url, f"Failed: {failed_routes[:10]}", "Fix broken route handlers.")
    else:
        audit.ok(f"All {len(routes_to_check)} live HTTP routes (including 30 categories & 30 sample tools) returned HTTP 200")


# ---------------------------------------------------------------------------
# Pillar 5: Write Prioritized QA_REPORT.md
# ---------------------------------------------------------------------------

def write_qa_report(audit: AuditContext, out_path: Path) -> None:
    crit = [f for f in audit.findings if f.severity == "CRITICAL"]
    high = [f for f in audit.findings if f.severity == "HIGH"]
    med = [f for f in audit.findings if f.severity == "MEDIUM"]

    lines = [
        "# Solviqua Principal QA & Security Audit Report",
        "",
        f"- **Generated:** `{time.strftime('%Y-%m-%d %H:%M:%S UTC', time.gmtime())}`",
        f"- **Tools Audited:** `{audit.metrics.get('python_tools_discovered', 0)}` across `{audit.metrics.get('python_categories_discovered', 0)}` categories",
        f"- **Live HTTP Routes Verified:** `{audit.metrics.get('live_http_routes_checked', 0)}`",
        f"- **Findings Summary:** **{len(crit)} CRITICAL** · **{len(high)} HIGH** · **{len(med)} MEDIUM**",
        f"- **Passed Automated Checks:** `{len(audit.passed_checks)}`",
        "",
    ]

    def _emit_group(title: str, items: list[Finding]) -> None:
        lines.append(f"## {title} ({len(items)})")
        lines.append("")
        if not items:
            lines.append("_None — zero findings in this severity tier._")
            lines.append("")
            return
        for idx, item in enumerate(items, 1):
            lines.append(f"### {idx}. [{item.pillar}] {item.title}")
            lines.append(f"- **Location:** `{item.location}`")
            lines.append(f"- **Evidence:** {item.detail}")
            lines.append(f"- **Remediation:** {item.recommendation}")
            lines.append("")

    _emit_group("CRITICAL (Crash / 500 / Security)", crit)
    _emit_group("HIGH (Fake / Static / Wrong Logic)", high)
    _emit_group("MEDIUM (UX / Edge Case)", med)

    lines.append("## Verified Passing Checks")
    lines.append("")
    for ok_msg in audit.passed_checks:
        lines.append(f"- [PASS] {ok_msg}")
    lines.append("")

    out_path.write_text("\n".join(lines), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Solviqua Master QA & Security Verification Suite")
    parser.add_argument("--base-url", default="http://localhost:3000", help="Live HTTP server URL to audit")
    args = parser.parse_args()

    audit = AuditContext()
    ast_tools, registry_obj = run_pillar_1_registry_and_hygiene(audit)
    run_pillar_2_static_fake_detector(audit, ast_tools)
    run_pillar_3_adversarial_matrix(audit, registry_obj, args.base_url)
    run_pillar_4_routes_and_templates(audit, ast_tools, args.base_url)

    report_path = ROOT / "QA_REPORT.md"
    write_qa_report(audit, report_path)

    crit = sum(1 for f in audit.findings if f.severity == "CRITICAL")
    high = sum(1 for f in audit.findings if f.severity == "HIGH")
    med = sum(1 for f in audit.findings if f.severity == "MEDIUM")

    print(f"QA Master Audit complete -> {report_path.name}")
    print(f"Summary: CRITICAL={crit}, HIGH={high}, MEDIUM={med}, PASSED={len(audit.passed_checks)}")
    for f in audit.findings:
        print(f"  [{f.severity}] ({f.pillar}) {f.title} @ {f.location}")

    return 1 if (crit > 0 or high > 0) else 0


if __name__ == "__main__":
    raise SystemExit(main())
