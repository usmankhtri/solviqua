"""Studio Execution & Dual-Runtime Job Coordinator (`core/jobs.py`).

Preserves the dual-runtime architecture:
  - Tier 1 (Browser): Executes locally inside the user's browser.
  - Tier 2 (Vercel Serverless FastAPI): Stateless synchronous execution using
    ``/tmp/solviqua`` when ``VERCEL`` is set.
  - Tier 3 (Google Cloud Run Heavy Worker): Proxies heavy binary workloads
    to ``HEAVY_WORKER_URL`` when configured, with cold-start resilient errors.
"""

from __future__ import annotations

import os
import shutil
import tempfile
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable

from core.registry import StudioRegistry, registry as default_registry


HEAVY_WORKER_DELEGATED_TABS: dict[str, frozenset[str]] = {
    "universal_pdf_studio": frozenset({"compress", "redact", "ocr", "protect", "unlock"}),
    "video_subtitle_studio": frozenset({"compress_convert", "subtitles", "reframe_reel"}),
    "audio_podcast_daw": frozenset({"loudness_master", "stem_split", "voice_denoise_eq"}),
}


class ToolError(Exception):
    """Plain-language user-facing error raised by a studio run."""

    def __init__(self, message: str, *, status_code: int = 400, suggestion: str = "") -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.suggestion = suggestion


@dataclass
class JobResult:
    ok: bool
    summary: str
    data: dict[str, Any] = field(default_factory=dict)
    files: list[dict[str, Any]] = field(default_factory=list)
    tier: str = "vercel"


def get_runtime_root() -> Path:
    """Return writable workspace root (`/tmp/solviqua` on Vercel, `/app/storage` in container)."""
    if os.environ.get("VERCEL"):
        root = Path("/tmp/solviqua")
    elif os.environ.get("K_SERVICE") or os.environ.get("CONTAINER") or Path("/app/storage").exists():
        candidate = Path("/app/storage")
        try:
            candidate.mkdir(parents=True, exist_ok=True)
            probe = candidate / ".write_probe"
            probe.write_text("ok", encoding="utf-8")
            probe.unlink(missing_ok=True)
            root = candidate
        except OSError:
            root = Path(tempfile.gettempdir()) / "solviqua"
    else:
        root = Path(tempfile.gettempdir()) / "solviqua"
    root.mkdir(parents=True, exist_ok=True)
    return root


def get_heavy_worker_url() -> str:
    return (os.environ.get("HEAVY_WORKER_URL") or "").strip().rstrip("/")


def get_max_upload_mb() -> int:
    raw = (os.environ.get("MAX_UPLOAD_MB") or "").strip()
    if raw.isdigit() and int(raw) > 0:
        return int(raw)
    return 4 if os.environ.get("VERCEL") else 500


def should_delegate_to_heavy_worker(slug: str, tab: str, params: dict[str, Any]) -> bool:
    """Return True when a heavy tab on Vercel should proxy to Cloud Run."""
    worker_url = get_heavy_worker_url()
    if not worker_url:
        return False
    if params.get("force_local"):
        return False
    if params.get("prefer_worker"):
        return True
    if os.environ.get("VERCEL"):
        tabs = HEAVY_WORKER_DELEGATED_TABS.get((slug or "").strip().lower(), frozenset())
        return (tab or "").strip().lower() in tabs
    return False


def proxy_to_heavy_worker(
    slug: str,
    tab: str,
    params: dict[str, Any],
    *,
    timeout: float = 45.0,
) -> JobResult:
    """Forward a heavy studio task to ``HEAVY_WORKER_URL`` with cold-start recovery."""
    import requests

    worker_url = get_heavy_worker_url()
    if not worker_url:
        raise ToolError(
            "Heavy processing worker is not configured for this deployment.",
            status_code=503,
            suggestion="Switch to browser-local mode or configure HEAVY_WORKER_URL.",
        )

    endpoint = f"{worker_url}/api/run/{slug}"
    try:
        resp = requests.post(
            endpoint,
            json={"tab": tab, "params": params},
            headers={"X-Solviqua-Forwarded": "vercel"},
            timeout=timeout,
        )
    except requests.Timeout as exc:
        raise ToolError(
            "The companion Cloud Run worker is waking up from a cold start and timed out.",
            status_code=504,
            suggestion="Wait a few seconds and retry, or keep using the instant on-device tabs.",
        ) from exc
    except requests.RequestException as exc:
        raise ToolError(
            "Could not reach the companion Cloud Run worker right now.",
            status_code=503,
            suggestion="Please retry in a few moments — your browser files remain safe.",
        ) from exc

    if resp.status_code in (502, 503, 504):
        raise ToolError(
            "The companion Cloud Run worker is warming up and temporarily unavailable.",
            status_code=503,
            suggestion="Wait a few seconds and click Run Action again.",
        )

    try:
        payload = resp.json()
    except ValueError as exc:
        raise ToolError(
            "Received an unreadable response from the companion worker.",
            status_code=502,
            suggestion="Retry the action or use the browser mode.",
        ) from exc

    if resp.status_code >= 400 or not payload.get("ok", False):
        raise ToolError(
            str(payload.get("error") or "The companion worker could not complete this task."),
            status_code=resp.status_code if 400 <= resp.status_code < 600 else 502,
            suggestion=str(payload.get("suggestion") or "Check your input file and try again."),
        )

    return JobResult(
        ok=True,
        summary=str(payload.get("summary") or "Completed on companion worker."),
        data=dict(payload.get("data") or {}),
        files=list(payload.get("files") or []),
        tier="worker",
    )


def run_studio_sync(
    slug: str,
    tab: str,
    params: dict[str, Any],
    *,
    reg: StudioRegistry | None = None,
    progress: Callable[[int, str], None] | None = None,
) -> JobResult:
    """Execute a studio's lazy-loaded ``run(tab, params, workdir, progress)`` synchronously."""
    active_reg = reg or default_registry
    studio = active_reg.get_studio(slug)
    if not studio:
        raise ToolError(f"Studio '{slug}' was not found.", status_code=404)

    if should_delegate_to_heavy_worker(slug, tab, params):
        return proxy_to_heavy_worker(slug, tab, params)

    runner = active_reg.load_runner(slug)
    if runner is None:
        raise ToolError(
            f"{studio['name']} runs directly in your browser and does not require a server call.",
            status_code=400,
            suggestion="Open this studio in the workspace to run it locally.",
        )

    workdir = get_runtime_root() / "jobs" / uuid.uuid4().hex
    workdir.mkdir(parents=True, exist_ok=True)

    def _noop_progress(_pct: int, _msg: str) -> None:
        return None

    try:
        output = runner(tab, params, workdir, progress or _noop_progress)
        if isinstance(output, JobResult):
            return output
        if isinstance(output, dict):
            return JobResult(
                ok=True,
                summary=str(output.get("summary") or "Completed successfully."),
                data=dict(output.get("data") or output),
                files=list(output.get("files") or []),
                tier=studio.get("execution_tier", "vercel"),
            )
        return JobResult(ok=True, summary="Completed successfully.", data={"result": output})
    finally:
        shutil.rmtree(workdir, ignore_errors=True)
