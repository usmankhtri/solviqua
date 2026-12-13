"""
Solviqua Async Job Engine (`core/jobs.py`).

Provides:
- Structured `ToolError` contract: `{ code, message, hint, field, retryable, companion_tool_id }`
- Magic-byte file signature verification (<50ms pre-queue rejection for corrupt/renamed/locked files)
- Real-time Server-Sent Events (`/api/job/{id}/stream`) with instant structured events (zero fake timers)
- Cooperative cancellation (`cancel_job` + subprocess/Playwright teardown hooks) & per-tool wall-clock timeouts
- Immediate cleanup of partial temp files on error, timeout, or cancellation
- Deterministic result caching (opt-in per tool with `fresh_run` bypass toggle)
- Zero-reupload tool-to-tool handoff staging (`create_handoff` / `resolve_handoff` / `resolve_handoff_files`)
- Path-confined per-job temporary workspaces with automatic 60-minute TTL cleanup
"""
from __future__ import annotations

import asyncio
import base64
import hashlib
import inspect
import json
import mimetypes
import os
import shutil
import threading
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, AsyncIterator, Callable, Literal

JobStatus = Literal["queued", "running", "completed", "failed", "cancelled"]
FileKind = Literal["pdf", "image", "svg", "zip", "audio", "video", "media", "any"]

IS_VERCEL: bool = bool(os.environ.get("VERCEL") or os.environ.get("VERCEL_ENV"))
STORAGE_ROOT: Path = (Path("/tmp/solviqua") if IS_VERCEL else (Path.cwd() / "storage")).resolve()
JOBS_DIR: Path = (STORAGE_ROOT / "jobs").resolve()
CACHE_DIR: Path = (STORAGE_ROOT / "cache").resolve()
BIN_DIR: Path = (STORAGE_ROOT / "bin").resolve()
INLINE_ARTIFACT_MAX_BYTES: int = 3 * 1024 * 1024

try:
    DEFAULT_CACHE_TTL_SECONDS: int = max(30, int(os.environ.get("SOLVIQUA_CACHE_TTL") or 600))
except ValueError:
    DEFAULT_CACHE_TTL_SECONDS = 600


