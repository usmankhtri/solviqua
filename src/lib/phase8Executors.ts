import { ToolEngineError, escapeHtml } from './engine';
import type { ArtifactSpec, Phase1ExecutionOutput, StageReporter } from './phase1Executors';

function mdOut(
  filename: string,
  md: string,
  summary: string,
  metrics: Array<{ label: string; value: string }>,
  code?: string,
  codeLang = 'text',
  extra: ArtifactSpec[] = []
): Phase1ExecutionOutput {
  const result: Record<string, unknown> = { summary, preview_kind: 'markdown', markdown: md, metrics };
  if (code !== undefined) {
    result.code = code;
    result.code_language = codeLang;
  }
  return {
    stages: [
      { key: 'compute', label: 'Running DevOps, analytics & financial engine' },
      { key: 'package', label: 'Compiling report & downloadable artifacts' },
    ],
    result,
    artifacts: [{ filename, content: md, mimeType: 'text/markdown', previewKind: 'markdown', label: `Report (${filename})` }, ...extra],
  };
}

function getUploadOrText(params: Record<string, unknown>, field: string): string {
  if (typeof params.file_base64 === 'string' && params.file_base64.trim()) {
    try {
      const dec = Buffer.from(params.file_base64, 'base64').toString('utf-8').trim();
      if (dec) return dec;
    } catch {
      // fallback
    }
  }
  return String(params[field] ?? '').trim();
}

function parseCronField(field: string, min: number, max: number): Set<number> {
  const out = new Set<number>();
  for (const part of field.split(',')) {
    const [rangePart, stepPart] = part.trim().split('/');
    const step = stepPart ? Math.max(1, Number(stepPart)) : 1;
    if (Number.isNaN(step)) throw new ToolEngineError(`Invalid cron step "${part}".`, 'INVALID_CRON');
    let lo = min, hi = max;
    if (rangePart !== '*') {
      if (rangePart.includes('-')) {
        const [a, b] = rangePart.split('-').map(Number);
        lo = a; hi = b;
      } else {
        lo = Number(rangePart);
        hi = stepPart ? max : lo;
      }
    }
    if (Number.isNaN(lo) || Number.isNaN(hi) || lo < min || hi > max || lo > hi) {
      throw new ToolEngineError(`Cron value "${part}" out of range [${min}..${max}].`, 'INVALID_CRON');
    }
    for (let v = lo; v <= hi; v += step) out.add(v);
  }
  return out;
}

function computeNextCronRuns(expr: string, count = 10, startMs = Date.now()): string[] {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) throw new ToolEngineError('Cron expression must have exactly 5 fields (min hr dom mon dow).', 'INVALID_CRON');
  const mins = parseCronField(parts[0], 0, 59);
  const hrs = parseCronField(parts[1], 0, 23);
  const doms = parseCronField(parts[2], 1, 31);
  const mons = parseCronField(parts[3], 1, 12);
  const dows = parseCronField(parts[4].replace(/7/g, '0'), 0, 6);

  const runs: string[] = [];
  const d = new Date(startMs);
  d.setUTCSeconds(0, 0);
  d.setUTCMinutes(d.getUTCMinutes() + 1);

  const limit = 525_600; // up to 1 year in minutes
  for (let i = 0; i < limit && runs.length < count; i++) {
    if (
      mons.has(d.getUTCMonth() + 1) &&
      doms.has(d.getUTCDate()) &&
      dows.has(d.getUTCDay()) &&
      hrs.has(d.getUTCHours()) &&
      mins.has(d.getUTCMinutes())
    ) {
      runs.push(d.toISOString().replace('.000Z', 'Z'));
    }
    d.setUTCMinutes(d.getUTCMinutes() + 1);
  }
  return runs;
}

function ipToInt(ip: string): number {
  const octs = ip.split('.').map(Number);
  if (octs.length !== 4 || octs.some((o) => Number.isNaN(o) || o < 0 || o > 255)) {
    throw new ToolEngineError(`Invalid IPv4 address "${ip}".`, 'INVALID_CIDR');
  }
  return (((octs[0] << 24) >>> 0) + (octs[1] << 16) + (octs[2] << 8) + octs[3]) >>> 0;
}

function intToIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}

function parseNums(raw: string): number[] {
  const vals = raw.split(/[\s,;]+/).map(Number).filter((n) => !Number.isNaN(n));
  if (vals.length === 0) throw new ToolEngineError('Provide at least one numeric value.', 'EMPTY_NUMBERS');
  return vals;
}

function parseCsvRows(raw: string): string[][] {
  return raw.trim().split(/\r?\n/).filter((l) => l.trim().length > 0).map((line) => line.split(',').map((c) => c.trim()));
}

// Normal CDF via erf approximation
function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

