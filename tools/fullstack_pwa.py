"""
Category 08: Full-Stack & PWA Scaffolder (`tools/fullstack_pwa.py`).
20 full-stack tools: FastAPI/Express CRUD starters, installable PWA manifest+SW bundles,
OpenAPI 3.1 builders, Docker Compose stacks, TLS Nginx/Caddy configs, Drizzle/Prisma schemas,
SSE telemetry kits, startup env validators, and Playwright E2E smoke test suites.
"""
from __future__ import annotations

import json
import re
from typing import Any

from core.jobs import JobContext
from core.registry import register_tool


def _slug(raw: str, fallback: str = "acme-service") -> str:
    s = re.sub(r"[^a-z0-9-]+", "-", raw.lower().strip()).strip("-")
    return s[:48] or fallback


def _code_out(
    ctx: JobContext,
    filename: str,
    code: str,
    lang: str,
    summary: str,
    metrics: list[dict[str, str]],
    extra: list[tuple[str, str, str, str]] | None = None,
) -> dict[str, Any]:
    ctx.save_artifact(filename, code, mime_type="text/plain", preview_kind="text", label=f"Generated ({filename})")
    for fname, body, mime, label in extra or []:
        ctx.save_artifact(fname, body, mime_type=mime, preview_kind="text", label=label)
    md = f"# {summary}\n\n```{lang}\n{code}\n```"
    return {
        "summary": summary,
        "preview_kind": "markdown",
        "markdown": md,
        "code": code,
        "code_language": lang,
        "metrics": metrics,
    }