class ToolError(Exception):
    """Structured error raised by tools for honest, actionable UI diagnostics."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "TOOL_EXECUTION_ERROR",
        hint: str = "Verify your input and retry.",
        field: str = "",
        retryable: bool = True,
        companion_tool_id: str = "",
        recoverable: bool | None = None,
        details: dict[str, Any] | None = None,
    ) -> None:
        clean_msg = (message or "").strip() or "Tool execution failed due to invalid input or upstream error."
        super().__init__(clean_msg)
        self.message = clean_msg
        self.code = code or "TOOL_EXECUTION_ERROR"
        self.hint = (hint or "").strip() or "Review your input or open Solviqua Assist for recovery steps."
        self.field = field or ""
        self.retryable = bool(retryable if recoverable is None else recoverable)
        self.recoverable = self.retryable
        self.companion_tool_id = companion_tool_id or ""
        self.details = details or {}

    def to_dict(self) -> dict[str, Any]:
        return {
            "code": self.code,
            "message": self.message,
            "hint": self.hint,
            "field": self.field,
            "retryable": self.retryable,
            "companion_tool_id": self.companion_tool_id,
            "recoverable": self.recoverable,
            "details": self.details,
        }


class JobCancelledError(ToolError):
    """Raised internally when a user cancels an active job."""

    def __init__(self) -> None:
        super().__init__(
            "Job was cancelled by user request.",
            code="JOB_CANCELLED",
            hint="You can adjust parameters and start a fresh run anytime.",
            retryable=True,
        )


class JobTimeoutError(ToolError):
    """Raised when a tool exceeds its wall-clock execution timeout."""

    def __init__(self, timeout_seconds: float) -> None:
        super().__init__(
            f"Execution exceeded the {int(timeout_seconds)}s safety timeout and was stopped cleanly.",
            code="JOB_TIMEOUT",
            hint="Try a smaller file/batch, enable a faster preset, or retry with a reachable public target.",
            retryable=True,
        )


# ---------------------------------------------------------------------------
# Fast Magic-Byte File Signature Guard (<50ms rejection)
# ---------------------------------------------------------------------------

def detect_magic_kind(filename: str, data: bytes) -> str:
    """Detect real binary container format via magic-byte headers (never trusting file extensions alone)."""
    if not data:
        return "empty"
    head = data[:32]
    if head.startswith(b"%PDF-"):
        return "pdf"
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if head.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    if head[:6] in (b"GIF87a", b"GIF89a"):
        return "gif"
    if len(head) >= 12 and head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "webp"
    if len(head) >= 12 and head[:4] == b"RIFF" and head[8:12] == b"WAVE":
        return "wav"
    if head[:4] in (b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"):
        return "zip"
    if len(head) >= 12 and head[4:8] == b"ftyp":
        return "mp4"
    if head.startswith(b"\x1a\x45\xdf\xa3"):
        return "mkv"
    if head.startswith(b"ID3") or (len(head) >= 2 and head[0] == 0xFF and (head[1] & 0xE0) == 0xE0):
        return "mp3"
    if head.startswith(b"OggS"):
        return "ogg"
    if head.startswith(b"fLaC"):
        return "flac"
    try:
        snippet = data[:1024].decode("utf-8", errors="ignore").lstrip().lower()
        if snippet.startswith("<svg") or (snippet.startswith("<?xml") and "<svg" in snippet):
            return "svg"
    except Exception:
        pass
    ext = Path(filename).suffix.lower()
    if ext in (".txt", ".md", ".csv", ".json", ".xml", ".yaml", ".yml", ".srt", ".vtt", ".m3u8", ".mpd", ".html", ".css", ".js", ".ts", ".py"):
        return "text"
    return "unknown"


def validate_file_signature(
    filename: str,
    data: bytes,
    expected_kind: FileKind = "any",
    *,
    field_name: str = "file",
) -> str:
    """Validate uploaded bytes against expected container magic signatures before queuing heavy work."""
    safe_name = Path(filename or "upload.bin").name
    if not data:
        raise ToolError(
            f"Uploaded file '{safe_name}' is empty (0 bytes).",
            code="EMPTY_FILE",
            hint="Select a non-empty file and try again.",
            field=field_name,
            retryable=True,
        )

    detected = detect_magic_kind(safe_name, data)

    if expected_kind == "pdf":
        if detected != "pdf":
            raise ToolError(
                f"File '{safe_name}' is not a valid PDF document (missing %PDF- signature; detected '{detected}').",
                code="CORRUPT_PDF",
                hint="Ensure the file is a genuine PDF and not a renamed text, HTML, or truncated file.",
                field=field_name,
                retryable=True,
                companion_tool_id="pdf_permission_inspector",
            )
        if b"/Encrypt" in data[:65536]:
            raise ToolError(
                f"PDF '{safe_name}' is password-encrypted (/Encrypt dictionary detected).",
                code="PDF_PASSWORD_LOCKED",
                hint="Inspect encryption flags or provide an unlocked copy of this PDF first.",
                field=field_name,
                retryable=True,
                companion_tool_id="pdf_permission_inspector",
            )
    elif expected_kind == "image":
        if detected not in ("png", "jpeg", "gif", "webp", "svg"):
            raise ToolError(
                f"File '{safe_name}' does not have a valid PNG, JPEG, GIF, WebP, or SVG signature (detected '{detected}').",
                code="CORRUPT_IMAGE",
                hint="Upload a real raster image or SVG rather than a renamed text or corrupt binary file.",
                field=field_name,
                retryable=True,
                companion_tool_id="image_privacy_optimizer",
            )
    elif expected_kind == "zip":
        if detected != "zip":
            raise ToolError(
                f"File '{safe_name}' is not a valid ZIP archive (missing PK magic header; detected '{detected}').",
                code="CORRUPT_ZIP",
                hint="Upload a valid .zip archive.",
                field=field_name,
                retryable=True,
                companion_tool_id="zip_security_auditor",
            )
    elif expected_kind == "audio":
        if detected not in ("wav", "mp3", "ogg", "flac", "mp4"):
            raise ToolError(
                f"File '{safe_name}' does not have a valid WAV, MP3, OGG, FLAC, or M4A audio signature (detected '{detected}').",
                code="CORRUPT_MEDIA",
                hint="Upload a valid audio file (WAV, MP3, OGG, FLAC, or M4A).",
                field=field_name,
                retryable=True,
                companion_tool_id="audio_spectrum_inspector",
            )
    elif expected_kind == "video":
        if detected not in ("mp4", "mkv"):
            raise ToolError(
                f"File '{safe_name}' does not have a valid MP4, MOV, MKV, or WebM container signature (detected '{detected}').",
                code="CORRUPT_MEDIA",
                hint="Upload a valid MP4, MOV, MKV, or WebM video file.",
                field=field_name,
                retryable=True,
                companion_tool_id="video_stream_bitrate_inspector",
            )
    elif expected_kind == "media":
        if detected not in ("mp4", "mkv", "mp3", "wav", "ogg", "flac", "png", "jpeg", "webp", "gif", "svg"):
            raise ToolError(
                f"File '{safe_name}' is not a recognized audio, video, or image container (detected '{detected}').",
                code="CORRUPT_MEDIA",
                hint="Upload a supported media file (MP4, MKV, MP3, WAV, PNG, JPEG, WebP, or SVG).",
                field=field_name,
                retryable=True,
            )

    return detected


def infer_expected_file_kind(tool_id: str, category: str = "", filename: str = "") -> FileKind:
    """Infer the expected container signature for pre-queue magic-byte verification."""
    tid = tool_id.lower()
    ext = Path(filename or "").suffix.lower()
    if "pdf" in tid or ext == ".pdf":
        return "pdf"
    if "zip" in tid or ext == ".zip":
        return "zip"
    if any(k in tid for k in ("image_", "photo", "exif", "favicon", "duotone", "halftone", "cutout", "panorama")) or ext in (".png", ".jpg", ".jpeg", ".webp", ".gif"):
        return "image"
    if category == "voice_audio_mastering" and ext in (".wav", ".mp3", ".ogg", ".flac", ".m4a"):
        return "audio"
    if ext in (".mp4", ".mov", ".mkv", ".webm"):
        return "video"
    if ext in (".mp3", ".wav", ".ogg", ".flac"):
        return "audio"
    return "any"


# ---------------------------------------------------------------------------
# Job Data Models & Context
# ---------------------------------------------------------------------------

@dataclass
class JobStage:
    key: str
    label: str
    status: Literal["pending", "active", "done", "error"] = "pending"
    started_at: float | None = None
    finished_at: float | None = None


@dataclass
class JobArtifact:
    filename: str
    mime_type: str
    size_bytes: int
    preview_kind: Literal["html", "markdown", "json", "image", "svg", "audio", "video", "text", "binary"]
    label: str = ""

    def to_dict(self, job_id: str) -> dict[str, Any]:
        return {
            "filename": self.filename,
            "mime_type": self.mime_type,
            "size_bytes": self.size_bytes,
            "preview_kind": self.preview_kind,
            "label": self.label or self.filename,
            "download_url": f"/api/job/{job_id}/download/{self.filename}",
        }


@dataclass
class JobRecord:
    id: str
    tool_id: str
    status: JobStatus = "queued"
    progress: int = 0
    stage_key: str = "init"
    stage_label: str = "Initializing workspace"
    tip: str = "Processing runs locally inside an isolated temporary workspace."
    bytes_processed: int = 0
    throughput_bps: float = 0.0
    created_at: float = field(default_factory=time.time)
    started_at: float | None = None
    finished_at: float | None = None
    timeout_seconds: float = 60.0
    cache_hit: bool = False
    cached_at: float | None = None
    workspace: Path = field(default_factory=lambda: JOBS_DIR)
    stages: list[JobStage] = field(default_factory=list)
    artifacts: list[JobArtifact] = field(default_factory=list)
    result: dict[str, Any] | None = None
    error: dict[str, Any] | None = None
    cancel_event: threading.Event = field(default_factory=threading.Event)
    active_processes: list[Any] = field(default_factory=list)
    cleanup_hooks: list[Callable[[], Any]] = field(default_factory=list)
    subscribers: list[asyncio.Queue[dict[str, Any]]] = field(default_factory=list)
    loop: asyncio.AbstractEventLoop | None = None

    @property
    def elapsed_ms(self) -> int:
        start = self.started_at or self.created_at
        end = self.finished_at or time.time()
        return max(0, int((end - start) * 1000))

    def snapshot(self, *, include_inline_artifacts: bool = False) -> dict[str, Any]:
        tp = round(self.throughput_bps, 2)
        serialized_artifacts: list[dict[str, Any]] = []
        primary_output_meta: dict[str, Any] = {}
        for idx, art in enumerate(self.artifacts):
            item = art.to_dict(self.id)
            if include_inline_artifacts and art.size_bytes <= INLINE_ARTIFACT_MAX_BYTES:
                art_path = (self.workspace / art.filename).resolve()
                if art_path.is_file() and art_path.is_relative_to(self.workspace.resolve()):
                    raw = art_path.read_bytes()
                    b64 = base64.b64encode(raw).decode("ascii")
                    data_uri = f"data:{art.mime_type};base64,{b64}"
                    item["data_uri"] = data_uri
                    item["inline_base64"] = b64
                    if idx == 0:
                        primary_output_meta = {
                            "output_filename": art.filename,
                            "output_mime": art.mime_type,
                            "output_size": art.size_bytes,
                            "output_data_uri": data_uri,
                            "output_base64": b64,
                        }
            elif idx == 0:
                primary_output_meta = {
                    "output_filename": art.filename,
                    "output_mime": art.mime_type,
                    "output_size": art.size_bytes,
                }
            serialized_artifacts.append(item)

        payload: dict[str, Any] = {
            "id": self.id,
            "job_id": self.id,
            "tool_id": self.tool_id,
            "status": self.status,
            "runtime_mode": "serverless" if IS_VERCEL else "container",
            "stage": self.stage_key,
            "stage_label": self.stage_label,
            "progress": self.progress,
            "message": self.tip,
            "tip": self.tip,
            "elapsed_ms": self.elapsed_ms,
            "bytes_processed": self.bytes_processed,
            "throughput": tp,
            "throughput_bps": tp,
            "cache_hit": self.cache_hit,
            "cached_at": self.cached_at,
            "stages": [
                {
                    "key": s.key,
                    "label": s.label,
                    "status": s.status,
                }
                for s in self.stages
            ],
            "artifacts": serialized_artifacts,
            "result": self.result,
            "error": self.error,
        }
        if include_inline_artifacts:
            res = self.result or {}
            preview_text = str(res.get("markdown") or res.get("code") or res.get("summary") or "")
            payload["preview_text"] = preview_text
            payload.update(primary_output_meta)
        return payload


class JobContext:
    """Execution context injected into every Solviqua tool handler."""

    def __init__(self, record: JobRecord, manager: "JobManager") -> None:
        self.record = record
        self._manager = manager
        self.workspace = record.workspace
        self.workspace.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()

    @property
    def job_id(self) -> str:
        return self.record.id

    def check_cancelled(self) -> None:
        if self.record.cancel_event.is_set():
            raise JobCancelledError()

    def register_process(self, proc: Any) -> None:
        """Track an active subprocess (e.g. FFmpeg) so cooperative cancel kills it immediately."""
        with self._lock:
            self.record.active_processes.append(proc)

    def unregister_process(self, proc: Any) -> None:
        with self._lock:
            if proc in self.record.active_processes:
                self.record.active_processes.remove(proc)

    def register_cleanup(self, hook: Callable[[], Any]) -> None:
        """Register a teardown hook (e.g., Playwright browser close or temp handle release)."""
        with self._lock:
            self.record.cleanup_hooks.append(hook)

    def cleanup_partial_files(self) -> None:
        """Immediately remove partial temporary artifacts from workspace on error/cancellation."""
        self._terminate_resources()
        try:
            if self.workspace.is_dir():
                for child in list(self.workspace.iterdir()):
                    if child.is_dir():
                        shutil.rmtree(child, ignore_errors=True)
                    else:
                        child.unlink(missing_ok=True)
        except OSError:
            pass
        self.record.artifacts.clear()

    def _terminate_resources(self) -> None:
        with self._lock:
            procs = list(self.record.active_processes)
            self.record.active_processes.clear()
            hooks = list(self.record.cleanup_hooks)
            self.record.cleanup_hooks.clear()
        for proc in procs:
            try:
                if proc.poll() is None:
                    proc.terminate()
                    try:
                        proc.wait(timeout=2)
                    except Exception:
                        proc.kill()
            except Exception:
                pass
        for hook in hooks:
            try:
                hook()
            except Exception:
                pass

    def set_stages(self, stages: list[tuple[str, str]]) -> None:
        self.record.stages = [JobStage(key=k, label=lbl, status="pending") for k, lbl in stages]
        self._manager._broadcast(self.record, "stage_plan")

    def report(
        self,
        *,
        progress: int,
        stage_label: str,
        stage_key: str | None = None,
        tip: str | None = None,
        bytes_processed: int | None = None,
    ) -> None:
        self.check_cancelled()
        now = time.time()
        self.record.progress = max(0, min(100, int(progress)))
        self.record.stage_label = stage_label
        if stage_key:
            self.record.stage_key = stage_key
        if tip:
            self.record.tip = tip
        if bytes_processed is not None:
            self.record.bytes_processed = max(0, int(bytes_processed))
            elapsed = max(0.001, now - (self.record.started_at or self.record.created_at))
            self.record.throughput_bps = self.record.bytes_processed / elapsed

        if stage_key:
            found = False
            for st in self.record.stages:
                if st.key == stage_key:
                    st.status = "active"
                    st.started_at = st.started_at or now
                    found = True
                elif not found:
                    st.status = "done"
                    st.finished_at = st.finished_at or now

        self._manager._broadcast(self.record, "progress")

    def save_artifact(
        self,
        filename: str,
        content: bytes | str,
        *,
        mime_type: str | None = None,
        preview_kind: Literal["html", "markdown", "json", "image", "svg", "audio", "video", "text", "binary"] = "text",
        label: str = "",
    ) -> JobArtifact:
        self.check_cancelled()
        safe_name = Path(filename).name
        if not safe_name or safe_name in (".", ".."):
            raise ToolError("Invalid artifact filename.", code="INVALID_FILENAME", field="filename")

        target = (self.workspace / safe_name).resolve()
        base = self.workspace.resolve()
        if not target.is_relative_to(base):
            raise ToolError("Artifact path escaped workspace boundary.", code="PATH_CONFINEMENT_VIOLATION")

        data = content.encode("utf-8") if isinstance(content, str) else content
        tmp_target = (self.workspace / f".{safe_name}.tmp").resolve()
        tmp_target.write_bytes(data)
        tmp_target.replace(target)

        detected_mime = mime_type or mimetypes.guess_type(safe_name)[0] or "application/octet-stream"
        artifact = JobArtifact(
            filename=safe_name,
            mime_type=detected_mime,
            size_bytes=len(data),
            preview_kind=preview_kind,
            label=label or safe_name,
        )
        self.record.artifacts.append(artifact)
        self.record.bytes_processed += len(data)
        elapsed = max(0.001, time.time() - (self.record.started_at or self.record.created_at))
        self.record.throughput_bps = self.record.bytes_processed / elapsed
        return artifact


class JobManager:
    """Async job orchestrator with SSE fan-out, cancellation, timeouts, result caching, zero-reupload handoff, and TTL cleanup."""

    def __init__(
        self,
        base_dir: Path | str | None = None,
        ttl_seconds: int = 3600,
        cache_ttl_seconds: int = DEFAULT_CACHE_TTL_SECONDS,
    ) -> None:
        self.base_dir = Path(base_dir if base_dir is not None else JOBS_DIR).resolve()
        self.base_dir.mkdir(parents=True, exist_ok=True)
        self.handoff_dir = (self.base_dir / "_handoffs").resolve()
        self.handoff_dir.mkdir(parents=True, exist_ok=True)
        self.ttl_seconds = ttl_seconds
        self.cache_ttl_seconds = cache_ttl_seconds
        self._jobs: dict[str, JobRecord] = {}
        self._handoffs: dict[str, dict[str, Any]] = {}
        self._result_cache: dict[str, dict[str, Any]] = {}
        self._cleanup_task: asyncio.Task[None] | None = None

    def start_cleanup_loop(self) -> None:
        if self._cleanup_task is None or self._cleanup_task.done():
            self._cleanup_task = asyncio.create_task(self._ttl_reaper())

    async def stop_cleanup_loop(self) -> None:
        if self._cleanup_task and not self._cleanup_task.done():
            self._cleanup_task.cancel()
            try:
                await self._cleanup_task
            except asyncio.CancelledError:
                pass

    async def _ttl_reaper(self) -> None:
        while True:
            await asyncio.sleep(300)
            self.cleanup_expired()

    def cleanup_expired(self) -> int:
        now = time.time()
        removed = 0
        for job_id, rec in list(self._jobs.items()):
            age = now - (rec.finished_at or rec.created_at)
            if rec.status in ("completed", "failed", "cancelled") and age > self.ttl_seconds:
                shutil.rmtree(rec.workspace, ignore_errors=True)
                self._jobs.pop(job_id, None)
                removed += 1
        for hid, payload in list(self._handoffs.items()):
            if now - payload.get("created_at", now) > self.ttl_seconds:
                staged_dir = self.handoff_dir / hid
                shutil.rmtree(staged_dir, ignore_errors=True)
                self._handoffs.pop(hid, None)
        for ckey, entry in list(self._result_cache.items()):
            if now - entry.get("cached_at", 0) > self.cache_ttl_seconds:
                self._result_cache.pop(ckey, None)
        return removed

    @staticmethod
    def _make_cache_key(tool_id: str, params: dict[str, Any]) -> str:
        filtered = {k: v for k, v in params.items() if k not in ("fresh_run", "handoff_id")}
        raw = json.dumps({"tool_id": tool_id, "params": filtered}, sort_keys=True, default=str)
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    def submit(
        self,
        *,
        tool_id: str,
        handler: Callable[..., Any],
        params: dict[str, Any],
        files: list[dict[str, Any]] | None = None,
        timeout_seconds: float = 60.0,
        cacheable: bool = False,
        fresh_run: bool = False,
    ) -> JobRecord:
        job_id = uuid.uuid4().hex[:16]
        workspace = (self.base_dir / job_id).resolve()
        workspace.mkdir(parents=True, exist_ok=True)
        loop = asyncio.get_running_loop()

        record = JobRecord(
            id=job_id,
            tool_id=tool_id,
            status="queued",
            timeout_seconds=timeout_seconds,
            workspace=workspace,
            loop=loop,
        )
        self._jobs[job_id] = record

        # Opt-in deterministic cache lookup for read-only audits/research when fresh_run is False
        uploaded = files or []
        cache_key = self._make_cache_key(tool_id, params) if (cacheable and not uploaded) else None
        if cache_key and not fresh_run:
            entry = self._result_cache.get(cache_key)
            if entry and (time.time() - entry["cached_at"] <= self.cache_ttl_seconds):
                record.started_at = time.time()
                record.cache_hit = True
                record.cached_at = entry["cached_at"]
                record.stages = [JobStage(key="cache", label="Loaded deterministic cached result", status="done")]
                for art_info in entry["artifacts"]:
                    safe_name = Path(art_info["filename"]).name
                    target = (workspace / safe_name).resolve()
                    if target.is_relative_to(workspace):
                        target.write_bytes(art_info["bytes"])
                        record.artifacts.append(
                            JobArtifact(
                                filename=safe_name,
                                mime_type=art_info["mime_type"],
                                size_bytes=len(art_info["bytes"]),
                                preview_kind=art_info["preview_kind"],
                                label=art_info["label"],
                            )
                        )
                        record.bytes_processed += len(art_info["bytes"])
                result_copy = dict(entry["result"])
                result_copy["cache_hit"] = True
                result_copy["cached_at"] = entry["cached_at"]
                record.result = result_copy
                record.progress = 100
                record.stage_key = "completed"
                record.stage_label = "Completed (Cached)"
                record.tip = "Served instantaneously from deterministic cache. Toggle Fresh Run to bypass."
                record.status = "completed"
                record.finished_at = time.time()
                self._broadcast(record, "completed")
                return record

        asyncio.create_task(self._execute(record, handler, params, uploaded, cache_key=cache_key))
        return record

    async def run_sync(
        self,
        *,
        tool_id: str,
        handler: Callable[..., Any],
        params: dict[str, Any],
        files: list[dict[str, Any]] | None = None,
        timeout_seconds: float = 55.0,
        cacheable: bool = False,
        fresh_run: bool = False,
    ) -> dict[str, Any]:
        """
        Execute a tool synchronously inside the current invocation (Stateless Serverless Mode).
        Returns the completed snapshot with inline <=3MB artifact payloads so callers never
        experience cross-instance 404 Job Not Found errors on Vercel.
        """
        job_id = uuid.uuid4().hex[:16]
        workspace = (self.base_dir / job_id).resolve()
        workspace.mkdir(parents=True, exist_ok=True)
        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            loop = None

        record = JobRecord(
            id=job_id,
            tool_id=tool_id,
            status="queued",
            timeout_seconds=min(float(timeout_seconds), 55.0) if IS_VERCEL else float(timeout_seconds),
            workspace=workspace,
            loop=loop,
        )
        self._jobs[job_id] = record

        uploaded = files or []
        cache_key = self._make_cache_key(tool_id, params) if (cacheable and not uploaded) else None
        if cache_key and not fresh_run:
            entry = self._result_cache.get(cache_key)
            if entry and (time.time() - entry["cached_at"] <= self.cache_ttl_seconds):
                record.started_at = time.time()
                record.cache_hit = True
                record.cached_at = entry["cached_at"]
                record.stages = [JobStage(key="cache", label="Loaded deterministic cached result", status="done")]
                for art_info in entry["artifacts"]:
                    safe_name = Path(art_info["filename"]).name
                    target = (workspace / safe_name).resolve()
                    if target.is_relative_to(workspace):
                        target.write_bytes(art_info["bytes"])
                        record.artifacts.append(
                            JobArtifact(
                                filename=safe_name,
                                mime_type=art_info["mime_type"],
                                size_bytes=len(art_info["bytes"]),
                                preview_kind=art_info["preview_kind"],
                                label=art_info["label"],
                            )
                        )
                        record.bytes_processed += len(art_info["bytes"])
                result_copy = dict(entry["result"])
                result_copy["cache_hit"] = True
                result_copy["cached_at"] = entry["cached_at"]
                record.result = result_copy
                record.progress = 100
                record.stage_key = "completed"
                record.stage_label = "Completed (Cached)"
                record.tip = "Served instantaneously from deterministic cache."
                record.status = "completed"
                record.finished_at = time.time()
                return record.snapshot(include_inline_artifacts=True)

        await self._execute(record, handler, params, uploaded, cache_key=cache_key)
        return record.snapshot(include_inline_artifacts=True)

    async def _execute(
        self,
        record: JobRecord,
        handler: Callable[..., Any],
        params: dict[str, Any],
        files: list[dict[str, Any]],
        *,
        cache_key: str | None = None,
    ) -> None:
        ctx = JobContext(record, self)
        record.status = "running"
        record.stage_key = "running"
        record.started_at = time.time()
        self._broadcast(record, "started")

        try:
            ctx.check_cancelled()
            if inspect.iscoroutinefunction(handler):
                coro = handler(ctx, params, files)
            else:
                coro = asyncio.to_thread(handler, ctx, params, files)
            result = await asyncio.wait_for(coro, timeout=record.timeout_seconds)

            ctx.check_cancelled()
            for st in record.stages:
                st.status = "done"
                st.finished_at = st.finished_at or time.time()
            record.progress = 100
            record.stage_key = "completed"
            record.stage_label = "Completed"
            record.status = "completed"
            record.finished_at = time.time()
            record.result = result if isinstance(result, dict) else {"output": result}
            record.result.setdefault("cache_hit", False)

            if cache_key and not record.result.get("withhold_score"):
                cached_arts = []
                for art in record.artifacts:
                    art_path = (record.workspace / art.filename).resolve()
                    if art_path.is_file() and art_path.is_relative_to(record.workspace):
                        cached_arts.append(
                            {
                                "filename": art.filename,
                                "mime_type": art.mime_type,
                                "preview_kind": art.preview_kind,
                                "label": art.label,
                                "bytes": art_path.read_bytes(),
                            }
                        )
                self._result_cache[cache_key] = {
                    "cached_at": time.time(),
                    "result": dict(record.result),
                    "artifacts": cached_arts,
                }

            self._broadcast(record, "completed")
        except asyncio.TimeoutError:
            record.cancel_event.set()
            ctx.cleanup_partial_files()
            err = JobTimeoutError(record.timeout_seconds)
            record.status = "failed"
            record.stage_key = "timeout"
            record.finished_at = time.time()
            record.stage_label = "Timed Out"
            record.error = err.to_dict()
            for st in record.stages:
                if st.status == "active":
                    st.status = "error"
            self._broadcast(record, "failed")
        except JobCancelledError as exc:
            ctx.cleanup_partial_files()
            record.status = "cancelled"
            record.stage_key = "cancelled"
            record.finished_at = time.time()
            record.stage_label = "Cancelled"
            record.error = exc.to_dict()
            self._broadcast(record, "cancelled")
        except ToolError as exc:
            ctx.cleanup_partial_files()
            record.status = "failed"
            record.stage_key = "error"
            record.finished_at = time.time()
            record.stage_label = "Diagnostic error"
            record.error = exc.to_dict()
            for st in record.stages:
                if st.status == "active":
                    st.status = "error"
            self._broadcast(record, "failed")
        except Exception as exc:  # noqa: BLE001
            ctx.cleanup_partial_files()
            record.status = "failed"
            record.stage_key = "error"
            record.finished_at = time.time()
            record.stage_label = "Execution error"
            safe_msg = (str(exc) or "").strip() or f"Unexpected {exc.__class__.__name__} during execution."
            # Never leak multi-line raw stack traces to clients
            safe_msg = safe_msg.splitlines()[0][:240]
            record.error = ToolError(
                safe_msg,
                code="INTERNAL_TOOL_ERROR",
                hint="Check your input format or click 'Fix with Assist' for guided recovery steps.",
                retryable=True,
            ).to_dict()
            for st in record.stages:
                if st.status == "active":
                    st.status = "error"
            self._broadcast(record, "failed")
        finally:
            ctx._terminate_resources()

    def get_job(self, job_id: str) -> JobRecord | None:
        return self._jobs.get(job_id)

    def cancel_job(self, job_id: str) -> bool:
        rec = self._jobs.get(job_id)
        if not rec:
            return False
        if rec.status in ("completed", "failed", "cancelled"):
            return False
        rec.cancel_event.set()
        for proc in list(rec.active_processes):
            try:
                if proc.poll() is None:
                    proc.terminate()
            except Exception:
                pass
        for hook in list(rec.cleanup_hooks):
            try:
                hook()
            except Exception:
                pass
        rec.status = "cancelled"
        rec.stage_key = "cancelled"
        rec.finished_at = time.time()
        rec.stage_label = "Cancelled"
        rec.error = JobCancelledError().to_dict()
        self._broadcast(rec, "cancelled")
        return True

    def resolve_artifact_path(self, job_id: str, filename: str) -> Path | None:
        rec = self._jobs.get(job_id)
        if not rec:
            return None
        safe_name = Path(filename).name
        target = (rec.workspace / safe_name).resolve()
        base = rec.workspace.resolve()
        if not target.is_relative_to(base):
            return None
        return target if target.is_file() else None

    def create_handoff(self, job_id: str, target_tool_id: str, artifact_name: str | None = None) -> dict[str, Any] | None:
        """Stage completed artifact bytes + text payload so companion tool executes with zero manual re-upload."""
        rec = self._jobs.get(job_id)
        if not rec or rec.status != "completed":
            return None
        handoff_id = uuid.uuid4().hex[:12]
        selected_artifact = None
        if artifact_name:
            selected_artifact = next((a for a in rec.artifacts if a.filename == artifact_name), None)
        elif rec.artifacts:
            selected_artifact = rec.artifacts[0]

        staged_path_str = ""
        text_payload = ""
        file_base64_preview = ""
        if selected_artifact:
            src_path = self.resolve_artifact_path(job_id, selected_artifact.filename)
            if src_path and src_path.is_file():
                staged_dir = (self.handoff_dir / handoff_id).resolve()
                if staged_dir.is_relative_to(self.handoff_dir):
                    staged_dir.mkdir(parents=True, exist_ok=True)
                    dst_path = (staged_dir / selected_artifact.filename).resolve()
                    if dst_path.is_relative_to(staged_dir):
                        raw_bytes = src_path.read_bytes()
                        dst_path.write_bytes(raw_bytes)
                        staged_path_str = str(dst_path)
                        if selected_artifact.preview_kind in ("text", "markdown", "json", "html", "svg") and len(raw_bytes) <= 250_000:
                            text_payload = raw_bytes.decode("utf-8", errors="replace")
                        if len(raw_bytes) <= 5_000_000:
                            file_base64_preview = base64.b64encode(raw_bytes).decode("ascii")

        if not text_payload and isinstance(rec.result, dict):
            text_payload = str(rec.result.get("code") or rec.result.get("markdown") or "")[:250_000]

        payload = {
            "handoff_id": handoff_id,
            "source_job_id": job_id,
            "source_tool_id": rec.tool_id,
            "target_tool_id": target_tool_id,
            "artifact": selected_artifact.to_dict(job_id) if selected_artifact else None,
            "staged_path": staged_path_str,
            "file_name": selected_artifact.filename if selected_artifact else "",
            "file_mime": selected_artifact.mime_type if selected_artifact else "",
            "file_size": selected_artifact.size_bytes if selected_artifact else 0,
            "file_base64": file_base64_preview,
            "text_payload": text_payload,
            "summary": (rec.result or {}).get("summary", ""),
            "result_summary": (rec.result or {}).get("summary", ""),
            "created_at": time.time(),
        }
        self._handoffs[handoff_id] = payload
        return payload

    def resolve_handoff(self, handoff_id: str) -> dict[str, Any] | None:
        return self._handoffs.get(handoff_id)

    def resolve_handoff_files(self, handoff_id: str) -> list[dict[str, Any]]:
        """Return ready-to-process uploaded_files list straight from a staged handoff (zero browser re-upload)."""
        data = self._handoffs.get(handoff_id)
        if not data:
            return []
        staged = data.get("staged_path")
        if staged:
            p = Path(staged).resolve()
            if p.is_file() and p.is_relative_to(self.handoff_dir):
                return [
                    {
                        "field": "file",
                        "filename": data.get("file_name") or p.name,
                        "content_type": data.get("file_mime") or "application/octet-stream",
                        "data": p.read_bytes(),
                    }
                ]
        return []

    def _broadcast(self, record: JobRecord, event_name: str) -> None:
        payload = {"event": event_name, "data": record.snapshot()}
        loop = record.loop
        for queue in list(record.subscribers):
            if loop and loop.is_running():
                loop.call_soon_threadsafe(queue.put_nowait, payload)
            else:
                try:
                    queue.put_nowait(payload)
                except asyncio.QueueFull:
                    pass

    async def subscribe_sse(self, job_id: str) -> AsyncIterator[str]:
        rec = self._jobs.get(job_id)
        if not rec:
            yield f"event: error\ndata: {json.dumps({'error': 'Job not found'})}\n\n"
            return

        queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()
        rec.subscribers.append(queue)
        try:
            yield f"event: snapshot\ndata: {json.dumps(rec.snapshot())}\n\n"
            if rec.status in ("completed", "failed", "cancelled"):
                return

            while True:
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield f"event: {msg['event']}\ndata: {json.dumps(msg['data'])}\n\n"
                    if msg["data"]["status"] in ("completed", "failed", "cancelled"):
                        break
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            if queue in rec.subscribers:
                rec.subscribers.remove(queue)


JOB_MANAGER = JobManager()
