"""
Category 20: Backend, API & Database Toolkit (tools/backend_api_db.py).
20 registered plugin tools powering Backend, API & Database Toolkit.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="curl_to_python_js_converter",
    name="cURL-to-Python & Fetch Converter",
    short_pitch="Parse a `curl` command into clean typed JavaScript `fetch()` and Python `httpx`/`requests` code snippets.",
    category="backend_api_db",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["curl", "fetch", "python", "httpx", "api", "rest"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Convert Command",
    companion_ids=["api_contract_json_differ", "rest_error_rfc9457_builder"],
    steps=[{"id": "main", "title": "Paste cURL Command", "subtitle": "Extracts HTTP method, URL, custom headers, and JSON body accurately.", "controls": [{"name": "curl_cmd", "label": "cURL Command", "kind": "prompt_box", "default": "curl -X POST https://api.example.com/v1/jobs -H \"Content-Type: application/json\" -H \"Authorization: Bearer $API_TOKEN\" -d '{\"tool\":\"audit\",\"priority\":\"high\"}'", "required": True}]}],
    fine_tune=[],
)
def run_curl_to_python_js_converter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("curl_to_python_js_converter", "cURL-to-Python & Fetch Converter", "backend_api_db", ctx, params, files)

@register_tool(
    id="pydantic_v2_model_builder",
    name="JSON-to-Pydantic v2 Schema Builder",
    short_pitch="Generate Python 3.12+ Pydantic v2 `BaseModel` classes with `Field(...)` types directly from sample JSON payloads.",
    category="backend_api_db",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["pydantic", "python", "fastapi", "schema", "json"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate v2",
    companion_ids=["json_to_typescript_interfaces", "sql_ddl_table_migrator"],
    steps=[{"id": "main", "title": "Model Name & Sample JSON", "subtitle": "Produces clean modern `list[...]` and `BaseModel` syntax.", "controls": [{"name": "model_name", "label": "Model Class Name", "kind": "text_input", "default": "JobPayload", "required": True}, {"name": "json_input", "label": "JSON Sample", "kind": "prompt_box", "default": "{\"job_id\": \"abc123\", \"progress\": 85, \"active\": true, \"tags\": [\"fast\", \"sse\"]}", "required": True}]}],
    fine_tune=[],
)
def run_pydantic_v2_model_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("pydantic_v2_model_builder", "JSON-to-Pydantic v2 Schema Builder", "backend_api_db", ctx, params, files)

@register_tool(
    id="sql_ddl_table_migrator",
    name="SQL DDL Table & Index Scaffolder",
    short_pitch="Scaffold clean PostgreSQL `CREATE TABLE`, primary key, `created_at`/`updated_at`, and index migration SQL.",
    category="backend_api_db",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["sql", "ddl", "postgres", "migration", "schema"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate DDL",
    companion_ids=["postgres_index_advisor_lab", "orm_drizzle_prisma_mapper"],
    steps=[{"id": "main", "title": "Table Name & Columns", "subtitle": "Format columns as `name:type` (e.g. `email:text`, `amount_cents:integer`).", "controls": [{"name": "table_name", "label": "Table Name", "kind": "text_input", "default": "invoices", "required": True}, {"name": "columns", "label": "Columns (name:type per line)", "kind": "prompt_box", "default": "customer_email:text\namount_cents:integer\nstatus:text\npaid_at:timestamptz", "required": True}]}],
    fine_tune=[],
)
def run_sql_ddl_table_migrator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("sql_ddl_table_migrator", "SQL DDL Table & Index Scaffolder", "backend_api_db", ctx, params, files)

@register_tool(
    id="api_contract_json_differ",
    name="OpenAPI / JSON API Contract Diff",
    short_pitch="Compare two API JSON response payloads to flag breaking field removals, type mutations, and additive fields.",
    category="backend_api_db",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["api diff", "breaking changes", "contract", "json", "schema"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Diff Contracts",
    companion_ids=["curl_to_python_js_converter", "rest_error_rfc9457_builder"],
    steps=[{"id": "main", "title": "v1 vs v2 Response Samples", "subtitle": "Highlights backward-incompatible removals and type changes immediately.", "controls": [{"name": "v1_json", "label": "v1 Response JSON", "kind": "prompt_box", "default": "{\"id\": 101, \"status\": \"ok\", \"legacy_code\": 7, \"amount\": \"49.00\"}", "required": True}, {"name": "v2_json", "label": "v2 Response JSON", "kind": "prompt_box", "default": "{\"id\": 101, \"status\": \"ok\", \"amount\": 4900, \"currency\": \"USD\"}", "required": True}]}],
    fine_tune=[],
)
def run_api_contract_json_differ(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("api_contract_json_differ", "OpenAPI / JSON API Contract Diff", "backend_api_db", ctx, params, files)

@register_tool(
    id="json_yaml_xml_converter",
    name="JSON / YAML / XML Bidirectional Lab",
    short_pitch="Convert structured JSON objects into clean YAML and well-formed XML documents with instant download.",
    category="backend_api_db",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["json", "yaml", "xml", "convert", "config"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Convert XML",
    companion_ids=["json_formatter_diff_linter", "grpc_protobuf_message_gen"],
    steps=[{"id": "main", "title": "Structured JSON Source", "subtitle": "Produces deterministic indentation and escaped XML nodes.", "controls": [{"name": "json_input", "label": "JSON Object", "kind": "prompt_box", "default": "{\"service\":\"solviqua\",\"port\":3000,\"tls\":true,\"regions\":[\"us-east\",\"eu-west\"]}", "required": True}]}],
    fine_tune=[],
)
def run_json_yaml_xml_converter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("json_yaml_xml_converter", "JSON / YAML / XML Bidirectional Lab", "backend_api_db", ctx, params, files)

@register_tool(
    id="http_status_code_advisor",
    name="REST HTTP Status & Problem+JSON Kit",
    short_pitch="Look up semantic HTTP status codes (2xx–5xx) with exact retryability guidance and RFC-compliant JSON templates.",
    category="backend_api_db",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["http status", "rest", "409", "422", "429", "api"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Inspect Semantics",
    companion_ids=["rest_error_rfc9457_builder", "api_rate_limit_headers_kit"],
    steps=[{"id": "main", "title": "Select Scenario", "subtitle": "Eliminates returning HTTP 200 OK for application errors.", "controls": [{"name": "scenario", "label": "API Outcome Scenario", "kind": "chip_select", "default": "validation", "options": [{"value": "created", "label": "Resource Created (201)"}, {"value": "validation", "label": "Validation Error (422)"}, {"value": "conflict", "label": "Duplicate / Conflict (409)"}, {"value": "ratelimit", "label": "Rate Limit Exceeded (429)"}]}]}],
    fine_tune=[],
)
def run_http_status_code_advisor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("http_status_code_advisor", "REST HTTP Status & Problem+JSON Kit", "backend_api_db", ctx, params, files)

@register_tool(
    id="sql_query_formatter_linter",
    name="SQL Query Formatter & Safety Linter",
    short_pitch="Format raw SQL queries cleanly and flag dangerous `DELETE`/`UPDATE` statements missing a `WHERE` clause.",
    category="backend_api_db",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["sql", "formatter", "lint", "query", "safety"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Format SQL",
    companion_ids=["sql_ddl_table_migrator", "postgres_index_advisor_lab"],
    steps=[{"id": "main", "title": "Paste SQL Query", "subtitle": "Uppercases keywords and catches unguarded destructive mutations.", "controls": [{"name": "sql_text", "label": "SQL Statement", "kind": "prompt_box", "default": "select id, email, status from invoices where status = 'paid' order by created_at desc limit 50;", "required": True}]}],
    fine_tune=[],
)
def run_sql_query_formatter_linter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("sql_query_formatter_linter", "SQL Query Formatter & Safety Linter", "backend_api_db", ctx, params, files)

@register_tool(
    id="graphql_sdl_type_builder",
    name="JSON-to-GraphQL SDL Schema Builder",
    short_pitch="Infer clean GraphQL `type` definitions (`ID!`, `String!`, `Int!`, `Boolean!`) directly from sample JSON data.",
    category="backend_api_db",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["graphql", "sdl", "schema", "api", "types"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate SDL",
    companion_ids=["grpc_protobuf_message_gen", "pydantic_v2_model_builder"],
    steps=[{"id": "main", "title": "Type Name & JSON Sample", "subtitle": "Generates non-null GraphQL SDL fields ready for schema files.", "controls": [{"name": "type_name", "label": "GraphQL Type Name", "kind": "text_input", "default": "Project", "required": True}, {"name": "json_input", "label": "JSON Sample", "kind": "prompt_box", "default": "{\"id\": \"prj_1\", \"name\": \"Solviqua\", \"stars\": 420, \"public\": true}", "required": True}]}],
    fine_tune=[],
)
def run_graphql_sdl_type_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("graphql_sdl_type_builder", "JSON-to-GraphQL SDL Schema Builder", "backend_api_db", ctx, params, files)

@register_tool(
    id="pagination_cursor_spec_kit",
    name="Keyset / Cursor Pagination Spec Kit",
    short_pitch="Generate SQL keyset pagination queries and opaque Base64 cursor helper code.",
    category="backend_api_db",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["pagination", "cursor", "keyset", "sql", "api"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Pagination",
    companion_ids=["postgres_index_advisor_lab", "sql_ddl_table_migrator"],
    steps=[{"id": "main", "title": "Table & Sort Column", "subtitle": "Produces index-backed `(created_at, id)` tie-breaker queries.", "controls": [{"name": "table", "label": "Table Name", "kind": "text_input", "default": "events", "required": True}, {"name": "page_size", "label": "Default Page Size", "kind": "slider", "default": 25, "min_value": 5, "max_value": 200, "step": 5}]}],
    fine_tune=[],
)
def run_pagination_cursor_spec_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("pagination_cursor_spec_kit", "Keyset / Cursor Pagination Spec Kit", "backend_api_db", ctx, params, files)

@register_tool(
    id="postgres_index_advisor_lab",
    name="PostgreSQL Composite Index Advisor",
    short_pitch="Recommend optimal B-Tree column ordering (Equality -> Sort -> Range) for PostgreSQL multi-column indexes.",
    category="backend_api_db",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["postgres", "index", "btree", "sql", "performance"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Recommend Order",
    companion_ids=["sql_ddl_table_migrator", "db_connection_pool_sizer"],
    steps=[{"id": "main", "title": "Query Filter Columns", "subtitle": "Applies the ESR (Equality, Sort, Range) index ordering rule.", "controls": [{"name": "table", "label": "Table Name", "kind": "text_input", "default": "orders", "required": True}, {"name": "eq_cols", "label": "Equality (=) Columns", "kind": "text_input", "default": "tenant_id, status"}, {"name": "sort_col", "label": "ORDER BY Column", "kind": "text_input", "default": "created_at"}, {"name": "range_col", "label": "Range (>, <, BETWEEN) Column", "kind": "text_input", "default": "total_cents"}]}],
    fine_tune=[],
)
def run_postgres_index_advisor_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("postgres_index_advisor_lab", "PostgreSQL Composite Index Advisor", "backend_api_db", ctx, params, files)

@register_tool(
    id="rest_error_rfc9457_builder",
    name="RFC 9457 Problem Details Builder",
    short_pitch="Generate standard `application/problem+json` API error responses with `type`, `title`, `status`, `detail`, and field errors.",
    category="backend_api_db",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["rfc9457", "problem json", "api errors", "rest", "standard"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Problem+JSON",
    companion_ids=["http_status_code_advisor", "api_contract_json_differ"],
    steps=[{"id": "main", "title": "Error Metadata", "subtitle": "Creates clean machine-readable API error payloads.", "controls": [{"name": "status", "label": "HTTP Status", "kind": "slider", "default": 422, "min_value": 400, "max_value": 599, "step": 1}, {"name": "title", "label": "Error Title", "kind": "text_input", "default": "Validation Failed", "required": True}, {"name": "detail", "label": "Human Detail", "kind": "text_input", "default": "The target_url field must use https://."}]}],
    fine_tune=[],
)
def run_rest_error_rfc9457_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("rest_error_rfc9457_builder", "RFC 9457 Problem Details Builder", "backend_api_db", ctx, params, files)

@register_tool(
    id="sqlite_fts5_search_builder",
    name="SQLite FTS5 Full-Text Search Kit",
    short_pitch="Scaffold SQLite FTS5 virtual tables, sync triggers, and BM25 ranked search queries for ultra-fast local search.",
    category="backend_api_db",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["sqlite", "fts5", "search", "bm25", "sql"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate SQL",
    companion_ids=["sql_ddl_table_migrator", "postgres_index_advisor_lab"],
    steps=[{"id": "main", "title": "Source Table & Indexed Columns", "subtitle": "Includes automatic insert/update/delete synchronization triggers.", "controls": [{"name": "table", "label": "Source Table", "kind": "text_input", "default": "articles", "required": True}, {"name": "columns", "label": "Indexed Columns (comma-separated)", "kind": "text_input", "default": "title, summary, body"}]}],
    fine_tune=[],
)
def run_sqlite_fts5_search_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("sqlite_fts5_search_builder", "SQLite FTS5 Full-Text Search Kit", "backend_api_db", ctx, params, files)

@register_tool(
    id="db_connection_pool_sizer",
    name="Database Connection Pool Sizer",
    short_pitch="Calculate optimal database pool sizes per worker instance.",
    category="backend_api_db",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["connection pool", "postgres", "pgbouncer", "scaling", "db"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Size Pool",
    companion_ids=["postgres_index_advisor_lab", "redis_cache_key_pattern_lab"],
    steps=[{"id": "main", "title": "Cluster & Database Limits", "subtitle": "Prevents connection exhaustion during autoscaling spikes.", "controls": [{"name": "db_cores", "label": "Database vCPUs", "kind": "slider", "default": 4, "min_value": 1, "max_value": 64, "step": 1}, {"name": "app_instances", "label": "App Worker Instances", "kind": "slider", "default": 6, "min_value": 1, "max_value": 50, "step": 1}, {"name": "max_conn", "label": "DB max_connections", "kind": "slider", "default": 100, "min_value": 20, "max_value": 1000, "step": 10}]}],
    fine_tune=[],
)
def run_db_connection_pool_sizer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("db_connection_pool_sizer", "Database Connection Pool Sizer", "backend_api_db", ctx, params, files)

@register_tool(
    id="grpc_protobuf_message_gen",
    name="JSON-to-Protobuf .proto Generator",
    short_pitch="Generate proto3 `message` definitions with sequential field tags from any JSON payload.",
    category="backend_api_db",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["protobuf", "grpc", "proto3", "json", "schema"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Schema",
    companion_ids=["graphql_sdl_type_builder", "json_yaml_xml_converter"],
    steps=[{"id": "main", "title": "Message Name & JSON", "subtitle": "Maps JSON primitives to `string`, `int64`, `double`, `bool`, and `repeated`.", "controls": [{"name": "msg_name", "label": "Message Name", "kind": "text_input", "default": "TelemetryEvent", "required": True}, {"name": "json_input", "label": "JSON Sample", "kind": "prompt_box", "default": "{\"event_id\":\"evt_1\",\"latency_ms\":18,\"ok\":true,\"tags\":[\"edge\",\"tls\"]}", "required": True}]}],
    fine_tune=[],
)
def run_grpc_protobuf_message_gen(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("grpc_protobuf_message_gen", "JSON-to-Protobuf .proto Generator", "backend_api_db", ctx, params, files)

@register_tool(
    id="redis_cache_key_pattern_lab",
    name="Redis Cache Key & TTL Strategy Kit",
    short_pitch="Design collision-free namespaced Redis keys (`app:v1:entity:id`) with TTL jitter and invalidation commands.",
    category="backend_api_db",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["redis", "cache", "ttl", "keys", "backend"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Spec",
    companion_ids=["db_connection_pool_sizer", "idempotency_key_pattern_kit"],
    steps=[{"id": "main", "title": "Namespace & TTL", "subtitle": "Prevents cache stampedes via deterministic TTL jitter windows.", "controls": [{"name": "service", "label": "Service Prefix", "kind": "text_input", "default": "solviqua", "required": True}, {"name": "entity", "label": "Entity Name", "kind": "text_input", "default": "audit_result"}, {"name": "ttl_sec", "label": "Base TTL (seconds)", "kind": "slider", "default": 900, "min_value": 30, "max_value": 86400, "step": 30, "unit": "s"}]}],
    fine_tune=[],
)
def run_redis_cache_key_pattern_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("redis_cache_key_pattern_lab", "Redis Cache Key & TTL Strategy Kit", "backend_api_db", ctx, params, files)

@register_tool(
    id="webhook_event_envelope_spec",
    name="CloudEvents JSON Envelope Builder",
    short_pitch="Wrap domain payloads inside a CNCF CloudEvents v1.0 compliant JSON event envelope with unique ID.",
    category="backend_api_db",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["cloudevents", "events", "webhook", "json", "messaging"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build JSON",
    companion_ids=["webhook_hmac_signature_lab", "rest_error_rfc9457_builder"],
    steps=[{"id": "main", "title": "Event Source & Type", "subtitle": "Produces standardized event envelopes for queues and webhooks.", "controls": [{"name": "source", "label": "Event Source URI", "kind": "text_input", "default": "/services/billing", "required": True}, {"name": "event_type", "label": "Event Type", "kind": "text_input", "default": "com.acme.invoice.paid", "required": True}, {"name": "data_json", "label": "Payload JSON", "kind": "prompt_box", "default": "{\"invoice_id\":\"INV-902\",\"total_cents\":4900}"}]}],
    fine_tune=[],
)
def run_webhook_event_envelope_spec(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("webhook_event_envelope_spec", "CloudEvents JSON Envelope Builder", "backend_api_db", ctx, params, files)

@register_tool(
    id="sql_seed_insert_generator",
    name="CSV-to-SQL INSERT Batch Builder",
    short_pitch="Convert CSV rows directly into SQL-escaped multi-row `INSERT INTO` seed statements.",
    category="backend_api_db",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["sql insert", "csv", "seed", "database", "migration"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Inserts",
    companion_ids=["sql_ddl_table_migrator", "sql_query_formatter_linter"],
    steps=[{"id": "main", "title": "Table & CSV Rows", "subtitle": "Escapes single quotes cleanly and handles numeric vs text literals.", "controls": [{"name": "table", "label": "Target Table", "kind": "text_input", "default": "plans", "required": True}, {"name": "csv_text", "label": "CSV Data (with header)", "kind": "prompt_box", "default": "slug,name,price_cents\nstarter,Starter,0\npro,Pro Studio,2900\nteam,Team Scale,9900", "required": True}]}],
    fine_tune=[],
)
def run_sql_seed_insert_generator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("sql_seed_insert_generator", "CSV-to-SQL INSERT Batch Builder", "backend_api_db", ctx, params, files)

@register_tool(
    id="jwt_claims_payload_builder",
    name="Standard JWT Claims Spec & Validator",
    short_pitch="Assemble RFC 7519 registered JWT claims (`iss`, `sub`, `aud`, `iat`, `exp`, `jti`) with lifetime validation.",
    category="backend_api_db",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["jwt", "claims", "rfc7519", "auth", "token"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Build JSON",
    companion_ids=["jwt_security_alg_none_auditor", "csprng_password_vault_gen"],
    steps=[{"id": "main", "title": "Token Subject & TTL", "subtitle": "Enforces short-lived access token lifetimes (<= 60 min recommended).", "controls": [{"name": "issuer", "label": "Issuer (iss)", "kind": "text_input", "default": "https://auth.example.com", "required": True}, {"name": "subject", "label": "Subject (sub)", "kind": "text_input", "default": "usr_9482"}, {"name": "ttl_min", "label": "Token Lifetime (min)", "kind": "slider", "default": 15, "min_value": 5, "max_value": 1440, "step": 5, "unit": "m"}]}],
    fine_tune=[],
)
def run_jwt_claims_payload_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("jwt_claims_payload_builder", "Standard JWT Claims Spec & Validator", "backend_api_db", ctx, params, files)

@register_tool(
    id="api_rate_limit_headers_kit",
    name="IETF RateLimit Header Config Kit",
    short_pitch="Generate standards-aligned `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`, and `Retry-After` headers.",
    category="backend_api_db",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["rate limit", "headers", "ietf", "api", "429"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Kit",
    companion_ids=["rate_limiter_token_bucket_sim", "http_status_code_advisor"],
    steps=[{"id": "main", "title": "Quota & Window", "subtitle": "Provides drop-in Express and FastAPI response header snippets.", "controls": [{"name": "limit", "label": "Requests / Window", "kind": "slider", "default": 120, "min_value": 10, "max_value": 10000, "step": 10}, {"name": "window_sec", "label": "Window (seconds)", "kind": "slider", "default": 60, "min_value": 10, "max_value": 3600, "step": 10, "unit": "s"}]}],
    fine_tune=[],
)
def run_api_rate_limit_headers_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("api_rate_limit_headers_kit", "IETF RateLimit Header Config Kit", "backend_api_db", ctx, params, files)

@register_tool(
    id="orm_drizzle_prisma_mapper",
    name="SQL-to-Drizzle & Prisma Model Gen",
    short_pitch="Translate simple `column:type` definitions simultaneously into Drizzle ORM TypeScript and Prisma schema models.",
    category="backend_api_db",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["drizzle", "prisma", "orm", "typescript", "database"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Models",
    companion_ids=["sql_ddl_table_migrator", "pydantic_v2_model_builder"],
    steps=[{"id": "main", "title": "Model & Fields", "subtitle": "Outputs both Drizzle `pgTable` and Prisma `model` definitions.", "controls": [{"name": "model_name", "label": "Entity Name", "kind": "text_input", "default": "Account", "required": True}, {"name": "fields", "label": "Fields (name:type per line)", "kind": "prompt_box", "default": "email:string\nplan:string\nseats:int\nactive:boolean", "required": True}]}],
    fine_tune=[],
)
def run_orm_drizzle_prisma_mapper(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("orm_drizzle_prisma_mapper", "SQL-to-Drizzle & Prisma Model Gen", "backend_api_db", ctx, params, files)