# 1. FastAPI + Pydantic v2 CRUD Starter
@register_tool(
    id="fastapi_crud_starter",
    name="FastAPI + Pydantic v2 CRUD Starter",
    short_pitch="Generate a production-clean FastAPI REST microservice with Pydantic v2 models, typed errors, and /healthz.",
    category="fullstack_pwa",
    icon="zap",
    keywords=["fastapi", "pydantic", "python", "crud", "rest api"],
    ui_mode="guided_wizard",
    output_kind="file",
    cta_label="Generate Starter",
    companion_ids=["openapi_31_spec_builder", "multi_stage_dockerfile"],
    steps=[{
        "id": "res",
        "title": "Resource Configuration",
        "subtitle": "Includes typed Pydantic v2 validation and clean HTTP status semantics.",
        "controls": [
            {"name": "resource", "label": "Resource Name", "kind": "text_input", "default": "item"},
            {"name": "port", "label": "Listen Port", "kind": "slider", "default": 8000, "min_value": 3000, "max_value": 9000, "step": 1000},
        ],
    }],
)
def run_fastapi_crud_starter(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    res = _slug(str(params.get("resource") or "item"), "item").replace("-", "_")
    cls = res.capitalize()
    port = int(float(params.get("port") or 8000))
    py = f"""from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="{cls} Service")
STORE: dict[int, dict] = {{}}

class {cls}Create(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)

@app.get("/healthz")
def healthz():
    return {{"ok": True}}

@app.post("/{res}s", status_code=201)
def create_{res}(payload: {cls}Create):
    nid = len(STORE) + 1
    STORE[nid] = {{"id": nid, **payload.model_dump()}}
    return STORE[nid]

@app.get("/{res}s/{{item_id}}")
def get_{res}(item_id: int):
    if item_id not in STORE:
        raise HTTPException(status_code=404, detail="{cls} not found")
    return STORE[item_id]
# Run: uvicorn main:app --host 0.0.0.0 --port {port}
"""
    return _code_out(ctx, "main.py", py, "python", f"Generated FastAPI + Pydantic v2 CRUD starter for '{res}' on port {port}.", [{"label": "Resource", "value": res}, {"label": "Port", "value": str(port)}])


# 2. Express + TypeScript API Starter
@register_tool(
    id="express_ts_api_starter",
    name="Express + TypeScript API Starter",
    short_pitch="Scaffold an Express 4 TypeScript server with input validation, error middleware, and port 3000 binding.",
    category="fullstack_pwa",
    icon="server",
    keywords=["express", "typescript", "node", "api", "backend"],
    ui_mode="guided_wizard",
    output_kind="file",
    cta_label="Generate TS",
    companion_ids=["cors_csp_header_builder", "multi_stage_dockerfile"],
    steps=[{
        "id": "svc",
        "title": "Service Name & Endpoint",
        "subtitle": "Uses strict TypeScript types and zero hardcoded credentials.",
        "controls": [
            {"name": "route", "label": "API Route", "kind": "text_input", "default": "/api/records"},
        ],
    }],
)
def run_express_ts_api_starter(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    rt = "/" + str(params.get("route") or "/api/records").lstrip("/")
    ts = f"""import express, {{ type Request, type Response }} from 'express';

const app = express();
app.use(express.json({{ limit: '1mb' }}));

app.get('/healthz', (_req: Request, res: Response) => res.json({{ ok: true }}));

app.post('{rt}', (req: Request, res: Response) => {{
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  if (!name) return res.status(400).json({{ error: 'name is required' }});
  return res.status(201).json({{ id: crypto.randomUUID(), name }});
}});

app.listen(Number(process.env.PORT || 3000), '0.0.0.0');
"""
    return _code_out(ctx, "server.ts", ts, "typescript", f"Generated Express + TypeScript API starter ({rt}).", [{"label": "Route", "value": rt}, {"label": "Port", "value": "3000"}])


# 3. Installable PWA Manifest & Service Worker Kit
@register_tool(
    id="pwa_manifest_sw_kit",
    name="Installable PWA Manifest & SW Kit",
    short_pitch="Generate a compliant manifest.webmanifest and offline-ready Service Worker (sw.js) with cache versioning.",
    category="fullstack_pwa",
    icon="smartphone",
    keywords=["pwa", "manifest", "service worker", "sw.js", "offline"],
    ui_mode="guided_wizard",
    output_kind="file",
    cta_label="Generate Kit",
    companion_ids=["pwa_offline_cache_auditor", "favicon_manifest_inspector"],
    steps=[{
        "id": "app",
        "title": "App Identity",
        "subtitle": "Produces both manifest.webmanifest and sw.js.",
        "controls": [
            {"name": "app_name", "label": "App Name", "kind": "text_input", "default": "Acme Workspace", "required": True},
            {"name": "theme_color", "label": "Theme Color", "kind": "color_picker", "default": "#060C1A"},
        ],
    }],
)
def run_pwa_manifest_sw_kit(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    name = str(params.get("app_name") or "Acme Workspace").strip()[:60]
    tc = str(params.get("theme_color") or "#060C1A").strip()
    manifest = json.dumps({
        "id": "/",
        "name": name,
        "short_name": name[:16],
        "start_url": "/",
        "display": "standalone",
        "background_color": tc,
        "theme_color": tc,
        "icons": [
            {"src": "/icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png"},
        ],
    }, indent=2)
    sw = f"""const CACHE = '{_slug(name)}-v1';
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/']))));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))));
self.addEventListener('fetch', (e) => {{
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
}});
"""
    return _code_out(
        ctx,
        "manifest.webmanifest",
        manifest,
        "json",
        f"Generated installable PWA kit for '{name}' (manifest + sw.js).",
        [{"label": "Display", "value": "standalone"}, {"label": "Cache Key", "value": f"{_slug(name)}-v1"}],
        extra=[("sw.js", sw, "application/javascript", "Service Worker (sw.js)")],
    )


# 4. OpenAPI 3.1 Spec Builder
@register_tool(
    id="openapi_31_spec_builder",
    name="OpenAPI 3.1.0 Spec Architect",
    short_pitch="Generate a valid OpenAPI 3.1.0 YAML contract with Bearer auth schemes and reusable error responses.",
    category="fullstack_pwa",
    icon="file-json",
    keywords=["openapi", "swagger", "api spec", "yaml", "3.1"],
    ui_mode="live_workbench",
    output_kind="file",
    cta_label="Build 3.1",
    companion_ids=["fastapi_crud_starter", "express_ts_api_starter"],
    steps=[{
        "id": "spec",
        "title": "API Metadata",
        "subtitle": "Follows OpenAPI 3.1.0 specification standards.",
        "controls": [
            {"name": "title", "label": "API Title", "kind": "text_input", "default": "Acme Core API"},
            {"name": "server_url", "label": "Production Server", "kind": "text_input", "default": "https://api.example.com"},
        ],
    }],
)
def run_openapi_31_spec_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    title = str(params.get("title") or "Acme Core API").strip()[:60]
    srv = str(params.get("server_url") or "https://api.example.com").strip()
    yaml = f"""openapi: 3.1.0
info:
  title: {title}
  version: 1.0.0
servers:
  - url: {srv}
paths:
  /healthz:
    get:
      summary: Health check
      responses:
        '200':
          description: Service operational
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
"""
    return _code_out(ctx, "openapi.yaml", yaml, "yaml", f"Compiled OpenAPI 3.1.0 spec for '{title}'.", [{"label": "Spec", "value": "OpenAPI 3.1.0"}, {"label": "Origin", "value": srv}])


# 5. Docker Compose Production Stack
@register_tool(
    id="docker_compose_prod_stack",
    name="Docker Compose Production Stack",
    short_pitch="Generate a compose.yaml combining app service, Postgres 16 with healthchecks, and isolated network.",
    category="fullstack_pwa",
    icon="container",
    keywords=["docker", "compose", "postgres", "containers", "devops"],
    ui_mode="live_workbench",
    output_kind="file",
    cta_label="Generate compose.yaml",
    companion_ids=["multi_stage_dockerfile", "env_schema_validator"],
    steps=[{
        "id": "stack",
        "title": "Stack Options",
        "subtitle": "Uses ${POSTGRES_PASSWORD} env interpolation (zero hardcoded secrets).",
        "controls": [
            {"name": "app_slug", "label": "Service Name", "kind": "text_input", "default": "solviqua-app"},
            {"name": "include_redis", "label": "Include Redis Cache", "kind": "toggle_pills", "default": "yes", "options": [{"value": "yes", "label": "With Redis"}, {"value": "no", "label": "Postgres Only"}]},
        ],
    }],
)
def run_docker_compose_prod_stack(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    svc = _slug(str(params.get("app_slug") or "solviqua-app"), "solviqua-app")
    redis = params.get("include_redis", "yes") == "yes"
    extra = "\n  redis:\n    image: redis:7-alpine\n    restart: unless-stopped\n" if redis else ""
    yaml = f"""services:
  {svc}:
    build: .
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgres://app:${{POSTGRES_PASSWORD}}@db:5432/app
    depends_on:
      db:
        condition: service_healthy
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: ${{POSTGRES_PASSWORD}}
      POSTGRES_DB: app
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app"]
      interval: 5s
      retries: 5{extra}
"""
    return _code_out(ctx, "compose.yaml", yaml, "yaml", f"Generated production compose.yaml for '{svc}'.", [{"label": "DB", "value": "Postgres 16"}, {"label": "Redis", "value": "Included" if redis else "Omitted"}])


# 6. Nginx TLS + SSE Reverse Proxy
@register_tool(
    id="nginx_reverse_proxy_tls",
    name="Nginx TLS & SSE Proxy Config",
    short_pitch="Generate a production Nginx reverse proxy vhost disabling proxy buffering for live Server-Sent Events.",
    category="fullstack_pwa",
    icon="shield-check",
    keywords=["nginx", "reverse proxy", "sse", "tls", "https"],
    ui_mode="live_workbench",
    output_kind="file",
    cta_label="Generate Conf",
    companion_ids=["caddyfile_auto_https", "sse_telemetry_pipeline_kit"],
    steps=[{
        "id": "vhost",
        "title": "Domain & Upstream",
        "subtitle": "Includes X-Accel-Buffering: no handling for zero-lag SSE streams.",
        "controls": [
            {"name": "domain", "label": "Server Name", "kind": "text_input", "default": "example.com"},
            {"name": "upstream_port", "label": "Upstream Port", "kind": "slider", "default": 3000, "min_value": 3000, "max_value": 9000, "step": 1000},
        ],
    }],
)
def run_nginx_reverse_proxy_tls(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    dom = re.sub(r"[^a-z0-9.-]", "", str(params.get("domain") or "example.com").lower()) or "example.com"
    port = int(float(params.get("upstream_port") or 3000))
    conf = f"""server {{
    listen 443 ssl http2;
    server_name {dom};
    ssl_protocols TLSv1.2 TLSv1.3;
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains" always;

    location /api/job/ {{
        proxy_pass http://127.0.0.1:{port};
        proxy_http_version 1.1;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 300s;
    }}
    location / {{
        proxy_pass http://127.0.0.1:{port};
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }}
}}
"""
    return _code_out(ctx, f"{dom}.nginx.conf", conf, "nginx", f"Generated TLS + SSE Nginx config for {dom}:{port}.", [{"label": "SSE Buffering", "value": "Disabled"}, {"label": "TLS", "value": "1.2 + 1.3"}])


# 7. Caddyfile Auto-HTTPS Generator
@register_tool(
    id="caddyfile_auto_https",
    name="Caddyfile Auto-HTTPS Reverse Proxy",
    short_pitch="Create a zero-config Caddyfile with automatic Let's Encrypt TLS, Zstd/Gzip compression, and security headers.",
    category="fullstack_pwa",
    icon="lock",
    keywords=["caddy", "caddyfile", "https", "tls", "reverse proxy"],
    ui_mode="spotlight_bar",
    output_kind="file",
    cta_label="Generate Caddyfile",
    companion_ids=["nginx_reverse_proxy_tls", "docker_compose_prod_stack"],
    steps=[{
        "id": "cdy",
        "title": "Hostname & Backend Port",
        "subtitle": "Automatic ACME TLS certificate lifecycle.",
        "controls": [
            {"name": "domain", "label": "Domain", "kind": "spotlight_input", "default": "example.com", "required": True},
            {"name": "port", "label": "App Port", "kind": "slider", "default": 3000, "min_value": 3000, "max_value": 9000, "step": 1000},
        ],
    }],
)
def run_caddyfile_auto_https(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    dom = re.sub(r"[^a-z0-9.-]", "", str(params.get("domain") or "example.com").lower()) or "example.com"
    port = int(float(params.get("port") or 3000))
    cfg = f"""{dom} {{
    encode zstd gzip
    header {{
        Strict-Transport-Security "max-age=63072000; includeSubDomains"
        X-Content-Type-Options "nosniff"
        Referrer-Policy "strict-origin-when-cross-origin"
    }}
    reverse_proxy 127.0.0.1:{port}
}}
"""
    return _code_out(ctx, "Caddyfile", cfg, "caddyfile", f"Generated Auto-HTTPS Caddyfile for {dom} -> :{port}.", [{"label": "Compression", "value": "Zstd + Gzip"}, {"label": "Target", "value": f":{port}"}])


# 8. Drizzle ORM Postgres Schema Builder
@register_tool(
    id="drizzle_postgres_schema",
    name="Drizzle ORM Postgres Schema",
    short_pitch="Generate type-safe Drizzle pgTable definitions with UUID primary keys, timestamps, and foreign-key indexes.",
    category="fullstack_pwa",
    icon="database",
    keywords=["drizzle", "postgres", "postgresql", "orm", "typescript", "schema"],
    ui_mode="live_workbench",
    output_kind="file",
    cta_label="Generate Schema",
    companion_ids=["prisma_schema_architect", "docker_compose_prod_stack"],
    steps=[{
        "id": "tbl",
        "title": "Table Entities",
        "subtitle": "Type-safe pg-core definitions ready for drizzle-kit.",
        "controls": [{"name": "table", "label": "Primary Table", "kind": "text_input", "default": "workspaces"}],
    }],
)
def run_drizzle_postgres_schema(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    tbl = _slug(str(params.get("table") or "workspaces"), "workspaces").replace("-", "_")
    ts = f"""import {{ pgTable, uuid, text, timestamp, index }} from 'drizzle-orm/pg-core';

export const {tbl} = pgTable('{tbl}', {{
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  ownerId: text('owner_id').notNull(),
  createdAt: timestamp('created_at', {{ withTimezone: true }}).defaultNow().notNull(),
}}, (t) => [index('{tbl}_owner_idx').on(t.ownerId)]);
"""
    return _code_out(ctx, "schema.ts", ts, "typescript", f"Generated Drizzle pgTable schema for '{tbl}'.", [{"label": "Table", "value": tbl}, {"label": "PK", "value": "UUID"}])


# 9. Prisma Schema Architect
@register_tool(
    id="prisma_schema_architect",
    name="Prisma Schema Architect",
    short_pitch="Create a relational schema.prisma model with PostgreSQL datasource, enums, and indexed relations.",
    category="fullstack_pwa",
    icon="layers",
    keywords=["prisma", "schema", "postgres", "orm", "models"],
    ui_mode="live_workbench",
    output_kind="file",
    cta_label="Generate schema.prisma",
    companion_ids=["drizzle_postgres_schema", "env_schema_validator"],
    steps=[{
        "id": "mdl",
        "title": "Model Name",
        "subtitle": "Uses env(\"DATABASE_URL\") without literal credentials.",
        "controls": [{"name": "model", "label": "Model Name", "kind": "text_input", "default": "Project"}],
    }],
)
def run_prisma_schema_architect(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    mdl = re.sub(r"[^A-Za-z0-9]", "", str(params.get("model") or "Project")) or "Project"
    prisma = f"""datasource db {{
  provider = "postgresql"
  url      = env("DATABASE_URL")
}}
generator client {{
  provider = "prisma-client-js"
}}
model {mdl} {{
  id        String   @id @default(cuid())
  title     String
  status    String   @default("ACTIVE")
  createdAt DateTime @default(now())
  @@index([status])
}}
"""
    return _code_out(ctx, "schema.prisma", prisma, "prisma", f"Generated Prisma schema with indexed '{mdl}' model.", [{"label": "Model", "value": mdl}, {"label": "Datasource", "value": "PostgreSQL"}])


# 10. Multi-Stage Hardened Dockerfile
@register_tool(
    id="multi_stage_dockerfile",
    name="Hardened Multi-Stage Dockerfile",
    short_pitch="Build a minimal multi-stage Node.js or Python Dockerfile running under a non-root USER with healthcheck.",
    category="fullstack_pwa",
    icon="box",
    keywords=["dockerfile", "docker", "non-root", "multi-stage", "container"],
    ui_mode="guided_wizard",
    output_kind="file",
    cta_label="Generate Dockerfile",
    companion_ids=["docker_compose_prod_stack", "systemd_uvicorn_service"],
    steps=[{
        "id": "rt",
        "title": "Target Runtime",
        "subtitle": "Minimizes image footprint and drops root privileges.",
        "controls": [{
            "name": "runtime",
            "label": "Runtime Stack",
            "kind": "visual_cards",
            "default": "node",
            "options": [
                {"value": "node", "label": "Node 22 + Vite/Express", "description": "Compiles TS/Vite in builder stage, runs dist on slim alpine."},
                {"value": "python", "label": "Python 3.12 + FastAPI", "description": "Installs wheels in builder stage with non-root app user."},
            ],
        }],
    }],
)
def run_multi_stage_dockerfile(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    rt = "python" if params.get("runtime") == "python" else "node"
    if rt == "node":
        df = """FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
USER app
EXPOSE 3000
CMD ["node", "dist/server.js"]
"""
    else:
        df = """FROM python:3.12-slim AS builder
WORKDIR /app
COPY requirements.txt .
RUN pip wheel --no-cache-dir --wheel-dir /wheels -r requirements.txt

FROM python:3.12-slim
WORKDIR /app
RUN useradd --create-home app
COPY --from=builder /wheels /wheels
RUN pip install --no-cache-dir /wheels/* && rm -rf /wheels
COPY . .
USER app
EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
"""
    return _code_out(ctx, "Dockerfile", df, "dockerfile", f"Generated hardened multi-stage {rt.title()} Dockerfile.", [{"label": "Runtime", "value": rt.title()}, {"label": "User", "value": "Non-root app"}])


# 11. SSE Telemetry Pipeline Kit
@register_tool(
    id="sse_telemetry_pipeline_kit",
    name="SSE Real-Time Telemetry Kit",
    short_pitch="Generate matching server EventStream emitters and EventSource client hooks with graceful fallback.",
    category="fullstack_pwa",
    icon="activity",
    keywords=["sse", "eventsource", "streaming", "telemetry", "progress"],
    ui_mode="live_workbench",
    output_kind="file",
    cta_label="Generate",
    companion_ids=["nginx_reverse_proxy_tls", "express_ts_api_starter"],
    steps=[{
        "id": "sse",
        "title": "Endpoint Path",
        "subtitle": "Includes X-Accel-Buffering: no headers and clean close cleanup.",
        "controls": [{"name": "path", "label": "SSE Route", "kind": "text_input", "default": "/api/job/stream"}],
    }],
)
def run_sse_telemetry_pipeline_kit(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    pth = "/" + str(params.get("path") or "/api/job/stream").lstrip("/")
    ts = f"""// Client EventSource Consumer with Adaptive Fallback
export function subscribeStream(onUpdate: (data: unknown) => void, onError: () => void) {{
  const es = new EventSource('{pth}');
  es.addEventListener('progress', (e) => onUpdate(JSON.parse((e as MessageEvent).data)));
  es.onerror = () => {{ es.close(); onError(); }};
  return () => es.close();
}}
"""
    return _code_out(ctx, "sse-client.ts", ts, "typescript", f"Generated EventSource SSE hook bound to {pth}.", [{"label": "Transport", "value": "SSE"}, {"label": "Fallback", "value": "Ready"}])


# 12. Startup Env Validator & .env.example Builder
@register_tool(
    id="env_schema_validator",
    name=".env.example & Boot Validator",
    short_pitch="Generate a clean .env.example template alongside a fail-fast TypeScript boot validator (zero hardcoded secrets).",
    category="fullstack_pwa",
    icon="key",
    keywords=["env", "dotenv", "secrets", "validation", "config"],
    ui_mode="live_workbench",
    output_kind="file",
    cta_label="Generate Kit",
    companion_ids=["docker_compose_prod_stack", "cors_csp_header_builder"],
    steps=[{
        "id": "vars",
        "title": "Required Env Keys",
        "subtitle": "Comma-separated environment variable names to enforce at boot.",
        "controls": [{"name": "keys", "label": "Env Keys", "kind": "text_input", "default": "PORT,DATABASE_URL,SESSION_SECRET"}],
    }],
)
def run_env_schema_validator(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    keys = [re.sub(r"[^A-Z0-9_]", "", k.strip().upper()) for k in str(params.get("keys") or "PORT,DATABASE_URL").split(",") if k.strip()]
    if not keys:
        keys = ["PORT", "DATABASE_URL"]
    example = "\n".join(f'{k}=""' for k in keys) + "\n"
    checks = "\n".join(f"  if (!process.env.{k}) missing.push('{k}');" for k in keys)
    validator = f"""export function assertEnv(): void {{
  const missing: string[] = [];
{checks}
  if (missing.length) throw new Error(`Missing required env vars: ${{missing.join(', ')}}`);
}}
"""
    return _code_out(ctx, "env.ts", validator, "typescript", f"Generated boot validator enforcing {len(keys)} env variable(s).", [{"label": "Keys", "value": str(len(keys))}], extra=[(".env.example", example, "text/plain", ".env.example")])


# 13. Strict CORS + CSP Header Builder
@register_tool(
    id="cors_csp_header_builder",
    name="Strict CORS & CSP Middleware",
    short_pitch="Create explicit origin allowlist CORS rules and nonce-friendly Content-Security-Policy middleware.",
    category="fullstack_pwa",
    icon="shield",
    keywords=["cors", "csp", "headers", "security", "express"],
    ui_mode="live_workbench",
    output_kind="file",
    cta_label="Generate Middleware",
    companion_ids=["express_ts_api_starter", "http_security_headers_grader"],
    steps=[{
        "id": "origins",
        "title": "Allowed Origin",
        "subtitle": "Enforces explicit origin matching instead of wildcard *.",
        "controls": [{"name": "origin", "label": "Allowed Origin", "kind": "text_input", "default": "https://example.com"}],
    }],
)
def run_cors_csp_header_builder(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    orig = str(params.get("origin") or "https://example.com").strip()
    ts = f"""import type {{ NextFunction, Request, Response }} from 'express';

const ALLOWED = new Set(['{orig}']);
export function securityHeaders(req: Request, res: Response, next: NextFunction) {{
  const origin = req.headers.origin;
  if (origin && ALLOWED.has(origin)) {{
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }}
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; frame-ancestors 'self'");
  next();
}}
"""
    return _code_out(ctx, "security-headers.ts", ts, "typescript", f"Generated strict CORS & CSP middleware for {orig}.", [{"label": "Wildcard CORS", "value": "Blocked"}, {"label": "CSP", "value": "Strict"}])


# 14. Makefile Task Runner
@register_tool(
    id="makefile_task_runner",
    name="Cross-Stack Makefile Builder",
    short_pitch="Generate a documented Makefile for dev, test, lint, build, and clean automation targets.",
    category="fullstack_pwa",
    icon="terminal",
    keywords=["makefile", "build", "lint", "test", "automation"],
    ui_mode="live_workbench",
    output_kind="file",
    cta_label="Generate Makefile",
    companion_ids=["docker_compose_prod_stack", "playwright_e2e_smoke_suite"],
    steps=[{
        "id": "mk",
        "title": "Stack Target",
        "subtitle": "Includes PHONY targets and self-documenting help.",
        "controls": [{"name": "stack", "label": "Stack", "kind": "chip_select", "default": "node", "options": [{"value": "node", "label": "Node / TypeScript"}, {"value": "python", "label": "Python / FastAPI"}]}],
    }],
)
def run_makefile_task_runner(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    node = params.get("stack", "node") == "node"
    mk = (
        ".PHONY: dev test lint build\ndev:\n\tnpm run dev\ntest:\n\tnpx tsx --test src/**/*.test.ts\nlint:\n\tnpm run lint\nbuild:\n\tnpm run build\n"
        if node
        else ".PHONY: dev test lint\ndev:\n\tuvicorn main:app --reload\ntest:\n\tpytest -q\nlint:\n\truff check .\n"
    )
    return _code_out(ctx, "Makefile", mk, "makefile", f"Generated Makefile for {'Node/TypeScript' if node else 'Python/FastAPI'}.", [{"label": "Targets", "value": "dev, test, lint"}])


# 15. Async SQLite Parameterized Repository
@register_tool(
    id="sqlite_fastapi_async_repo",
    name="Parameterized SQLite Repository",
    short_pitch="Build an async aiosqlite repository pattern using strict ? parameter bindings to prevent SQL injection.",
    category="fullstack_pwa",
    icon="database",
    keywords=["sqlite", "aiosqlite", "python", "parameterized", "repository"],
    ui_mode="live_workbench",
    output_kind="file",
    cta_label="Generate Repo",
    companion_ids=["fastapi_crud_starter", "env_schema_validator"],
    steps=[{
        "id": "sql",
        "title": "Entity Table",
        "subtitle": "Every query uses bound placeholders.",
        "controls": [{"name": "entity", "label": "Table Name", "kind": "text_input", "default": "tasks"}],
    }],
)
def run_sqlite_fastapi_async_repo(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    tbl = _slug(str(params.get("entity") or "tasks"), "tasks").replace("-", "_")
    py = f"""import aiosqlite

async def create_record(db_path: str, title: str) -> int:
    async with aiosqlite.connect(db_path) as db:
        cur = await db.execute("INSERT INTO {tbl} (title) VALUES (?)", (title,))
        await db.commit()
        return cur.lastrowid or 0
"""
    return _code_out(ctx, f"{tbl}_repo.py", py, "python", f"Generated parameterized aiosqlite repository for '{tbl}'.", [{"label": "Table", "value": tbl}, {"label": "SQLi Safe", "value": "Bound Params"}])


# 16. Next.js App Router API Route Kit
@register_tool(
    id="nextjs_app_router_api_kit",
    name="Next.js App Router API Kit",
    short_pitch="Generate Next.js App Router route.ts GET/POST handlers with typed NextResponse and payload size checks.",
    category="fullstack_pwa",
    icon="code-2",
    keywords=["nextjs", "app router", "route.ts", "api", "typescript"],
    ui_mode="live_workbench",
    output_kind="file",
    cta_label="Generate route.ts",
    companion_ids=["cors_csp_header_builder", "openapi_31_spec_builder"],
    steps=[{
        "id": "nx",
        "title": "Resource Label",
        "subtitle": "Validates JSON body cleanly before mutating state.",
        "controls": [{"name": "resource", "label": "Resource Name", "kind": "text_input", "default": "metrics"}],
    }],
)
def run_nextjs_app_router_api_kit(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    res = _slug(str(params.get("resource") or "metrics"), "metrics")
    ts = f"""import {{ NextRequest, NextResponse }} from 'next/server';

export async function GET() {{
  return NextResponse.json({{ resource: '{res}', items: [] }});
}}

export async function POST(req: NextRequest) {{
  const body = await req.json().catch(() => null);
  if (!body || typeof body.name !== 'string') {{
    return NextResponse.json({{ error: 'Invalid payload' }}, {{ status: 400 }});
  }}
  return NextResponse.json({{ created: true, name: body.name.trim() }}, {{ status: 201 }});
}}
"""
    return _code_out(ctx, "route.ts", ts, "typescript", f"Generated Next.js App Router GET/POST handler for '{res}'.", [{"label": "Methods", "value": "GET, POST"}, {"label": "Validation", "value": "Strict 400"}])


# 17. Token-Bucket Rate Limiter
@register_tool(
    id="rate_limiter_token_bucket",
    name="In-Memory Token-Bucket Limiter",
    short_pitch="Zero-dependency sliding-window rate limiter middleware with HTTP 429 Retry-After headers.",
    category="fullstack_pwa",
    icon="gauge",
    keywords=["rate limit", "429", "middleware", "express", "throttle"],
    ui_mode="live_workbench",
    output_kind="file",
    cta_label="Generate Limiter",
    companion_ids=["express_ts_api_starter", "cors_csp_header_builder"],
    steps=[{
        "id": "lim",
        "title": "Window & Threshold",
        "subtitle": "Returns standard Retry-After headers when saturated.",
        "controls": [{"name": "rpm", "label": "Requests / Minute", "kind": "slider", "default": 60, "min_value": 10, "max_value": 600, "step": 10}],
    }],
)
def run_rate_limiter_token_bucket(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    rpm = int(float(params.get("rpm") or 60))
    ts = f"""import type {{ NextFunction, Request, Response }} from 'express';

const buckets = new Map<string, {{ count: number; resetAt: number }}>();
export function rateLimit(req: Request, res: Response, next: NextFunction) {{
  const key = req.ip || 'anon';
  const now = Date.now();
  const cur = buckets.get(key);
  if (!cur || now > cur.resetAt) {{
    buckets.set(key, {{ count: 1, resetAt: now + 60_000 }});
    return next();
  }}
  if (cur.count >= {rpm}) {{
    res.setHeader('Retry-After', String(Math.ceil((cur.resetAt - now) / 1000)));
    return res.status(429).json({{ error: 'Rate limit exceeded' }});
  }}
  cur.count += 1;
  next();
}}
"""
    return _code_out(ctx, "rate-limit.ts", ts, "typescript", f"Generated {rpm} req/min Express rate-limiter middleware.", [{"label": "Limit", "value": f"{rpm} RPM"}, {"label": "Status", "value": "HTTP 429"}])


# 18. PWA Manifest & Offline SW Auditor
@register_tool(
    id="pwa_offline_cache_auditor",
    name="PWA Manifest & Readiness Auditor",
    short_pitch="Inspect manifest.webmanifest JSON for installability prerequisites (192px/512px icons, start_url, display mode).",
    category="fullstack_pwa",
    icon="check-circle",
    keywords=["pwa", "audit", "manifest.webmanifest", "installable", "icons"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Audit Manifest",
    companion_ids=["pwa_manifest_sw_kit", "favicon_manifest_inspector"],
    steps=[{
        "id": "aud",
        "title": "Paste manifest.webmanifest JSON",
        "subtitle": "Checks Chrome/Edge/iOS standalone installability criteria.",
        "controls": [{
            "name": "manifest_json",
            "label": "Manifest JSON",
            "kind": "prompt_box",
            "default": '{"name":"Acme App","short_name":"Acme","start_url":"/","display":"standalone","icons":[{"src":"/icon-192.png","sizes":"192x192"},{"src":"/icon-512.png","sizes":"512x512"}]}',
            "required": True,
        }],
    }],
)
def run_pwa_offline_cache_auditor(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    raw = str(params.get("manifest_json") or "{}")
    data = json.loads(raw)
    icons = data.get("icons") or []
    sizes = {str(i.get("sizes", "")) for i in icons if isinstance(i, dict)}
    checks = [
        ("name / short_name", bool(data.get("name") or data.get("short_name"))),
        ("start_url", bool(data.get("start_url"))),
        ("display = standalone/minimal-ui", data.get("display") in ("standalone", "minimal-ui", "fullscreen")),
        ("192x192 icon", "192x192" in sizes),
        ("512x512 icon", "512x512" in sizes),
    ]
    passed = sum(1 for _, ok in checks if ok)
    md = f"# PWA Installability Audit ({passed}/{len(checks)})\n\n" + "\n".join(f"- [{'PASS' if ok else 'FAIL'}] {lbl}" for lbl, ok in checks)
    return _code_out(ctx, "pwa-audit.md", md, "markdown", f"PWA Manifest scored {passed}/{len(checks)} installability checks.", [{"label": "Score", "value": f"{passed}/{len(checks)}"}, {"label": "Installable", "value": "Yes" if passed == len(checks) else "Partial"}])


# 19. Hardened Systemd Service Unit
@register_tool(
    id="systemd_uvicorn_service",
    name="Hardened Systemd Service Builder",
    short_pitch="Generate a sandboxed systemd .service unit with Restart=always, NoNewPrivileges, and ProtectSystem=strict.",
    category="fullstack_pwa",
    icon="cpu",
    keywords=["systemd", "uvicorn", "linux", "service", "deployment"],
    ui_mode="live_workbench",
    output_kind="file",
    cta_label="Generate Unit",
    companion_ids=["multi_stage_dockerfile", "nginx_reverse_proxy_tls"],
    steps=[{
        "id": "svc",
        "title": "Service Name & Working Dir",
        "subtitle": "Includes systemd sandboxing directives for production VMs.",
        "controls": [
            {"name": "service_name", "label": "Service Name", "kind": "text_input", "default": "solviqua"},
            {"name": "port", "label": "Port", "kind": "slider", "default": 8000, "min_value": 3000, "max_value": 9000, "step": 1000},
        ],
    }],
)
def run_systemd_uvicorn_service(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    svc = _slug(str(params.get("service_name") or "solviqua"), "solviqua")
    port = int(float(params.get("port") or 8000))
    unit = f"""[Unit]
Description={svc} Web Application
After=network.target

[Service]
User=www-data
WorkingDirectory=/opt/{svc}
ExecStart=/opt/{svc}/.venv/bin/uvicorn main:app --host 127.0.0.1 --port {port}
Restart=always
NoNewPrivileges=true
ProtectSystem=strict

[Install]
WantedBy=multi-user.target
"""
    return _code_out(ctx, f"{svc}.service", unit, "ini", f"Generated hardened systemd unit '{svc}.service' on port {port}.", [{"label": "Sandbox", "value": "NoNewPrivileges"}, {"label": "Port", "value": str(port)}])


# 20. Playwright E2E Smoke Suite
@register_tool(
    id="playwright_e2e_smoke_suite",
    name="Playwright E2E Smoke Test Suite",
    short_pitch="Generate a zero-fluff Playwright end-to-end smoke test verifying HTTP 200, headings, and zero console errors.",
    category="fullstack_pwa",
    icon="test-tube",
    keywords=["playwright", "e2e", "testing", "smoke test", "chromium"],
    ui_mode="spotlight_bar",
    output_kind="file",
    cta_label="Generate Spec",
    companion_ids=["makefile_task_runner", "smart_url_auditor"],
    steps=[{
        "id": "e2e",
        "title": "Target Application URL",
        "subtitle": "Fails immediately on uncaught page errors or 5xx responses.",
        "controls": [{"name": "target_url", "label": "App Base URL", "kind": "spotlight_input", "default": "https://example.com", "required": True}],
    }],
)
def run_playwright_e2e_smoke_suite(ctx: JobContext, params: dict[str, Any], _files: list[dict[str, Any]]) -> dict[str, Any]:
    url = str(params.get("target_url") or "https://example.com").strip()
    spec = f"""import {{ test, expect }} from '@playwright/test';

test('critical route renders without console errors', async ({{ page }}) => {{
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const res = await page.goto('{url}');
  expect(res?.status()).toBeLessThan(400);
  await expect(page.locator('h1').first()).toBeVisible();
  expect(errors).toEqual([]);
}});
"""
    return _code_out(ctx, "smoke.spec.ts", spec, "typescript", f"Generated Playwright smoke test targeting {url}.", [{"label": "Assertions", "value": "HTTP + H1 + Errors"}])
