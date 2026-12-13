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

export const PHASE7_TOOLS: ToolSpec[] = [
  // =========================================================================
  // CATEGORY 19: FRONTEND & JS DEV WORKBENCH (20 TOOLS)
  // =========================================================================
  t('json_to_typescript_interfaces', 'JSON-to-TypeScript Interface Generator', 'Infer clean, strictly typed nested TypeScript interfaces directly from any JSON payload.', 'frontend_dev_lab', 'live_workbench', 'Generate TypeScript Types', ['typescript', 'json', 'interface', 'types', 'codegen'], ['typescript_zod_schema_builder', 'pydantic_v2_model_builder'], 'Paste Sample JSON', 'Detects primitive, array, nullable, and nested object shapes recursively.', [
    { name: 'root_name', label: 'Root Interface Name', kind: 'text_input', defaultValue: 'WorkspacePayload', required: true },
    { name: 'json_input', label: 'JSON Sample', kind: 'prompt_box', defaultValue: '{"id": 42, "name": "Acme Studio", "active": true, "tags": ["pwa", "seo"], "owner": {"email": "team@example.com", "seats": 12}}', required: true },
  ]),
  t('css_html_svg_minifier_lab', 'HTML / CSS / SVG Minifier', 'Minify HTML, CSS, or SVG source safely by stripping comments and redundant whitespace while measuring exact byte savings.', 'frontend_dev_lab', 'live_workbench', 'Minify Source', ['minify', 'css', 'html', 'svg', 'compress', 'frontend'], ['bundle_budget_gzip_estimator', 'svg_path_minifier_optimizer'], 'Source Code & Language', 'Preserves functional spacing inside quotes and expressions.', [
    { name: 'lang', label: 'Source Language', kind: 'chip_select', defaultValue: 'css', options: [{ value: 'css', label: 'CSS' }, { value: 'html', label: 'HTML' }, { value: 'svg', label: 'SVG' }] },
    { name: 'source', label: 'Code Input', kind: 'prompt_box', defaultValue: '/* Header styles */\n.site-nav {\n  display: flex;\n  align-items: center;\n  gap: 16px;\n  padding: 12px 24px;\n}', required: true },
  ]),
  t('base64_data_uri_studio', 'Base64 & Data-URI Encoder/Decoder', 'Encode dropped files or strings into Base64 / CSS Data URIs, or decode Base64 strings cleanly with byte inspection.', 'frontend_dev_lab', 'drop_canvas', 'Encode / Decode Base64', ['base64', 'data uri', 'encode', 'decode', 'frontend'], ['html_entity_escape_studio', 'placeholder_lqip_svg_builder'], 'Drop File or Paste Text', 'Supports bidirectional UTF-8 Base64 encoding and safe decoding.', [
    { name: 'file', label: 'File to Encode (Optional)', kind: 'drop_zone', accept: '*/*' },
    { name: 'mode', label: 'Operation', kind: 'chip_select', defaultValue: 'encode', options: [{ value: 'encode', label: 'Encode -> Base64' }, { value: 'decode', label: 'Decode Base64 -> UTF-8' }] },
    { name: 'input_text', label: 'Text Input', kind: 'prompt_box', defaultValue: 'Solviqua zero-tracking web utility platform' },
  ]),
  t('tailwind_to_vanilla_css_map', 'Tailwind Utility-to-CSS Translator', 'Translate common Tailwind utility class strings into clean semantic vanilla CSS declarations.', 'frontend_dev_lab', 'live_workbench', 'Convert to Vanilla CSS', ['tailwind', 'css', 'utilities', 'convert', 'frontend'], ['css_specificity_calculator', 'css_grid_layout_builder'], 'Utility Classes', 'Maps spacing, flex, grid, typography, and color utilities cleanly.', [
    { name: 'classes', label: 'Tailwind Classes', kind: 'prompt_box', defaultValue: 'flex items-center justify-between gap-4 p-6 rounded-xl text-sm font-semibold', required: true },
  ]),
  t('meta_viewport_social_tester', 'Meta Tags & Viewport Head Builder', 'Generate complete SEO, OpenGraph, Twitter Card, canonical, and responsive viewport `<head>` HTML tags.', 'frontend_dev_lab', 'guided_wizard', 'Build Head Meta Tags', ['meta tags', 'opengraph', 'viewport', 'html', 'seo'], ['robots_csp_meta_generator', 'social_og_banner_svg_studio'], 'Page Identity', 'Produces clean copy-ready HTML `<head>` metadata.', [
    { name: 'title', label: 'Page Title', kind: 'text_input', defaultValue: 'Acme Studio — Interactive Utility Platform', required: true },
    { name: 'description', label: 'Meta Description', kind: 'prompt_box', defaultValue: 'Self-hosted progressive web application engineered for fast local workflows.' },
    { name: 'url', label: 'Canonical URL', kind: 'text_input', defaultValue: 'https://example.com/' },
  ]),
  t('url_query_params_inspector', 'URL & Query String Workbench', 'Parse any URL into protocol, host, path segments, hash, and decoded query parameter JSON table.', 'frontend_dev_lab', 'spotlight_bar', 'Parse URL Structure', ['url', 'query string', 'params', 'parse', 'decode'], ['utm_social_campaign_matrix', 'ssrf_url_guard_tester'], 'Enter URL to Inspect', 'Handles percent-encoded characters and duplicate query keys cleanly.', [
    { name: 'url', label: 'URL String', kind: 'spotlight_input', defaultValue: 'https://example.com/search?q=self+hosted+pwa&page=2&sort=recent#results', required: true },
  ]),
  t('css_grid_layout_builder', 'Responsive CSS Grid Code Builder', 'Generate fluid `repeat(auto-fit, minmax(...))` CSS Grid containers with custom gap and column bounds.', 'frontend_dev_lab', 'live_workbench', 'Generate CSS Grid', ['css grid', 'layout', 'responsive', 'minmax', 'css'], ['css_flexbox_alignment_lab', 'spacing_8pt_grid_generator'], 'Grid Geometry', 'Creates zero-media-query responsive card grids.', [
    { name: 'min_col_px', label: 'Min Column Width (px)', kind: 'slider', defaultValue: 260, min: 140, max: 480, step: 20, unit: 'px' },
    { name: 'gap_px', label: 'Grid Gap (px)', kind: 'slider', defaultValue: 20, min: 4, max: 48, step: 4, unit: 'px' },
  ]),
  t('css_flexbox_alignment_lab', 'CSS Flexbox Alignment Studio', 'Generate clean Flexbox container rules with direction, justify, align, wrap, and gap controls.', 'frontend_dev_lab', 'live_workbench', 'Generate Flexbox CSS', ['flexbox', 'css', 'layout', 'alignment', 'frontend'], ['css_grid_layout_builder', 'tailwind_to_vanilla_css_map'], 'Flex Container Controls', 'Outputs clean modern Flexbox CSS with `gap`.', [
    { name: 'direction', label: 'Direction', kind: 'chip_select', defaultValue: 'row', options: [{ value: 'row', label: 'Row' }, { value: 'column', label: 'Column' }] },
    { name: 'justify', label: 'Justify Content', kind: 'chip_select', defaultValue: 'space-between', options: [{ value: 'flex-start', label: 'Start' }, { value: 'center', label: 'Center' }, { value: 'space-between', label: 'Space Between' }] },
    { name: 'align', label: 'Align Items', kind: 'chip_select', defaultValue: 'center', options: [{ value: 'stretch', label: 'Stretch' }, { value: 'center', label: 'Center' }, { value: 'flex-start', label: 'Start' }] },
  ]),
  t('json_formatter_diff_linter', 'JSON Formatter, Sorter & Diff Linter', 'Validate JSON syntax, recursively sort keys alphabetically for clean Git diffs, and report nesting depth and size.', 'frontend_dev_lab', 'live_workbench', 'Format & Sort JSON', ['json', 'format', 'pretty', 'sort keys', 'lint'], ['json_to_typescript_interfaces', 'json_yaml_xml_converter'], 'Raw JSON Input', 'Produces deterministic canonical JSON formatting.', [
    { name: 'json_text', label: 'JSON Payload', kind: 'prompt_box', defaultValue: '{"z_flag":true,"name":"Solviqua","metrics":{"latency_ms":14,"uptime":99.98}}', required: true },
  ]),
  t('html_entity_escape_studio', 'HTML Entity & XSS Escape Workbench', 'Safely escape HTML metacharacters (`<`, `>`, `&`, `"`, `\'`) to prevent XSS injection or decode escaped entities.', 'frontend_dev_lab', 'live_workbench', 'Escape / Unescape HTML', ['html escape', 'xss', 'entities', 'sanitize', 'security'], ['base64_data_uri_studio', 'csp_header_hardening_builder'], 'HTML / Text Input', 'Converts raw strings into safe HTML entities.', [
    { name: 'mode', label: 'Mode', kind: 'chip_select', defaultValue: 'escape', options: [{ value: 'escape', label: 'Escape HTML Entities' }, { value: 'unescape', label: 'Unescape Entities' }] },
    { name: 'text', label: 'Input String', kind: 'prompt_box', defaultValue: '<script>alert("xss")</script> & <strong>safe</strong>', required: true },
  ]),
  t('web_component_scaffolder', 'Zero-Dependency Web Component Kit', 'Scaffold a clean Shadow DOM Custom Element (`class ... extends HTMLElement`) with observed attributes and CSS slots.', 'frontend_dev_lab', 'guided_wizard', 'Scaffold Web Component', ['web component', 'custom element', 'shadow dom', 'javascript'], ['css_keyframes_animation_lab', 'json_to_typescript_interfaces'], 'Element Tag & Attributes', 'Enforces hyphenated custom element naming per HTML spec.', [
    { name: 'tag_name', label: 'Custom Tag Name', kind: 'text_input', defaultValue: 'acme-metric-card', required: true },
    { name: 'attrs', label: 'Observed Attributes (comma-separated)', kind: 'text_input', defaultValue: 'label, value, trend' },
  ]),
  t('css_specificity_calculator', 'CSS Selector Specificity Calculator', 'Compute exact `(ID, Class/Attr/Pseudo, Element)` specificity tuples for CSS selectors and rank which rule wins.', 'frontend_dev_lab', 'live_workbench', 'Calculate Specificity', ['css specificity', 'selectors', 'cascade', 'frontend'], ['tailwind_to_vanilla_css_map', 'css_html_svg_minifier_lab'], 'Selectors (1 per line)', 'Ranks selectors from highest to lowest cascade weight.', [
    { name: 'selectors', label: 'CSS Selectors', kind: 'prompt_box', defaultValue: '#main .card > h2:hover\n.card h2\narticle.featured .card h2.title', required: true },
  ]),
  t('typescript_zod_schema_builder', 'JSON-to-Zod Runtime Validator', 'Generate strict TypeScript `zod` validation schemas (`z.object(...)`) directly from sample API JSON.', 'frontend_dev_lab', 'live_workbench', 'Generate Zod Schema', ['zod', 'typescript', 'validation', 'schema', 'json'], ['json_to_typescript_interfaces', 'pydantic_v2_model_builder'], 'Sample API Response JSON', 'Infers string, number, boolean, array, and nested object schemas.', [
    { name: 'schema_name', label: 'Schema Variable Name', kind: 'text_input', defaultValue: 'UserProfileSchema', required: true },
    { name: 'json_input', label: 'JSON Sample', kind: 'prompt_box', defaultValue: '{"id": "usr_1", "email": "dev@example.com", "verified": true, "roles": ["editor"]}', required: true },
  ]),
  t('localstorage_budget_estimator', 'Web Storage Quota & JSON Size Lab', 'Measure exact UTF-16 byte footprint of a JSON payload against the 5 MB browser `localStorage` quota.', 'frontend_dev_lab', 'live_workbench', 'Measure Storage Footprint', ['localstorage', 'quota', 'utf16', 'json', 'browser'], ['bundle_budget_gzip_estimator', 'json_formatter_diff_linter'], 'JSON Payload to Measure', 'Calculates UTF-8 vs UTF-16 storage cost and remaining quota percentage.', [
    { name: 'payload', label: 'JSON State Payload', kind: 'prompt_box', defaultValue: '{"theme":"dark","lang":"en","recentTools":["qr_code_svg_studio","cron_humanizer_next_runs"]}', required: true },
    { name: 'multiplier', label: 'Simulated Record Count', kind: 'slider', defaultValue: 500, min: 1, max: 10000, step: 50 },
  ]),
  t('css_keyframes_animation_lab', 'CSS @keyframes Motion Snippet Builder', 'Generate smooth GPU-composited (`transform` & `opacity` only) CSS `@keyframes` snippets with reduced-motion fallback.', 'frontend_dev_lab', 'guided_wizard', 'Generate Keyframes CSS', ['keyframes', 'css animation', 'transform', 'motion', 'gpu'], ['reduced_motion_css_kit', 'web_component_scaffolder'], 'Animation Preset & Timing', 'Avoids layout-thrashing properties (`top`/`left`/`width`).', [
    { name: 'preset', label: 'Motion Preset', kind: 'chip_select', defaultValue: 'fade_up', options: [{ value: 'fade_up', label: 'Fade & Lift' }, { value: 'pulse_soft', label: 'Subtle Pulse' }, { value: 'slide_in', label: 'Slide Reveal' }] },
    { name: 'duration_ms', label: 'Duration (ms)', kind: 'slider', defaultValue: 320, min: 100, max: 1500, step: 20, unit: 'ms' },
  ]),
  t('robots_csp_meta_generator', 'Frontend Meta & CSP Policy Builder', 'Compose strict HTML `<meta name="robots">` and `<meta http-equiv="Content-Security-Policy">` directives for static sites.', 'frontend_dev_lab', 'guided_wizard', 'Build Meta Directives', ['robots meta', 'csp', 'security', 'html', 'seo'], ['meta_viewport_social_tester', 'csp_header_hardening_builder'], 'Indexing & Script Policy', 'Generates copy-ready head directives.', [
    { name: 'indexing', label: 'Crawler Directive', kind: 'chip_select', defaultValue: 'index, follow', options: [{ value: 'index, follow', label: 'Public (index, follow)' }, { value: 'noindex, nofollow', label: 'Staging (noindex, nofollow)' }] },
    { name: 'allow_inline_style', label: 'Style Policy', kind: 'chip_select', defaultValue: 'self', options: [{ value: 'self', label: "Strict ('self')" }, { value: 'unsafe-inline', label: "Allow Inline Styles" }] },
  ]),
  t('package_json_scripts_auditor', 'package.json Scripts & Dep Auditor', 'Inspect a `package.json` file for missing `build`/`lint`/`test` scripts, unpinned `*`/`latest` ranges, and dev/prod separation.', 'frontend_dev_lab', 'drop_canvas', 'Audit package.json', ['package.json', 'npm', 'dependencies', 'audit', 'node'], ['bundle_budget_gzip_estimator', 'github_actions_cicd_studio'], 'Drop or Paste package.json', 'Flags risky wildcard version ranges and missing lifecycle checks.', [
    { name: 'file', label: 'package.json (Optional)', kind: 'drop_zone', accept: '.json' },
    { name: 'pkg_json', label: 'package.json Content', kind: 'prompt_box', defaultValue: '{"name":"acme-web","scripts":{"dev":"vite","build":"vite build"},"dependencies":{"react":"^19.0.0","lodash":"latest"}}' },
  ]),
  t('regex_js_match_visualizer', 'JavaScript Regex Match & Group Tester', 'Test JavaScript regular expressions against sample text with ReDoS safety guard, match indices, and capture groups.', 'frontend_dev_lab', 'live_workbench', 'Test Regex Matches', ['regex', 'regexp', 'javascript', 'match', 'groups'], ['redos_regex_safety_scanner', 'email_parser_rule_extractor'], 'Pattern & Sample Text', 'Caps execution safely and lists every capture group.', [
    { name: 'pattern', label: 'Regex Pattern (without slashes)', kind: 'text_input', defaultValue: '(?<prefix>INV)-(?<year>\\d{4})-(?<seq>\\d+)', required: true },
    { name: 'flags', label: 'Flags', kind: 'text_input', defaultValue: 'g' },
    { name: 'sample_text', label: 'Test String', kind: 'prompt_box', defaultValue: 'Invoices: INV-2026-0014 and INV-2026-0098 processed.', required: true },
  ]),
  t('cors_preflight_header_lab', 'CORS Preflight Header Configurator', 'Generate least-privilege `Access-Control-Allow-*` response headers and Express/FastAPI CORS middleware without unsafe wildcards.', 'frontend_dev_lab', 'guided_wizard', 'Build CORS Config', ['cors', 'headers', 'preflight', 'express', 'fastapi', 'security'], ['http_security_headers_kit', 'api_rate_limit_headers_kit'], 'Allowed Origins & Methods', 'Prevents the classic wildcard + credentials security misconfiguration.', [
    { name: 'origin', label: 'Allowed Origin', kind: 'text_input', defaultValue: 'https://app.example.com', required: true },
    { name: 'methods', label: 'Allowed Methods', kind: 'text_input', defaultValue: 'GET, POST, PUT, DELETE' },
    { name: 'credentials', label: 'Allow Credentials?', kind: 'chip_select', defaultValue: 'true', options: [{ value: 'true', label: 'Yes (Explicit Origin Only)' }, { value: 'false', label: 'No Cookies/Credentials' }] },
  ]),
  t('bundle_budget_gzip_estimator', 'JS/CSS Bundle Transfer Time Estimator', 'Estimate compressed transfer size and download + parse time across Fast 3G, 4G, and Broadband connections.', 'frontend_dev_lab', 'live_workbench', 'Estimate Load Budget', ['bundle size', 'gzip', 'brotli', 'performance', 'lcp'], ['css_html_svg_minifier_lab', 'localstorage_budget_estimator'], 'Raw Bundle Sizes (KB)', 'Evaluates against the 170 KB gzipped critical-path budget.', [
    { name: 'js_kb', label: 'Uncompressed JS (KB)', kind: 'slider', defaultValue: 320, min: 10, max: 3000, step: 10, unit: 'KB' },
    { name: 'css_kb', label: 'Uncompressed CSS (KB)', kind: 'slider', defaultValue: 64, min: 4, max: 500, step: 4, unit: 'KB' },
  ]),

  // =========================================================================
  // CATEGORY 20: BACKEND, API & DATABASE TOOLKIT (20 TOOLS)
  // =========================================================================
  t('curl_to_python_js_converter', 'cURL-to-Python & Fetch Converter', 'Parse a `curl` command into clean typed JavaScript `fetch()` and Python `httpx`/`requests` code snippets.', 'backend_api_db', 'live_workbench', 'Convert cURL Command', ['curl', 'fetch', 'python', 'httpx', 'api', 'rest'], ['api_contract_json_differ', 'rest_error_rfc9457_builder'], 'Paste cURL Command', 'Extracts HTTP method, URL, custom headers, and JSON body accurately.', [
    { name: 'curl_cmd', label: 'cURL Command', kind: 'prompt_box', defaultValue: 'curl -X POST https://api.example.com/v1/jobs -H "Content-Type: application/json" -H "Authorization: Bearer $API_TOKEN" -d \'{"tool":"audit","priority":"high"}\'', required: true },
  ]),
  t('pydantic_v2_model_builder', 'JSON-to-Pydantic v2 Schema Builder', 'Generate Python 3.12+ Pydantic v2 `BaseModel` classes with `Field(...)` types directly from sample JSON payloads.', 'backend_api_db', 'live_workbench', 'Generate Pydantic v2', ['pydantic', 'python', 'fastapi', 'schema', 'json'], ['json_to_typescript_interfaces', 'sql_ddl_table_migrator'], 'Model Name & Sample JSON', 'Produces clean modern `list[...]` and `BaseModel` syntax.', [
    { name: 'model_name', label: 'Model Class Name', kind: 'text_input', defaultValue: 'JobPayload', required: true },
    { name: 'json_input', label: 'JSON Sample', kind: 'prompt_box', defaultValue: '{"job_id": "abc123", "progress": 85, "active": true, "tags": ["fast", "sse"]}', required: true },
  ]),
  t('sql_ddl_table_migrator', 'SQL DDL Table & Index Scaffolder', 'Scaffold clean PostgreSQL `CREATE TABLE`, primary key, `created_at`/`updated_at`, and index migration SQL.', 'backend_api_db', 'guided_wizard', 'Generate SQL DDL', ['sql', 'ddl', 'postgres', 'migration', 'schema'], ['postgres_index_advisor_lab', 'orm_drizzle_prisma_mapper'], 'Table Name & Columns', 'Format columns as `name:type` (e.g. `email:text`, `amount_cents:integer`).', [
    { name: 'table_name', label: 'Table Name', kind: 'text_input', defaultValue: 'invoices', required: true },
    { name: 'columns', label: 'Columns (name:type per line)', kind: 'prompt_box', defaultValue: 'customer_email:text\namount_cents:integer\nstatus:text\npaid_at:timestamptz', required: true },
  ]),
  t('api_contract_json_differ', 'OpenAPI / JSON API Contract Diff', 'Compare two API JSON response payloads to flag breaking field removals, type mutations, and additive fields.', 'backend_api_db', 'live_workbench', 'Diff API Contracts', ['api diff', 'breaking changes', 'contract', 'json', 'schema'], ['curl_to_python_js_converter', 'rest_error_rfc9457_builder'], 'v1 vs v2 Response Samples', 'Highlights backward-incompatible removals and type changes immediately.', [
    { name: 'v1_json', label: 'v1 Response JSON', kind: 'prompt_box', defaultValue: '{"id": 101, "status": "ok", "legacy_code": 7, "amount": "49.00"}', required: true },
    { name: 'v2_json', label: 'v2 Response JSON', kind: 'prompt_box', defaultValue: '{"id": 101, "status": "ok", "amount": 4900, "currency": "USD"}', required: true },
  ]),
  t('json_yaml_xml_converter', 'JSON / YAML / XML Bidirectional Lab', 'Convert structured JSON objects into clean YAML and well-formed XML documents with instant download.', 'backend_api_db', 'live_workbench', 'Convert JSON -> YAML & XML', ['json', 'yaml', 'xml', 'convert', 'config'], ['json_formatter_diff_linter', 'grpc_protobuf_message_gen'], 'Structured JSON Source', 'Produces deterministic indentation and escaped XML nodes.', [
    { name: 'json_input', label: 'JSON Object', kind: 'prompt_box', defaultValue: '{"service":"solviqua","port":3000,"tls":true,"regions":["us-east","eu-west"]}', required: true },
  ]),
  t('http_status_code_advisor', 'REST HTTP Status & Problem+JSON Kit', 'Look up semantic HTTP status codes (2xx–5xx) with exact retryability guidance and RFC-compliant JSON templates.', 'backend_api_db', 'live_workbench', 'Inspect Status Semantics', ['http status', 'rest', '409', '422', '429', 'api'], ['rest_error_rfc9457_builder', 'api_rate_limit_headers_kit'], 'Select Scenario', 'Eliminates returning HTTP 200 OK for application errors.', [
    { name: 'scenario', label: 'API Outcome Scenario', kind: 'chip_select', defaultValue: 'validation', options: [{ value: 'created', label: 'Resource Created (201)' }, { value: 'validation', label: 'Validation Error (422)' }, { value: 'conflict', label: 'Duplicate / Conflict (409)' }, { value: 'ratelimit', label: 'Rate Limit Exceeded (429)' }] },
  ]),
  t('sql_query_formatter_linter', 'SQL Query Formatter & Safety Linter', 'Format raw SQL queries cleanly and flag dangerous `DELETE`/`UPDATE` statements missing a `WHERE` clause or `SELECT *`.', 'backend_api_db', 'live_workbench', 'Format & Lint SQL', ['sql', 'formatter', 'lint', 'query', 'safety'], ['sql_ddl_table_migrator', 'postgres_index_advisor_lab'], 'Paste SQL Query', 'Uppercases keywords and catches unguarded destructive mutations.', [
    { name: 'sql_text', label: 'SQL Statement', kind: 'prompt_box', defaultValue: 'select id, email, status from invoices where status = \'paid\' order by created_at desc limit 50;', required: true },
  ]),
  t('graphql_sdl_type_builder', 'JSON-to-GraphQL SDL Schema Builder', 'Infer clean GraphQL `type` definitions (`ID!`, `String!`, `Int!`, `Boolean!`) directly from sample JSON data.', 'backend_api_db', 'live_workbench', 'Generate GraphQL SDL', ['graphql', 'sdl', 'schema', 'api', 'types'], ['grpc_protobuf_message_gen', 'pydantic_v2_model_builder'], 'Type Name & JSON Sample', 'Generates non-null GraphQL SDL fields ready for schema files.', [
    { name: 'type_name', label: 'GraphQL Type Name', kind: 'text_input', defaultValue: 'Project', required: true },
    { name: 'json_input', label: 'JSON Sample', kind: 'prompt_box', defaultValue: '{"id": "prj_1", "name": "Solviqua", "stars": 420, "public": true}', required: true },
  ]),
  t('pagination_cursor_spec_kit', 'Keyset / Cursor Pagination Spec Kit', 'Generate SQL keyset pagination queries and opaque Base64 cursor helper code that scales cleanly without `OFFSET` slowdowns.', 'backend_api_db', 'guided_wizard', 'Build Cursor Pagination', ['pagination', 'cursor', 'keyset', 'sql', 'api'], ['postgres_index_advisor_lab', 'sql_ddl_table_migrator'], 'Table & Sort Column', 'Produces index-backed `(created_at, id)` tie-breaker queries.', [
    { name: 'table', label: 'Table Name', kind: 'text_input', defaultValue: 'events', required: true },
    { name: 'page_size', label: 'Default Page Size', kind: 'slider', defaultValue: 25, min: 5, max: 200, step: 5 },
  ]),
  t('postgres_index_advisor_lab', 'PostgreSQL Composite Index Advisor', 'Recommend optimal B-Tree column ordering (Equality -> Sort -> Range) for PostgreSQL multi-column indexes.', 'backend_api_db', 'live_workbench', 'Recommend Index Order', ['postgres', 'index', 'btree', 'sql', 'performance'], ['sql_ddl_table_migrator', 'db_connection_pool_sizer'], 'Query Filter Columns', 'Applies the ESR (Equality, Sort, Range) index ordering rule.', [
    { name: 'table', label: 'Table Name', kind: 'text_input', defaultValue: 'orders', required: true },
    { name: 'eq_cols', label: 'Equality (=) Columns', kind: 'text_input', defaultValue: 'tenant_id, status' },
    { name: 'sort_col', label: 'ORDER BY Column', kind: 'text_input', defaultValue: 'created_at' },
    { name: 'range_col', label: 'Range (>, <, BETWEEN) Column', kind: 'text_input', defaultValue: 'total_cents' },
  ]),
  t('rest_error_rfc9457_builder', 'RFC 9457 Problem Details Builder', 'Generate standard `application/problem+json` API error responses with `type`, `title`, `status`, `detail`, and field errors.', 'backend_api_db', 'guided_wizard', 'Build Problem+JSON', ['rfc9457', 'problem json', 'api errors', 'rest', 'standard'], ['http_status_code_advisor', 'api_contract_json_differ'], 'Error Metadata', 'Creates clean machine-readable API error payloads.', [
    { name: 'status', label: 'HTTP Status', kind: 'slider', defaultValue: 422, min: 400, max: 599, step: 1 },
    { name: 'title', label: 'Error Title', kind: 'text_input', defaultValue: 'Validation Failed', required: true },
    { name: 'detail', label: 'Human Detail', kind: 'text_input', defaultValue: 'The target_url field must use https://.' },
  ]),
  t('sqlite_fts5_search_builder', 'SQLite FTS5 Full-Text Search Kit', 'Scaffold SQLite FTS5 virtual tables, sync triggers, and BM25 ranked search queries for ultra-fast local search.', 'backend_api_db', 'guided_wizard', 'Generate FTS5 SQL', ['sqlite', 'fts5', 'search', 'bm25', 'sql'], ['sql_ddl_table_migrator', 'postgres_index_advisor_lab'], 'Source Table & Indexed Columns', 'Includes automatic insert/update/delete synchronization triggers.', [
    { name: 'table', label: 'Source Table', kind: 'text_input', defaultValue: 'articles', required: true },
    { name: 'columns', label: 'Indexed Columns (comma-separated)', kind: 'text_input', defaultValue: 'title, summary, body' },
  ]),
  t('db_connection_pool_sizer', 'Database Connection Pool Sizer', 'Calculate optimal database pool sizes per worker instance using CPU core counts, concurrent pods, and Postgres `max_connections`.', 'backend_api_db', 'live_workbench', 'Size Connection Pool', ['connection pool', 'postgres', 'pgbouncer', 'scaling', 'db'], ['postgres_index_advisor_lab', 'redis_cache_key_pattern_lab'], 'Cluster & Database Limits', 'Prevents connection exhaustion during autoscaling spikes.', [
    { name: 'db_cores', label: 'Database vCPUs', kind: 'slider', defaultValue: 4, min: 1, max: 64, step: 1 },
    { name: 'app_instances', label: 'App Worker Instances', kind: 'slider', defaultValue: 6, min: 1, max: 50, step: 1 },
    { name: 'max_conn', label: 'DB max_connections', kind: 'slider', defaultValue: 100, min: 20, max: 1000, step: 10 },
  ]),
  t('grpc_protobuf_message_gen', 'JSON-to-Protobuf .proto Generator', 'Generate proto3 `message` definitions with sequential field tags from any JSON payload.', 'backend_api_db', 'live_workbench', 'Generate .proto Schema', ['protobuf', 'grpc', 'proto3', 'json', 'schema'], ['graphql_sdl_type_builder', 'json_yaml_xml_converter'], 'Message Name & JSON', 'Maps JSON primitives to `string`, `int64`, `double`, `bool`, and `repeated`.', [
    { name: 'msg_name', label: 'Message Name', kind: 'text_input', defaultValue: 'TelemetryEvent', required: true },
    { name: 'json_input', label: 'JSON Sample', kind: 'prompt_box', defaultValue: '{"event_id":"evt_1","latency_ms":18,"ok":true,"tags":["edge","tls"]}', required: true },
  ]),
  t('redis_cache_key_pattern_lab', 'Redis Cache Key & TTL Strategy Kit', 'Design collision-free namespaced Redis keys (`app:v1:entity:id`) with TTL jitter and invalidation commands.', 'backend_api_db', 'guided_wizard', 'Build Cache Key Spec', ['redis', 'cache', 'ttl', 'keys', 'backend'], ['db_connection_pool_sizer', 'idempotency_key_pattern_kit'], 'Namespace & TTL', 'Prevents cache stampedes via deterministic TTL jitter windows.', [
    { name: 'service', label: 'Service Prefix', kind: 'text_input', defaultValue: 'solviqua', required: true },
    { name: 'entity', label: 'Entity Name', kind: 'text_input', defaultValue: 'audit_result' },
    { name: 'ttl_sec', label: 'Base TTL (seconds)', kind: 'slider', defaultValue: 900, min: 30, max: 86400, step: 30, unit: 's' },
  ]),
  t('webhook_event_envelope_spec', 'CloudEvents JSON Envelope Builder', 'Wrap domain payloads inside a CNCF CloudEvents v1.0 compliant JSON event envelope with unique ID and timestamp.', 'backend_api_db', 'guided_wizard', 'Build CloudEvent JSON', ['cloudevents', 'events', 'webhook', 'json', 'messaging'], ['webhook_hmac_signature_lab', 'rest_error_rfc9457_builder'], 'Event Source & Type', 'Produces standardized event envelopes for queues and webhooks.', [
    { name: 'source', label: 'Event Source URI', kind: 'text_input', defaultValue: '/services/billing', required: true },
    { name: 'event_type', label: 'Event Type', kind: 'text_input', defaultValue: 'com.acme.invoice.paid', required: true },
    { name: 'data_json', label: 'Payload JSON', kind: 'prompt_box', defaultValue: '{"invoice_id":"INV-902","total_cents":4900}' },
  ]),
  t('sql_seed_insert_generator', 'CSV-to-SQL INSERT Batch Builder', 'Convert CSV rows directly into SQL-escaped multi-row `INSERT INTO` seed statements.', 'backend_api_db', 'live_workbench', 'Generate SQL Inserts', ['sql insert', 'csv', 'seed', 'database', 'migration'], ['sql_ddl_table_migrator', 'sql_query_formatter_linter'], 'Table & CSV Rows', 'Escapes single quotes cleanly and handles numeric vs text literals.', [
    { name: 'table', label: 'Target Table', kind: 'text_input', defaultValue: 'plans', required: true },
    { name: 'csv_text', label: 'CSV Data (with header)', kind: 'prompt_box', defaultValue: 'slug,name,price_cents\nstarter,Starter,0\npro,Pro Studio,2900\nteam,Team Scale,9900', required: true },
  ]),
  t('jwt_claims_payload_builder', 'Standard JWT Claims Spec & Validator', 'Assemble RFC 7519 registered JWT claims (`iss`, `sub`, `aud`, `iat`, `exp`, `jti`) with lifetime validation.', 'backend_api_db', 'live_workbench', 'Build JWT Claims JSON', ['jwt', 'claims', 'rfc7519', 'auth', 'token'], ['jwt_security_alg_none_auditor', 'csprng_password_vault_gen'], 'Token Subject & TTL', 'Enforces short-lived access token lifetimes (<= 60 min recommended).', [
    { name: 'issuer', label: 'Issuer (iss)', kind: 'text_input', defaultValue: 'https://auth.example.com', required: true },
    { name: 'subject', label: 'Subject (sub)', kind: 'text_input', defaultValue: 'usr_9482' },
    { name: 'ttl_min', label: 'Token Lifetime (min)', kind: 'slider', defaultValue: 15, min: 5, max: 1440, step: 5, unit: 'm' },
  ]),
  t('api_rate_limit_headers_kit', 'IETF RateLimit Header Config Kit', 'Generate standards-aligned `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`, and `Retry-After` headers.', 'backend_api_db', 'guided_wizard', 'Generate Header Kit', ['rate limit', 'headers', 'ietf', 'api', '429'], ['rate_limiter_token_bucket_sim', 'http_status_code_advisor'], 'Quota & Window', 'Provides drop-in Express and FastAPI response header snippets.', [
    { name: 'limit', label: 'Requests / Window', kind: 'slider', defaultValue: 120, min: 10, max: 10000, step: 10 },
    { name: 'window_sec', label: 'Window (seconds)', kind: 'slider', defaultValue: 60, min: 10, max: 3600, step: 10, unit: 's' },
  ]),
  t('orm_drizzle_prisma_mapper', 'SQL-to-Drizzle & Prisma Model Gen', 'Translate simple `column:type` definitions simultaneously into Drizzle ORM TypeScript and Prisma schema models.', 'backend_api_db', 'live_workbench', 'Generate ORM Models', ['drizzle', 'prisma', 'orm', 'typescript', 'database'], ['sql_ddl_table_migrator', 'pydantic_v2_model_builder'], 'Model & Fields', 'Outputs both Drizzle `pgTable` and Prisma `model` definitions.', [
    { name: 'model_name', label: 'Entity Name', kind: 'text_input', defaultValue: 'Account', required: true },
    { name: 'fields', label: 'Fields (name:type per line)', kind: 'prompt_box', defaultValue: 'email:string\nplan:string\nseats:int\nactive:boolean', required: true },
  ]),

  // =========================================================================
  // CATEGORY 21: CYBERSECURITY, CRYPTO & NETWORK LAB (20 TOOLS)
  // =========================================================================
  t('csprng_password_vault_gen', 'CSPRNG Password & Key Generator', 'Generate cryptographically secure random passwords, passphrases, and 256-bit API secrets using `crypto.randomBytes`.', 'cybersecurity_network', 'live_workbench', 'Generate CSPRNG Secrets', ['password', 'csprng', 'secret', 'entropy', 'crypto'], ['password_entropy_crack_lab', 'uuid_ulid_token_generator'], 'Secret Length & Set', 'Uses unbiased rejection sampling over OS CSPRNG.', [
    { name: 'length', label: 'Password Length', kind: 'slider', defaultValue: 24, min: 12, max: 64, step: 2 },
    { name: 'mode', label: 'Character Class', kind: 'chip_select', defaultValue: 'alnum_sym', options: [{ value: 'alnum_sym', label: 'Alphanumeric + Symbols' }, { value: 'alnum', label: 'Alphanumeric Only' }, { value: 'hex256', label: '256-bit Hex Key' }] },
  ]),
  t('jwt_security_alg_none_auditor', 'JWT Decoder & alg:none Auditor', 'Decode JWT header & payload offline and flag critical security flaws (`alg: none`, missing `exp`, symmetric HS256 warnings).', 'cybersecurity_network', 'live_workbench', 'Audit JWT Security', ['jwt', 'alg none', 'decode', 'security', 'token', 'audit'], ['jwt_claims_payload_builder', 'cookie_flag_security_auditor'], 'Paste JWT Token', 'Never sends tokens to third-party servers — inspected locally.', [
    { name: 'token', label: 'JWT String', kind: 'prompt_box', defaultValue: 'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJ1c3JfMSIsInJvbGUiOiJhZG1pbiJ9.', required: true },
  ]),
  t('streaming_file_checksum_lab', 'SHA-256 / SHA-512 Checksum Verifier', 'Compute genuine SHA-256, SHA-384, and SHA-512 cryptographic digests for uploaded files or text and compare against an expected hash.', 'cybersecurity_network', 'drop_canvas', 'Compute & Verify Hash', ['sha256', 'sha512', 'checksum', 'hash', 'integrity', 'verify'], ['sri_subresource_hash_gen', 'webhook_hmac_signature_lab'], 'Drop File or Enter Content', 'Verifies artifact integrity using constant-time digest comparison.', [
    { name: 'file', label: 'File to Hash (Optional)', kind: 'drop_zone', accept: '*/*' },
    { name: 'text_input', label: 'Or Paste Text Content', kind: 'prompt_box', defaultValue: 'solviqua-integrity-sample' },
    { name: 'expected_sha256', label: 'Expected SHA-256 (Optional Verify)', kind: 'text_input', defaultValue: '' },
  ]),
  t('redos_regex_safety_scanner', 'ReDoS Catastrophic Regex Scanner', 'Analyze regular expressions for nested quantifiers (`(a+)+`, `(.*a){20}`) and overlapping alternations that cause CPU DoS.', 'cybersecurity_network', 'live_workbench', 'Scan Regex for ReDoS', ['redos', 'regex', 'security', 'backtracking', 'dos'], ['regex_js_match_visualizer', 'owasp_api_checklist_auditor'], 'Regex Pattern to Audit', 'Detects exponential backtracking structures and suggests linear-time fixes.', [
    { name: 'pattern', label: 'Regular Expression', kind: 'text_input', defaultValue: '^([a-zA-Z0-9]+)+@example\\.com$', required: true },
  ]),
  t('csp_header_hardening_builder', 'Content-Security-Policy (CSP) Builder', 'Compose a hardened `Content-Security-Policy` HTTP header with strict `default-src`, `object-src none`, and `frame-ancestors`.', 'cybersecurity_network', 'guided_wizard', 'Build Hardened CSP', ['csp', 'content-security-policy', 'xss', 'headers', 'security'], ['http_security_headers_kit', 'sri_subresource_hash_gen'], 'Allowed Origins', 'Blocks inline script execution and clickjacking by default.', [
    { name: 'script_hosts', label: 'Allowed Script Hosts (space-separated)', kind: 'text_input', defaultValue: "'self'" },
    { name: 'img_hosts', label: 'Allowed Image Hosts', kind: 'text_input', defaultValue: "'self' data: https:" },
    { name: 'frame_policy', label: 'Frame Ancestors', kind: 'chip_select', defaultValue: "'none'", options: [{ value: "'none'", label: "Deny Framing ('none')" }, { value: "'self'", label: "Same Origin ('self')" }] },
  ]),
  t('sri_subresource_hash_gen', 'Subresource Integrity (SRI) Hasher', 'Compute genuine `sha384-...` Subresource Integrity hashes and `<script integrity=... crossorigin="anonymous">` tags.', 'cybersecurity_network', 'live_workbench', 'Compute SRI Hash', ['sri', 'sha384', 'integrity', 'cdn', 'security'], ['streaming_file_checksum_lab', 'csp_header_hardening_builder'], 'Script / CSS Content', 'Protects static pages against compromised third-party CDN assets.', [
    { name: 'asset_content', label: 'Asset Text / Snippet', kind: 'prompt_box', defaultValue: 'console.log("Verified asset integrity");', required: true },
    { name: 'asset_url', label: 'Script URL', kind: 'text_input', defaultValue: 'https://cdn.example.com/widget.min.js' },
  ]),
  t('password_entropy_crack_lab', 'Password Entropy & Crack-Time Lab', 'Measure exact Shannon bits of entropy and offline GPU brute-force crack estimates without transmitting any passphrase externally.', 'cybersecurity_network', 'live_workbench', 'Measure Entropy', ['entropy', 'password', 'security', 'crack time', 'bits'], ['csprng_password_vault_gen', 'owasp_api_checklist_auditor'], 'Test Pattern (Use Synthetic Example)', 'Evaluates character pool size, length, and common dictionary pitfalls.', [
    { name: 'sample_secret', label: 'Synthetic Password Sample', kind: 'text_input', defaultValue: 'Prism!River-8492#Cloud', required: true },
  ]),
  t('ssh_ed25519_hardening_kit', 'SSH sshd_config & Ed25519 Hardener', 'Generate hardened `/etc/ssh/sshd_config.d/99-hardening.conf` disabling root password login and enforcing Ed25519 keys.', 'cybersecurity_network', 'guided_wizard', 'Generate SSH Hardening', ['ssh', 'ed25519', 'sshd', 'linux', 'hardening', 'security'], ['tls_cipher_suite_advisor', 'http_security_headers_kit'], 'SSH Daemon Options', 'Includes Ed25519 keygen command and safe `sshd -t` reload workflow.', [
    { name: 'port', label: 'SSH Port', kind: 'slider', defaultValue: 22, min: 22, max: 65000, step: 1 },
    { name: 'allow_users', label: 'Allowed Login Users', kind: 'text_input', defaultValue: 'deploy' },
  ]),
  t('tls_cipher_suite_advisor', 'Modern TLS 1.3 Cipher Config Kit', 'Generate Mozilla Modern/Intermediate TLS 1.3 + TLS 1.2 Nginx and Caddy server blocks with HSTS preload.', 'cybersecurity_network', 'guided_wizard', 'Build TLS 1.3 Config', ['tls', 'ssl', 'https', 'hsts', 'nginx', 'ciphers'], ['http_security_headers_kit', 'x509_san_openssl_cnf_gen'], 'Domain & Compatibility Tier', 'Disables legacy SSLv3/TLS 1.0/1.1 and weak CBC ciphers.', [
    { name: 'domain', label: 'Domain Name', kind: 'text_input', defaultValue: 'app.example.com', required: true },
    { name: 'profile', label: 'TLS Profile', kind: 'chip_select', defaultValue: 'modern', options: [{ value: 'modern', label: 'Modern (TLS 1.3 Only)' }, { value: 'intermediate', label: 'Intermediate (TLS 1.2 + 1.3)' }] },
  ]),
  t('ssrf_url_guard_tester', 'SSRF Private-IP & Scheme Guard Lab', 'Test any URL against Solviqua’s SSRF firewall rules (loopback, RFC1918 LAN, cloud metadata 169.254.169.254, file:// schemes).', 'cybersecurity_network', 'spotlight_bar', 'Test SSRF Guard', ['ssrf', 'firewall', 'url', 'security', 'rfc1918', 'metadata'], ['smart_url_auditor', 'owasp_api_checklist_auditor'], 'Enter URL to Test Against Guard', 'Safely evaluates URLs locally without making outbound network calls.', [
    { name: 'url', label: 'Candidate URL', kind: 'spotlight_input', defaultValue: 'http://169.254.169.254/latest/meta-data/', required: true },
  ]),
  t('uuid_ulid_token_generator', 'Cryptographic UUIDv4 / Hex Token Lab', 'Generate batches of RFC 4122 UUIDv4 identifiers and URL-safe Base64url CSRF/session tokens via OS CSPRNG.', 'cybersecurity_network', 'live_workbench', 'Generate Token Batch', ['uuid', 'uuidv4', 'token', 'csrf', 'csprng', 'random'], ['csprng_password_vault_gen', 'base32_totp_uri_builder'], 'Batch Size', 'Outputs ready-to-copy UUIDs and 256-bit Base64url secrets.', [
    { name: 'count', label: 'Identifiers to Generate', kind: 'slider', defaultValue: 5, min: 1, max: 25, step: 1 },
  ]),
  t('base32_totp_uri_builder', 'RFC 6238 TOTP otpauth:// URI Kit', 'Generate a clean Base32 MFA secret and standard `otpauth://totp/...` provisioning URI for authenticator apps.', 'cybersecurity_network', 'live_workbench', 'Generate TOTP URI', ['totp', 'mfa', '2fa', 'otpauth', 'base32', 'security'], ['csprng_password_vault_gen', 'uuid_ulid_token_generator'], 'Issuer & Account Label', 'Uses SHA1/6-digit/30-second universal RFC 6238 compatibility defaults.', [
    { name: 'issuer', label: 'Service Issuer', kind: 'text_input', defaultValue: 'Acme Studio', required: true },
    { name: 'account', label: 'Account Label', kind: 'text_input', defaultValue: 'ops@example.com', required: true },
  ]),
  t('security_txt_rfc9116_builder', 'RFC 9116 security.txt Generator', 'Generate a standards-compliant `/.well-known/security.txt` disclosure policy with ISO-8601 expiry date.', 'cybersecurity_network', 'guided_wizard', 'Build security.txt', ['security.txt', 'rfc9116', 'disclosure', 'bug bounty', 'security'], ['http_security_headers_kit', 'email_spf_dmarc_builder'], 'Disclosure Contact & Expiry', 'Helps security researchers report vulnerabilities cleanly.', [
    { name: 'contact', label: 'Security Contact Email/URL', kind: 'text_input', defaultValue: 'mailto:security@example.com', required: true },
    { name: 'canonical', label: 'Canonical security.txt URL', kind: 'text_input', defaultValue: 'https://example.com/.well-known/security.txt' },
  ]),
  t('cookie_flag_security_auditor', 'Set-Cookie Header Security Auditor', 'Audit raw `Set-Cookie` headers for `HttpOnly`, `Secure`, `SameSite`, and `__Host-` prefix compliance.', 'cybersecurity_network', 'live_workbench', 'Audit Cookie Flags', ['cookie', 'httponly', 'samesite', 'secure', 'session', 'security'], ['jwt_security_alg_none_auditor', 'csp_header_hardening_builder'], 'Paste Set-Cookie Header', 'Flags session hijacking and CSRF cookie misconfigurations.', [
    { name: 'cookie_header', label: 'Set-Cookie Value', kind: 'text_input', defaultValue: 'session_id=abc123; Path=/; SameSite=None', required: true },
  ]),
  t('email_spf_dmarc_builder', 'SPF & DMARC DNS Record Builder', 'Compose hardened DNS TXT records for SPF (`v=spf1`) and DMARC (`v=DMARC1`) to stop domain email spoofing.', 'cybersecurity_network', 'guided_wizard', 'Build SPF & DMARC Records', ['spf', 'dmarc', 'dkim', 'dns', 'email security', 'spoofing'], ['security_txt_rfc9116_builder', 'tls_cipher_suite_advisor'], 'Domain & Enforcement Policy', 'Outputs exact DNS TXT hostnames and record values.', [
    { name: 'domain', label: 'Sending Domain', kind: 'text_input', defaultValue: 'example.com', required: true },
    { name: 'includes', label: 'Authorized Mail Providers', kind: 'text_input', defaultValue: '_spf.google.com' },
    { name: 'policy', label: 'DMARC Policy', kind: 'chip_select', defaultValue: 'quarantine', options: [{ value: 'none', label: 'Monitor (p=none)' }, { value: 'quarantine', label: 'Quarantine (p=quarantine)' }, { value: 'reject', label: 'Strict Reject (p=reject)' }] },
  ]),
  t('http_security_headers_kit', 'Nginx / Express Security Headers Kit', 'Generate a hardened bundle of HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, and COOP headers.', 'cybersecurity_network', 'guided_wizard', 'Generate Security Headers', ['security headers', 'hsts', 'nginx', 'express', 'hardening'], ['csp_header_hardening_builder', 'tls_cipher_suite_advisor'], 'Server Runtime', 'Ready to paste directly into Nginx or Node/Express middleware.', [
    { name: 'runtime', label: 'Target Runtime', kind: 'chip_select', defaultValue: 'nginx', options: [{ value: 'nginx', label: 'Nginx Server Block' }, { value: 'express', label: 'Express Middleware' }] },
  ]),
  t('x509_san_openssl_cnf_gen', 'OpenSSL SAN CSR Config Generator', 'Generate a clean OpenSSL `san.cnf` configuration and one-liner command for multi-domain Subject Alternative Name (SAN) certificates.', 'cybersecurity_network', 'guided_wizard', 'Generate OpenSSL SAN Config', ['openssl', 'x509', 'san', 'csr', 'tls', 'certificate'], ['tls_cipher_suite_advisor', 'ssh_ed25519_hardening_kit'], 'Primary & SAN Hostnames', 'Avoids deprecated CN-only certificates rejected by modern browsers.', [
    { name: 'cn', label: 'Primary Common Name', kind: 'text_input', defaultValue: 'app.example.com', required: true },
    { name: 'sans', label: 'Extra SANs (comma-separated)', kind: 'text_input', defaultValue: 'api.example.com, www.example.com' },
  ]),
  t('log_ip_ioc_extractor', 'Security Log IP & IOC Extractor', 'Drop raw access or firewall logs to extract unique IPv4 addresses, SHA-256 hashes, domains, and top offender frequencies.', 'cybersecurity_network', 'drop_canvas', 'Extract Log IOCs', ['ioc', 'logs', 'ip', 'threat', 'soc', 'security'], ['ssrf_url_guard_tester', 'owasp_api_checklist_auditor'], 'Drop Log File or Paste Lines', 'Defangs extracted indicators optionally for safe sharing in tickets.', [
    { name: 'file', label: 'Log File (Optional)', kind: 'drop_zone', accept: '.log,.txt' },
    { name: 'log_text', label: 'Raw Security Logs', kind: 'prompt_box', defaultValue: '2026-02-10 198.51.100.24 POST /wp-login.php 403\n2026-02-10 198.51.100.24 POST /wp-login.php 403\n2026-02-10 203.0.113.19 GET /.env 404\n2026-02-10 198.51.100.24 GET /admin 403' },
  ]),
  t('owasp_api_checklist_auditor', 'OWASP API Top-10 Readiness Scorer', 'Evaluate an API service against critical OWASP API Security controls (BOLA, rate limits, SSRF, schema validation, auth).', 'cybersecurity_network', 'live_workbench', 'Score OWASP API Readiness', ['owasp', 'api security', 'bola', 'audit', 'checklist'], ['cvss_v3_severity_calculator', 'ssrf_url_guard_tester'], 'Control Coverage Checks', 'Generates a prioritized remediation checklist.', [
    { name: 'service', label: 'API Service Name', kind: 'text_input', defaultValue: 'Orders REST API', required: true },
    { name: 'authz_checks', label: 'Object-Level AuthZ (BOLA)', kind: 'chip_select', defaultValue: 'yes', options: [{ value: 'yes', label: 'Enforced Server-Side' }, { value: 'no', label: 'Missing / Partial' }] },
    { name: 'rate_limits', label: 'Rate Limiting & Quotas', kind: 'chip_select', defaultValue: 'yes', options: [{ value: 'yes', label: 'Active' }, { value: 'no', label: 'Missing' }] },
    { name: 'ssrf_guard', label: 'Outbound SSRF Guard', kind: 'chip_select', defaultValue: 'yes', options: [{ value: 'yes', label: 'Private IPs Blocked' }, { value: 'no', label: 'Unrestricted' }] },
  ]),
  t('cvss_v3_severity_calculator', 'CVSS v3.1 Base Severity Estimator', 'Estimate CVSS v3.1 severity rating (None / Low / Medium / High / Critical) from attack vector, complexity, privileges, and CIA impact.', 'cybersecurity_network', 'live_workbench', 'Calculate CVSS Score', ['cvss', 'vulnerability', 'severity', 'security', 'triage'], ['owasp_api_checklist_auditor', 'incident_runbook_automation_md'], 'Vulnerability Vector Parameters', 'Computes standard FIRST.org CVSS v3.1 Base Score formula.', [
    { name: 'av', label: 'Attack Vector (AV)', kind: 'chip_select', defaultValue: 'N', options: [{ value: 'N', label: 'Network (N)' }, { value: 'A', label: 'Adjacent (A)' }, { value: 'L', label: 'Local (L)' }] },
    { name: 'pr', label: 'Privileges Required (PR)', kind: 'chip_select', defaultValue: 'N', options: [{ value: 'N', label: 'None (N)' }, { value: 'L', label: 'Low (L)' }, { value: 'H', label: 'High (H)' }] },
    { name: 'impact', label: 'CIA Impact Level', kind: 'chip_select', defaultValue: 'H', options: [{ value: 'L', label: 'Low (L)' }, { value: 'H', label: 'High (H)' }] },
  ]),
];
