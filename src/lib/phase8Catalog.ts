import type { InteractiveStep, StepControl, ToolSpec, UIMode } from './catalog';

function t(
  id: string,
  name: string,
  shortPitch: string,
  category: string,
  uiMode: UIMode,
  ctaLabel: string,
  keywords: string[],
  companionIds: string[],
  title: string,
  subtitle: string,
  controls: StepControl[]
): ToolSpec {
  const steps: InteractiveStep[] = [{ id: 'main', title, subtitle, controls }];
  return { id, name, shortPitch, category, uiMode, ctaLabel, keywords, companionIds, sampleValues: [], steps, fineTune: [] };
}

export const PHASE8_TOOLS: ToolSpec[] = [
  // =========================================================================
  // CATEGORY 22: DEVOPS, CLOUD & SERVER ARCHITECTURE (20 TOOLS)
  // =========================================================================
  t('cron_humanizer_next_runs', 'Cron Humanizer & Next-10 Runs Engine', 'Translate any 5-field cron expression into plain English and compute its exact next 10 UTC execution timestamps.', 'devops_cloud', 'live_workbench', 'Compute Next 10 Runs', ['cron', 'schedule', 'crontab', 'next runs', 'devops'], ['cron_job_script_generator', 'systemd_service_unit_studio'], '5-Field Cron Expression', 'Supports wildcards (*), steps (*/15), ranges (1-5), and comma lists.', [
    { name: 'expr', label: 'Cron Expression (min hr dom mon dow)', kind: 'text_input', defaultValue: '*/15 9-17 * * 1-5', required: true },
  ]),
  t('cidr_subnet_ip_calculator', 'CIDR Subnet & Host Range Calculator', 'Calculate exact IPv4 network address, broadcast address, subnet mask, wildcard mask, and usable host range from any CIDR block.', 'devops_cloud', 'live_workbench', 'Calculate Subnet', ['cidr', 'subnet', 'ipv4', 'netmask', 'networking', 'cloud'], ['ports_firewall_ufw_builder', 'ssrf_url_guard_tester'], 'IPv4 CIDR Block', 'Supports /8 through /32 subnet math with binary mask breakdown.', [
    { name: 'cidr', label: 'CIDR Notation', kind: 'text_input', defaultValue: '192.168.1.0/24', required: true },
  ]),
  t('env_secret_leak_scanner', '.env Secret Leak & Hygiene Scanner', 'Scan dropped or pasted `.env` files for exposed AWS keys, GitHub tokens, private keys, weak defaults, and duplicate keys.', 'devops_cloud', 'drop_canvas', 'Scan .env for Leaks', ['env', 'secrets', 'scanner', 'leaks', 'security', 'devops'], ['precommit_hooks_yaml_builder', 'docker_compose_stack_builder'], 'Drop .env File or Paste Lines', 'Runs locally with zero outbound calls and exports a safe `.env.example`.', [
    { name: 'file', label: '.env File (Optional)', kind: 'drop_zone', accept: '.env,.txt' },
    { name: 'env_text', label: '.env Content', kind: 'prompt_box', defaultValue: 'PORT=3000\nDATABASE_URL=postgres://user:pass@localhost:5432/app\nAWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE\nSTRIPE_KEY=sk_live_51demo_fake_secret_token_999' },
  ]),
  t('nginx_reverse_proxy_builder', 'Nginx Reverse Proxy & SSE Config Builder', 'Generate a hardened Nginx reverse proxy server block with WebSocket/SSE unbuffered streaming (`X-Accel-Buffering: no`) and gzip.', 'devops_cloud', 'guided_wizard', 'Generate Nginx Config', ['nginx', 'reverse proxy', 'sse', 'websocket', 'devops'], ['caddyfile_auto_tls_builder', 'tls_cipher_suite_advisor'], 'Domain & Upstream Port', 'Disables proxy buffering cleanly for real-time Server-Sent Events.', [
    { name: 'domain', label: 'Public Domain', kind: 'text_input', defaultValue: 'tools.example.com', required: true },
    { name: 'upstream_port', label: 'Local App Port', kind: 'slider', defaultValue: 3000, min: 80, max: 65535, step: 1 },
  ]),
  t('systemd_service_unit_studio', 'Hardened systemd Service Unit Builder', 'Generate a Linux `systemd` service unit file with `Restart=on-failure`, non-root user, and filesystem sandboxing (`ProtectSystem=strict`).', 'devops_cloud', 'guided_wizard', 'Generate systemd Unit', ['systemd', 'linux', 'service', 'daemon', 'devops'], ['nginx_reverse_proxy_builder', 'logrotate_config_builder'], 'Service Identity', 'Includes `systemctl daemon-reload && enable --now` setup commands.', [
    { name: 'service_name', label: 'Service Name', kind: 'text_input', defaultValue: 'solviqua', required: true },
    { name: 'exec_start', label: 'ExecStart Command', kind: 'text_input', defaultValue: '/usr/bin/node /opt/solviqua/server.ts', required: true },
    { name: 'run_user', label: 'Linux User', kind: 'text_input', defaultValue: 'www-data' },
  ]),
  t('dockerfile_multistage_builder', 'Hardened Multi-Stage Dockerfile Studio', 'Generate minimal multi-stage Dockerfiles running as a non-root user with explicit `HEALTHCHECK` and layer caching.', 'devops_cloud', 'guided_wizard', 'Generate Dockerfile', ['dockerfile', 'docker', 'container', 'multistage', 'devops'], ['docker_compose_stack_builder', 'dockerignore_gitignore_kit'], 'Runtime Stack', 'Produces small, secure production container images.', [
    { name: 'runtime', label: 'Stack Runtime', kind: 'chip_select', defaultValue: 'node', options: [{ value: 'node', label: 'Node.js 22 Alpine' }, { value: 'python', label: 'Python 3.12 Slim' }] },
    { name: 'port', label: 'Exposed Port', kind: 'slider', defaultValue: 3000, min: 80, max: 9000, step: 1 },
  ]),
  t('docker_compose_stack_builder', 'Production Docker Compose Stack Kit', 'Scaffold a clean `compose.yaml` pairing an app service, Postgres/Redis optional sidecars, healthchecks, and restart policies.', 'devops_cloud', 'guided_wizard', 'Build compose.yaml', ['docker compose', 'yaml', 'containers', 'devops', 'stack'], ['dockerfile_multistage_builder', 'env_secret_leak_scanner'], 'Stack Services', 'Uses explicit resource limits and isolated internal bridge networks.', [
    { name: 'app_name', label: 'App Service Name', kind: 'text_input', defaultValue: 'solviqua', required: true },
    { name: 'include_db', label: 'Include PostgreSQL?', kind: 'chip_select', defaultValue: 'yes', options: [{ value: 'yes', label: 'App + Postgres 16' }, { value: 'no', label: 'App Only (Stateless)' }] },
  ]),
  t('caddyfile_auto_tls_builder', 'Caddyfile Reverse Proxy & Auto-TLS', 'Generate a concise Caddy v2 `Caddyfile` with automatic Let’s Encrypt HTTPS, zstd/gzip compression, and security headers.', 'devops_cloud', 'guided_wizard', 'Generate Caddyfile', ['caddy', 'https', 'reverse proxy', 'tls', 'devops'], ['nginx_reverse_proxy_builder', 'tls_cipher_suite_advisor'], 'Site & Upstream', 'Zero-maintenance HTTPS reverse proxy configuration.', [
    { name: 'domain', label: 'Domain Name', kind: 'text_input', defaultValue: 'app.example.com', required: true },
    { name: 'upstream', label: 'Upstream Address', kind: 'text_input', defaultValue: '127.0.0.1:3000' },
  ]),
  t('k8s_deployment_hpa_builder', 'Kubernetes Deployment & HPA YAML', 'Generate a hardened Kubernetes Deployment + HorizontalPodAutoscaler with non-root `securityContext`, probes, and CPU targets.', 'devops_cloud', 'guided_wizard', 'Generate K8s YAML', ['kubernetes', 'k8s', 'hpa', 'deployment', 'yaml', 'cloud'], ['container_memory_limit_sizer', 'healthcheck_probe_spec_kit'], 'Workload Specs', 'Includes readiness/liveness probes and resource requests/limits.', [
    { name: 'app', label: 'Deployment Name', kind: 'text_input', defaultValue: 'api-gateway', required: true },
    { name: 'image', label: 'Container Image', kind: 'text_input', defaultValue: 'ghcr.io/acme/api:1.4.0' },
    { name: 'min_replicas', label: 'Min Replicas', kind: 'slider', defaultValue: 2, min: 1, max: 20, step: 1 },
  ]),
  t('linux_chmod_umask_calculator', 'Linux chmod / Octal Permission Lab', 'Convert between numeric octal modes (`755`, `640`, `600`) and symbolic `rwxr-xr-x` flags with security audit guidance.', 'devops_cloud', 'live_workbench', 'Decode chmod Mode', ['chmod', 'umask', 'linux', 'permissions', 'octal'], ['systemd_service_unit_studio', 'ssh_ed25519_hardening_kit'], 'Octal Permission Code', 'Flags dangerous world-writable (`777`/`666`) permissions immediately.', [
    { name: 'octal', label: '3-Digit Octal Mode', kind: 'text_input', defaultValue: '640', required: true },
  ]),
  t('cloud_egress_storage_estimator', 'Cloud Bandwidth & Storage Cost Calc', 'Estimate monthly cloud object storage and outbound CDN/egress costs across S3-compatible and zero-egress R2 tiers.', 'devops_cloud', 'live_workbench', 'Estimate Cloud Spend', ['cloud cost', 'egress', 's3', 'r2', 'bandwidth', 'storage'], ['backup_retention_gfs_planner', 'container_memory_limit_sizer'], 'Monthly Storage & Transfer', 'Compares standard $0.09/GB egress against zero-egress edge storage.', [
    { name: 'storage_gb', label: 'Stored Data (GB)', kind: 'slider', defaultValue: 500, min: 10, max: 20000, step: 50, unit: 'GB' },
    { name: 'egress_gb', label: 'Monthly Egress (GB)', kind: 'slider', defaultValue: 2000, min: 10, max: 50000, step: 100, unit: 'GB' },
  ]),
  t('backup_retention_gfs_planner', '3-2-1 & GFS Backup Retention Calc', 'Calculate Grandfather-Father-Son (Daily/Weekly/Monthly) backup snapshot counts and total archive storage capacity.', 'devops_cloud', 'live_workbench', 'Calculate Backup Footprint', ['backup', 'gfs', '3-2-1', 'retention', 'storage', 'devops'], ['cloud_egress_storage_estimator', 'cron_job_script_generator'], 'Snapshot Size & Policy', 'Models full + incremental delta footprint accurately.', [
    { name: 'full_gb', label: 'Full Snapshot Size (GB)', kind: 'slider', defaultValue: 25, min: 1, max: 1000, step: 5, unit: 'GB' },
    { name: 'daily_keep', label: 'Daily Snapshots', kind: 'slider', defaultValue: 7, min: 1, max: 30, step: 1 },
    { name: 'weekly_keep', label: 'Weekly Snapshots', kind: 'slider', defaultValue: 4, min: 1, max: 12, step: 1 },
    { name: 'monthly_keep', label: 'Monthly Snapshots', kind: 'slider', defaultValue: 6, min: 1, max: 24, step: 1 },
  ]),
  t('dockerignore_gitignore_kit', '.dockerignore & .gitignore Builder', 'Generate clean `.dockerignore` and `.gitignore` exclusion files preventing `.env`, `node_modules`, and `.git` leaks into images.', 'devops_cloud', 'guided_wizard', 'Build Ignore Files', ['dockerignore', 'gitignore', 'docker', 'git', 'hygiene'], ['dockerfile_multistage_builder', 'env_secret_leak_scanner'], 'Project Ecosystem', 'Shrinks Docker build context size dramatically.', [
    { name: 'stack', label: 'Stack Profile', kind: 'chip_select', defaultValue: 'fullstack', options: [{ value: 'fullstack', label: 'Node + Python Full-Stack' }, { value: 'node', label: 'Node.js / TypeScript' }, { value: 'python', label: 'Python' }] },
  ]),
  t('uptime_sli_error_budget_lab', 'SRE Error Budget & Burn-Rate Lab', 'Compute monthly request error budgets and multi-window SRE alert burn-rate thresholds (2% in 1h, 5% in 6h).', 'devops_cloud', 'live_workbench', 'Compute Error Budget', ['sre', 'slo', 'sli', 'error budget', 'burn rate', 'devops'], ['sla_uptime_credit_calculator', 'incident_runbook_automation_md'], 'Traffic & SLO Target', 'Calculates exact failed requests tolerated before freezing launches.', [
    { name: 'monthly_reqs', label: 'Monthly Requests (Millions)', kind: 'slider', defaultValue: 10, min: 1, max: 500, step: 1, unit: 'M' },
    { name: 'slo_pct', label: 'Availability SLO (%)', kind: 'chip_select', defaultValue: '99.9', options: [{ value: '99.5', label: '99.5%' }, { value: '99.9', label: '99.9%' }, { value: '99.95', label: '99.95%' }, { value: '99.99', label: '99.99%' }] },
  ]),
  t('ports_firewall_ufw_builder', 'UFW / Firewall Rule Hardening Kit', 'Generate default-deny Ubuntu/Debian `ufw` commands permitting only SSH, HTTP, and HTTPS without locking yourself out.', 'devops_cloud', 'guided_wizard', 'Generate UFW Script', ['ufw', 'firewall', 'iptables', 'linux', 'security'], ['ssh_ed25519_hardening_kit', 'cidr_subnet_ip_calculator'], 'Allowed Inbound Services', 'Orders SSH allow rule BEFORE `ufw enable` to prevent lockouts.', [
    { name: 'ssh_port', label: 'SSH Port', kind: 'slider', defaultValue: 22, min: 22, max: 65000, step: 1 },
    { name: 'allow_web', label: 'Expose Web (80/443)?', kind: 'chip_select', defaultValue: 'yes', options: [{ value: 'yes', label: 'Yes (80 + 443)' }, { value: 'no', label: 'Private Internal Only' }] },
  ]),
  t('logrotate_config_builder', 'Linux logrotate Compression Config', 'Generate `/etc/logrotate.d/<app>` rules with daily rotation, gzip compression, size caps, and `copytruncate`.', 'devops_cloud', 'guided_wizard', 'Generate logrotate Config', ['logrotate', 'logs', 'linux', 'disk', 'devops'], ['systemd_service_unit_studio', 'backup_retention_gfs_planner'], 'Log Path & Retention', 'Prevents production disks from filling up silently.', [
    { name: 'log_path', label: 'Log Glob Path', kind: 'text_input', defaultValue: '/var/log/solviqua/*.log', required: true },
    { name: 'keep_days', label: 'Retention Days', kind: 'slider', defaultValue: 14, min: 3, max: 90, step: 1, unit: 'd' },
  ]),
  t('healthcheck_probe_spec_kit', 'Liveness & Readiness Probe Spec', 'Generate standardized `/healthz` and `/readyz` endpoint contracts for Docker, Kubernetes, and load balancers.', 'devops_cloud', 'guided_wizard', 'Build Probe Contract', ['healthcheck', 'liveness', 'readiness', 'kubernetes', 'docker'], ['k8s_deployment_hpa_builder', 'dockerfile_multistage_builder'], 'Service & Timeout Budget', 'Separates lightweight process liveness from downstream dependency readiness.', [
    { name: 'port', label: 'App Port', kind: 'slider', defaultValue: 3000, min: 80, max: 9000, step: 1 },
    { name: 'interval_sec', label: 'Check Interval (sec)', kind: 'slider', defaultValue: 15, min: 5, max: 60, step: 5, unit: 's' },
  ]),
  t('semver_changelog_tag_calc', 'SemVer Bump & Release Tag Helper', 'Compute next Major/Minor/Patch semantic version numbers and generate clean Git annotated tag commands.', 'devops_cloud', 'live_workbench', 'Compute Next Version', ['semver', 'version', 'release', 'git tag', 'changelog'], ['github_actions_cicd_studio', 'makefile_task_runner_kit'], 'Current Version & Change Type', 'Follows SemVer 2.0.0 strictly.', [
    { name: 'current', label: 'Current Version', kind: 'text_input', defaultValue: '1.4.2', required: true },
    { name: 'bump', label: 'Release Bump', kind: 'chip_select', defaultValue: 'minor', options: [{ value: 'patch', label: 'Patch (Bug Fix)' }, { value: 'minor', label: 'Minor (New Feature)' }, { value: 'major', label: 'Major (Breaking)' }] },
  ]),
  t('dns_ttl_cutover_planner', 'Zero-Downtime DNS Migration Planner', 'Build a timed T-48h to T+24h DNS TTL lowering and A/CNAME cutover checklist with `dig` verification commands.', 'devops_cloud', 'guided_wizard', 'Build Cutover Runbook', ['dns', 'ttl', 'migration', 'cutover', 'dig', 'devops'], ['email_spf_dmarc_builder', 'nginx_reverse_proxy_builder'], 'Domain & Target IP', 'Eliminates stale cache downtime during server migrations.', [
    { name: 'domain', label: 'Domain to Migrate', kind: 'text_input', defaultValue: 'app.example.com', required: true },
    { name: 'new_ip', label: 'New Origin IP', kind: 'text_input', defaultValue: '203.0.113.42' },
  ]),
  t('container_memory_limit_sizer', 'Container CPU/RAM Request-Limit Sizer', 'Calculate safe Kubernetes/Docker memory limits with 30% OOMKill headroom from observed RSS peak memory.', 'devops_cloud', 'live_workbench', 'Size Container Limits', ['memory', 'oomkill', 'kubernetes', 'docker', 'resources'], ['k8s_deployment_hpa_builder', 'cloud_egress_storage_estimator'], 'Observed Workload Peak', 'Prevents CPU throttling and silent OOMKills.', [
    { name: 'peak_mb', label: 'Observed Peak RAM (MB)', kind: 'slider', defaultValue: 380, min: 64, max: 8192, step: 32, unit: 'MB' },
    { name: 'replicas', label: 'Target Replicas', kind: 'slider', defaultValue: 3, min: 1, max: 30, step: 1 },
  ]),

  // =========================================================================
  // CATEGORY 23: DATA SCIENCE, CSV & ANALYTICS (20 TOOLS)
  // =========================================================================
  t('dataset_quality_profiler', 'CSV Dataset Quality & Anomaly Profiler', 'Drop or paste CSV data to profile column types, missing/null rates, unique cardinalities, and duplicate rows.', 'data_analytics', 'drop_canvas', 'Profile Dataset Quality', ['csv', 'profiler', 'data quality', 'nulls', 'analytics'], ['csv_deduplicator_cleaner', 'csv_pivot_aggregator_engine'], 'Drop CSV File or Paste Rows', 'Computes completeness score and per-column summary table.', [
    { name: 'file', label: 'CSV File (Optional)', kind: 'drop_zone', accept: '.csv,.txt' },
    { name: 'csv_text', label: 'CSV Data', kind: 'prompt_box', defaultValue: 'id,plan,mrr,country\n1,pro,49,US\n2,starter,0,UK\n3,pro,49,US\n4,team,,DE\n3,pro,49,US' },
  ]),
  t('csv_json_sql_multi_converter', 'CSV / JSON / Markdown / SQL Converter', 'Convert dropped or pasted CSV tables simultaneously into JSON arrays, Markdown tables, and SQL INSERTs.', 'data_analytics', 'drop_canvas', 'Convert CSV Formats', ['csv', 'json', 'markdown', 'sql', 'convert'], ['dataset_quality_profiler', 'json_array_to_csv_flattener'], 'Drop CSV or Paste Table', 'Preserves column headers and escapes quotes safely.', [
    { name: 'file', label: 'CSV File (Optional)', kind: 'drop_zone', accept: '.csv' },
    { name: 'csv_text', label: 'CSV Input', kind: 'prompt_box', defaultValue: 'region,orders,revenue\nNorth,142,18400\nWest,198,26100\nEurope,124,15900' },
  ]),
  t('summary_stats_percentiles_lab', 'Mean, Median, StdDev & P95 Stats Lab', 'Compute exact count, min, max, mean, median, sample/population standard deviation, and P90/P95/P99 percentiles.', 'data_analytics', 'live_workbench', 'Compute Summary Stats', ['statistics', 'mean', 'median', 'stddev', 'p95', 'percentiles'], ['outlier_iqr_zscore_detector', 'histogram_bin_chart_svg'], 'Numeric Series', 'Paste comma- or newline-separated numbers.', [
    { name: 'numbers', label: 'Numeric Values', kind: 'prompt_box', defaultValue: '12, 15, 14, 18, 22, 19, 16, 48, 21, 17, 15, 25, 19, 14, 31', required: true },
  ]),
  t('csv_pivot_aggregator_engine', 'Interactive CSV Group-By Pivot Engine', 'Group CSV rows by any categorical column and compute count, sum, average, min, and max of a numeric metric column.', 'data_analytics', 'drop_canvas', 'Run Pivot Aggregation', ['pivot', 'group by', 'csv', 'aggregate', 'sum', 'analytics'], ['dataset_quality_profiler', 'pareto_80_20_ranker'], 'Drop CSV & Choose Columns', 'Produces clean aggregated Markdown and CSV summary tables.', [
    { name: 'file', label: 'CSV File (Optional)', kind: 'drop_zone', accept: '.csv' },
    { name: 'csv_text', label: 'CSV Dataset', kind: 'prompt_box', defaultValue: 'channel,revenue\nOrganic,4200\nPaid,3100\nOrganic,5100\nReferral,2400\nPaid,2800' },
    { name: 'group_col', label: 'Group-By Column', kind: 'text_input', defaultValue: 'channel' },
    { name: 'metric_col', label: 'Numeric Metric Column', kind: 'text_input', defaultValue: 'revenue' },
  ]),
  t('side_by_side_html_text_diff', 'Side-by-Side HTML Diff Viewer', 'Compare two text blocks or configs and render a clean color-coded side-by-side HTML diff report.', 'data_analytics', 'live_workbench', 'Render HTML Diff', ['diff', 'compare', 'html', 'side by side', 'text'], ['contract_clause_diff_auditor', 'api_contract_json_differ'], 'Left (Before) vs Right (After)', 'Highlights exact added, removed, and unchanged lines.', [
    { name: 'left_text', label: 'Original Text', kind: 'prompt_box', defaultValue: 'timeout_ms=3000\nmax_retries=2\ncache_enabled=false\nlog_level=debug', required: true },
    { name: 'right_text', label: 'Updated Text', kind: 'prompt_box', defaultValue: 'timeout_ms=5000\nmax_retries=4\ncache_enabled=true\nlog_level=info', required: true },
  ]),
  t('csv_deduplicator_cleaner', 'CSV Deduplicator & Whitespace Cleaner', 'Remove exact duplicate rows, trim cell whitespace, and drop blank lines from CSV datasets with clean download.', 'data_analytics', 'drop_canvas', 'Clean & Deduplicate CSV', ['deduplicate', 'csv', 'clean', 'trim', 'data'], ['dataset_quality_profiler', 'csv_json_sql_multi_converter'], 'Drop or Paste CSV', 'Reports exact rows removed and exports clean CSV.', [
    { name: 'file', label: 'CSV File (Optional)', kind: 'drop_zone', accept: '.csv' },
    { name: 'csv_text', label: 'Raw CSV', kind: 'prompt_box', defaultValue: 'email,tier\n alex@example.com , pro \nsam@example.com,starter\nalex@example.com,pro\n\njordan@example.com,team' },
  ]),
  t('ab_test_significance_calc', 'A/B Test Two-Proportion Z-Test Calc', 'Calculate conversion lift, pooled Z-score, two-tailed p-value, and 95% statistical significance for A/B experiments.', 'data_analytics', 'live_workbench', 'Evaluate A/B Test', ['ab test', 'significance', 'p-value', 'z-test', 'conversion'], ['sample_size_power_calculator', 'funnel_dropoff_analyzer'], 'Control (A) vs Variant (B)', 'Uses exact two-proportion pooled standard error math.', [
    { name: 'vis_a', label: 'Control Visitors (A)', kind: 'slider', defaultValue: 5000, min: 100, max: 100000, step: 100 },
    { name: 'conv_a', label: 'Control Conversions (A)', kind: 'slider', defaultValue: 220, min: 1, max: 50000, step: 5 },
    { name: 'vis_b', label: 'Variant Visitors (B)', kind: 'slider', defaultValue: 5000, min: 100, max: 100000, step: 100 },
    { name: 'conv_b', label: 'Variant Conversions (B)', kind: 'slider', defaultValue: 275, min: 1, max: 50000, step: 5 },
  ]),
  t('correlation_linear_regression', 'Pearson r & Linear Regression Lab', 'Fit an ordinary least-squares line `y = mx + b` with exact Pearson correlation `r` and `R²` goodness of fit.', 'data_analytics', 'live_workbench', 'Fit Linear Model', ['regression', 'pearson', 'correlation', 'r squared', 'statistics'], ['summary_stats_percentiles_lab', 'moving_average_smoother'], 'Paired Points (x,y per line)', 'Calculates exact slope, intercept, r, and R².', [
    { name: 'pairs_text', label: 'Data Points (x, y per line)', kind: 'prompt_box', defaultValue: '1, 2.4\n2, 4.1\n3, 5.9\n4, 8.2\n5, 9.8\n6, 12.1', required: true },
  ]),
  t('outlier_iqr_zscore_detector', 'IQR & Z-Score Outlier Detector', 'Detect statistical anomalies in any numeric list using Tukey 1.5×IQR fences and |Z| > 2.5 thresholds.', 'data_analytics', 'live_workbench', 'Detect Outliers', ['outliers', 'iqr', 'z-score', 'anomalies', 'statistics'], ['summary_stats_percentiles_lab', 'histogram_bin_chart_svg'], 'Numeric Observations', 'Separates clean inliers from statistical outliers.', [
    { name: 'numbers', label: 'Numeric Series', kind: 'prompt_box', defaultValue: '42, 44, 41, 45, 43, 46, 40, 185, 44, 42, 3, 45', required: true },
  ]),
  t('cohort_retention_matrix_svg', 'Cohort Retention Heatmap SVG', 'Render a color-scaled SVG cohort retention heatmap directly from CSV retention percentages.', 'data_analytics', 'live_workbench', 'Render Retention SVG', ['cohort', 'retention', 'heatmap', 'svg', 'saas', 'analytics'], ['funnel_dropoff_analyzer', 'saas_net_dollar_retention'], 'Cohort Rows (Label, M0, M1, M2, M3)', 'Shades cells cleanly from deep navy to luminous blue.', [
    { name: 'cohorts_text', label: 'Cohort Percentages', kind: 'prompt_box', defaultValue: 'Jan, 100, 74, 62, 55\nFeb, 100, 78, 66, 60\nMar, 100, 82, 71, 65', required: true },
  ]),
  t('funnel_dropoff_analyzer', 'Conversion Funnel Drop-Off Analyzer', 'Measure stage-to-stage conversion rates, biggest leak step, and overall end-to-end funnel efficiency.', 'data_analytics', 'live_workbench', 'Analyze Funnel Leaks', ['funnel', 'conversion', 'dropoff', 'growth', 'analytics'], ['ab_test_significance_calc', 'cohort_retention_matrix_svg'], 'Funnel Stages (Stage | Users per line)', 'Identifies the exact step losing the most volume.', [
    { name: 'stages_text', label: 'Funnel Counts', kind: 'prompt_box', defaultValue: 'Landing Visit | 12000\nTool Opened | 5400\nJob Executed | 3100\nArtifact Exported | 2200', required: true },
  ]),
  t('moving_average_smoother', 'Time-Series Moving Average Smoother', 'Compute Simple Moving Average (SMA) and Exponential Moving Average (EMA) series to remove daily noise.', 'data_analytics', 'live_workbench', 'Smooth Time Series', ['moving average', 'sma', 'ema', 'time series', 'analytics'], ['kpi_sparkline_svg_generator', 'correlation_linear_regression'], 'Values & Window Size', 'Outputs tabular SMA and EMA values cleanly.', [
    { name: 'values', label: 'Comma-Separated Series', kind: 'text_input', defaultValue: '102, 118, 95, 130, 142, 128, 155, 168, 160, 179', required: true },
    { name: 'window', label: 'Moving Window (Periods)', kind: 'slider', defaultValue: 3, min: 2, max: 10, step: 1 },
  ]),
  t('sample_size_power_calculator', 'Experiment Sample Size Calculator', 'Calculate minimum visitors per variant required for 80% statistical power at 95% confidence for a target minimum detectable effect (MDE).', 'data_analytics', 'live_workbench', 'Calculate Sample Size', ['sample size', 'power', 'mde', 'ab test', 'statistics'], ['ab_test_significance_calc', 'funnel_dropoff_analyzer'], 'Baseline & Minimum Detectable Lift', 'Prevents calling underpowered A/B tests too early.', [
    { name: 'baseline_pct', label: 'Baseline Conversion (%)', kind: 'slider', defaultValue: 5, min: 1, max: 50, step: 1, unit: '%' },
    { name: 'rel_lift_pct', label: 'Relative Lift MDE (%)', kind: 'slider', defaultValue: 15, min: 5, max: 50, step: 1, unit: '%' },
  ]),
  t('histogram_bin_chart_svg', 'Distribution Histogram SVG Chart', 'Bucket numeric observations into uniform histogram bins and render a clean vector bar chart SVG.', 'data_analytics', 'live_workbench', 'Render Histogram SVG', ['histogram', 'distribution', 'chart', 'svg', 'data'], ['summary_stats_percentiles_lab', 'kpi_sparkline_svg_generator'], 'Numeric Observations & Bins', 'Visualizes skewness and modal clusters instantly.', [
    { name: 'numbers', label: 'Numeric Values', kind: 'prompt_box', defaultValue: '12,14,15,15,18,19,20,21,22,22,23,25,27,28,31,34,39,42', required: true },
    { name: 'bins', label: 'Bin Count', kind: 'slider', defaultValue: 6, min: 3, max: 12, step: 1 },
  ]),
  t('json_array_to_csv_flattener', 'Nested JSON Array-to-CSV Flattener', 'Flatten an array of nested JSON objects into dot-notation columns and export clean RFC-4180 CSV.', 'data_analytics', 'live_workbench', 'Flatten JSON to CSV', ['json to csv', 'flatten', 'etl', 'data', 'export'], ['csv_json_sql_multi_converter', 'json_payload_mapper_studio'], 'Paste JSON Array', 'Unrolls nested objects cleanly into `parent.child` CSV columns.', [
    { name: 'json_array', label: 'JSON Array', kind: 'prompt_box', defaultValue: '[{"id":1,"user":{"name":"Alex","tier":"pro"},"mrr":49},{"id":2,"user":{"name":"Sam","tier":"team"},"mrr":149}]', required: true },
  ]),
  t('kpi_sparkline_svg_generator', 'Crisp KPI Trend Sparkline SVG', 'Generate a sleek inline vector sparkline SVG with area fill, min/max markers, and period-over-period delta badge.', 'data_analytics', 'live_workbench', 'Render Sparkline SVG', ['sparkline', 'kpi', 'chart', 'svg', 'dashboard'], ['moving_average_smoother', 'histogram_bin_chart_svg'], 'Trend Series & Label', 'Lightweight inline SVG ready for dashboards and emails.', [
    { name: 'label', label: 'Metric Name', kind: 'text_input', defaultValue: 'Weekly Active Workspaces', required: true },
    { name: 'series', label: 'Values (comma-separated)', kind: 'text_input', defaultValue: '120, 138, 134, 152, 169, 184, 212', required: true },
    { name: 'accent', label: 'Stroke Color', kind: 'color_picker', defaultValue: '#2563EB' },
  ]),
  t('confusion_matrix_ml_metrics', 'ML Precision, Recall & F1 Calculator', 'Calculate Accuracy, Precision, Recall, Specificity, and F1-Score from TP, FP, TN, and FN counts.', 'data_analytics', 'live_workbench', 'Compute ML Metrics', ['confusion matrix', 'f1 score', 'precision', 'recall', 'ml'], ['ab_test_significance_calc', 'summary_stats_percentiles_lab'], 'Classification Counts', 'Essential diagnostic for imbalanced binary classifiers.', [
    { name: 'tp', label: 'True Positives (TP)', kind: 'slider', defaultValue: 86, min: 0, max: 1000, step: 1 },
    { name: 'fp', label: 'False Positives (FP)', kind: 'slider', defaultValue: 12, min: 0, max: 1000, step: 1 },
    { name: 'fn', label: 'False Negatives (FN)', kind: 'slider', defaultValue: 9, min: 0, max: 1000, step: 1 },
    { name: 'tn', label: 'True Negatives (TN)', kind: 'slider', defaultValue: 193, min: 0, max: 1000, step: 1 },
  ]),
  t('pareto_80_20_ranker', 'Pareto 80/20 Cumulative Share Ranker', 'Rank categories by impact value and identify the exact vital few driving 80% of total volume or revenue.', 'data_analytics', 'live_workbench', 'Run Pareto 80/20', ['pareto', '80/20', 'ranking', 'cumulative', 'analytics'], ['csv_pivot_aggregator_engine', 'weighted_decision_matrix'], 'Items (Name | Impact Value per line)', 'Sorts descending and marks the 80% cutoff cleanly.', [
    { name: 'items_text', label: 'Categories & Values', kind: 'prompt_box', defaultValue: 'Checkout Timeout | 420\nSearch Latency | 290\nCSV Export Bug | 140\nEmail Delay | 65\nIcon Clipping | 30', required: true },
  ]),
  t('weighted_decision_matrix', 'Multi-Criteria Weighted Decision Lab', 'Score competing options against weighted criteria to produce an objective ranked decision matrix.', 'data_analytics', 'live_workbench', 'Score Decision Matrix', ['decision matrix', 'weighted', 'ranking', 'product', 'analytics'], ['pareto_80_20_ranker', 'rfp_bid_scoring_matrix'], 'Options (Name | CostScore | SpeedScore | FitScore)', 'Applies 30% Cost, 35% Speed, 35% Fit weights transparently.', [
    { name: 'options_text', label: 'Candidates (Name | Cost | Speed | Fit out of 10)', kind: 'prompt_box', defaultValue: 'Self-Hosted Stack | 9 | 9 | 9\nManaged Cloud PaaS | 6 | 8 | 8\nLegacy Vendor Suite | 4 | 5 | 6', required: true },
  ]),
  t('data_dictionary_schema_md', 'Auto-Generated CSV Data Dictionary', 'Infer field types, nullability, sample values, and documentation stubs from any dropped CSV into clean Markdown.', 'data_analytics', 'drop_canvas', 'Generate Data Dictionary', ['data dictionary', 'schema', 'csv', 'documentation', 'analytics'], ['dataset_quality_profiler', 'sql_ddl_table_migrator'], 'Drop CSV or Paste Sample', 'Documents dataset columns automatically for engineering handoffs.', [
    { name: 'file', label: 'CSV File (Optional)', kind: 'drop_zone', accept: '.csv' },
    { name: 'csv_text', label: 'CSV Sample', kind: 'prompt_box', defaultValue: 'user_id,signup_date,plan,monthly_usd\n101,2026-01-14,pro,49.00\n102,2026-01-19,team,149.00' },
  ]),

  // =========================================================================
  // CATEGORY 24: FINANCE, BUSINESS & E-COMMERCE MATH (20 TOOLS)
  // =========================================================================
  t('saas_mrr_ltv_cac_engine', 'SaaS MRR, Churn, LTV/CAC Engine', 'Compute ARR, Gross-Margin-Adjusted LTV, LTV:CAC ratio, and CAC payback months with SaaS benchmark grading.', 'finance_business_math', 'live_workbench', 'Calculate SaaS Economics', ['saas', 'mrr', 'arr', 'ltv', 'cac', 'churn', 'unit economics'], ['rule_of_40_saas_grader', 'saas_net_dollar_retention'], 'Unit Economics Inputs', 'Benchmarks LTV:CAC (>=3x) and CAC payback (<=12 mo).', [
    { name: 'arpa', label: 'Monthly ARPA ($)', kind: 'slider', defaultValue: 99, min: 10, max: 2000, step: 5, unit: '$' },
    { name: 'customers', label: 'Active Customers', kind: 'slider', defaultValue: 240, min: 5, max: 5000, step: 5 },
    { name: 'churn_pct', label: 'Monthly Logo Churn (%)', kind: 'slider', defaultValue: 3, min: 1, max: 25, step: 1, unit: '%' },
    { name: 'cac', label: 'Customer Acquisition Cost ($)', kind: 'slider', defaultValue: 480, min: 20, max: 10000, step: 20, unit: '$' },
  ]),
  t('loan_emi_amortization_engine', 'Loan EMI & Amortization Schedule Lab', 'Calculate exact monthly EMI payment, total interest paid, and year-by-year amortization schedule with principal/interest SVG chart.', 'finance_business_math', 'live_workbench', 'Calculate Loan EMI', ['loan', 'emi', 'mortgage', 'amortization', 'interest', 'finance'], ['compound_interest_growth_svg', 'npv_irr_project_evaluator'], 'Loan Principal, Rate & Term', 'Uses exact reducing-balance compounding formula.', [
    { name: 'principal', label: 'Loan Principal ($)', kind: 'slider', defaultValue: 250000, min: 5000, max: 2000000, step: 5000, unit: '$' },
    { name: 'annual_rate', label: 'Annual Interest Rate (%)', kind: 'slider', defaultValue: 6.5, min: 1, max: 24, step: 0.25, unit: '%' },
    { name: 'years', label: 'Loan Term (Years)', kind: 'slider', defaultValue: 15, min: 1, max: 30, step: 1, unit: 'yr' },
  ]),
  t('profit_margin_markup_breakeven', 'Profit Margin, Markup & Break-Even', 'Compute gross profit, margin %, markup %, contribution margin, and exact monthly break-even unit volume.', 'finance_business_math', 'live_workbench', 'Calculate Margins & Break-Even', ['profit margin', 'markup', 'break even', 'pricing', 'ecommerce'], ['discount_impact_margin_lab', 'ecommerce_roas_mer_calc'], 'Unit Cost, Price & Fixed Costs', 'Clearly separates gross margin % from markup %.', [
    { name: 'unit_cost', label: 'Unit COGS ($)', kind: 'slider', defaultValue: 28, min: 1, max: 1000, step: 1, unit: '$' },
    { name: 'unit_price', label: 'Selling Price ($)', kind: 'slider', defaultValue: 79, min: 5, max: 2000, step: 1, unit: '$' },
    { name: 'fixed_costs', label: 'Monthly Fixed Overhead ($)', kind: 'slider', defaultValue: 8500, min: 500, max: 100000, step: 500, unit: '$' },
  ]),
  t('compound_interest_growth_svg', 'Compound Growth & Contribution SVG', 'Project long-term compound investment growth with monthly contributions and render a visual principal-vs-interest SVG chart.', 'finance_business_math', 'live_workbench', 'Project Compound Growth', ['compound interest', 'investment', 'growth', 'svg', 'finance'], ['cagr_investment_return_calc', 'emergency_fund_savings_calc'], 'Principal, Monthly Deposit & Rate', 'Shows exact breakdown between total deposits and compound earnings.', [
    { name: 'initial', label: 'Initial Deposit ($)', kind: 'slider', defaultValue: 10000, min: 0, max: 500000, step: 1000, unit: '$' },
    { name: 'monthly', label: 'Monthly Contribution ($)', kind: 'slider', defaultValue: 750, min: 0, max: 10000, step: 50, unit: '$' },
    { name: 'annual_pct', label: 'Expected Annual Return (%)', kind: 'slider', defaultValue: 8, min: 1, max: 20, step: 0.5, unit: '%' },
    { name: 'years', label: 'Horizon (Years)', kind: 'slider', defaultValue: 15, min: 1, max: 40, step: 1, unit: 'yr' },
  ]),
  t('startup_burn_runway_planner', 'Startup Cash Burn & Runway Planner', 'Calculate gross burn, net monthly burn, zero-cash date, and runway extension sensitivity for startups.', 'finance_business_math', 'live_workbench', 'Calculate Runway', ['runway', 'burn rate', 'startup', 'cashflow', 'finance'], ['saas_mrr_ltv_cac_engine', 'cap_table_dilution_modeler'], 'Cash Balance & Monthly Flows', 'Models exact months to zero-cash and default-alive gap.', [
    { name: 'cash', label: 'Cash on Hand ($)', kind: 'slider', defaultValue: 480000, min: 10000, max: 10000000, step: 10000, unit: '$' },
    { name: 'monthly_rev', label: 'Monthly Revenue ($)', kind: 'slider', defaultValue: 32000, min: 0, max: 500000, step: 2000, unit: '$' },
    { name: 'monthly_exp', label: 'Monthly Operating Spend ($)', kind: 'slider', defaultValue: 68000, min: 5000, max: 800000, step: 2000, unit: '$' },
  ]),
  t('ecommerce_roas_mer_calc', 'E-Commerce ROAS, AOV & Net Profit', 'Calculate break-even ROAS, actual ROAS, contribution profit per order, and paid ad profitability.', 'finance_business_math', 'live_workbench', 'Calculate ROAS & Profit', ['roas', 'ecommerce', 'aov', 'ads', 'profit', 'mer'], ['profit_margin_markup_breakeven', 'stripe_payment_fee_pass'], 'Order & Ad Spend Metrics', 'Prevents scaling unprofitable ad campaigns that look good on vanity ROAS.', [
    { name: 'aov', label: 'Average Order Value ($)', kind: 'slider', defaultValue: 95, min: 10, max: 1000, step: 5, unit: '$' },
    { name: 'cogs_pct', label: 'COGS + Shipping (%)', kind: 'slider', defaultValue: 38, min: 5, max: 85, step: 1, unit: '%' },
    { name: 'ad_cpa', label: 'Paid Ad CPA / Order ($)', kind: 'slider', defaultValue: 26, min: 1, max: 300, step: 1, unit: '$' },
  ]),
  t('saas_net_dollar_retention', 'Net Dollar Retention (NDR / GRR) Lab', 'Compute Gross Revenue Retention (GRR) and Net Dollar Retention (NDR) from starting MRR, expansion, contraction, and churn.', 'finance_business_math', 'live_workbench', 'Compute NDR & GRR', ['ndr', 'nrr', 'grr', 'saas', 'retention', 'expansion'], ['saas_mrr_ltv_cac_engine', 'cohort_retention_matrix_svg'], 'Monthly Cohort MRR Movements', 'Benchmarks elite >110% NDR expansion performance.', [
    { name: 'start_mrr', label: 'Starting MRR ($)', kind: 'slider', defaultValue: 50000, min: 1000, max: 1000000, step: 1000, unit: '$' },
    { name: 'expansion', label: 'Expansion MRR ($)', kind: 'slider', defaultValue: 6500, min: 0, max: 200000, step: 500, unit: '$' },
    { name: 'churn_contraction', label: 'Churned + Contraction MRR ($)', kind: 'slider', defaultValue: 2800, min: 0, max: 200000, step: 200, unit: '$' },
  ]),
  t('rule_of_40_saas_grader', 'SaaS Rule of 40 Efficiency Grader', 'Evaluate YoY revenue growth % plus Free Cash Flow margin % against the institutional SaaS Rule of 40 benchmark.', 'finance_business_math', 'live_workbench', 'Grade Rule of 40', ['rule of 40', 'saas', 'growth', 'fcf', 'valuation'], ['saas_mrr_ltv_cac_engine', 'startup_burn_runway_planner'], 'Growth & Cash Margin', 'Scores balanced durable SaaS performance.', [
    { name: 'yoy_growth', label: 'YoY Revenue Growth (%)', kind: 'slider', defaultValue: 42, min: -20, max: 200, step: 2, unit: '%' },
    { name: 'fcf_margin', label: 'Operating / FCF Margin (%)', kind: 'slider', defaultValue: 8, min: -80, max: 60, step: 2, unit: '%' },
  ]),
  t('discount_impact_margin_lab', 'Discount Margin-Erosion Calculator', 'Calculate how much additional sales volume is required to earn the exact same gross profit after offering a price discount.', 'finance_business_math', 'live_workbench', 'Analyze Discount Cost', ['discount', 'margin', 'pricing', 'sales', 'profit'], ['profit_margin_markup_breakeven', 'pricing_elasticity_revenue'], 'Baseline Margin & Proposed Discount', 'Reveals why a 20% discount on a 40% margin requires +100% extra volume.', [
    { name: 'margin_pct', label: 'Current Gross Margin (%)', kind: 'slider', defaultValue: 45, min: 10, max: 90, step: 1, unit: '%' },
    { name: 'discount_pct', label: 'Proposed Discount (%)', kind: 'slider', defaultValue: 15, min: 2, max: 50, step: 1, unit: '%' },
  ]),
  t('subscription_annual_prepay', 'Annual vs Monthly Prepay Cashflow', 'Compare upfront annual plan cash inflow and churn reduction against offering 2 months free (16.7% discount).', 'finance_business_math', 'live_workbench', 'Model Annual Prepay', ['annual billing', 'prepay', 'saas', 'cashflow', 'discount'], ['saas_mrr_ltv_cac_engine', 'discount_impact_margin_lab'], 'Plan Pricing & Conversion', 'Quantifies immediate runway boost from annual upgrades.', [
    { name: 'monthly_price', label: 'Monthly Plan ($)', kind: 'slider', defaultValue: 49, min: 5, max: 500, step: 1, unit: '$' },
    { name: 'free_months', label: 'Free Months on Annual', kind: 'slider', defaultValue: 2, min: 0, max: 4, step: 1 },
    { name: 'upgraders', label: 'Customers Upgrading', kind: 'slider', defaultValue: 50, min: 1, max: 1000, step: 5 },
  ]),
  t('payroll_fully_loaded_cost', 'Fully Loaded Employee Cost Estimator', 'Calculate total annual employer cost including base salary, payroll taxes, healthcare benefits, and equipment overhead.', 'finance_business_math', 'live_workbench', 'Calculate Loaded Cost', ['payroll', 'hiring', 'salary', 'overhead', 'finance'], ['startup_burn_runway_planner', 'retainer_margin_profit_model'], 'Compensation & Burden Rate', 'Helps founders budget accurately before opening headcount.', [
    { name: 'base_salary', label: 'Annual Base Salary ($)', kind: 'slider', defaultValue: 120000, min: 25000, max: 350000, step: 5000, unit: '$' },
    { name: 'burden_pct', label: 'Taxes & Benefits Load (%)', kind: 'slider', defaultValue: 22, min: 8, max: 45, step: 1, unit: '%' },
  ]),
  t('cagr_investment_return_calc', 'CAGR & Real Inflation Return Calc', 'Compute Compound Annual Growth Rate (CAGR) and real inflation-adjusted return over any multi-year holding period.', 'finance_business_math', 'live_workbench', 'Calculate CAGR', ['cagr', 'return', 'inflation', 'investment', 'finance'], ['compound_interest_growth_svg', 'npv_irr_project_evaluator'], 'Start Value, End Value & Years', 'Adjusts nominal CAGR cleanly using the Fisher equation.', [
    { name: 'start_val', label: 'Starting Value ($)', kind: 'slider', defaultValue: 50000, min: 1000, max: 1000000, step: 1000, unit: '$' },
    { name: 'end_val', label: 'Ending Value ($)', kind: 'slider', defaultValue: 135000, min: 1000, max: 5000000, step: 1000, unit: '$' },
    { name: 'years', label: 'Years Held', kind: 'slider', defaultValue: 6, min: 1, max: 40, step: 1, unit: 'yr' },
    { name: 'inflation_pct', label: 'Avg. Inflation (%)', kind: 'slider', defaultValue: 3, min: 0, max: 12, step: 0.5, unit: '%' },
  ]),
  t('vat_sales_tax_reverse_calc', 'Inclusive / Exclusive VAT & Tax Calc', 'Compute both tax-exclusive -> gross totals and reverse-extract net amount + VAT from a tax-inclusive receipt price.', 'finance_business_math', 'live_workbench', 'Calculate VAT / Tax', ['vat', 'gst', 'sales tax', 'reverse tax', 'invoice'], ['client_invoice_receipt_studio', 'stripe_payment_fee_pass'], 'Amount & Tax Percentage', 'Shows both forward add-tax and reverse extract-tax results simultaneously.', [
    { name: 'amount', label: 'Amount ($)', kind: 'slider', defaultValue: 1200, min: 10, max: 50000, step: 10, unit: '$' },
    { name: 'tax_pct', label: 'VAT / Tax Rate (%)', kind: 'slider', defaultValue: 20, min: 1, max: 30, step: 0.5, unit: '%' },
  ]),
  t('npv_irr_project_evaluator', 'Project NPV & Payback Period Lab', 'Evaluate capital project Net Present Value (NPV), profitability index, and undiscounted payback period from annual cashflows.', 'finance_business_math', 'live_workbench', 'Evaluate Project NPV', ['npv', 'payback', 'dcf', 'capital budgeting', 'finance'], ['cagr_investment_return_calc', 'loan_emi_amortization_engine'], 'Initial Outlay & Cashflows', 'Discounts future cashflows cleanly at your hurdle rate.', [
    { name: 'initial_cost', label: 'Initial Investment ($)', kind: 'slider', defaultValue: 50000, min: 1000, max: 1000000, step: 1000, unit: '$' },
    { name: 'discount_pct', label: 'Discount / Hurdle Rate (%)', kind: 'slider', defaultValue: 10, min: 1, max: 30, step: 1, unit: '%' },
    { name: 'cashflows', label: 'Annual Cashflows (comma-separated)', kind: 'text_input', defaultValue: '18000, 22000, 25000, 28000', required: true },
  ]),
  t('inventory_eoq_reorder_calc', 'Inventory Reorder Point & EOQ Calc', 'Calculate Economic Order Quantity (EOQ) and safety-stock Reorder Point (ROP) for e-commerce and physical inventory.', 'finance_business_math', 'live_workbench', 'Calculate EOQ & ROP', ['inventory', 'eoq', 'reorder point', 'supply chain', 'ecommerce'], ['ecommerce_roas_mer_calc', 'profit_margin_markup_breakeven'], 'Demand & Lead-Time Metrics', 'Uses Wilson’s EOQ formula `sqrt(2DS / H)`.', [
    { name: 'annual_demand', label: 'Annual Unit Demand', kind: 'slider', defaultValue: 6000, min: 100, max: 100000, step: 100 },
    { name: 'order_cost', label: 'Fixed Order Cost ($)', kind: 'slider', defaultValue: 120, min: 10, max: 2000, step: 10, unit: '$' },
    { name: 'holding_cost', label: 'Annual Holding Cost / Unit ($)', kind: 'slider', defaultValue: 6, min: 1, max: 200, step: 1, unit: '$' },
    { name: 'lead_days', label: 'Supplier Lead Time (Days)', kind: 'slider', defaultValue: 14, min: 1, max: 90, step: 1, unit: 'd' },
  ]),
  t('pricing_elasticity_revenue', 'Price Change Volume Break-Even Lab', 'Determine how much customer churn you can absorb after a price increase while still growing total gross profit.', 'finance_business_math', 'live_workbench', 'Model Price Increase', ['pricing', 'elasticity', 'margin', 'saas', 'revenue'], ['discount_impact_margin_lab', 'profit_margin_markup_breakeven'], 'Current Margin & Price Lift', 'Quantifies exact volume cushion on price increases.', [
    { name: 'margin_pct', label: 'Current Gross Margin (%)', kind: 'slider', defaultValue: 75, min: 15, max: 95, step: 5, unit: '%' },
    { name: 'increase_pct', label: 'Price Increase (%)', kind: 'slider', defaultValue: 15, min: 2, max: 50, step: 1, unit: '%' },
  ]),
  t('cap_table_dilution_modeler', 'Seed / Series A Cap Table Dilution', 'Compute post-money valuation, investor ownership %, and founder dilution for a priced equity round.', 'finance_business_math', 'live_workbench', 'Model Equity Dilution', ['cap table', 'dilution', 'valuation', 'fundraising', 'startup'], ['startup_burn_runway_planner', 'rule_of_40_saas_grader'], 'Round Valuation & Raise', 'Calculates exact pre-money, post-money, and option pool dilution.', [
    { name: 'pre_money', label: 'Pre-Money Valuation ($M)', kind: 'slider', defaultValue: 8, min: 1, max: 100, step: 0.5, unit: 'M' },
    { name: 'raise_m', label: 'New Investment ($M)', kind: 'slider', defaultValue: 2, min: 0.25, max: 50, step: 0.25, unit: 'M' },
    { name: 'option_pool', label: 'New Option Pool (%)', kind: 'slider', defaultValue: 10, min: 0, max: 25, step: 1, unit: '%' },
  ]),
  t('stripe_payment_fee_pass', 'Payment Processing Fee & Net Calc', 'Calculate card processing fees (2.9% + $0.30), net payout received, and exact gross-up invoice amount to net your full target.', 'finance_business_math', 'live_workbench', 'Calculate Net Payout', ['stripe', 'fees', 'payment', 'gross up', 'invoice'], ['client_invoice_receipt_studio', 'vat_sales_tax_reverse_calc'], 'Charge Amount & Fee Rate', 'Computes both net received and exact fee-covered invoice total.', [
    { name: 'amount', label: 'Target Amount ($)', kind: 'slider', defaultValue: 1000, min: 10, max: 50000, step: 10, unit: '$' },
    { name: 'fee_pct', label: 'Card Fee (%)', kind: 'slider', defaultValue: 2.9, min: 0.5, max: 6, step: 0.1, unit: '%' },
  ]),
  t('emergency_fund_savings_calc', 'Savings Goal & Target Date Planner', 'Compute exact months to reach a cash reserve or down-payment goal with monthly savings and high-yield APY.', 'finance_business_math', 'live_workbench', 'Plan Savings Timeline', ['savings', 'emergency fund', 'goal', 'apy', 'personal finance'], ['compound_interest_growth_svg', 'currency_budget_allocator'], 'Target & Monthly Savings', 'Calculates exact completion timeline with monthly compounding.', [
    { name: 'goal', label: 'Savings Target ($)', kind: 'slider', defaultValue: 30000, min: 1000, max: 500000, step: 1000, unit: '$' },
    { name: 'current', label: 'Current Balance ($)', kind: 'slider', defaultValue: 6000, min: 0, max: 250000, step: 500, unit: '$' },
    { name: 'monthly', label: 'Monthly Deposit ($)', kind: 'slider', defaultValue: 1200, min: 50, max: 20000, step: 50, unit: '$' },
  ]),
  t('currency_budget_allocator', '50/30/20 & Operating Budget Split', 'Allocate monthly net income or business revenue cleanly across Essentials, Growth/Wants, and Reserve/Savings buckets.', 'finance_business_math', 'live_workbench', 'Allocate Monthly Budget', ['budget', '50/30/20', 'allocation', 'cashflow', 'finance'], ['emergency_fund_savings_calc', 'startup_burn_runway_planner'], 'Monthly Net Income & Profile', 'Supports personal 50/30/20 and small-business Profit-First splits.', [
    { name: 'income', label: 'Monthly Net Income ($)', kind: 'slider', defaultValue: 8500, min: 500, max: 100000, step: 250, unit: '$' },
    { name: 'template', label: 'Allocation Framework', kind: 'chip_select', defaultValue: '50_30_20', options: [{ value: '50_30_20', label: '50% Needs / 30% Wants / 20% Save' }, { value: 'biz_pf', label: '50% Ops / 25% Tax / 15% Owner / 10% Profit' }] },
  ]),
];