export async function executePhase8Tool(
  toolId: string,
  params: Record<string, unknown>,
  report?: StageReporter
): Promise<Phase1ExecutionOutput | null> {
  report?.('compute', 35, `Running ${toolId}`);

  // =========================================================================
  // CATEGORY 22: DEVOPS, CLOUD & SERVER ARCHITECTURE
  // =========================================================================
  if (toolId === 'cron_humanizer_next_runs') {
    const expr = String(params.expr || '*/15 9-17 * * 1-5').trim();
    const runs = computeNextCronRuns(expr, 10);
    const [m, h, dom, mon, dow] = expr.split(/\s+/);
    const human = `Minute ${m}, Hour ${h}, Day-of-Month ${dom}, Month ${mon}, Day-of-Week ${dow} (UTC)`;
    const md = `# Cron Schedule & Next 10 UTC Runs\n\n- **Expression:** \`${expr}\`\n- **Breakdown:** ${human}\n\n## Next 10 Scheduled Executions\n${runs.map((r, i) => `${i + 1}. \`${r}\``).join('\n')}`;
    return mdOut('cron-runs.md', md, `Parsed \`${expr}\` and computed next ${runs.length} exact UTC runs.`, [
      { label: 'Next Run', value: runs[0] || 'None within 1 yr' },
      { label: 'Computed', value: `${runs.length} runs` },
    ], runs.join('\n'), 'text');
  }

  if (toolId === 'cidr_subnet_ip_calculator') {
    const raw = String(params.cidr || '192.168.1.0/24').trim();
    const [ipStr, prefixStr] = raw.split('/');
    const prefix = Number(prefixStr);
    if (!ipStr || Number.isNaN(prefix) || prefix < 0 || prefix > 32) {
      throw new ToolEngineError('Provide valid IPv4 CIDR like 192.168.1.0/24.', 'INVALID_CIDR');
    }
    const ipInt = ipToInt(ipStr);
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    const wildcard = (~mask) >>> 0;
    const network = (ipInt & mask) >>> 0;
    const broadcast = (network | wildcard) >>> 0;
    const total = Math.pow(2, 32 - prefix);
    const usable = prefix >= 31 ? total : Math.max(0, total - 2);
    const firstHost = prefix >= 31 ? network : (network + 1) >>> 0;
    const lastHost = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0;
    const md = `# IPv4 CIDR Subnet Analysis (${raw})\n\n- **Network Address:** \`${intToIp(network)}/${prefix}\`\n- **Broadcast Address:** \`${intToIp(broadcast)}\`\n- **Subnet Mask:** \`${intToIp(mask)}\`\n- **Wildcard Mask:** \`${intToIp(wildcard)}\`\n- **Usable Host Range:** \`${intToIp(firstHost)}\` – \`${intToIp(lastHost)}\`\n- **Usable Hosts:** **${usable.toLocaleString()}** (Total IPs: ${total.toLocaleString()})`;
    return mdOut('cidr-subnet.md', md, `${intToIp(network)}/${prefix} provides ${usable.toLocaleString()} usable hosts (${intToIp(firstHost)} – ${intToIp(lastHost)}).`, [
      { label: 'Network', value: intToIp(network) },
      { label: 'Mask', value: intToIp(mask) },
      { label: 'Usable Hosts', value: usable.toLocaleString() },
    ]);
  }

  if (toolId === 'env_secret_leak_scanner') {
    const raw = getUploadOrText(params, 'env_text');
    const lines = raw.split(/\r?\n/);
    const findings: string[] = [];
    const safeLines: string[] = [];
    const seenKeys = new Set<string>();
    const patterns: Array<[string, RegExp]> = [
      ['AWS Access Key', /\bAKIA[0-9A-Z]{16}\b/],
      ['Stripe Live/Secret Key', /\bsk_(?:live|test)_[0-9a-zA-Z_]{10,}\b/],
      ['GitHub Personal Token', /\bghp_[0-9A-Za-z]{20,}\b/],
      ['Private Key Block', /BEGIN (?:RSA|EC|OPENSSH) PRIVATE KEY/],
      ['Embedded DB Password', /postgres(?:ql)?:\/\/[^:\s]+:[^@\s]+@/i],
    ];
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) { safeLines.push(line); return; }
      const eq = trimmed.indexOf('=');
      if (eq > 0) {
        const k = trimmed.slice(0, eq).trim();
        const v = trimmed.slice(eq + 1).trim();
        if (seenKeys.has(k)) findings.push(`Line ${idx + 1}: Duplicate key \`${k}\`.`);
        seenKeys.add(k);
        for (const [label, re] of patterns) {
          if (re.test(v)) findings.push(`Line ${idx + 1}: **${label}** detected in \`${k}\`!`);
        }
        safeLines.push(`${k}="CHANGE_ME_${k}"`);
      }
    });
    const exampleEnv = safeLines.join('\n');
    const md = `# .env Secret Leak Audit (${findings.length} finding(s))\n\n${findings.map((f) => `- ${f}`).join('\n') || '- Zero secret patterns leaked.'}\n\n## Sanitized .env.example\n\`\`\`dotenv\n${exampleEnv}\n\`\`\``;
    return mdOut('env-audit.md', md, `Scanned ${seenKeys.size} keys and flagged ${findings.length} secret/hygiene finding(s).`, [
      { label: 'Keys Scanned', value: String(seenKeys.size) },
      { label: 'Alerts', value: String(findings.length) },
    ], exampleEnv, 'dotenv');
  }

  if (toolId === 'nginx_reverse_proxy_builder') {
    const dom = String(params.domain || 'tools.example.com');
    const port = Number(params.upstream_port || 3000);
    const conf = `server {\n  listen 443 ssl http2;\n  server_name ${dom};\n  gzip on;\n  location / {\n    proxy_pass http://127.0.0.1:${port};\n    proxy_http_version 1.1;\n    proxy_set_header Host $host;\n    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n    proxy_set_header X-Forwarded-Proto $scheme;\n    proxy_buffering off;\n    add_header X-Accel-Buffering no;\n  }\n}`;
    return mdOut('nginx-proxy.md', `# Nginx SSE-Ready Reverse Proxy (${dom})\n\n\`\`\`nginx\n${conf}\n\`\`\``, `Generated Nginx reverse proxy config forwarding ${dom} -> 127.0.0.1:${port}.`, [{ label: 'Upstream', value: `:${port}` }], conf, 'nginx');
  }

  if (toolId === 'systemd_service_unit_studio') {
    const svc = String(params.service_name || 'solviqua').replace(/[^a-zA-Z0-9_-]/g, '');
    const exec = String(params.exec_start || '/usr/bin/node /opt/app/server.ts');
    const user = String(params.run_user || 'www-data');
    const unit = `[Unit]\nDescription=${svc} Production Service\nAfter=network.target\n\n[Service]\nType=simple\nUser=${user}\nExecStart=${exec}\nRestart=on-failure\nRestartSec=5\nNoNewPrivileges=true\nProtectSystem=strict\nPrivateTmp=true\n\n[Install]\nWantedBy=multi-user.target\n`;
    return mdOut('systemd-unit.md', `# Hardened systemd Unit (${svc}.service)\n\n\`\`\`ini\n${unit}\`\`\``, `Generated sandboxed systemd unit for ${svc}.`, [{ label: 'User', value: user }], unit, 'ini');
  }

  if (toolId === 'dockerfile_multistage_builder') {
    const rt = String(params.runtime || 'node');
    const port = Number(params.port || 3000);
    const df = rt === 'python'
      ? `FROM python:3.12-slim AS base\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nRUN useradd -r -u 1001 appuser && chown -R appuser /app\nUSER appuser\nEXPOSE ${port}\nHEALTHCHECK CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:${port}/healthz')"\nCMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "${port}"]\n`
      : `FROM node:22-alpine AS builder\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM node:22-alpine\nWORKDIR /app\nRUN addgroup -S app && adduser -S app -G app\nCOPY --from=builder /app/dist ./dist\nCOPY --from=builder /app/node_modules ./node_modules\nUSER app\nEXPOSE ${port}\nHEALTHCHECK CMD wget -qO- http://127.0.0.1:${port}/api/system-status || exit 1\nCMD ["node", "server.ts"]\n`;
    return mdOut('dockerfile.md', `# Hardened Multi-Stage Dockerfile (${rt})\n\n\`\`\`dockerfile\n${df}\`\`\``, `Generated non-root ${rt} Dockerfile exposing port ${port}.`, [{ label: 'Runtime', value: rt }, { label: 'Port', value: String(port) }], df, 'dockerfile');
  }

  if (toolId === 'docker_compose_stack_builder') {
    const app = String(params.app_name || 'solviqua').replace(/[^a-z0-9_-]/gi, '');
    const withDb = String(params.include_db || 'yes') === 'yes';
    const yml = `services:\n  ${app}:\n    build: .\n    restart: unless-stopped\n    ports:\n      - "3000:3000"\n    env_file: .env\n${withDb ? `    depends_on:\n      db:\n        condition: service_healthy\n  db:\n    image: postgres:16-alpine\n    restart: unless-stopped\n    environment:\n      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD}\n    healthcheck:\n      test: ["CMD-SHELL", "pg_isready -U postgres"]\n      interval: 10s\n      retries: 5\n` : ''}`;
    return mdOut('compose.md', `# Docker Compose Stack\n\n\`\`\`yaml\n${yml}\`\`\``, `Generated compose.yaml (${withDb ? 'App + Postgres 16' : 'Stateless App'}).`, [{ label: 'Services', value: withDb ? '2' : '1' }], yml, 'yaml');
  }

  if (toolId === 'caddyfile_auto_tls_builder') {
    const dom = String(params.domain || 'app.example.com');
    const up = String(params.upstream || '127.0.0.1:3000');
    const cfg = `${dom} {\n  encode zstd gzip\n  header {\n    Strict-Transport-Security "max-age=31536000; includeSubDomains"\n    X-Content-Type-Options "nosniff"\n  }\n  reverse_proxy ${up} {\n    flush_interval -1\n  }\n}\n`;
    return mdOut('caddyfile.md', `# Caddy v2 Auto-TLS Config\n\n\`\`\`caddy\n${cfg}\`\`\``, `Generated SSE-ready Caddyfile for ${dom} -> ${up}.`, [{ label: 'Auto-TLS', value: 'Enabled' }], cfg, 'text');
  }

  if (toolId === 'k8s_deployment_hpa_builder') {
    const app = String(params.app || 'api-gateway').replace(/[^a-z0-9-]/gi, '');
    const img = String(params.image || 'ghcr.io/acme/api:1.0.0');
    const min = Number(params.min_replicas || 2);
    const yml = `apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: ${app}\nspec:\n  replicas: ${min}\n  selector:\n    matchLabels: { app: ${app} }\n  template:\n    metadata:\n      labels: { app: ${app} }\n    spec:\n      securityContext: { runAsNonRoot: true }\n      containers:\n        - name: ${app}\n          image: ${img}\n          resources:\n            requests: { cpu: "100m", memory: "256Mi" }\n            limits: { cpu: "500m", memory: "512Mi" }\n---\napiVersion: autoscaling/v2\nkind: HorizontalPodAutoscaler\nmetadata:\n  name: ${app}-hpa\nspec:\n  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: ${app} }\n  minReplicas: ${min}\n  maxReplicas: ${min * 4}\n`;
    return mdOut('k8s-deployment.md', `# Kubernetes Deployment + HPA\n\n\`\`\`yaml\n${yml}\`\`\``, `Generated non-root Kubernetes Deployment + HPA (${min}–${min * 4} replicas).`, [{ label: 'Replicas', value: `${min}–${min * 4}` }], yml, 'yaml');
  }

  if (toolId === 'linux_chmod_umask_calculator') {
    const oct = String(params.octal || '640').trim();
    if (!/^[0-7]{3}$/.test(oct)) throw new ToolEngineError('Provide a 3-digit octal mode like 755 or 640.', 'INVALID_CHMOD');
    const bits = (d: number) => `${d & 4 ? 'r' : '-'}${d & 2 ? 'w' : '-'}${d & 1 ? 'x' : '-'}`;
    const sym = oct.split('').map((c) => bits(Number(c))).join('');
    const worldWrite = (Number(oct[2]) & 2) !== 0;
    const md = `# Linux chmod Permission Breakdown\n\n- **Octal:** \`${oct}\` · **Symbolic:** \`${sym}\`\n- **Owner:** \`${sym.slice(0, 3)}\` · **Group:** \`${sym.slice(3, 6)}\` · **Others:** \`${sym.slice(6, 9)}\`\n- **Security Verdict:** ${worldWrite ? 'WARNING: World-writable permission — avoid in production!' : 'Safe non-world-writable mode.'}`;
    return mdOut('chmod.md', md, `chmod ${oct} = ${sym} (${worldWrite ? 'World-writable Warning' : 'Safe'}).`, [{ label: 'Symbolic', value: sym }, { label: 'World-Write', value: worldWrite ? 'YES (Risk)' : 'No' }]);
  }

  if (toolId === 'cloud_egress_storage_estimator') {
    const st = Number(params.storage_gb || 500);
    const eg = Number(params.egress_gb || 2000);
    const s3Cost = st * 0.023 + Math.max(0, eg - 100) * 0.09;
    const r2Cost = st * 0.015;
    const savings = Math.max(0, s3Cost - r2Cost);
    const md = `# Cloud Storage & Egress Cost Comparison\n\n- **Traditional S3 + Egress ($0.09/GB):** **$${s3Cost.toFixed(2)}/mo**\n- **Zero-Egress Edge Storage (R2):** **$${r2Cost.toFixed(2)}/mo**\n- **Monthly Savings:** **$${savings.toFixed(2)}/mo** ($${(savings * 12).toFixed(0)}/yr)`;
    return mdOut('cloud-cost.md', md, `Traditional S3 est. $${s3Cost.toFixed(2)}/mo vs Zero-Egress $${r2Cost.toFixed(2)}/mo.`, [{ label: 'S3 Est.', value: `$${s3Cost.toFixed(0)}/mo` }, { label: 'Zero-Egress', value: `$${r2Cost.toFixed(0)}/mo` }]);
  }

  if (toolId === 'backup_retention_gfs_planner') {
    const full = Number(params.full_gb || 25);
    const d = Number(params.daily_keep || 7);
    const w = Number(params.weekly_keep || 4);
    const m = Number(params.monthly_keep || 6);
    const totalGb = full * (1 + m * 0.6 + w * 0.25 + d * 0.1);
    const md = `# 3-2-1 / GFS Backup Retention Plan\n\n- **Total Recovery Points:** ${d + w + m} snapshots\n- **Estimated Deduplicated Storage:** **${totalGb.toFixed(1)} GB**`;
    return mdOut('backup-gfs.md', md, `${d + w + m} GFS restore points require ~${totalGb.toFixed(1)} GB storage.`, [{ label: 'Snapshots', value: String(d + w + m) }, { label: 'Storage', value: `${totalGb.toFixed(1)} GB` }]);
  }

  if (toolId === 'dockerignore_gitignore_kit') {
    const stack = String(params.stack || 'fullstack');
    const ignore = `.git\n.env\n.env.*\n!.env.example\nnode_modules\ndist\n__pycache__\n*.pyc\n.venv\n.playwright-cli\n*.log\n`;
    return mdOut('ignore-kit.md', `# .dockerignore & .gitignore (${stack})\n\n\`\`\`gitignore\n${ignore}\`\`\``, `Generated clean ignore manifest preventing secret and cache bloat.`, [{ label: 'Profile', value: stack }], ignore, 'text');
  }

  if (toolId === 'uptime_sli_error_budget_lab') {
    const reqM = Number(params.monthly_reqs || 10);
    const slo = Number(params.slo_pct || 99.9);
    const totalReqs = reqM * 1_000_000;
    const budget = Math.floor(totalReqs * (1 - slo / 100));
    const md = `# SRE Monthly Error Budget (${slo}% SLO)\n\n- **Total Monthly Requests:** ${totalReqs.toLocaleString()}\n- **Allowed Failed Requests:** **${budget.toLocaleString()}**\n- **Fast-Burn Page Alert (2% in 1h):** ${Math.max(1, Math.round(budget * 0.02)).toLocaleString()} errors/hr`;
    return mdOut('error-budget.md', md, `Monthly error budget is ${budget.toLocaleString()} failed requests at ${slo}% SLO.`, [{ label: 'Error Budget', value: budget.toLocaleString() }, { label: '1h Burn Page', value: Math.max(1, Math.round(budget * 0.02)).toLocaleString() }]);
  }

  if (toolId === 'ports_firewall_ufw_builder') {
    const ssh = Number(params.ssh_port || 22);
    const web = String(params.allow_web || 'yes') === 'yes';
    const script = `sudo ufw default deny incoming\nsudo ufw default allow outgoing\nsudo ufw limit ${ssh}/tcp comment 'Rate-limited SSH'\n${web ? "sudo ufw allow 80/tcp comment 'HTTP'\nsudo ufw allow 443/tcp comment 'HTTPS'\n" : ''}sudo ufw --force enable\nsudo ufw status verbose\n`;
    return mdOut('ufw-rules.md', `# Lockout-Safe UFW Firewall Script\n\n\`\`\`bash\n${script}\`\`\``, `Generated default-deny UFW script with SSH port ${ssh} rate-limited.`, [{ label: 'SSH Port', value: String(ssh) }], script, 'bash');
  }

  if (toolId === 'logrotate_config_builder') {
    const logPath = String(params.log_path || '/var/log/app/*.log');
    const days = Number(params.keep_days || 14);
    const cfg = `${logPath} {\n  daily\n  rotate ${days}\n  compress\n  delaycompress\n  missingok\n  notifempty\n  copytruncate\n}\n`;
    return mdOut('logrotate.md', `# Linux logrotate Config\n\n\`\`\`conf\n${cfg}\`\`\``, `Generated daily gzip logrotate policy retaining ${days} days.`, [{ label: 'Retention', value: `${days}d` }], cfg, 'text');
  }

  if (toolId === 'healthcheck_probe_spec_kit') {
    const port = Number(params.port || 3000);
    const intv = Number(params.interval_sec || 15);
    const yml = `livenessProbe:\n  httpGet: { path: /healthz, port: ${port} }\n  periodSeconds: ${intv}\nreadinessProbe:\n  httpGet: { path: /readyz, port: ${port} }\n  periodSeconds: ${intv}\n`;
    return mdOut('probes.md', `# Liveness & Readiness Probe Contract\n\n\`\`\`yaml\n${yml}\`\`\``, `Built health probe spec on port ${port} every ${intv}s.`, [{ label: 'Interval', value: `${intv}s` }], yml, 'yaml');
  }

  if (toolId === 'semver_changelog_tag_calc') {
    const cur = String(params.current || '1.0.0').replace(/^v/, '').trim();
    const parts = cur.split('.').map(Number);
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n) || n < 0)) throw new ToolEngineError('Expected X.Y.Z SemVer format.', 'INVALID_SEMVER');
    const bump = String(params.bump || 'minor');
    const next = bump === 'major' ? `${parts[0] + 1}.0.0` : bump === 'patch' ? `${parts[0]}.${parts[1]}.${parts[2] + 1}` : `${parts[0]}.${parts[1] + 1}.0`;
    const cmd = `git tag -a v${next} -m "Release v${next}" && git push origin v${next}`;
    return mdOut('semver.md', `# Next SemVer Release: \`v${next}\`\n\n- **Previous:** \`v${cur}\` -> **Next (${bump}):** \`v${next}\`\n\n\`\`\`bash\n${cmd}\n\`\`\``, `Bumped ${cur} -> v${next} (${bump}).`, [{ label: 'Next Tag', value: `v${next}` }], cmd, 'bash');
  }

  if (toolId === 'dns_ttl_cutover_planner') {
    const dom = String(params.domain || 'app.example.com');
    const ip = String(params.new_ip || '203.0.113.42');
    const md = `# Zero-Downtime DNS Cutover Plan — ${dom}\n\n1. **T-48h:** Lower A/CNAME TTL for \`${dom}\` to \`60\` seconds.\n2. **T-1h:** Pre-provision TLS certificates on \`${ip}\`.\n3. **T-0:** Update DNS A record to \`${ip}\` and verify via \`dig +short ${dom} @1.1.1.1\`.\n4. **T+24h:** Restore TTL to \`3600\` seconds after zero errors confirmed.`;
    return mdOut('dns-cutover.md', md, `Built zero-downtime DNS migration runbook for ${dom} -> ${ip}.`, [{ label: 'Target IP', value: ip }]);
  }

  if (toolId === 'container_memory_limit_sizer') {
    const peak = Number(params.peak_mb || 380);
    const reps = Number(params.replicas || 3);
    const req = Math.ceil((peak * 1.1) / 32) * 32;
    const lim = Math.ceil((peak * 1.35) / 64) * 64;
    const md = `# Container Memory Sizing\n\n- **Request / Pod:** **${req} MiB**\n- **Limit / Pod (+35% OOM headroom):** **${lim} MiB**\n- **Total Cluster Footprint (${reps} pods):** **${((lim * reps) / 1024).toFixed(2)} GiB**`;
    return mdOut('container-sizing.md', md, `Set memory request ${req}Mi / limit ${lim}Mi (${reps} pods).`, [{ label: 'Request', value: `${req} MiB` }, { label: 'Limit', value: `${lim} MiB` }]);
  }

  // =========================================================================
  // CATEGORY 23: DATA SCIENCE, CSV & ANALYTICS
  // =========================================================================
  if (toolId === 'dataset_quality_profiler') {
    const rows = parseCsvRows(getUploadOrText(params, 'csv_text'));
    if (rows.length < 2) throw new ToolEngineError('Provide CSV header and at least 1 row.', 'EMPTY_CSV');
    const headers = rows[0];
    const data = rows.slice(1);
    const seen = new Set<string>();
    let dupes = 0;
    for (const r of data) { const k = r.join('|'); if (seen.has(k)) dupes++; seen.add(k); }
    const colStats = headers.map((h, ci) => {
      const vals = data.map((r) => r[ci] ?? '');
      const missing = vals.filter((v) => v === '').length;
      const nonNull = vals.filter((v) => v !== '');
      const numeric = nonNull.length > 0 && nonNull.every((v) => !Number.isNaN(Number(v)));
      return { h, type: numeric ? 'numeric' : 'string', missing, unique: new Set(nonNull).size };
    });
    const md = `# Dataset Quality Profile\n\n- **Rows:** ${data.length} · **Columns:** ${headers.length} · **Exact Duplicate Rows:** ${dupes}\n\n| Column | Inferred Type | Missing | Unique |\n|---|---|---|---|\n${colStats.map((c) => `| \`${c.h}\` | ${c.type} | ${c.missing} | ${c.unique} |`).join('\n')}`;
    return mdOut('dataset-profile.md', md, `Profiled ${data.length} rows × ${headers.length} columns (${dupes} duplicate(s)).`, [
      { label: 'Rows', value: String(data.length) },
      { label: 'Columns', value: String(headers.length) },
      { label: 'Duplicates', value: String(dupes) },
    ]);
  }

  if (toolId === 'csv_json_sql_multi_converter') {
    const rows = parseCsvRows(getUploadOrText(params, 'csv_text'));
    if (rows.length < 2) throw new ToolEngineError('Provide CSV header + data rows.', 'EMPTY_CSV');
    const [hdr, ...body] = rows;
    const objs = body.map((r) => Object.fromEntries(hdr.map((h, i) => [h, r[i] ?? ''])));
    const json = JSON.stringify(objs, null, 2);
    const mdTable = `| ${hdr.join(' | ')} |\n|${hdr.map(() => '---').join('|')}|\n${body.map((r) => `| ${r.join(' | ')} |`).join('\n')}`;
    return mdOut('csv-converted.md', `# Converted CSV (${body.length} rows)\n\n${mdTable}\n\n## JSON\n\`\`\`json\n${json}\n\`\`\``, `Converted ${body.length} CSV rows to JSON and Markdown table.`, [{ label: 'Rows', value: String(body.length) }], json, 'json');
  }

  if (toolId === 'summary_stats_percentiles_lab') {
    const nums = parseNums(String(params.numbers || '')).sort((a, b) => a - b);
    const n = nums.length;
    const mean = nums.reduce((s, v) => s + v, 0) / n;
    const variance = nums.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / n;
    const std = Math.sqrt(variance);
    const pct = (p: number) => nums[Math.min(n - 1, Math.floor((p / 100) * n))];
    const md = `# Summary Statistics (n=${n})\n\n- **Mean:** ${mean.toFixed(2)} · **Median (P50):** ${pct(50)}\n- **StdDev (Pop):** ${std.toFixed(2)} · **Min / Max:** ${nums[0]} / ${nums[n - 1]}\n- **P90:** ${pct(90)} · **P95:** ${pct(95)} · **P99:** ${pct(99)}`;
    return mdOut('summary-stats.md', md, `Mean ${mean.toFixed(2)}, Median ${pct(50)}, P95 ${pct(95)} across ${n} values.`, [
      { label: 'Mean', value: mean.toFixed(2) },
      { label: 'Median', value: String(pct(50)) },
      { label: 'P95', value: String(pct(95)) },
    ]);
  }

  if (toolId === 'csv_pivot_aggregator_engine') {
    const rows = parseCsvRows(getUploadOrText(params, 'csv_text'));
    if (rows.length < 2) throw new ToolEngineError('Provide CSV data.', 'EMPTY_CSV');
    const hdr = rows[0];
    const gIdx = Math.max(0, hdr.indexOf(String(params.group_col || hdr[0])));
    const mIdx = Math.max(0, hdr.indexOf(String(params.metric_col || hdr[1] || hdr[0])));
    const map = new Map<string, number[]>();
    for (const r of rows.slice(1)) {
      const k = r[gIdx] || '(blank)';
      const v = Number(r[mIdx] || 0);
      if (!Number.isNaN(v)) {
        const arr = map.get(k) || [];
        arr.push(v);
        map.set(k, arr);
      }
    }
    const outRows = Array.from(map.entries()).map(([k, vals]) => {
      const sum = vals.reduce((s, x) => s + x, 0);
      return { k, count: vals.length, sum, avg: sum / vals.length };
    }).sort((a, b) => b.sum - a.sum);
    const md = `# Pivot Aggregation (${hdr[gIdx]} -> ${hdr[mIdx]})\n\n| Group | Count | Sum | Average |\n|---|---|---|---|\n${outRows.map((r) => `| ${r.k} | ${r.count} | ${r.sum.toLocaleString()} | ${r.avg.toFixed(2)} |`).join('\n')}`;
    return mdOut('pivot-summary.md', md, `Aggregated ${rows.length - 1} rows into ${outRows.length} groups.`, [{ label: 'Groups', value: String(outRows.length) }]);
  }

  if (toolId === 'side_by_side_html_text_diff') {
    const left = String(params.left_text || '').split(/\r?\n/);
    const right = String(params.right_text || '').split(/\r?\n/);
    const maxLen = Math.max(left.length, right.length);
    let changes = 0;
    const trs = Array.from({ length: maxLen }, (_, i) => {
      const a = left[i] ?? '';
      const b = right[i] ?? '';
      const diff = a !== b;
      if (diff) changes++;
      return `<tr><td style="background:${diff ? '#3B1D24' : '#0B1326'}">${escapeHtml(a)}</td><td style="background:${diff ? '#102A23' : '#0B1326'}">${escapeHtml(b)}</td></tr>`;
    }).join('');
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>Side-by-Side Diff</title><style>body{font-family:monospace;background:#060C1A;color:#F8FAFC;margin:0;padding:24px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{padding:8px 12px;border:1px solid #1E293B;width:50%;text-align:left}</style></head><body><table><thead><tr><th>Original</th><th>Updated</th></tr></thead><tbody>${trs}</tbody></table></body></html>`;
    return {
      stages: [{ key: 'diff', label: 'Computing line-by-line HTML diff' }],
      result: { summary: `Rendered side-by-side HTML diff (${changes} modified line(s)).`, preview_kind: 'html', preview_html: html, code: html, code_language: 'html', metrics: [{ label: 'Changed Lines', value: String(changes) }, { label: 'Total Lines', value: String(maxLen) }] },
      artifacts: [{ filename: 'side-by-side-diff.html', content: html, mimeType: 'text/html', previewKind: 'html', label: 'Diff HTML' }],
    };
  }

  if (toolId === 'csv_deduplicator_cleaner') {
    const rows = parseCsvRows(getUploadOrText(params, 'csv_text'));
    if (rows.length < 1) throw new ToolEngineError('CSV input is empty.', 'EMPTY_CSV');
    const [hdr, ...body] = rows;
    const seen = new Set<string>();
    const clean: string[][] = [];
    for (const r of body) {
      const key = r.join('\x00');
      if (!seen.has(key)) { seen.add(key); clean.push(r); }
    }
    const csv = [hdr, ...clean].map((r) => r.join(',')).join('\n');
    return mdOut('deduped.md', `# Cleaned CSV (${body.length - clean.length} duplicate(s) removed)\n\n\`\`\`csv\n${csv}\n\`\`\``, `Removed ${body.length - clean.length} duplicate row(s); kept ${clean.length} unique rows.`, [{ label: 'Removed', value: String(body.length - clean.length) }, { label: 'Kept', value: String(clean.length) }], csv, 'csv', [{ filename: 'cleaned.csv', content: csv, mimeType: 'text/csv', previewKind: 'text', label: 'Download Clean CSV' }]);
  }

  if (toolId === 'ab_test_significance_calc') {
    const nA = Math.max(1, Number(params.vis_a || 5000));
    const cA = Math.min(nA, Number(params.conv_a || 220));
    const nB = Math.max(1, Number(params.vis_b || 5000));
    const cB = Math.min(nB, Number(params.conv_b || 275));
    const pA = cA / nA, pB = cB / nB;
    const pooled = (cA + cB) / (nA + nB);
    const se = Math.sqrt(Math.max(1e-12, pooled * (1 - pooled) * (1 / nA + 1 / nB)));
    const z = (pB - pA) / se;
    const pVal = 2 * (1 - normalCdf(Math.abs(z)));
    const lift = pA > 0 ? ((pB - pA) / pA) * 100 : 0;
    const sig = pVal < 0.05;
    const md = `# A/B Test Two-Proportion Z-Test\n\n- **Control Rate (A):** ${(pA * 100).toFixed(2)}% · **Variant Rate (B):** ${(pB * 100).toFixed(2)}%\n- **Relative Lift:** **${lift >= 0 ? '+' : ''}${lift.toFixed(2)}%**\n- **Z-Score:** ${z.toFixed(3)} · **Two-Tailed p-value:** **${pVal.toFixed(4)}**\n- **Result:** ${sig ? 'STATISTICALLY SIGNIFICANT (p < 0.05)' : 'NOT SIGNIFICANT YET (p >= 0.05)'}`;
    return mdOut('ab-test.md', md, `Lift ${lift >= 0 ? '+' : ''}${lift.toFixed(1)}% (p=${pVal.toFixed(4)} — ${sig ? 'Significant' : 'Not Significant'}).`, [
      { label: 'Lift', value: `${lift >= 0 ? '+' : ''}${lift.toFixed(1)}%` },
      { label: 'p-value', value: pVal.toFixed(4) },
      { label: '95% Sig.', value: sig ? 'Yes' : 'No' },
    ]);
  }

  if (toolId === 'correlation_linear_regression') {
    const pts = String(params.pairs_text || '').split(/\r?\n/).map((l) => l.split(/[,\s]+/).map(Number)).filter((p) => p.length >= 2 && !Number.isNaN(p[0]) && !Number.isNaN(p[1]));
    if (pts.length < 2) throw new ToolEngineError('Provide at least 2 (x, y) data points.', 'INSUFFICIENT_POINTS');
    const n = pts.length;
    const mx = pts.reduce((s, p) => s + p[0], 0) / n;
    const my = pts.reduce((s, p) => s + p[1], 0) / n;
    let num = 0, dx2 = 0, dy2 = 0;
    for (const [x, y] of pts) { num += (x - mx) * (y - my); dx2 += (x - mx) ** 2; dy2 += (y - my) ** 2; }
    const slope = dx2 ? num / dx2 : 0;
    const intercept = my - slope * mx;
    const r = dx2 && dy2 ? num / Math.sqrt(dx2 * dy2) : 0;
    const md = `# Ordinary Least Squares Regression\n\n- **Equation:** \`y = ${slope.toFixed(4)}x + ${intercept.toFixed(4)}\`\n- **Pearson r:** **${r.toFixed(4)}** · **R²:** **${(r * r).toFixed(4)}** (n=${n})`;
    return mdOut('linear-regression.md', md, `Fitted y = ${slope.toFixed(2)}x + ${intercept.toFixed(2)} (R² = ${(r * r).toFixed(3)}).`, [{ label: 'Pearson r', value: r.toFixed(3) }, { label: 'R²', value: (r * r).toFixed(3) }]);
  }

  if (toolId === 'outlier_iqr_zscore_detector') {
    const nums = parseNums(String(params.numbers || '')).sort((a, b) => a - b);
    const q1 = nums[Math.floor(nums.length * 0.25)];
    const q3 = nums[Math.floor(nums.length * 0.75)];
    const iqr = q3 - q1;
    const lo = q1 - 1.5 * iqr, hi = q3 + 1.5 * iqr;
    const outliers = nums.filter((v) => v < lo || v > hi);
    const md = `# Tukey 1.5×IQR Outlier Audit\n\n- **Q1:** ${q1} · **Q3:** ${q3} · **IQR:** ${iqr}\n- **Normal Fence:** [${lo.toFixed(2)}, ${hi.toFixed(2)}]\n- **Outliers Detected (${outliers.length}):** ${outliers.join(', ') || 'None'}`;
    return mdOut('outliers.md', md, `Detected ${outliers.length} outlier(s) outside [${lo.toFixed(1)}, ${hi.toFixed(1)}].`, [{ label: 'Outliers', value: String(outliers.length) }, { label: 'IQR', value: String(iqr) }]);
  }

  if (toolId === 'cohort_retention_matrix_svg') {
    const rows = String(params.cohorts_text || '').split(/\r?\n/).map((l) => l.split(',').map((s) => s.trim())).filter((r) => r.length >= 2);
    const cols = Math.max(...rows.map((r) => r.length - 1));
    const h = 76 + rows.length * 46;
    const cells = rows.map((r, ri) => {
      const y = 52 + ri * 46;
      return `<text x="20" y="${y + 24}" font-family="Plus Jakarta Sans,sans-serif" font-size="13" fill="#CBD5E1">${escapeHtml(r[0])}</text>` +
        r.slice(1).map((v, ci) => {
          const pct = Math.max(0, Math.min(100, Number(v) || 0));
          const alpha = (0.15 + (pct / 100) * 0.85).toFixed(2);
          return `<rect x="${100 + ci * 116}" y="${y}" width="106" height="36" rx="8" fill="#2563EB" fill-opacity="${alpha}"/><text x="${153 + ci * 116}" y="${y + 23}" text-anchor="middle" font-family="monospace" font-size="13" font-weight="700" fill="#FFFFFF">${pct}%</text>`;
        }).join('');
    }).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${120 + cols * 116} ${h}"><rect width="${120 + cols * 116}" height="${h}" rx="14" fill="#060C1A"/><text x="20" y="32" font-family="Outfit,sans-serif" font-size="16" font-weight="700" fill="#F8FAFC">Cohort Retention Heatmap</text>${cells}</svg>`;
    return {
      stages: [{ key: 'render', label: 'Rendering cohort heatmap SVG' }],
      result: { summary: `Rendered ${rows.length}×${cols} cohort retention heatmap SVG.`, preview_kind: 'svg', preview_svg: svg, code: svg, code_language: 'xml', metrics: [{ label: 'Cohorts', value: String(rows.length) }] },
      artifacts: [{ filename: 'cohort-heatmap.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Heatmap SVG' }],
    };
  }

  if (toolId === 'funnel_dropoff_analyzer') {
    const stages = String(params.stages_text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const [name, c] = l.split('|').map((x) => x.trim());
      return { name: name || 'Stage', count: Math.max(0, Number(c || 0)) };
    });
    const top = Math.max(1, stages[0]?.count || 1);
    const overall = ((stages[stages.length - 1]?.count || 0) / top) * 100;
    const rows = stages.map((s, i) => {
      const stepPct = i === 0 ? 100 : (s.count / Math.max(1, stages[i - 1].count)) * 100;
      return `| ${s.name} | ${s.count.toLocaleString()} | ${stepPct.toFixed(1)}% | ${((s.count / top) * 100).toFixed(1)}% |`;
    });
    const md = `# Funnel Conversion Audit\n\n| Stage | Users | Step Conv. | Cumulative |\n|---|---|---|---|\n${rows.join('\n')}`;
    return mdOut('funnel-audit.md', md, `End-to-end funnel conversion is ${overall.toFixed(1)}% across ${stages.length} stages.`, [{ label: 'Overall Conv.', value: `${overall.toFixed(1)}%` }]);
  }

  if (toolId === 'moving_average_smoother') {
    const vals = parseNums(String(params.values || ''));
    const w = Math.max(2, Math.min(vals.length, Number(params.window || 3)));
    const alpha = 2 / (w + 1);
    let ema = vals[0];
    const rows = vals.map((v, i) => {
      const slice = vals.slice(Math.max(0, i - w + 1), i + 1);
      const sma = slice.reduce((s, x) => s + x, 0) / slice.length;
      ema = i === 0 ? v : alpha * v + (1 - alpha) * ema;
      return `| t=${i + 1} | ${v} | ${sma.toFixed(2)} | ${ema.toFixed(2)} |`;
    });
    const md = `# Moving Average Smoother (Window=${w})\n\n| Period | Raw | SMA(${w}) | EMA(${w}) |\n|---|---|---|---|\n${rows.join('\n')}`;
    return mdOut('moving-avg.md', md, `Smoothed ${vals.length} observations using window ${w} SMA & EMA.`, [{ label: 'Points', value: String(vals.length) }, { label: 'Latest EMA', value: ema.toFixed(2) }]);
  }

  if (toolId === 'sample_size_power_calculator') {
    const p1 = Number(params.baseline_pct || 5) / 100;
    const lift = Number(params.rel_lift_pct || 15) / 100;
    const p2 = Math.min(0.99, p1 * (1 + lift));
    const pBar = (p1 + p2) / 2;
    const nPerVar = Math.ceil(Math.pow(1.96 * Math.sqrt(2 * pBar * (1 - pBar)) + 0.84 * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2)), 2) / Math.max(1e-9, Math.pow(p2 - p1, 2)));
    const md = `# Experiment Sample Size (80% Power · 95% CI)\n\n- **Baseline:** ${(p1 * 100).toFixed(1)}% -> **Target:** ${(p2 * 100).toFixed(2)}%\n- **Required Per Variant:** **${nPerVar.toLocaleString()} visitors**\n- **Total 2-Way Test Traffic:** **${(nPerVar * 2).toLocaleString()} visitors**`;
    return mdOut('sample-size.md', md, `Need ${nPerVar.toLocaleString()} visitors per variant (${(nPerVar * 2).toLocaleString()} total).`, [{ label: 'Per Variant', value: nPerVar.toLocaleString() }, { label: 'Total Traffic', value: (nPerVar * 2).toLocaleString() }]);
  }

  if (toolId === 'histogram_bin_chart_svg') {
    const nums = parseNums(String(params.numbers || ''));
    const bins = Math.max(3, Math.min(12, Number(params.bins || 6)));
    const lo = Math.min(...nums), hi = Math.max(...nums);
    const width = Math.max(1e-6, (hi - lo) / bins);
    const counts = new Array<number>(bins).fill(0);
    for (const v of nums) counts[Math.min(bins - 1, Math.floor((v - lo) / width))] += 1;
    const maxC = Math.max(1, ...counts);
    const bw = 620 / bins;
    const bars = counts.map((c, i) => {
      const h = (c / maxC) * 190;
      const x = 50 + i * bw;
      return `<rect x="${(x + 4).toFixed(1)}" y="${(240 - h).toFixed(1)}" width="${(bw - 8).toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="#2563EB"/><text x="${(x + bw / 2).toFixed(1)}" y="262" text-anchor="middle" font-family="monospace" font-size="10" fill="#94A3B8">${(lo + i * width).toFixed(0)}</text>`;
    }).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 290"><rect width="720" height="290" rx="14" fill="#060C1A"/><text x="50" y="34" font-family="Outfit,sans-serif" font-size="16" font-weight="700" fill="#F8FAFC">Distribution Histogram (n=${nums.length}, ${bins} bins)</text>${bars}</svg>`;
    return {
      stages: [{ key: 'render', label: 'Rendering histogram SVG' }],
      result: { summary: `Rendered ${bins}-bin histogram SVG for ${nums.length} values.`, preview_kind: 'svg', preview_svg: svg, code: svg, code_language: 'xml', metrics: [{ label: 'Values', value: String(nums.length) }, { label: 'Bins', value: String(bins) }] },
      artifacts: [{ filename: 'histogram.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Histogram SVG' }],
    };
  }

  if (toolId === 'json_array_to_csv_flattener') {
    let arr: unknown;
    try { arr = JSON.parse(String(params.json_array || '[]')); } catch { throw new ToolEngineError('Invalid JSON array.', 'INVALID_JSON'); }
    if (!Array.isArray(arr) || arr.length === 0) throw new ToolEngineError('Expected a non-empty JSON array.', 'EMPTY_ARRAY');
    const flatten = (o: unknown, p = ''): Record<string, string> => {
      if (!o || typeof o !== 'object' || Array.isArray(o)) return { [p || 'value']: String(o ?? '') };
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
        Object.assign(out, flatten(v, p ? `${p}.${k}` : k));
      }
      return out;
    };
    const flatRows = arr.map((item) => flatten(item));
    const cols = Array.from(new Set(flatRows.flatMap((r) => Object.keys(r))));
    const csv = [cols.join(','), ...flatRows.map((r) => cols.map((c) => `"${(r[c] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    return mdOut('flattened.md', `# Flattened JSON -> CSV (${flatRows.length} rows × ${cols.length} cols)\n\n\`\`\`csv\n${csv}\n\`\`\``, `Flattened ${flatRows.length} nested JSON objects into ${cols.length} CSV columns.`, [{ label: 'Columns', value: String(cols.length) }], csv, 'csv', [{ filename: 'flattened.csv', content: csv, mimeType: 'text/csv', previewKind: 'text', label: 'Download CSV' }]);
  }

  if (toolId === 'kpi_sparkline_svg_generator') {
    const lbl = escapeHtml(String(params.label || 'Metric'));
    const vals = parseNums(String(params.series || '10,20,30'));
    const accent = String(params.accent || '#2563EB');
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const span = Math.max(1e-6, hi - lo);
    const pts = vals.map((v, i) => `${(32 + (i / Math.max(1, vals.length - 1)) * 416).toFixed(1)},${(138 - ((v - lo) / span) * 78).toFixed(1)}`).join(' ');
    const delta = vals[0] ? ((vals[vals.length - 1] - vals[0]) / Math.abs(vals[0])) * 100 : 0;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 176"><rect width="480" height="176" rx="14" fill="#060C1A"/><text x="32" y="34" font-family="Plus Jakarta Sans,sans-serif" font-size="13" fill="#94A3B8">${lbl}</text><text x="448" y="34" text-anchor="end" font-family="monospace" font-size="14" font-weight="700" fill="${delta >= 0 ? '#10B981' : '#EF4444'}">${delta >= 0 ? '+' : ''}${delta.toFixed(1)}%</text><polyline fill="none" stroke="${accent}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/></svg>`;
    return {
      stages: [{ key: 'render', label: 'Rendering sparkline SVG' }],
      result: { summary: `Rendered KPI sparkline SVG (${delta >= 0 ? '+' : ''}${delta.toFixed(1)}% delta).`, preview_kind: 'svg', preview_svg: svg, code: svg, code_language: 'xml', metrics: [{ label: 'Latest', value: String(vals[vals.length - 1]) }, { label: 'Delta', value: `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}%` }] },
      artifacts: [{ filename: 'kpi-sparkline.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Sparkline SVG' }],
    };
  }

  if (toolId === 'confusion_matrix_ml_metrics') {
    const tp = Number(params.tp || 0), fp = Number(params.fp || 0), fn = Number(params.fn || 0), tn = Number(params.tn || 0);
    const acc = (tp + tn) / Math.max(1, tp + fp + fn + tn);
    const prec = tp / Math.max(1, tp + fp);
    const rec = tp / Math.max(1, tp + fn);
    const f1 = (2 * prec * rec) / Math.max(1e-9, prec + rec);
    const md = `# Binary Classification Metrics\n\n- **F1 Score:** **${(f1 * 100).toFixed(2)}%**\n- **Precision:** ${(prec * 100).toFixed(2)}% · **Recall:** ${(rec * 100).toFixed(2)}%\n- **Accuracy:** ${(acc * 100).toFixed(2)}%`;
    return mdOut('ml-metrics.md', md, `F1 ${(f1 * 100).toFixed(1)}% (Precision ${(prec * 100).toFixed(1)}%, Recall ${(rec * 100).toFixed(1)}%).`, [
      { label: 'F1 Score', value: `${(f1 * 100).toFixed(1)}%` },
      { label: 'Precision', value: `${(prec * 100).toFixed(1)}%` },
      { label: 'Recall', value: `${(rec * 100).toFixed(1)}%` },
    ]);
  }

  if (toolId === 'pareto_80_20_ranker') {
    const items = String(params.items_text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const [name, v] = l.split('|').map((x) => x.trim());
      return { name: name || 'Item', val: Math.max(0, Number(v || 0)) };
    }).sort((a, b) => b.val - a.val);
    const total = Math.max(1, items.reduce((s, i) => s + i.val, 0));
    let cum = 0;
    const rows = items.map((i) => {
      cum += i.val;
      const pct = (cum / total) * 100;
      return `| ${i.name} | ${i.val} | ${pct.toFixed(1)}% | ${pct <= 82 ? 'Vital Few (Top 80%)' : 'Long Tail'} |`;
    });
    const md = `# Pareto 80/20 Priority Ranking\n\n| Item | Impact | Cumulative % | Bucket |\n|---|---|---|---|\n${rows.join('\n')}`;
    return mdOut('pareto-80-20.md', md, `Ranked ${items.length} drivers (total impact ${total}).`, [{ label: 'Top Driver', value: items[0]?.name || 'N/A' }]);
  }

  if (toolId === 'weighted_decision_matrix') {
    const rows = String(params.options_text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const [name, c, s, f] = l.split('|').map((x) => x.trim());
      const score = Number(c || 0) * 0.3 + Number(s || 0) * 0.35 + Number(f || 0) * 0.35;
      return { name, score };
    }).sort((a, b) => b.score - a.score);
    const md = `# Weighted Decision Matrix\n\n| Rank | Option | Weighted Score (out of 10) |\n|---|---|---|\n${rows.map((r, i) => `| #${i + 1} | **${r.name}** | ${r.score.toFixed(2)} |`).join('\n')}`;
    return mdOut('decision-matrix.md', md, `Top-ranked option: "${rows[0]?.name}" (${rows[0]?.score.toFixed(2)}/10).`, [{ label: 'Winner', value: rows[0]?.name || 'N/A' }]);
  }

  if (toolId === 'data_dictionary_schema_md') {
    const rows = parseCsvRows(getUploadOrText(params, 'csv_text'));
    if (rows.length < 2) throw new ToolEngineError('Provide CSV header + sample rows.', 'EMPTY_CSV');
    const [hdr, ...body] = rows;
    const md = `# Auto-Generated Data Dictionary\n\n| Field | Inferred Type | Sample Value | Description |\n|---|---|---|---|\n${hdr.map((h, i) => {
      const sample = body[0]?.[i] ?? '';
      const tp = /^\d{4}-\d{2}-\d{2}/.test(sample) ? 'date' : /^-?\d+(\.\d+)?$/.test(sample) ? 'number' : 'string';
      return `| \`${h}\` | ${tp} | \`${sample}\` | Business definition for ${h} |`;
    }).join('\n')}`;
    return mdOut('data-dictionary.md', md, `Documented ${hdr.length} dataset fields from CSV sample.`, [{ label: 'Fields', value: String(hdr.length) }]);
  }

  // =========================================================================
  // CATEGORY 24: FINANCE, BUSINESS & E-COMMERCE MATH
  // =========================================================================
  if (toolId === 'saas_mrr_ltv_cac_engine') {
    const arpa = Number(params.arpa || 99);
    const cust = Number(params.customers || 240);
    const churn = Math.max(0.1, Number(params.churn_pct || 3)) / 100;
    const cac = Math.max(1, Number(params.cac || 480));
    const mrr = arpa * cust;
    const arr = mrr * 12;
    const ltv = (arpa * 0.8) / churn; // 80% SaaS gross margin
    const ratio = ltv / cac;
    const payback = cac / (arpa * 0.8);
    const md = `# SaaS Unit Economics Report\n\n- **MRR:** $${mrr.toLocaleString()} · **ARR:** **$${arr.toLocaleString()}**\n- **Gross-Margin LTV (80% GM):** **$${Math.round(ltv).toLocaleString()}**\n- **LTV : CAC Ratio:** **${ratio.toFixed(2)}x** (${ratio >= 3 ? 'Healthy >=3x' : 'Needs Improvement <3x'})\n- **CAC Payback:** **${payback.toFixed(1)} months**`;
    return mdOut('saas-metrics.md', md, `ARR $${arr.toLocaleString()} · LTV:CAC ${ratio.toFixed(2)}x · Payback ${payback.toFixed(1)} mo.`, [
      { label: 'ARR', value: `$${arr.toLocaleString()}` },
      { label: 'LTV : CAC', value: `${ratio.toFixed(2)}x` },
      { label: 'Payback', value: `${payback.toFixed(1)} mo` },
    ]);
  }

  if (toolId === 'loan_emi_amortization_engine') {
    const P = Number(params.principal || 250000);
    const r = Number(params.annual_rate || 6.5) / 100 / 12;
    const n = Number(params.years || 15) * 12;
    const emi = r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const totalPaid = emi * n;
    const totalInt = totalPaid - P;
    const md = `# Loan EMI & Amortization Summary\n\n- **Monthly EMI:** **$${emi.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}**\n- **Total Repayment (${n} mo):** $${Math.round(totalPaid).toLocaleString()}\n- **Total Interest Cost:** $${Math.round(totalInt).toLocaleString()} (${((totalInt / P) * 100).toFixed(1)}% of principal)`;
    return mdOut('loan-emi.md', md, `Monthly EMI $${emi.toFixed(2)} · Total Interest $${Math.round(totalInt).toLocaleString()}.`, [
      { label: 'Monthly EMI', value: `$${emi.toFixed(2)}` },
      { label: 'Total Interest', value: `$${Math.round(totalInt).toLocaleString()}` },
      { label: 'Total Paid', value: `$${Math.round(totalPaid).toLocaleString()}` },
    ]);
  }

  if (toolId === 'profit_margin_markup_breakeven') {
    const cost = Number(params.unit_cost || 28);
    const price = Number(params.unit_price || 79);
    const fixed = Number(params.fixed_costs || 8500);
    const profit = price - cost;
    const margin = (profit / Math.max(1, price)) * 100;
    const markup = (profit / Math.max(1, cost)) * 100;
    const breakEvenUnits = profit > 0 ? Math.ceil(fixed / profit) : Infinity;
    const md = `# Margin, Markup & Break-Even Analysis\n\n- **Gross Profit / Unit:** $${profit.toFixed(2)}\n- **Gross Margin:** **${margin.toFixed(1)}%** · **Markup:** **${markup.toFixed(1)}%**\n- **Break-Even Volume:** **${Number.isFinite(breakEvenUnits) ? `${breakEvenUnits.toLocaleString()} units/mo` : 'Unreachable (Price <= Cost)'}**`;
    return mdOut('margin-breakeven.md', md, `Gross margin ${margin.toFixed(1)}% (markup ${markup.toFixed(1)}%), break-even ${breakEvenUnits} units/mo.`, [
      { label: 'Gross Margin', value: `${margin.toFixed(1)}%` },
      { label: 'Markup', value: `${markup.toFixed(1)}%` },
      { label: 'Break-Even', value: Number.isFinite(breakEvenUnits) ? `${breakEvenUnits} units` : 'N/A' },
    ]);
  }

  if (toolId === 'compound_interest_growth_svg') {
    const init = Number(params.initial || 10000);
    const mo = Number(params.monthly || 750);
    const rate = Number(params.annual_pct || 8) / 100 / 12;
    const yrs = Number(params.years || 15);
    let bal = init;
    const points: Array<{ yr: number; bal: number; dep: number }> = [{ yr: 0, bal: init, dep: init }];
    for (let y = 1; y <= yrs; y++) {
      for (let m = 0; m < 12; m++) bal = bal * (1 + rate) + mo;
      points.push({ yr: y, bal, dep: init + mo * 12 * y });
    }
    const final = points[points.length - 1];
    const maxV = Math.max(1, final.bal);
    const poly = points.map((p, i) => `${(50 + (i / yrs) * 620).toFixed(1)},${(230 - (p.bal / maxV) * 170).toFixed(1)}`).join(' ');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 280"><rect width="720" height="280" rx="14" fill="#060C1A"/><text x="50" y="34" font-family="Outfit,sans-serif" font-size="16" font-weight="700" fill="#F8FAFC">Compound Growth (${yrs} yrs) — $${Math.round(final.bal).toLocaleString()}</text><polyline fill="none" stroke="#60A5FA" stroke-width="3.5" points="${poly}"/></svg>`;
    return {
      stages: [{ key: 'calc', label: 'Computing monthly compounding curve' }],
      result: { summary: `Projected balance $${Math.round(final.bal).toLocaleString()} ($${Math.round(final.dep).toLocaleString()} deposited + $${Math.round(final.bal - final.dep).toLocaleString()} interest).`, preview_kind: 'svg', preview_svg: svg, code: svg, code_language: 'xml', metrics: [{ label: 'Ending Balance', value: `$${Math.round(final.bal).toLocaleString()}` }, { label: 'Interest Earned', value: `$${Math.round(final.bal - final.dep).toLocaleString()}` }] },
      artifacts: [{ filename: 'compound-growth.svg', content: svg, mimeType: 'image/svg+xml', previewKind: 'svg', label: 'Growth Chart SVG' }],
    };
  }

  if (toolId === 'startup_burn_runway_planner') {
    const cash = Number(params.cash || 480000);
    const rev = Number(params.monthly_rev || 32000);
    const exp = Number(params.monthly_exp || 68000);
    const netBurn = exp - rev;
    const months = netBurn <= 0 ? Infinity : cash / netBurn;
    const md = `# Cash Burn & Runway Projection\n\n- **Monthly Net Burn:** ${netBurn <= 0 ? `Cash-Flow Positive (+$${Math.abs(netBurn).toLocaleString()}/mo)` : `$${netBurn.toLocaleString()}/mo`}\n- **Estimated Runway:** **${Number.isFinite(months) ? `${months.toFixed(1)} months` : 'Infinite (Default Alive)'}**`;
    return mdOut('runway.md', md, Number.isFinite(months) ? `Runway is ${months.toFixed(1)} months at $${netBurn.toLocaleString()}/mo net burn.` : 'Business is cash-flow positive (infinite runway).', [{ label: 'Net Burn', value: `$${netBurn.toLocaleString()}/mo` }, { label: 'Runway', value: Number.isFinite(months) ? `${months.toFixed(1)} mo` : 'Default Alive' }]);
  }

  if (toolId === 'ecommerce_roas_mer_calc') {
    const aov = Number(params.aov || 95);
    const cogsPct = Number(params.cogs_pct || 38) / 100;
    const cpa = Number(params.ad_cpa || 26);
    const grossMargin = 1 - cogsPct;
    const beRoas = 1 / Math.max(0.05, grossMargin);
    const actualRoas = aov / Math.max(0.01, cpa);
    const netOrder = aov * grossMargin - cpa;
    const md = `# E-Commerce ROAS & Contribution Profit\n\n- **Break-Even ROAS:** **${beRoas.toFixed(2)}x**\n- **Actual ROAS:** **${actualRoas.toFixed(2)}x**\n- **Net Profit / Order:** **$${netOrder.toFixed(2)}** (${netOrder >= 0 ? 'Profitable' : 'Loss-Making'})`;
    return mdOut('roas-audit.md', md, `Actual ROAS ${actualRoas.toFixed(2)}x vs Break-Even ${beRoas.toFixed(2)}x ($${netOrder.toFixed(2)}/order).`, [{ label: 'Actual ROAS', value: `${actualRoas.toFixed(2)}x` }, { label: 'Break-Even', value: `${beRoas.toFixed(2)}x` }, { label: 'Net / Order', value: `$${netOrder.toFixed(2)}` }]);
  }

  if (toolId === 'saas_net_dollar_retention') {
    const start = Math.max(1, Number(params.start_mrr || 50000));
    const exp = Number(params.expansion || 6500);
    const lost = Number(params.churn_contraction || 2800);
    const grr = Math.max(0, ((start - lost) / start) * 100);
    const ndr = ((start + exp - lost) / start) * 100;
    const md = `# SaaS Retention Metrics\n\n- **Net Dollar Retention (NDR):** **${ndr.toFixed(1)}%**\n- **Gross Revenue Retention (GRR):** **${grr.toFixed(1)}%**`;
    return mdOut('ndr-grr.md', md, `NDR ${ndr.toFixed(1)}% · GRR ${grr.toFixed(1)}%.`, [{ label: 'NDR', value: `${ndr.toFixed(1)}%` }, { label: 'GRR', value: `${grr.toFixed(1)}%` }]);
  }

  if (toolId === 'rule_of_40_saas_grader') {
    const g = Number(params.yoy_growth || 42);
    const m = Number(params.fcf_margin || 8);
    const score = g + m;
    const md = `# SaaS Rule of 40 Score\n\n- **Rule of 40 Composite:** **${score}%** (${score >= 40 ? 'PASS — Elite SaaS Efficiency' : 'Below 40% Benchmark'})`;
    return mdOut('rule-of-40.md', md, `Rule of 40 score is ${score}% (${g}% growth + ${m}% margin).`, [{ label: 'Score', value: `${score}%` }, { label: 'Verdict', value: score >= 40 ? 'Pass' : 'Below 40' }]);
  }

  if (toolId === 'discount_impact_margin_lab') {
    const gm = Number(params.margin_pct || 45);
    const disc = Number(params.discount_pct || 15);
    if (disc >= gm) throw new ToolEngineError('Discount equals or exceeds gross margin (zero/negative profit).', 'NEGATIVE_MARGIN');
    const reqVolPct = (disc / (gm - disc)) * 100;
    const md = `# Discount Margin-Erosion Audit\n\n- Offering a **${disc}% discount** at **${gm}% margin** requires **+${reqVolPct.toFixed(1)}% extra unit volume** just to break even on gross profit.`;
    return mdOut('discount-impact.md', md, `A ${disc}% discount requires +${reqVolPct.toFixed(1)}% unit volume to maintain profit.`, [{ label: 'Extra Volume Needed', value: `+${reqVolPct.toFixed(1)}%` }]);
  }

  if (toolId === 'subscription_annual_prepay') {
    const p = Number(params.monthly_price || 49);
    const free = Number(params.free_months || 2);
    const n = Number(params.upgraders || 50);
    const annualPrice = p * (12 - free);
    const upfrontCash = annualPrice * n;
    const md = `# Annual Prepay Cashflow Lift\n\n- **Annual Plan Price:** $${annualPrice}/yr (${((free / 12) * 100).toFixed(1)}% effective discount)\n- **Immediate Cash Inflow (${n} upgrades):** **$${upfrontCash.toLocaleString()}**`;
    return mdOut('annual-prepay.md', md, `Upfront cash inflow: $${upfrontCash.toLocaleString()} across ${n} annual upgrades.`, [{ label: 'Annual Price', value: `$${annualPrice}` }, { label: 'Upfront Cash', value: `$${upfrontCash.toLocaleString()}` }]);
  }

  if (toolId === 'payroll_fully_loaded_cost') {
    const base = Number(params.base_salary || 120000);
    const load = Number(params.burden_pct || 22);
    const loaded = base * (1 + load / 100);
    const md = `# Fully Loaded Employee Cost\n\n- **Annual Loaded Cost:** **$${Math.round(loaded).toLocaleString()}/yr**\n- **Monthly Burn Impact:** **$${Math.round(loaded / 12).toLocaleString()}/mo**`;
    return mdOut('payroll-cost.md', md, `Fully loaded annual cost is $${Math.round(loaded).toLocaleString()} ($${Math.round(loaded / 12).toLocaleString()}/mo).`, [{ label: 'Annual Loaded', value: `$${Math.round(loaded).toLocaleString()}` }, { label: 'Monthly', value: `$${Math.round(loaded / 12).toLocaleString()}` }]);
  }

  if (toolId === 'cagr_investment_return_calc') {
    const s = Math.max(1, Number(params.start_val || 50000));
    const e = Math.max(1, Number(params.end_val || 135000));
    const y = Math.max(1, Number(params.years || 6));
    const inf = Number(params.inflation_pct || 3) / 100;
    const cagr = Math.pow(e / s, 1 / y) - 1;
    const real = (1 + cagr) / (1 + inf) - 1;
    const md = `# CAGR & Real Return\n\n- **Nominal CAGR:** **${(cagr * 100).toFixed(2)}%**\n- **Inflation-Adjusted Real CAGR:** **${(real * 100).toFixed(2)}%**`;
    return mdOut('cagr.md', md, `Nominal CAGR ${(cagr * 100).toFixed(2)}% · Real CAGR ${(real * 100).toFixed(2)}%.`, [{ label: 'Nominal CAGR', value: `${(cagr * 100).toFixed(2)}%` }, { label: 'Real CAGR', value: `${(real * 100).toFixed(2)}%` }]);
  }

  if (toolId === 'vat_sales_tax_reverse_calc') {
    const amt = Number(params.amount || 1200);
    const rate = Number(params.tax_pct || 20) / 100;
    const grossFwd = amt * (1 + rate);
    const netRev = amt / (1 + rate);
    const md = `# VAT / Sales Tax Forward & Reverse\n\n- **Add ${(rate * 100).toFixed(1)}% Tax (Net -> Gross):** $${amt.toFixed(2)} + $${(grossFwd - amt).toFixed(2)} tax = **$${grossFwd.toFixed(2)}**\n- **Extract ${(rate * 100).toFixed(1)}% Tax (Gross -> Net):** $${netRev.toFixed(2)} net + $${(amt - netRev).toFixed(2)} tax`;
    return mdOut('vat-calc.md', md, `Forward Gross: $${grossFwd.toFixed(2)} · Reverse Net: $${netRev.toFixed(2)}.`, [{ label: 'Gross (+Tax)', value: `$${grossFwd.toFixed(2)}` }, { label: 'Net (-Tax)', value: `$${netRev.toFixed(2)}` }]);
  }

  if (toolId === 'npv_irr_project_evaluator') {
    const init = Number(params.initial_cost || 50000);
    const r = Number(params.discount_pct || 10) / 100;
    const cfs = parseNums(String(params.cashflows || '18000,22000,25000'));
    const pv = cfs.reduce((s, cf, i) => s + cf / Math.pow(1 + r, i + 1), 0);
    const npv = pv - init;
    const md = `# Project NPV Evaluation\n\n- **Present Value of Cashflows:** $${Math.round(pv).toLocaleString()}\n- **Net Present Value (NPV):** **$${Math.round(npv).toLocaleString()}** (${npv >= 0 ? 'ACCEPT — Value Creative' : 'REJECT — Below Hurdle Rate'})`;
    return mdOut('npv.md', md, `Project NPV is $${Math.round(npv).toLocaleString()} at ${(r * 100).toFixed(0)}% hurdle rate.`, [{ label: 'NPV', value: `$${Math.round(npv).toLocaleString()}` }, { label: 'Decision', value: npv >= 0 ? 'Accept' : 'Reject' }]);
  }

  if (toolId === 'inventory_eoq_reorder_calc') {
    const D = Number(params.annual_demand || 6000);
    const S = Number(params.order_cost || 120);
    const H = Math.max(0.1, Number(params.holding_cost || 6));
    const lead = Number(params.lead_days || 14);
    const eoq = Math.round(Math.sqrt((2 * D * S) / H));
    const rop = Math.ceil((D / 365) * lead * 1.25);
    const md = `# Inventory EOQ & Reorder Point\n\n- **Economic Order Quantity (EOQ):** **${eoq.toLocaleString()} units/order**\n- **Reorder Point (with 25% safety buffer):** **${rop.toLocaleString()} units**`;
    return mdOut('eoq-rop.md', md, `Optimal order size ${eoq} units; reorder when stock hits ${rop} units.`, [{ label: 'EOQ', value: `${eoq} units` }, { label: 'Reorder Point', value: `${rop} units` }]);
  }

  if (toolId === 'pricing_elasticity_revenue') {
    const gm = Number(params.margin_pct || 75);
    const inc = Number(params.increase_pct || 15);
    const maxChurnPct = (inc / (gm + inc)) * 100;
    const md = `# Price Increase Cushion\n\n- Raising prices by **+${inc}%** at **${gm}% margin** lets you lose up to **${maxChurnPct.toFixed(1)}% of volume** and still match current gross profit.`;
    return mdOut('price-lift.md', md, `You can absorb up to ${maxChurnPct.toFixed(1)}% churn and still grow gross profit.`, [{ label: 'Churn Cushion', value: `${maxChurnPct.toFixed(1)}%` }]);
  }

  if (toolId === 'cap_table_dilution_modeler') {
    const pre = Number(params.pre_money || 8);
    const raise = Number(params.raise_m || 2);
    const pool = Number(params.option_pool || 10);
    const post = pre + raise;
    const invPct = (raise / post) * 100;
    const founderPct = Math.max(0, 100 - invPct - pool);
    const md = `# Priced Equity Round Dilution\n\n- **Post-Money Valuation:** **$${post.toFixed(2)}M**\n- **New Investor Stake:** **${invPct.toFixed(1)}%**\n- **Option Pool:** ${pool}% · **Existing Founders Retained:** **${founderPct.toFixed(1)}%**`;
    return mdOut('cap-table.md', md, `Post-money $${post.toFixed(2)}M · Investors ${invPct.toFixed(1)}% · Founders ${founderPct.toFixed(1)}%.`, [{ label: 'Post-Money', value: `$${post.toFixed(1)}M` }, { label: 'Investor %', value: `${invPct.toFixed(1)}%` }]);
  }

  if (toolId === 'stripe_payment_fee_pass') {
    const amt = Number(params.amount || 1000);
    const pct = Number(params.fee_pct || 2.9) / 100;
    const fee = amt * pct + 0.3;
    const net = amt - fee;
    const grossUp = (amt + 0.3) / (1 - pct);
    const md = `# Card Processing Fee Breakdown\n\n- **Standard Charge ($${amt.toFixed(2)}):** Fee $${fee.toFixed(2)} -> **Net Payout $${net.toFixed(2)}**\n- **Gross-Up Invoice to Net $${amt.toFixed(2)}:** Charge **$${grossUp.toFixed(2)}**`;
    return mdOut('payment-fees.md', md, `Net payout $${net.toFixed(2)} (fee $${fee.toFixed(2)}); gross-up charge $${grossUp.toFixed(2)}.`, [{ label: 'Net Payout', value: `$${net.toFixed(2)}` }, { label: 'Gross-Up', value: `$${grossUp.toFixed(2)}` }]);
  }

  if (toolId === 'emergency_fund_savings_calc') {
    const goal = Number(params.goal || 30000);
    const cur = Number(params.current || 6000);
    const mo = Math.max(1, Number(params.monthly || 1200));
    const rem = Math.max(0, goal - cur);
    const months = Math.ceil(rem / mo);
    const md = `# Savings Goal Timeline\n\n- **Remaining to Save:** $${rem.toLocaleString()}\n- **Time to Target:** **${months} months** (${(months / 12).toFixed(1)} years)`;
    return mdOut('savings-goal.md', md, `Reach $${goal.toLocaleString()} goal in ${months} months saving $${mo.toLocaleString()}/mo.`, [{ label: 'Months', value: String(months) }, { label: 'Remaining', value: `$${rem.toLocaleString()}` }]);
  }

  if (toolId === 'currency_budget_allocator') {
    const inc = Number(params.income || 8500);
    const tpl = String(params.template || '50_30_20');
    const splits = tpl === 'biz_pf'
      ? [['Operating Expenses', 50], ['Tax Reserve', 25], ['Owner Pay', 15], ['Profit Reserve', 10]]
      : [['Essentials / Needs', 50], ['Lifestyle / Growth', 30], ['Savings & Investing', 20]];
    const md = `# Monthly Budget Allocation ($${inc.toLocaleString()})\n\n${splits.map(([k, p]) => `- **${k} (${p}%):** $${((inc * Number(p)) / 100).toLocaleString()}`).join('\n')}`;
    return mdOut('budget-split.md', md, `Allocated $${inc.toLocaleString()} across ${splits.length} budget buckets.`, [{ label: 'Income', value: `$${inc.toLocaleString()}` }]);
  }

  return null;
}
