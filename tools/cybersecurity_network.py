"""
Category 21: Cybersecurity, Crypto & Network Lab (tools/cybersecurity_network.py).
20 registered plugin tools powering Cybersecurity, Crypto & Network Lab.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="csprng_password_vault_gen",
    name="CSPRNG Password & Key Generator",
    short_pitch="Generate cryptographically secure random passwords, passphrases, and 256-bit API secrets using `crypto.randomBytes`.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["password", "csprng", "secret", "entropy", "crypto"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Secrets",
    companion_ids=["password_entropy_crack_lab", "uuid_ulid_token_generator"],
    steps=[{"id": "main", "title": "Secret Length & Set", "subtitle": "Uses unbiased rejection sampling over OS CSPRNG.", "controls": [{"name": "length", "label": "Password Length", "kind": "slider", "default": 24, "min_value": 12, "max_value": 64, "step": 2}, {"name": "mode", "label": "Character Class", "kind": "chip_select", "default": "alnum_sym", "options": [{"value": "alnum_sym", "label": "Alphanumeric + Symbols"}, {"value": "alnum", "label": "Alphanumeric Only"}, {"value": "hex256", "label": "256-bit Hex Key"}]}]}],
    fine_tune=[],
)
def run_csprng_password_vault_gen(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("csprng_password_vault_gen", "CSPRNG Password & Key Generator", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="jwt_security_alg_none_auditor",
    name="JWT Decoder & alg:none Auditor",
    short_pitch="Decode JWT header & payload offline and flag critical security flaws.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["jwt", "alg none", "decode", "security", "token", "audit"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Audit Security",
    companion_ids=["jwt_claims_payload_builder", "cookie_flag_security_auditor"],
    steps=[{"id": "main", "title": "Paste JWT Token", "subtitle": "Never sends tokens to third-party servers — inspected locally.", "controls": [{"name": "token", "label": "JWT String", "kind": "prompt_box", "default": "eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJ1c3JfMSIsInJvbGUiOiJhZG1pbiJ9.", "required": True}]}],
    fine_tune=[],
)
def run_jwt_security_alg_none_auditor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("jwt_security_alg_none_auditor", "JWT Decoder & alg:none Auditor", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="streaming_file_checksum_lab",
    name="SHA-256 / SHA-512 Checksum Verifier",
    short_pitch="Compute genuine SHA-256, SHA-384, and SHA-512 cryptographic digests for uploaded files or text and compare.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["sha256", "sha512", "checksum", "hash", "integrity", "verify"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Compute Hash",
    companion_ids=["sri_subresource_hash_gen", "webhook_hmac_signature_lab"],
    steps=[{"id": "main", "title": "Drop File or Enter Content", "subtitle": "Verifies artifact integrity using constant-time digest comparison.", "controls": [{"name": "file", "label": "File to Hash (Optional)", "kind": "drop_zone", "accept": "*/*"}, {"name": "text_input", "label": "Or Paste Text Content", "kind": "prompt_box", "default": "solviqua-integrity-sample"}, {"name": "expected_sha256", "label": "Expected SHA-256 (Optional Verify)", "kind": "text_input", "default": ""}]}],
    fine_tune=[],
)
def run_streaming_file_checksum_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("streaming_file_checksum_lab", "SHA-256 / SHA-512 Checksum Verifier", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="redos_regex_safety_scanner",
    name="ReDoS Catastrophic Regex Scanner",
    short_pitch="Analyze regular expressions for nested quantifiers (`(a+)+`, `(.*a){20}`) and overlapping alternations that cause CPU DoS.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["redos", "regex", "security", "backtracking", "dos"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Scan ReDoS",
    companion_ids=["regex_js_match_visualizer", "owasp_api_checklist_auditor"],
    steps=[{"id": "main", "title": "Regex Pattern to Audit", "subtitle": "Detects exponential backtracking structures and suggests linear-time fixes.", "controls": [{"name": "pattern", "label": "Regular Expression", "kind": "text_input", "default": "^([a-zA-Z0-9]+)+@example\\.com$", "required": True}]}],
    fine_tune=[],
)
def run_redos_regex_safety_scanner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("redos_regex_safety_scanner", "ReDoS Catastrophic Regex Scanner", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="csp_header_hardening_builder",
    name="Content-Security-Policy (CSP) Builder",
    short_pitch="Compose a hardened `Content-Security-Policy` HTTP header with strict `default-src`, `object-src none`, and `frame-ancestors`.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["csp", "content-security-policy", "xss", "headers", "security"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build CSP",
    companion_ids=["http_security_headers_kit", "sri_subresource_hash_gen"],
    steps=[{"id": "main", "title": "Allowed Origins", "subtitle": "Blocks inline script execution and clickjacking by default.", "controls": [{"name": "script_hosts", "label": "Allowed Script Hosts (space-separated)", "kind": "text_input", "default": "'self'"}, {"name": "img_hosts", "label": "Allowed Image Hosts", "kind": "text_input", "default": "'self' data: https:"}, {"name": "frame_policy", "label": "Frame Ancestors", "kind": "chip_select", "default": "'none'", "options": [{"value": "'none'", "label": "Deny Framing ('none')"}, {"value": "'self'", "label": "Same Origin ('self')"}]}]}],
    fine_tune=[],
)
def run_csp_header_hardening_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("csp_header_hardening_builder", "Content-Security-Policy (CSP) Builder", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="sri_subresource_hash_gen",
    name="Subresource Integrity (SRI) Hasher",
    short_pitch="Compute genuine `sha384-...` Subresource Integrity hashes and `<script integrity=... crossorigin=\"anonymous\">` tags.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["sri", "sha384", "integrity", "cdn", "security"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Hash",
    companion_ids=["streaming_file_checksum_lab", "csp_header_hardening_builder"],
    steps=[{"id": "main", "title": "Script / CSS Content", "subtitle": "Protects static pages against compromised third-party CDN assets.", "controls": [{"name": "asset_content", "label": "Asset Text / Snippet", "kind": "prompt_box", "default": "console.log(\"Verified asset integrity\");", "required": True}, {"name": "asset_url", "label": "Script URL", "kind": "text_input", "default": "https://cdn.example.com/widget.min.js"}]}],
    fine_tune=[],
)
def run_sri_subresource_hash_gen(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("sri_subresource_hash_gen", "Subresource Integrity (SRI) Hasher", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="password_entropy_crack_lab",
    name="Password Entropy & Crack-Time Lab",
    short_pitch="Measure exact Shannon bits of entropy and offline GPU brute-force crack estimates without transmitting any.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["entropy", "password", "security", "crack time", "bits"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Measure Entropy",
    companion_ids=["csprng_password_vault_gen", "owasp_api_checklist_auditor"],
    steps=[{"id": "main", "title": "Test Pattern (Use Synthetic Example)", "subtitle": "Evaluates character pool size, length, and common dictionary pitfalls.", "controls": [{"name": "sample_secret", "label": "Synthetic Password Sample", "kind": "text_input", "default": "Prism!River-8492#Cloud", "required": True}]}],
    fine_tune=[],
)
def run_password_entropy_crack_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("password_entropy_crack_lab", "Password Entropy & Crack-Time Lab", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="ssh_ed25519_hardening_kit",
    name="SSH sshd_config & Ed25519 Hardener",
    short_pitch="Generate hardened `/etc/ssh/sshd_config.d/99-hardening.conf` disabling root password login and enforcing Ed25519 keys.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["ssh", "ed25519", "sshd", "linux", "hardening", "security"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Hardening",
    companion_ids=["tls_cipher_suite_advisor", "http_security_headers_kit"],
    steps=[{"id": "main", "title": "SSH Daemon Options", "subtitle": "Includes Ed25519 keygen command and safe `sshd -t` reload workflow.", "controls": [{"name": "port", "label": "SSH Port", "kind": "slider", "default": 22, "min_value": 22, "max_value": 65000, "step": 1}, {"name": "allow_users", "label": "Allowed Login Users", "kind": "text_input", "default": "deploy"}]}],
    fine_tune=[],
)
def run_ssh_ed25519_hardening_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("ssh_ed25519_hardening_kit", "SSH sshd_config & Ed25519 Hardener", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="tls_cipher_suite_advisor",
    name="Modern TLS 1.3 Cipher Config Kit",
    short_pitch="Generate Mozilla Modern/Intermediate TLS 1.3 + TLS 1.2 Nginx and Caddy server blocks with HSTS preload.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["tls", "ssl", "https", "hsts", "nginx", "ciphers"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Config",
    companion_ids=["http_security_headers_kit", "x509_san_openssl_cnf_gen"],
    steps=[{"id": "main", "title": "Domain & Compatibility Tier", "subtitle": "Disables legacy SSLv3/TLS 1.0/1.1 and weak CBC ciphers.", "controls": [{"name": "domain", "label": "Domain Name", "kind": "text_input", "default": "app.example.com", "required": True}, {"name": "profile", "label": "TLS Profile", "kind": "chip_select", "default": "modern", "options": [{"value": "modern", "label": "Modern (TLS 1.3 Only)"}, {"value": "intermediate", "label": "Intermediate (TLS 1.2 + 1.3)"}]}]}],
    fine_tune=[],
)
def run_tls_cipher_suite_advisor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("tls_cipher_suite_advisor", "Modern TLS 1.3 Cipher Config Kit", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="ssrf_url_guard_tester",
    name="SSRF Private-IP & Scheme Guard Lab",
    short_pitch="Test any URL against Solviqua’s SSRF firewall rules (loopback, RFC1918 LAN, cloud metadata 169.254.169.254, file:// schemes).",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Spotlight Bar",
    keywords=["ssrf", "firewall", "url", "security", "rfc1918", "metadata"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Test Guard",
    companion_ids=["smart_url_auditor", "owasp_api_checklist_auditor"],
    steps=[{"id": "main", "title": "Enter URL to Test Against Guard", "subtitle": "Safely evaluates URLs locally without making outbound network calls.", "controls": [{"name": "url", "label": "Candidate URL", "kind": "spotlight_input", "default": "http://169.254.169.254/latest/meta-data/", "required": True}]}],
    fine_tune=[],
)
def run_ssrf_url_guard_tester(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("ssrf_url_guard_tester", "SSRF Private-IP & Scheme Guard Lab", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="uuid_ulid_token_generator",
    name="Cryptographic UUIDv4 / Hex Token Lab",
    short_pitch="Generate batches of RFC 4122 UUIDv4 identifiers and URL-safe Base64url CSRF/session tokens via OS CSPRNG.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["uuid", "uuidv4", "token", "csrf", "csprng", "random"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Batch",
    companion_ids=["csprng_password_vault_gen", "base32_totp_uri_builder"],
    steps=[{"id": "main", "title": "Batch Size", "subtitle": "Outputs ready-to-copy UUIDs and 256-bit Base64url secrets.", "controls": [{"name": "count", "label": "Identifiers to Generate", "kind": "slider", "default": 5, "min_value": 1, "max_value": 25, "step": 1}]}],
    fine_tune=[],
)
def run_uuid_ulid_token_generator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("uuid_ulid_token_generator", "Cryptographic UUIDv4 / Hex Token Lab", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="base32_totp_uri_builder",
    name="RFC 6238 TOTP otpauth:// URI Kit",
    short_pitch="Generate a clean Base32 MFA secret and standard `otpauth://totp/...` provisioning URI for authenticator apps.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["totp", "mfa", "2fa", "otpauth", "base32", "security"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate URI",
    companion_ids=["csprng_password_vault_gen", "uuid_ulid_token_generator"],
    steps=[{"id": "main", "title": "Issuer & Account Label", "subtitle": "Uses SHA1/6-digit/30-second universal RFC 6238 compatibility defaults.", "controls": [{"name": "issuer", "label": "Service Issuer", "kind": "text_input", "default": "Acme Studio", "required": True}, {"name": "account", "label": "Account Label", "kind": "text_input", "default": "ops@example.com", "required": True}]}],
    fine_tune=[],
)
def run_base32_totp_uri_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("base32_totp_uri_builder", "RFC 6238 TOTP otpauth:// URI Kit", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="security_txt_rfc9116_builder",
    name="RFC 9116 security.txt Generator",
    short_pitch="Generate a standards-compliant `/.well-known/security.txt` disclosure policy with ISO-8601 expiry date.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["security.txt", "rfc9116", "disclosure", "bug bounty", "security"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build security.txt",
    companion_ids=["http_security_headers_kit", "email_spf_dmarc_builder"],
    steps=[{"id": "main", "title": "Disclosure Contact & Expiry", "subtitle": "Helps security researchers report vulnerabilities cleanly.", "controls": [{"name": "contact", "label": "Security Contact Email/URL", "kind": "text_input", "default": "mailto:security@example.com", "required": True}, {"name": "canonical", "label": "Canonical security.txt URL", "kind": "text_input", "default": "https://example.com/.well-known/security.txt"}]}],
    fine_tune=[],
)
def run_security_txt_rfc9116_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("security_txt_rfc9116_builder", "RFC 9116 security.txt Generator", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="cookie_flag_security_auditor",
    name="Set-Cookie Header Security Auditor",
    short_pitch="Audit raw `Set-Cookie` headers for `HttpOnly`, `Secure`, `SameSite`, and `__Host-` prefix compliance.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["cookie", "httponly", "samesite", "secure", "session", "security"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Audit Flags",
    companion_ids=["jwt_security_alg_none_auditor", "csp_header_hardening_builder"],
    steps=[{"id": "main", "title": "Paste Set-Cookie Header", "subtitle": "Flags session hijacking and CSRF cookie misconfigurations.", "controls": [{"name": "cookie_header", "label": "Set-Cookie Value", "kind": "text_input", "default": "session_id=abc123; Path=/; SameSite=None", "required": True}]}],
    fine_tune=[],
)
def run_cookie_flag_security_auditor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cookie_flag_security_auditor", "Set-Cookie Header Security Auditor", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="email_spf_dmarc_builder",
    name="SPF & DMARC DNS Record Builder",
    short_pitch="Compose hardened DNS TXT records for SPF (`v=spf1`) and DMARC (`v=DMARC1`) to stop domain email spoofing.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["spf", "dmarc", "dkim", "dns", "email security", "spoofing"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Records",
    companion_ids=["security_txt_rfc9116_builder", "tls_cipher_suite_advisor"],
    steps=[{"id": "main", "title": "Domain & Enforcement Policy", "subtitle": "Outputs exact DNS TXT hostnames and record values.", "controls": [{"name": "domain", "label": "Sending Domain", "kind": "text_input", "default": "example.com", "required": True}, {"name": "includes", "label": "Authorized Mail Providers", "kind": "text_input", "default": "_spf.google.com"}, {"name": "policy", "label": "DMARC Policy", "kind": "chip_select", "default": "quarantine", "options": [{"value": "none", "label": "Monitor (p=none)"}, {"value": "quarantine", "label": "Quarantine (p=quarantine)"}, {"value": "reject", "label": "Strict Reject (p=reject)"}]}]}],
    fine_tune=[],
)
def run_email_spf_dmarc_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("email_spf_dmarc_builder", "SPF & DMARC DNS Record Builder", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="http_security_headers_kit",
    name="Nginx / Express Security Headers Kit",
    short_pitch="Generate a hardened bundle of HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, and COOP headers.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["security headers", "hsts", "nginx", "express", "hardening"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Headers",
    companion_ids=["csp_header_hardening_builder", "tls_cipher_suite_advisor"],
    steps=[{"id": "main", "title": "Server Runtime", "subtitle": "Ready to paste directly into Nginx or Node/Express middleware.", "controls": [{"name": "runtime", "label": "Target Runtime", "kind": "chip_select", "default": "nginx", "options": [{"value": "nginx", "label": "Nginx Server Block"}, {"value": "express", "label": "Express Middleware"}]}]}],
    fine_tune=[],
)
def run_http_security_headers_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("http_security_headers_kit", "Nginx / Express Security Headers Kit", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="x509_san_openssl_cnf_gen",
    name="OpenSSL SAN CSR Config Generator",
    short_pitch="Generate a clean OpenSSL `san.cnf` configuration and one-liner command for multi-domain Subject Alternative Name (SAN) certificates.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["openssl", "x509", "san", "csr", "tls", "certificate"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Config",
    companion_ids=["tls_cipher_suite_advisor", "ssh_ed25519_hardening_kit"],
    steps=[{"id": "main", "title": "Primary & SAN Hostnames", "subtitle": "Avoids deprecated CN-only certificates rejected by modern browsers.", "controls": [{"name": "cn", "label": "Primary Common Name", "kind": "text_input", "default": "app.example.com", "required": True}, {"name": "sans", "label": "Extra SANs (comma-separated)", "kind": "text_input", "default": "api.example.com, www.example.com"}]}],
    fine_tune=[],
)
def run_x509_san_openssl_cnf_gen(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("x509_san_openssl_cnf_gen", "OpenSSL SAN CSR Config Generator", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="log_ip_ioc_extractor",
    name="Security Log IP & IOC Extractor",
    short_pitch="Drop raw access or firewall logs to extract unique IPv4 addresses, SHA-256 hashes, domains.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["ioc", "logs", "ip", "threat", "soc", "security"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Extract IOCs",
    companion_ids=["ssrf_url_guard_tester", "owasp_api_checklist_auditor"],
    steps=[{"id": "main", "title": "Drop Log File or Paste Lines", "subtitle": "Defangs extracted indicators optionally for safe sharing in tickets.", "controls": [{"name": "file", "label": "Log File (Optional)", "kind": "drop_zone", "accept": ".log,.txt"}, {"name": "log_text", "label": "Raw Security Logs", "kind": "prompt_box", "default": "2026-02-10 198.51.100.24 POST /wp-login.php 403\n2026-02-10 198.51.100.24 POST /wp-login.php 403\n2026-02-10 203.0.113.19 GET /.env 404\n2026-02-10 198.51.100.24 GET /admin 403"}]}],
    fine_tune=[],
)
def run_log_ip_ioc_extractor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("log_ip_ioc_extractor", "Security Log IP & IOC Extractor", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="owasp_api_checklist_auditor",
    name="OWASP API Top-10 Readiness Scorer",
    short_pitch="Evaluate an API service against critical OWASP API Security controls.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["owasp", "api security", "bola", "audit", "checklist"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Score Readiness",
    companion_ids=["cvss_v3_severity_calculator", "ssrf_url_guard_tester"],
    steps=[{"id": "main", "title": "Control Coverage Checks", "subtitle": "Generates a prioritized remediation checklist.", "controls": [{"name": "service", "label": "API Service Name", "kind": "text_input", "default": "Orders REST API", "required": True}, {"name": "authz_checks", "label": "Object-Level AuthZ (BOLA)", "kind": "chip_select", "default": "yes", "options": [{"value": "yes", "label": "Enforced Server-Side"}, {"value": "no", "label": "Missing / Partial"}]}, {"name": "rate_limits", "label": "Rate Limiting & Quotas", "kind": "chip_select", "default": "yes", "options": [{"value": "yes", "label": "Active"}, {"value": "no", "label": "Missing"}]}, {"name": "ssrf_guard", "label": "Outbound SSRF Guard", "kind": "chip_select", "default": "yes", "options": [{"value": "yes", "label": "Private IPs Blocked"}, {"value": "no", "label": "Unrestricted"}]}]}],
    fine_tune=[],
)
def run_owasp_api_checklist_auditor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("owasp_api_checklist_auditor", "OWASP API Top-10 Readiness Scorer", "cybersecurity_network", ctx, params, files)

@register_tool(
    id="cvss_v3_severity_calculator",
    name="CVSS v3.1 Base Severity Estimator",
    short_pitch="Estimate CVSS v3.1 severity rating from attack vector, complexity, privileges, and CIA impact.",
    category="cybersecurity_network",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["cvss", "vulnerability", "severity", "security", "triage"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Score",
    companion_ids=["owasp_api_checklist_auditor", "incident_runbook_automation_md"],
    steps=[{"id": "main", "title": "Vulnerability Vector Parameters", "subtitle": "Computes standard FIRST.org CVSS v3.1 Base Score formula.", "controls": [{"name": "av", "label": "Attack Vector (AV)", "kind": "chip_select", "default": "N", "options": [{"value": "N", "label": "Network (N)"}, {"value": "A", "label": "Adjacent (A)"}, {"value": "L", "label": "Local (L)"}]}, {"name": "pr", "label": "Privileges Required (PR)", "kind": "chip_select", "default": "N", "options": [{"value": "N", "label": "None (N)"}, {"value": "L", "label": "Low (L)"}, {"value": "H", "label": "High (H)"}]}, {"name": "impact", "label": "CIA Impact Level", "kind": "chip_select", "default": "H", "options": [{"value": "L", "label": "Low (L)"}, {"value": "H", "label": "High (H)"}]}]}],
    fine_tune=[],
)
def run_cvss_v3_severity_calculator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cvss_v3_severity_calculator", "CVSS v3.1 Base Severity Estimator", "cybersecurity_network", ctx, params, files)
