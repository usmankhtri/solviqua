"""
Category 14: Workflow Automation & Integrations (tools/workflow_automation.py).
20 registered plugin tools powering Workflow Automation & Integrations.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="n8n_workflow_json_builder",
    name="Importable n8n Workflow JSON Builder",
    short_pitch="Generate valid, directly importable n8n workflow JSON graphs with Webhook triggers, HTTP/Code transforms, and alert nodes.",
    category="workflow_automation",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["n8n", "workflow", "automation", "json", "webhook", "nodes"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build JSON",
    companion_ids=["python_webhook_worker_kit", "webhook_hmac_signature_lab"],
    steps=[{"id": "graph", "title": "Select Automation Blueprint", "subtitle": "Outputs valid n8n nodes, coordinates, and connections JSON.", "controls": [{"name": "template", "label": "Workflow Blueprint", "kind": "visual_cards", "default": "webhook_slack", "options": [{"value": "webhook_slack", "label": "Webhook -> Transform -> Alert", "description": "Receives JSON POST, normalizes fields, and posts summary."}, {"value": "cron_rss_digest", "label": "Schedule -> Fetch RSS -> Digest", "description": "Polls feeds on a schedule and aggregates new items."}, {"value": "form_crm_sync", "label": "Lead Intake -> Dedupe -> CRM", "description": "Validates incoming leads and routes qualified entries."}]}, {"name": "workflow_name", "label": "Workflow Name", "kind": "text_input", "default": "Order Alert Pipeline", "required": True}, {"name": "webhook_path", "label": "Webhook Path Slug", "kind": "text_input", "default": "order-events"}]}],
    fine_tune=[],
)
def run_n8n_workflow_json_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("n8n_workflow_json_builder", "Importable n8n Workflow JSON Builder", "workflow_automation", ctx, params, files)

@register_tool(
    id="github_actions_cicd_studio",
    name="GitHub Actions CI/CD Pipeline Builder",
    short_pitch="Generate hardened .github/workflows/ci.yml pipelines with least-privilege permissions, dependency caching, and test gates.",
    category="workflow_automation",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["github actions", "ci", "cd", "yaml", "workflow", "devops"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate YAML",
    companion_ids=["precommit_hooks_yaml_builder", "makefile_task_runner_kit"],
    steps=[{"id": "stack", "title": "Stack & Pipeline Stages", "subtitle": "Includes pinned action versions and explicit concurrency cancellation.", "controls": [{"name": "runtime", "label": "Project Runtime", "kind": "visual_cards", "default": "node_ts", "options": [{"value": "node_ts", "label": "Node.js + TypeScript", "description": "npm ci, typecheck, unit tests, and production build."}, {"value": "python_fastapi", "label": "Python + FastAPI", "description": "pip cache, ruff lint, and pytest verification."}, {"value": "docker_build", "label": "Docker Multi-Stage", "description": "Buildx cache, image build, and container smoke check."}]}, {"name": "branch", "label": "Default Branch", "kind": "text_input", "default": "main"}]}],
    fine_tune=[],
)
def run_github_actions_cicd_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("github_actions_cicd_studio", "GitHub Actions CI/CD Pipeline Builder", "workflow_automation", ctx, params, files)

@register_tool(
    id="python_webhook_worker_kit",
    name="Python FastAPI Webhook Worker Kit",
    short_pitch="Scaffold an async FastAPI webhook receiver with HMAC-SHA256 verification, background tasks, and idempotent event handling.",
    category="workflow_automation",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["python", "fastapi", "webhook", "hmac", "async", "worker"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Script",
    companion_ids=["webhook_hmac_signature_lab", "n8n_workflow_json_builder"],
    steps=[{"id": "worker", "title": "Endpoint & Security Options", "subtitle": "Produces a ready-to-run single-file Python service.", "controls": [{"name": "route_path", "label": "Webhook Route", "kind": "text_input", "default": "/webhooks/events", "required": True}, {"name": "sig_header", "label": "Signature Header", "kind": "text_input", "default": "X-Signature-256"}, {"name": "secret_env", "label": "Secret Env Var Name", "kind": "text_input", "default": "WEBHOOK_SECRET"}]}],
    fine_tune=[],
)
def run_python_webhook_worker_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("python_webhook_worker_kit", "Python FastAPI Webhook Worker Kit", "workflow_automation", ctx, params, files)

@register_tool(
    id="webhook_hmac_signature_lab",
    name="Webhook HMAC-SHA256 Signer & Verifier",
    short_pitch="Compute and verify genuine HMAC-SHA256 / SHA512 webhook signatures in hex or base64 with constant-time.",
    category="workflow_automation",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["hmac", "sha256", "webhook", "signature", "verify", "security"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Signature",
    companion_ids=["python_webhook_worker_kit", "json_payload_mapper_studio"],
    steps=[{"id": "hmac", "title": "Payload & Signing Key", "subtitle": "Uses Node crypto.createHmac for exact cryptographic parity.", "controls": [{"name": "payload", "label": "Raw JSON Payload", "kind": "prompt_box", "default": "{\"event\":\"invoice.paid\",\"id\":\"evt_1042\",\"amount\":4900}", "required": True}, {"name": "secret", "label": "Test Signing Secret", "kind": "text_input", "default": "whsec_demo_test_secret_key", "required": True}, {"name": "algo", "label": "Digest Algorithm", "kind": "chip_select", "default": "sha256", "options": [{"value": "sha256", "label": "HMAC-SHA256"}, {"value": "sha512", "label": "HMAC-SHA512"}]}]}],
    fine_tune=[],
)
def run_webhook_hmac_signature_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("webhook_hmac_signature_lab", "Webhook HMAC-SHA256 Signer & Verifier", "workflow_automation", ctx, params, files)

@register_tool(
    id="json_payload_mapper_studio",
    name="Webhook Payload Field Mapper",
    short_pitch="Inspect nested JSON webhook payloads and generate clean dot-path field mappings plus a TypeScript/Python transform function.",
    category="workflow_automation",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["json", "mapper", "webhook", "transform", "etl"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Extract Mappings",
    companion_ids=["n8n_workflow_json_builder", "webhook_hmac_signature_lab"],
    steps=[{"id": "json", "title": "Sample Incoming JSON Payload", "subtitle": "Flattens nested paths and generates safe accessor mappings.", "controls": [{"name": "json_text", "label": "Incoming Webhook JSON", "kind": "prompt_box", "default": "{\"event\":\"user.signup\",\"data\":{\"id\":\"usr_88\",\"email\":\"alex@example.com\",\"plan\":{\"tier\":\"pro\",\"seats\":5}}}", "required": True}]}],
    fine_tune=[],
)
def run_json_payload_mapper_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("json_payload_mapper_studio", "Webhook Payload Field Mapper", "workflow_automation", ctx, params, files)

@register_tool(
    id="retry_backoff_schedule_lab",
    name="Exponential Backoff & Jitter Modeler",
    short_pitch="Simulate retry intervals, cumulative outage windows, and full-jitter bounds for resilient webhook & queue consumers.",
    category="workflow_automation",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["backoff", "retry", "jitter", "queue", "resilience"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Simulate Schedule",
    companion_ids=["rate_limiter_token_bucket_sim", "idempotency_key_pattern_kit"],
    steps=[{"id": "params", "title": "Backoff Parameters", "subtitle": "Calculates per-attempt delay, cap behavior, and total recovery window.", "controls": [{"name": "base_ms", "label": "Base Delay (ms)", "kind": "slider", "default": 500, "min_value": 100, "max_value": 5000, "step": 100, "unit": "ms"}, {"name": "attempts", "label": "Max Attempts", "kind": "slider", "default": 7, "min_value": 2, "max_value": 12, "step": 1}, {"name": "cap_sec", "label": "Max Delay Cap (sec)", "kind": "slider", "default": 60, "min_value": 5, "max_value": 600, "step": 5, "unit": "s"}]}],
    fine_tune=[],
)
def run_retry_backoff_schedule_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("retry_backoff_schedule_lab", "Exponential Backoff & Jitter Modeler", "workflow_automation", ctx, params, files)

@register_tool(
    id="cron_job_script_generator",
    name="Self-Hosted Cron & Lockfile Wrapper",
    short_pitch="Generate overlap-safe flock bash cron wrappers with structured logging, timeout guards, and failure hooks.",
    category="workflow_automation",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["cron", "flock", "bash", "automation", "scheduler"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Wrapper",
    companion_ids=["makefile_task_runner_kit", "incident_runbook_automation_md"],
    steps=[{"id": "cron", "title": "Task Command & Schedule", "subtitle": "Prevents overlapping runs using POSIX flock locking.", "controls": [{"name": "job_name", "label": "Job Identifier", "kind": "text_input", "default": "nightly-db-backup", "required": True}, {"name": "schedule", "label": "Cron Expression", "kind": "text_input", "default": "0 2 * * *"}, {"name": "command", "label": "Command to Execute", "kind": "text_input", "default": "/usr/local/bin/run-backup.sh", "required": True}]}],
    fine_tune=[],
)
def run_cron_job_script_generator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cron_job_script_generator", "Self-Hosted Cron & Lockfile Wrapper", "workflow_automation", ctx, params, files)

@register_tool(
    id="slack_block_kit_builder",
    name="Slack Block Kit Notification Builder",
    short_pitch="Generate valid Slack Block Kit JSON payloads for deployments, alerts, and daily digests with visual.",
    category="workflow_automation",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["slack", "block kit", "notifications", "webhook", "json"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build JSON",
    companion_ids=["discord_embed_json_studio", "n8n_workflow_json_builder"],
    steps=[{"id": "slack", "title": "Alert Content & Fields", "subtitle": "Compiles clean header, section fields, context, and action button blocks.", "controls": [{"name": "header", "label": "Header Title", "kind": "text_input", "default": "Production Deployment Verified", "required": True}, {"name": "summary", "label": "Message Body", "kind": "prompt_box", "default": "Release v2.4.1 passed all health checks across 3 regions."}, {"name": "cta_url", "label": "Action Button URL", "kind": "text_input", "default": "https://example.com/deployments/241"}]}],
    fine_tune=[],
)
def run_slack_block_kit_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("slack_block_kit_builder", "Slack Block Kit Notification Builder", "workflow_automation", ctx, params, files)

@register_tool(
    id="discord_embed_json_studio",
    name="Discord Webhook Embed JSON Studio",
    short_pitch="Compose rich Discord webhook embed payloads with hex-to-decimal color conversion, inline fields, and character-limit checks.",
    category="workflow_automation",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["discord", "embed", "webhook", "json", "bot"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Build Embed",
    companion_ids=["slack_block_kit_builder", "webhook_hmac_signature_lab"],
    steps=[{"id": "embed", "title": "Embed Content & Color", "subtitle": "Converts #HEX color automatically into Discord integer color format.", "controls": [{"name": "title", "label": "Embed Title", "kind": "text_input", "default": "Build Pipeline Succeeded", "required": True}, {"name": "description", "label": "Description", "kind": "prompt_box", "default": "All 600 checks completed in 14.2 seconds with zero regressions."}, {"name": "color", "label": "Sidebar Accent", "kind": "color_picker", "default": "#2563EB"}]}],
    fine_tune=[],
)
def run_discord_embed_json_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("discord_embed_json_studio", "Discord Webhook Embed JSON Studio", "workflow_automation", ctx, params, files)

@register_tool(
    id="rss_to_webhook_bridge_kit",
    name="RSS-to-Webhook Poller Script Builder",
    short_pitch="Generate a self-contained Python RSS/Atom poller.",
    category="workflow_automation",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["rss", "atom", "webhook", "poller", "python", "sqlite"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Bridge",
    companion_ids=["n8n_workflow_json_builder", "cron_job_script_generator"],
    steps=[{"id": "rss", "title": "Feed & Target Configuration", "subtitle": "Uses stdlib xml.etree + sqlite3 with deduplication.", "controls": [{"name": "feed_url", "label": "Public RSS/Atom Feed URL", "kind": "text_input", "default": "https://example.com/feed.xml", "required": True}, {"name": "interval_min", "label": "Poll Interval (min)", "kind": "slider", "default": 15, "min_value": 5, "max_value": 120, "step": 5, "unit": "m"}]}],
    fine_tune=[],
)
def run_rss_to_webhook_bridge_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("rss_to_webhook_bridge_kit", "RSS-to-Webhook Poller Script Builder", "workflow_automation", ctx, params, files)

@register_tool(
    id="batch_file_renamer_script",
    name="Safe Dry-Run Batch Renamer Script",
    short_pitch="Preview regex file renames with collision detection and generate safe dry-run Bash & PowerShell scripts.",
    category="workflow_automation",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["rename", "batch", "regex", "bash", "powershell", "files"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Preview Script",
    companion_ids=["makefile_task_runner_kit", "cron_job_script_generator"],
    steps=[{"id": "rename", "title": "Sample Filenames & Pattern", "subtitle": "Simulates every rename before writing a single filesystem change.", "controls": [{"name": "files_text", "label": "Filenames (1 per line)", "kind": "prompt_box", "default": "IMG_001 Draft.png\nIMG_002 Draft.png\nIMG_003 Draft.png", "required": True}, {"name": "find_text", "label": "Find Pattern", "kind": "text_input", "default": " Draft"}, {"name": "replace_text", "label": "Replace With", "kind": "text_input", "default": "-final"}]}],
    fine_tune=[],
)
def run_batch_file_renamer_script(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("batch_file_renamer_script", "Safe Dry-Run Batch Renamer Script", "workflow_automation", ctx, params, files)

@register_tool(
    id="csv_to_api_batch_runner",
    name="CSV-to-REST Bulk Ingestion Script",
    short_pitch="Generate a rate-limited, resumable Node/Python script.",
    category="workflow_automation",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["csv", "api", "etl", "bulk", "ingest", "script"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Runner",
    companion_ids=["retry_backoff_schedule_lab", "json_payload_mapper_studio"],
    steps=[{"id": "csvapi", "title": "Target Endpoint & Concurrency", "subtitle": "Adds checkpointing and automatic 429 Retry-After support.", "controls": [{"name": "endpoint", "label": "API Endpoint URL", "kind": "text_input", "default": "https://api.example.com/v1/contacts", "required": True}, {"name": "csv_headers", "label": "CSV Columns (comma-separated)", "kind": "text_input", "default": "email,full_name,plan"}, {"name": "concurrency", "label": "Concurrency Limit", "kind": "slider", "default": 4, "min_value": 1, "max_value": 20, "step": 1}]}],
    fine_tune=[],
)
def run_csv_to_api_batch_runner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("csv_to_api_batch_runner", "CSV-to-REST Bulk Ingestion Script", "workflow_automation", ctx, params, files)

@register_tool(
    id="makefile_task_runner_kit",
    name="Cross-Platform Makefile Task Runner",
    short_pitch="Scaffold a self-documenting Makefile with .PHONY guards, help menu, lint, test, build, and clean targets.",
    category="workflow_automation",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["makefile", "make", "tasks", "cli", "automation"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Makefile",
    companion_ids=["github_actions_cicd_studio", "precommit_hooks_yaml_builder"],
    steps=[{"id": "make", "title": "Project Stack", "subtitle": "Produces tab-accurate Makefile targets with `make help`.", "controls": [{"name": "stack", "label": "Primary Stack", "kind": "chip_select", "default": "fullstack", "options": [{"value": "fullstack", "label": "Node + Python Full-Stack"}, {"value": "node", "label": "TypeScript / Vite"}, {"value": "python", "label": "Python / FastAPI"}]}, {"name": "app_name", "label": "Project Name", "kind": "text_input", "default": "acme-service"}]}],
    fine_tune=[],
)
def run_makefile_task_runner_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("makefile_task_runner_kit", "Cross-Platform Makefile Task Runner", "workflow_automation", ctx, params, files)

@register_tool(
    id="precommit_hooks_yaml_builder",
    name="Pre-Commit & Lint Hooks Config Kit",
    short_pitch="Build a `.pre-commit-config.yaml` configuration enforcing secret detection, formatting, YAML checks, and trailing whitespace hygiene.",
    category="workflow_automation",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["pre-commit", "git hooks", "lint", "secrets", "yaml"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate YAML",
    companion_ids=["github_actions_cicd_studio", "makefile_task_runner_kit"],
    steps=[{"id": "hooks", "title": "Select Guardrails", "subtitle": "Prevents secret leaks and broken syntax before commits land.", "controls": [{"name": "profile", "label": "Hook Profile", "kind": "chip_select", "default": "standard", "options": [{"value": "standard", "label": "Standard (Hygiene + Secrets)"}, {"value": "python", "label": "Python + Ruff + Secrets"}, {"value": "web", "label": "JS/TS + Prettier + Secrets"}]}]}],
    fine_tune=[],
)
def run_precommit_hooks_yaml_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("precommit_hooks_yaml_builder", "Pre-Commit & Lint Hooks Config Kit", "workflow_automation", ctx, params, files)

@register_tool(
    id="state_machine_svg_architect",
    name="Workflow State Machine SVG Builder",
    short_pitch="Convert simple `StateA -> StateB: trigger` transitions into a crisp vector state diagram SVG.",
    category="workflow_automation",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["state machine", "diagram", "svg", "workflow", "transitions"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Render SVG",
    companion_ids=["n8n_workflow_json_builder", "idempotency_key_pattern_kit"],
    steps=[{"id": "fsm", "title": "Transition Rules", "subtitle": "Define one transition per line using `From -> To : event`.", "controls": [{"name": "transitions_text", "label": "State Transitions", "kind": "prompt_box", "default": "Queued -> Running : worker_claim\nRunning -> Completed : success\nRunning -> Failed : error\nFailed -> Queued : retry", "required": True}]}],
    fine_tune=[],
)
def run_state_machine_svg_architect(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("state_machine_svg_architect", "Workflow State Machine SVG Builder", "workflow_automation", ctx, params, files)

@register_tool(
    id="zapier_to_selfhosted_migrator",
    name="No-Code Trigger-to-Python Migrator",
    short_pitch="Translate multi-step SaaS automation recipes (Trigger -> Filter -> Action) into clean self-hosted Python async code.",
    category="workflow_automation",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["zapier", "make", "migrate", "self-hosted", "python", "automation"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Convert Python",
    companion_ids=["n8n_workflow_json_builder", "python_webhook_worker_kit"],
    steps=[{"id": "migrate", "title": "Describe Trigger & Actions", "subtitle": "Replaces per-task SaaS billing with zero-cost self-hosted execution.", "controls": [{"name": "trigger", "label": "Trigger Source", "kind": "text_input", "default": "Stripe invoice.paid webhook", "required": True}, {"name": "filter_rule", "label": "Filter Condition", "kind": "text_input", "default": "amount_paid >= 5000"}, {"name": "action", "label": "Downstream Action", "kind": "text_input", "default": "Post summary to Slack & append CSV ledger", "required": True}]}],
    fine_tune=[],
)
def run_zapier_to_selfhosted_migrator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("zapier_to_selfhosted_migrator", "No-Code Trigger-to-Python Migrator", "workflow_automation", ctx, params, files)

@register_tool(
    id="rate_limiter_token_bucket_sim",
    name="Token-Bucket Rate Limit Simulator",
    short_pitch="Model burst capacity, refill rate, and drop probability for API gateways and outbound webhook dispatchers.",
    category="workflow_automation",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["rate limit", "token bucket", "throttle", "api", "burst"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Run Simulation",
    companion_ids=["retry_backoff_schedule_lab", "idempotency_key_pattern_kit"],
    steps=[{"id": "bucket", "title": "Bucket Parameters", "subtitle": "Evaluates steady-state and burst traffic over a 10-second window.", "controls": [{"name": "capacity", "label": "Burst Capacity (tokens)", "kind": "slider", "default": 20, "min_value": 5, "max_value": 200, "step": 5}, {"name": "refill_per_sec", "label": "Refill Rate (req/sec)", "kind": "slider", "default": 10, "min_value": 1, "max_value": 100, "step": 1}, {"name": "incoming_rps", "label": "Incoming Traffic (req/sec)", "kind": "slider", "default": 16, "min_value": 1, "max_value": 150, "step": 1}]}],
    fine_tune=[],
)
def run_rate_limiter_token_bucket_sim(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("rate_limiter_token_bucket_sim", "Token-Bucket Rate Limit Simulator", "workflow_automation", ctx, params, files)

@register_tool(
    id="idempotency_key_pattern_kit",
    name="Idempotent Queue & Dedup Spec Kit",
    short_pitch="Generate SQL schema, Redis TTL keys, and middleware pseudocode to prevent duplicate webhook and payment processing.",
    category="workflow_automation",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["idempotency", "dedupe", "queue", "redis", "sql", "payments"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Kit",
    companion_ids=["python_webhook_worker_kit", "retry_backoff_schedule_lab"],
    steps=[{"id": "idemp", "title": "Storage Backend & TTL", "subtitle": "Prevents double-charges and duplicate notifications on retries.", "controls": [{"name": "store", "label": "Dedup Store", "kind": "chip_select", "default": "postgres", "options": [{"value": "postgres", "label": "PostgreSQL Unique Table"}, {"value": "redis", "label": "Redis SET NX EX"}]}, {"name": "ttl_hours", "label": "Key Retention (hours)", "kind": "slider", "default": 24, "min_value": 1, "max_value": 168, "step": 1, "unit": "h"}]}],
    fine_tune=[],
)
def run_idempotency_key_pattern_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("idempotency_key_pattern_kit", "Idempotent Queue & Dedup Spec Kit", "workflow_automation", ctx, params, files)

@register_tool(
    id="email_parser_rule_extractor",
    name="Structured Email Regex Rule Extractor",
    short_pitch="Extract invoice numbers, totals, dates, and tracking codes from raw notification emails into clean JSON.",
    category="workflow_automation",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["email parser", "regex", "extract", "json", "automation"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Extract Fields",
    companion_ids=["json_payload_mapper_studio", "n8n_workflow_json_builder"],
    steps=[{"id": "email", "title": "Sample Notification Email", "subtitle": "Auto-detects order IDs, amounts, dates, and URLs cleanly.", "controls": [{"name": "email_text", "label": "Raw Email Body", "kind": "prompt_box", "default": "Order #INV-2026-4812 confirmed on 2026-02-14.\nCustomer: alex@example.com\nTotal Paid: $1,240.00\nTrack status: https://example.com/orders/4812", "required": True}]}],
    fine_tune=[],
)
def run_email_parser_rule_extractor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("email_parser_rule_extractor", "Structured Email Regex Rule Extractor", "workflow_automation", ctx, params, files)

@register_tool(
    id="incident_runbook_automation_md",
    name="Automated Incident Runbook Builder",
    short_pitch="Compose an actionable on-call runbook with triage checks, rollback commands, escalation paths, and postmortem checklist.",
    category="workflow_automation",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["runbook", "incident", "sre", "oncall", "rollback", "playbook"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Runbook",
    companion_ids=["cron_job_script_generator", "github_actions_cicd_studio"],
    steps=[{"id": "runbook", "title": "Service & Failure Mode", "subtitle": "Generates copy-ready Markdown operational playbooks.", "controls": [{"name": "service_name", "label": "Service Name", "kind": "text_input", "default": "Checkout API Gateway", "required": True}, {"name": "symptom", "label": "Alert Symptom", "kind": "text_input", "default": "5xx error rate > 2% for 5 minutes", "required": True}, {"name": "slo_target", "label": "SLO Target", "kind": "text_input", "default": "99.95% availability"}]}],
    fine_tune=[],
)
def run_incident_runbook_automation_md(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("incident_runbook_automation_md", "Automated Incident Runbook Builder", "workflow_automation", ctx, params, files)
