"""
Category 22: DevOps, Cloud & Server Architecture (tools/devops_cloud.py).
20 registered plugin tools powering DevOps, Cloud & Server Architecture.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="cron_humanizer_next_runs",
    name="Cron Humanizer & Next-10 Runs Engine",
    short_pitch="Translate any 5-field cron expression into plain English and compute its exact next 10 UTC.",
    category="devops_cloud",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["cron", "schedule", "crontab", "next runs", "devops"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Runs",
    companion_ids=["cron_job_script_generator", "systemd_service_unit_studio"],
    steps=[{"id": "main", "title": "5-Field Cron Expression", "subtitle": "Supports wildcards (*), steps (*/15), ranges (1-5), and comma lists.", "controls": [{"name": "expr", "label": "Cron Expression (min hr dom mon dow)", "kind": "text_input", "default": "*/15 9-17 * * 1-5", "required": True}]}],
    fine_tune=[],
)
def run_cron_humanizer_next_runs(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cron_humanizer_next_runs", "Cron Humanizer & Next-10 Runs Engine", "devops_cloud", ctx, params, files)

@register_tool(
    id="cidr_subnet_ip_calculator",
    name="CIDR Subnet & Host Range Calculator",
    short_pitch="Calculate exact IPv4 network address, broadcast address, subnet mask, wildcard mask, and usable host range.",
    category="devops_cloud",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["cidr", "subnet", "ipv4", "netmask", "networking", "cloud"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Subnet",
    companion_ids=["ports_firewall_ufw_builder", "ssrf_url_guard_tester"],
    steps=[{"id": "main", "title": "IPv4 CIDR Block", "subtitle": "Supports /8 through /32 subnet math with binary mask breakdown.", "controls": [{"name": "cidr", "label": "CIDR Notation", "kind": "text_input", "default": "192.168.1.0/24", "required": True}]}],
    fine_tune=[],
)
def run_cidr_subnet_ip_calculator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cidr_subnet_ip_calculator", "CIDR Subnet & Host Range Calculator", "devops_cloud", ctx, params, files)

@register_tool(
    id="env_secret_leak_scanner",
    name=".env Secret Leak & Hygiene Scanner",
    short_pitch="Scan dropped or pasted `.env` files for exposed AWS keys, GitHub tokens, private keys, weak.",
    category="devops_cloud",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["env", "secrets", "scanner", "leaks", "security", "devops"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Scan Leaks",
    companion_ids=["precommit_hooks_yaml_builder", "docker_compose_stack_builder"],
    steps=[{"id": "main", "title": "Drop .env File or Paste Lines", "subtitle": "Runs locally with zero outbound calls and exports a safe `.env.example`.", "controls": [{"name": "file", "label": ".env File (Optional)", "kind": "drop_zone", "accept": ".env,.txt"}, {"name": "env_text", "label": ".env Content", "kind": "prompt_box", "default": "PORT=3000\nDATABASE_URL=postgres://user:pass@localhost:5432/app\nAWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE\nSTRIPE_KEY=sk_live_51demo_fake_secret_token_999"}]}],
    fine_tune=[],
)
def run_env_secret_leak_scanner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("env_secret_leak_scanner", ".env Secret Leak & Hygiene Scanner", "devops_cloud", ctx, params, files)

@register_tool(
    id="nginx_reverse_proxy_builder",
    name="Nginx Reverse Proxy & SSE Config Builder",
    short_pitch="Generate a hardened Nginx reverse proxy server block with WebSocket/SSE unbuffered streaming (`X-Accel-Buffering: no`) and gzip.",
    category="devops_cloud",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["nginx", "reverse proxy", "sse", "websocket", "devops"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Config",
    companion_ids=["caddyfile_auto_tls_builder", "tls_cipher_suite_advisor"],
    steps=[{"id": "main", "title": "Domain & Upstream Port", "subtitle": "Disables proxy buffering cleanly for real-time Server-Sent Events.", "controls": [{"name": "domain", "label": "Public Domain", "kind": "text_input", "default": "tools.example.com", "required": True}, {"name": "upstream_port", "label": "Local App Port", "kind": "slider", "default": 3000, "min_value": 80, "max_value": 65535, "step": 1}]}],
    fine_tune=[],
)
def run_nginx_reverse_proxy_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("nginx_reverse_proxy_builder", "Nginx Reverse Proxy & SSE Config Builder", "devops_cloud", ctx, params, files)

@register_tool(
    id="systemd_service_unit_studio",
    name="Hardened systemd Service Unit Builder",
    short_pitch="Generate a Linux `systemd` service unit file with `Restart=on-failure`, non-root user, and filesystem sandboxing (`ProtectSystem=strict`).",
    category="devops_cloud",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["systemd", "linux", "service", "daemon", "devops"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Unit",
    companion_ids=["nginx_reverse_proxy_builder", "logrotate_config_builder"],
    steps=[{"id": "main", "title": "Service Identity", "subtitle": "Includes `systemctl daemon-reload && enable --now` setup commands.", "controls": [{"name": "service_name", "label": "Service Name", "kind": "text_input", "default": "solviqua", "required": True}, {"name": "exec_start", "label": "ExecStart Command", "kind": "text_input", "default": "/usr/bin/node /opt/solviqua/server.ts", "required": True}, {"name": "run_user", "label": "Linux User", "kind": "text_input", "default": "www-data"}]}],
    fine_tune=[],
)
def run_systemd_service_unit_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("systemd_service_unit_studio", "Hardened systemd Service Unit Builder", "devops_cloud", ctx, params, files)

@register_tool(
    id="dockerfile_multistage_builder",
    name="Hardened Multi-Stage Dockerfile Studio",
    short_pitch="Generate minimal multi-stage Dockerfiles running as a non-root user with explicit `HEALTHCHECK` and layer caching.",
    category="devops_cloud",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["dockerfile", "docker", "container", "multistage", "devops"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Dockerfile",
    companion_ids=["docker_compose_stack_builder", "dockerignore_gitignore_kit"],
    steps=[{"id": "main", "title": "Runtime Stack", "subtitle": "Produces small, secure production container images.", "controls": [{"name": "runtime", "label": "Stack Runtime", "kind": "chip_select", "default": "node", "options": [{"value": "node", "label": "Node.js 22 Alpine"}, {"value": "python", "label": "Python 3.12 Slim"}]}, {"name": "port", "label": "Exposed Port", "kind": "slider", "default": 3000, "min_value": 80, "max_value": 9000, "step": 1}]}],
    fine_tune=[],
)
def run_dockerfile_multistage_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("dockerfile_multistage_builder", "Hardened Multi-Stage Dockerfile Studio", "devops_cloud", ctx, params, files)

@register_tool(
    id="docker_compose_stack_builder",
    name="Production Docker Compose Stack Kit",
    short_pitch="Scaffold a clean `compose.yaml` pairing an app service, Postgres/Redis optional sidecars, healthchecks, and restart policies.",
    category="devops_cloud",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["docker compose", "yaml", "containers", "devops", "stack"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build compose.yaml",
    companion_ids=["dockerfile_multistage_builder", "env_secret_leak_scanner"],
    steps=[{"id": "main", "title": "Stack Services", "subtitle": "Uses explicit resource limits and isolated internal bridge networks.", "controls": [{"name": "app_name", "label": "App Service Name", "kind": "text_input", "default": "solviqua", "required": True}, {"name": "include_db", "label": "Include PostgreSQL?", "kind": "chip_select", "default": "yes", "options": [{"value": "yes", "label": "App + Postgres 16"}, {"value": "no", "label": "App Only (Stateless)"}]}]}],
    fine_tune=[],
)
def run_docker_compose_stack_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("docker_compose_stack_builder", "Production Docker Compose Stack Kit", "devops_cloud", ctx, params, files)

@register_tool(
    id="caddyfile_auto_tls_builder",
    name="Caddyfile Reverse Proxy & Auto-TLS",
    short_pitch="Generate a concise Caddy v2 `Caddyfile` with automatic Let’s Encrypt HTTPS, zstd/gzip compression, and security headers.",
    category="devops_cloud",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["caddy", "https", "reverse proxy", "tls", "devops"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Caddyfile",
    companion_ids=["nginx_reverse_proxy_builder", "tls_cipher_suite_advisor"],
    steps=[{"id": "main", "title": "Site & Upstream", "subtitle": "Zero-maintenance HTTPS reverse proxy configuration.", "controls": [{"name": "domain", "label": "Domain Name", "kind": "text_input", "default": "app.example.com", "required": True}, {"name": "upstream", "label": "Upstream Address", "kind": "text_input", "default": "127.0.0.1:3000"}]}],
    fine_tune=[],
)
def run_caddyfile_auto_tls_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("caddyfile_auto_tls_builder", "Caddyfile Reverse Proxy & Auto-TLS", "devops_cloud", ctx, params, files)

@register_tool(
    id="k8s_deployment_hpa_builder",
    name="Kubernetes Deployment & HPA YAML",
    short_pitch="Generate a hardened Kubernetes Deployment + HorizontalPodAutoscaler with non-root `securityContext`, probes, and CPU targets.",
    category="devops_cloud",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["kubernetes", "k8s", "hpa", "deployment", "yaml", "cloud"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate YAML",
    companion_ids=["container_memory_limit_sizer", "healthcheck_probe_spec_kit"],
    steps=[{"id": "main", "title": "Workload Specs", "subtitle": "Includes readiness/liveness probes and resource requests/limits.", "controls": [{"name": "app", "label": "Deployment Name", "kind": "text_input", "default": "api-gateway", "required": True}, {"name": "image", "label": "Container Image", "kind": "text_input", "default": "ghcr.io/acme/api:1.4.0"}, {"name": "min_replicas", "label": "Min Replicas", "kind": "slider", "default": 2, "min_value": 1, "max_value": 20, "step": 1}]}],
    fine_tune=[],
)
def run_k8s_deployment_hpa_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("k8s_deployment_hpa_builder", "Kubernetes Deployment & HPA YAML", "devops_cloud", ctx, params, files)

@register_tool(
    id="linux_chmod_umask_calculator",
    name="Linux chmod / Octal Permission Lab",
    short_pitch="Convert between numeric octal modes (`755`, `640`, `600`) and symbolic `rwxr-xr-x` flags with security audit guidance.",
    category="devops_cloud",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["chmod", "umask", "linux", "permissions", "octal"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Decode Mode",
    companion_ids=["systemd_service_unit_studio", "ssh_ed25519_hardening_kit"],
    steps=[{"id": "main", "title": "Octal Permission Code", "subtitle": "Flags dangerous world-writable (`777`/`666`) permissions immediately.", "controls": [{"name": "octal", "label": "3-Digit Octal Mode", "kind": "text_input", "default": "640", "required": True}]}],
    fine_tune=[],
)
def run_linux_chmod_umask_calculator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("linux_chmod_umask_calculator", "Linux chmod / Octal Permission Lab", "devops_cloud", ctx, params, files)

@register_tool(
    id="cloud_egress_storage_estimator",
    name="Cloud Bandwidth & Storage Cost Calc",
    short_pitch="Estimate monthly cloud object storage and outbound CDN/egress costs across S3-compatible and zero-egress R2 tiers.",
    category="devops_cloud",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["cloud cost", "egress", "s3", "r2", "bandwidth", "storage"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Estimate Spend",
    companion_ids=["backup_retention_gfs_planner", "container_memory_limit_sizer"],
    steps=[{"id": "main", "title": "Monthly Storage & Transfer", "subtitle": "Compares standard $0.09/GB egress against zero-egress edge storage.", "controls": [{"name": "storage_gb", "label": "Stored Data (GB)", "kind": "slider", "default": 500, "min_value": 10, "max_value": 20000, "step": 50, "unit": "GB"}, {"name": "egress_gb", "label": "Monthly Egress (GB)", "kind": "slider", "default": 2000, "min_value": 10, "max_value": 50000, "step": 100, "unit": "GB"}]}],
    fine_tune=[],
)
def run_cloud_egress_storage_estimator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cloud_egress_storage_estimator", "Cloud Bandwidth & Storage Cost Calc", "devops_cloud", ctx, params, files)

@register_tool(
    id="backup_retention_gfs_planner",
    name="3-2-1 & GFS Backup Retention Calc",
    short_pitch="Calculate Grandfather-Father-Son (Daily/Weekly/Monthly) backup snapshot counts and total archive storage capacity.",
    category="devops_cloud",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["backup", "gfs", "3-2-1", "retention", "storage", "devops"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Footprint",
    companion_ids=["cloud_egress_storage_estimator", "cron_job_script_generator"],
    steps=[{"id": "main", "title": "Snapshot Size & Policy", "subtitle": "Models full + incremental delta footprint accurately.", "controls": [{"name": "full_gb", "label": "Full Snapshot Size (GB)", "kind": "slider", "default": 25, "min_value": 1, "max_value": 1000, "step": 5, "unit": "GB"}, {"name": "daily_keep", "label": "Daily Snapshots", "kind": "slider", "default": 7, "min_value": 1, "max_value": 30, "step": 1}, {"name": "weekly_keep", "label": "Weekly Snapshots", "kind": "slider", "default": 4, "min_value": 1, "max_value": 12, "step": 1}, {"name": "monthly_keep", "label": "Monthly Snapshots", "kind": "slider", "default": 6, "min_value": 1, "max_value": 24, "step": 1}]}],
    fine_tune=[],
)
def run_backup_retention_gfs_planner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("backup_retention_gfs_planner", "3-2-1 & GFS Backup Retention Calc", "devops_cloud", ctx, params, files)

@register_tool(
    id="dockerignore_gitignore_kit",
    name=".dockerignore & .gitignore Builder",
    short_pitch="Generate clean `.dockerignore` and `.gitignore` exclusion files preventing `.env`, `node_modules`, and `.git` leaks into images.",
    category="devops_cloud",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["dockerignore", "gitignore", "docker", "git", "hygiene"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Files",
    companion_ids=["dockerfile_multistage_builder", "env_secret_leak_scanner"],
    steps=[{"id": "main", "title": "Project Ecosystem", "subtitle": "Shrinks Docker build context size dramatically.", "controls": [{"name": "stack", "label": "Stack Profile", "kind": "chip_select", "default": "fullstack", "options": [{"value": "fullstack", "label": "Node + Python Full-Stack"}, {"value": "node", "label": "Node.js / TypeScript"}, {"value": "python", "label": "Python"}]}]}],
    fine_tune=[],
)
def run_dockerignore_gitignore_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("dockerignore_gitignore_kit", ".dockerignore & .gitignore Builder", "devops_cloud", ctx, params, files)

@register_tool(
    id="uptime_sli_error_budget_lab",
    name="SRE Error Budget & Burn-Rate Lab",
    short_pitch="Compute monthly request error budgets and multi-window SRE alert burn-rate thresholds.",
    category="devops_cloud",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["sre", "slo", "sli", "error budget", "burn rate", "devops"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Budget",
    companion_ids=["sla_uptime_credit_calculator", "incident_runbook_automation_md"],
    steps=[{"id": "main", "title": "Traffic & SLO Target", "subtitle": "Calculates exact failed requests tolerated before freezing launches.", "controls": [{"name": "monthly_reqs", "label": "Monthly Requests (Millions)", "kind": "slider", "default": 10, "min_value": 1, "max_value": 500, "step": 1, "unit": "M"}, {"name": "slo_pct", "label": "Availability SLO (%)", "kind": "chip_select", "default": "99.9", "options": [{"value": "99.5", "label": "99.5%"}, {"value": "99.9", "label": "99.9%"}, {"value": "99.95", "label": "99.95%"}, {"value": "99.99", "label": "99.99%"}]}]}],
    fine_tune=[],
)
def run_uptime_sli_error_budget_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("uptime_sli_error_budget_lab", "SRE Error Budget & Burn-Rate Lab", "devops_cloud", ctx, params, files)

@register_tool(
    id="ports_firewall_ufw_builder",
    name="UFW / Firewall Rule Hardening Kit",
    short_pitch="Generate default-deny Ubuntu/Debian `ufw` commands permitting only SSH, HTTP, and HTTPS without locking yourself out.",
    category="devops_cloud",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["ufw", "firewall", "iptables", "linux", "security"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Script",
    companion_ids=["ssh_ed25519_hardening_kit", "cidr_subnet_ip_calculator"],
    steps=[{"id": "main", "title": "Allowed Inbound Services", "subtitle": "Orders SSH allow rule BEFORE `ufw enable` to prevent lockouts.", "controls": [{"name": "ssh_port", "label": "SSH Port", "kind": "slider", "default": 22, "min_value": 22, "max_value": 65000, "step": 1}, {"name": "allow_web", "label": "Expose Web (80/443)?", "kind": "chip_select", "default": "yes", "options": [{"value": "yes", "label": "Yes (80 + 443)"}, {"value": "no", "label": "Private Internal Only"}]}]}],
    fine_tune=[],
)
def run_ports_firewall_ufw_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("ports_firewall_ufw_builder", "UFW / Firewall Rule Hardening Kit", "devops_cloud", ctx, params, files)

@register_tool(
    id="logrotate_config_builder",
    name="Linux logrotate Compression Config",
    short_pitch="Generate `/etc/logrotate.d/<app>` rules with daily rotation, gzip compression, size caps, and `copytruncate`.",
    category="devops_cloud",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["logrotate", "logs", "linux", "disk", "devops"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Config",
    companion_ids=["systemd_service_unit_studio", "backup_retention_gfs_planner"],
    steps=[{"id": "main", "title": "Log Path & Retention", "subtitle": "Prevents production disks from filling up silently.", "controls": [{"name": "log_path", "label": "Log Glob Path", "kind": "text_input", "default": "/var/log/solviqua/*.log", "required": True}, {"name": "keep_days", "label": "Retention Days", "kind": "slider", "default": 14, "min_value": 3, "max_value": 90, "step": 1, "unit": "d"}]}],
    fine_tune=[],
)
def run_logrotate_config_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("logrotate_config_builder", "Linux logrotate Compression Config", "devops_cloud", ctx, params, files)

@register_tool(
    id="healthcheck_probe_spec_kit",
    name="Liveness & Readiness Probe Spec",
    short_pitch="Generate standardized `/healthz` and `/readyz` endpoint contracts for Docker, Kubernetes, and load balancers.",
    category="devops_cloud",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["healthcheck", "liveness", "readiness", "kubernetes", "docker"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Contract",
    companion_ids=["k8s_deployment_hpa_builder", "dockerfile_multistage_builder"],
    steps=[{"id": "main", "title": "Service & Timeout Budget", "subtitle": "Separates lightweight process liveness from downstream dependency readiness.", "controls": [{"name": "port", "label": "App Port", "kind": "slider", "default": 3000, "min_value": 80, "max_value": 9000, "step": 1}, {"name": "interval_sec", "label": "Check Interval (sec)", "kind": "slider", "default": 15, "min_value": 5, "max_value": 60, "step": 5, "unit": "s"}]}],
    fine_tune=[],
)
def run_healthcheck_probe_spec_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("healthcheck_probe_spec_kit", "Liveness & Readiness Probe Spec", "devops_cloud", ctx, params, files)

@register_tool(
    id="semver_changelog_tag_calc",
    name="SemVer Bump & Release Tag Helper",
    short_pitch="Compute next Major/Minor/Patch semantic version numbers and generate clean Git annotated tag commands.",
    category="devops_cloud",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["semver", "version", "release", "git tag", "changelog"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Version",
    companion_ids=["github_actions_cicd_studio", "makefile_task_runner_kit"],
    steps=[{"id": "main", "title": "Current Version & Change Type", "subtitle": "Follows SemVer 2.0.0 strictly.", "controls": [{"name": "current", "label": "Current Version", "kind": "text_input", "default": "1.4.2", "required": True}, {"name": "bump", "label": "Release Bump", "kind": "chip_select", "default": "minor", "options": [{"value": "patch", "label": "Patch (Bug Fix)"}, {"value": "minor", "label": "Minor (New Feature)"}, {"value": "major", "label": "Major (Breaking)"}]}]}],
    fine_tune=[],
)
def run_semver_changelog_tag_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("semver_changelog_tag_calc", "SemVer Bump & Release Tag Helper", "devops_cloud", ctx, params, files)

@register_tool(
    id="dns_ttl_cutover_planner",
    name="Zero-Downtime DNS Migration Planner",
    short_pitch="Build a timed T-48h to T+24h DNS TTL lowering and A/CNAME cutover checklist with `dig`.",
    category="devops_cloud",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["dns", "ttl", "migration", "cutover", "dig", "devops"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Runbook",
    companion_ids=["email_spf_dmarc_builder", "nginx_reverse_proxy_builder"],
    steps=[{"id": "main", "title": "Domain & Target IP", "subtitle": "Eliminates stale cache downtime during server migrations.", "controls": [{"name": "domain", "label": "Domain to Migrate", "kind": "text_input", "default": "app.example.com", "required": True}, {"name": "new_ip", "label": "New Origin IP", "kind": "text_input", "default": "203.0.113.42"}]}],
    fine_tune=[],
)
def run_dns_ttl_cutover_planner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("dns_ttl_cutover_planner", "Zero-Downtime DNS Migration Planner", "devops_cloud", ctx, params, files)

@register_tool(
    id="container_memory_limit_sizer",
    name="Container CPU/RAM Request-Limit Sizer",
    short_pitch="Calculate safe Kubernetes/Docker memory limits with 30% OOMKill headroom from observed RSS peak memory.",
    category="devops_cloud",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["memory", "oomkill", "kubernetes", "docker", "resources"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Size Limits",
    companion_ids=["k8s_deployment_hpa_builder", "cloud_egress_storage_estimator"],
    steps=[{"id": "main", "title": "Observed Workload Peak", "subtitle": "Prevents CPU throttling and silent OOMKills.", "controls": [{"name": "peak_mb", "label": "Observed Peak RAM (MB)", "kind": "slider", "default": 380, "min_value": 64, "max_value": 8192, "step": 32, "unit": "MB"}, {"name": "replicas", "label": "Target Replicas", "kind": "slider", "default": 3, "min_value": 1, "max_value": 30, "step": 1}]}],
    fine_tune=[],
)
def run_container_memory_limit_sizer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("container_memory_limit_sizer", "Container CPU/RAM Request-Limit Sizer", "devops_cloud", ctx, params, files)
