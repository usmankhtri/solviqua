"""
Category 16: Smart Document Publishing & OCR (tools/smart_documents_ocr.py).
20 registered plugin tools powering Smart Document Publishing & OCR.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="scan_5engine_pdf_compressor",
    name="5-Engine Scan PDF Compression Planner",
    short_pitch="Inspect dropped PDF/scan payloads and compute optimal CCITT G4, JBIG2, JPEG2000, WebP, or Flate target-MB.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["pdf", "compress", "scan", "ccitt", "target mb", "ghostscript"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Optimize Profile",
    companion_ids=["searchable_ocr_text_layer", "true_keyword_pii_redactor"],
    steps=[{"id": "main", "title": "Drop Document or Enter Scan Specs", "subtitle": "Benchmarks exact per-page byte budgets against your target MB ceiling.", "controls": [{"name": "file", "label": "PDF / Scan File (Optional)", "kind": "drop_zone", "accept": ".pdf,image/*"}, {"name": "pages", "label": "Page Count", "kind": "slider", "default": 24, "min_value": 1, "max_value": 500, "step": 1}, {"name": "target_mb", "label": "Target Ceiling (MB)", "kind": "slider", "default": 5, "min_value": 1, "max_value": 50, "step": 1, "unit": "MB"}, {"name": "profile", "label": "Compression Engine", "kind": "chip_select", "default": "ccitt_g4", "options": [{"value": "ccitt_g4", "label": "CCITT Group 4 (1-bit Crisp Text)"}, {"value": "mrc_balanced", "label": "MRC Hybrid (Balanced Color)"}, {"value": "archival_300", "label": "Archival 300 DPI"}]}]}],
    fine_tune=[],
)
def run_scan_5engine_pdf_compressor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("scan_5engine_pdf_compressor", "5-Engine Scan PDF Compression Planner", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="searchable_ocr_text_layer",
    name="Searchable OCR Document Compiler",
    short_pitch="Drop raw OCR output or text scans to normalize hyphenated line breaks, strip scan artifacts.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["ocr", "tesseract", "searchable", "pdf", "scan cleanup"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Clean Text",
    companion_ids=["scan_5engine_pdf_compressor", "true_keyword_pii_redactor"],
    steps=[{"id": "main", "title": "Drop OCR Text or Paste Raw Scan", "subtitle": "Repairs broken line wraps, ligatures, and page-number headers automatically.", "controls": [{"name": "file", "label": "Raw OCR File (Optional)", "kind": "drop_zone", "accept": ".txt,.md"}, {"name": "raw_ocr", "label": "Raw OCR Extract", "kind": "prompt_box", "default": "Page 1\nThe quar-\nterly audit confirmed 99.4% docu-\nment integrity across all scanned archives.\n\nPage 2\nAll private tokens were verified."}]}],
    fine_tune=[],
)
def run_searchable_ocr_text_layer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("searchable_ocr_text_layer", "Searchable OCR Document Compiler", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="markdown_to_executive_pdf_html",
    name="Markdown-to-Executive Print HTML/PDF",
    short_pitch="Convert structured Markdown into an editorial print-ready HTML5 dossier with running headers, clean typography.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["markdown", "pdf", "print", "executive", "report", "html"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Compile Document",
    companion_ids=["executive_onepager_builder", "policy_handbook_html_builder"],
    steps=[{"id": "main", "title": "Document Title & Markdown Source", "subtitle": "Generates clean A4/Letter print styles with live sandboxed preview.", "controls": [{"name": "doc_title", "label": "Document Title", "kind": "text_input", "default": "Q1 Platform Reliability Brief", "required": True}, {"name": "paper_size", "label": "Page Geometry", "kind": "chip_select", "default": "A4", "options": [{"value": "A4", "label": "ISO A4 (210 × 297 mm)"}, {"value": "Letter", "label": "US Letter (8.5 × 11 in)"}]}, {"name": "md_body", "label": "Markdown Content", "kind": "prompt_box", "default": "## Executive Summary\nAll core systems exceeded 99.95% availability across Q1.\n\n## Key Metrics\n- Median API latency dropped 38%.\n- Zero critical security incidents logged.", "required": True}]}],
    fine_tune=[],
)
def run_markdown_to_executive_pdf_html(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("markdown_to_executive_pdf_html", "Markdown-to-Executive Print HTML/PDF", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="true_keyword_pii_redactor",
    name="True Keyword & PII Document Redactor",
    short_pitch="Permanently strip emails, phone numbers, SSNs, credit-card patterns, and custom sensitive keywords from text documents.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["redact", "pii", "privacy", "sanitize", "document", "gdpr"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Redact Data",
    companion_ids=["document_metadata_scrubber", "searchable_ocr_text_layer"],
    steps=[{"id": "main", "title": "Drop Document or Paste Text to Redact", "subtitle": "Replaces matched tokens permanently (never hides text behind reversible overlays).", "controls": [{"name": "file", "label": "Text / Markdown File (Optional)", "kind": "drop_zone", "accept": ".txt,.md,.csv,.json"}, {"name": "doc_text", "label": "Document Body", "kind": "prompt_box", "default": "Prepared for Alex Carter (alex.carter@example.com, +1-555-234-8899).\nAccount Ref: 123-45-6789 · Project Codex internal review."}, {"name": "custom_terms", "label": "Extra Keywords to Redact (comma-separated)", "kind": "text_input", "default": "Project Codex, Alex Carter"}]}],
    fine_tune=[],
)
def run_true_keyword_pii_redactor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("true_keyword_pii_redactor", "True Keyword & PII Document Redactor", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="document_metadata_scrubber",
    name="Document Metadata & Author Inspector",
    short_pitch="Inspect uploaded files or raw XML/HTML/SVG documents for embedded author names, generator tags, GPS coordinates.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["metadata", "exif", "author", "scrub", "privacy", "document"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Inspect Metadata",
    companion_ids=["true_keyword_pii_redactor", "image_privacy_optimizer"],
    steps=[{"id": "main", "title": "Drop Document or Paste Markup", "subtitle": "Detects hidden author/creator tags and exports sanitized output.", "controls": [{"name": "file", "label": "Document File (Optional)", "kind": "drop_zone", "accept": ".html,.svg,.xml,.txt,.md"}, {"name": "doc_markup", "label": "Or Paste Document Markup", "kind": "prompt_box", "default": "<!-- Author: Internal Laptop #42 --><meta name=\"author\" content=\"Alex\"><p>Quarterly public summary.</p>"}]}],
    fine_tune=[],
)
def run_document_metadata_scrubber(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("document_metadata_scrubber", "Document Metadata & Author Inspector", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="contract_clause_diff_auditor",
    name="Side-by-Side Clause Diff Auditor",
    short_pitch="Compare two contract or policy revisions line-by-line to highlight exact insertions, deletions, and risk-keyword shifts.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["diff", "contract", "redline", "legal", "clause", "compare"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compare Revisions",
    companion_ids=["true_keyword_pii_redactor", "signature_block_html_studio"],
    steps=[{"id": "main", "title": "Original vs Revised Text", "subtitle": "Flags added/removed lines and changes to liability, indemnity, or term clauses.", "controls": [{"name": "text_a", "label": "Version A (Original)", "kind": "prompt_box", "default": "Payment due within 30 days of invoice.\nLiability capped at total fees paid in prior 12 months.\nEither party may terminate with 30 days written notice.", "required": True}, {"name": "text_b", "label": "Version B (Revised)", "kind": "prompt_box", "default": "Payment due within 45 days of invoice.\nLiability capped at total fees paid in prior 12 months.\nEither party may terminate with 15 days written notice.\nAuto-renewal applies unless cancelled prior to term end.", "required": True}]}],
    fine_tune=[],
)
def run_contract_clause_diff_auditor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("contract_clause_diff_auditor", "Side-by-Side Clause Diff Auditor", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="invoice_ocr_line_extractor",
    name="Structured Receipt & Table Extractor",
    short_pitch="Parse raw receipt/invoice OCR text into normalized line items, detected dates, currency totals, and CSV export.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["receipt", "ocr", "invoice", "extract", "csv", "accounting"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Extract Data",
    companion_ids=["table_markdown_to_csv_doc", "client_invoice_receipt_studio"],
    steps=[{"id": "main", "title": "Drop Receipt Text or Paste Lines", "subtitle": "Identifies line-item prices, dates, and invoice numbers cleanly.", "controls": [{"name": "file", "label": "Receipt Text File (Optional)", "kind": "drop_zone", "accept": ".txt,.md"}, {"name": "receipt_text", "label": "Receipt / Invoice Text", "kind": "prompt_box", "default": "Date: 2026-02-11\nCloud Hosting Server   $120.00\nDomain Renewal         $18.50\nBackup Storage         $24.00\nTotal                  $162.50"}]}],
    fine_tune=[],
)
def run_invoice_ocr_line_extractor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("invoice_ocr_line_extractor", "Structured Receipt & Table Extractor", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="table_markdown_to_csv_doc",
    name="Document Markdown Table to CSV",
    short_pitch="Convert Markdown pipe tables from specifications or reports directly into RFC-4180 escaped CSV and JSON arrays.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["markdown table", "csv", "json", "extract", "document"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Convert CSV",
    companion_ids=["invoice_ocr_line_extractor", "markdown_to_executive_pdf_html"],
    steps=[{"id": "main", "title": "Paste Markdown Table", "subtitle": "Strips separator rows and handles quoted fields cleanly.", "controls": [{"name": "md_table", "label": "Markdown Table", "kind": "prompt_box", "default": "| Quarter | Revenue | Margin |\n|---|---|---|\n| Q1 | 124000 | 48% |\n| Q2 | 148500 | 51% |\n| Q3 | 169200 | 53% |", "required": True}]}],
    fine_tune=[],
)
def run_table_markdown_to_csv_doc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("table_markdown_to_csv_doc", "Document Markdown Table to CSV", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="bates_stamp_page_numbering",
    name="Legal Bates Stamp Numbering Spec",
    short_pitch="Generate sequential zero-padded Bates stamp index tables and print-header CSS counters for discovery and document bundles.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["bates", "legal", "numbering", "discovery", "document"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Sequence",
    companion_ids=["watermark_svg_overlay_builder", "document_metadata_scrubber"],
    steps=[{"id": "main", "title": "Prefix & Range Settings", "subtitle": "Creates deterministic Bates labels (e.g., ACME-000101 to ACME-000125).", "controls": [{"name": "prefix", "label": "Case Prefix", "kind": "text_input", "default": "ACME", "required": True}, {"name": "start_num", "label": "Start Number", "kind": "slider", "default": 1, "min_value": 1, "max_value": 10000, "step": 1}, {"name": "count", "label": "Page Count", "kind": "slider", "default": 15, "min_value": 1, "max_value": 200, "step": 1}]}],
    fine_tune=[],
)
def run_bates_stamp_page_numbering(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("bates_stamp_page_numbering", "Legal Bates Stamp Numbering Spec", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="pdf_print_margin_bleed_calc",
    name="Print Margin, Trim & Bleed Calculator",
    short_pitch="Compute exact press-ready trim box, 3mm bleed box, safe live area, and pixel dimensions at.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["print", "bleed", "trim", "dpi", "margins", "pdf"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Boxes",
    companion_ids=["markdown_to_executive_pdf_html", "dpi_print_dimension_converter"],
    steps=[{"id": "main", "title": "Paper Format & Bleed", "subtitle": "Outputs exact millimeter and 300-DPI pixel specs for prepress.", "controls": [{"name": "format", "label": "Trim Size", "kind": "chip_select", "default": "A4", "options": [{"value": "A4", "label": "A4 (210 × 297 mm)"}, {"value": "Letter", "label": "US Letter (215.9 × 279.4 mm)"}, {"value": "A5", "label": "A5 Booklet (148 × 210 mm)"}]}, {"name": "bleed_mm", "label": "Bleed (mm)", "kind": "slider", "default": 3, "min_value": 0, "max_value": 10, "step": 1, "unit": "mm"}, {"name": "dpi", "label": "Print DPI", "kind": "slider", "default": 300, "min_value": 150, "max_value": 600, "step": 50, "unit": "dpi"}]}],
    fine_tune=[],
)
def run_pdf_print_margin_bleed_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("pdf_print_margin_bleed_calc", "Print Margin, Trim & Bleed Calculator", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="resume_ats_structure_auditor",
    name="ATS Document Structure Auditor",
    short_pitch="Analyze resume text for ATS section headings, quantified impact metrics, keyword coverage, and formatting pitfalls.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["resume", "ats", "cv", "career", "document", "audit"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Audit Readiness",
    companion_ids=["doc_reading_level_compliance", "markdown_to_executive_pdf_html"],
    steps=[{"id": "main", "title": "Drop Resume Text or Paste Draft", "subtitle": "Scores section clarity, quantified outcomes, and target keyword alignment.", "controls": [{"name": "file", "label": "Resume File (Optional)", "kind": "drop_zone", "accept": ".txt,.md"}, {"name": "resume_text", "label": "Resume Draft", "kind": "prompt_box", "default": "SUMMARY\nSenior Frontend Engineer with 7 years building accessible TypeScript web apps.\nEXPERIENCE\n- Reduced p95 page load latency by 44% across 120k monthly users.\n- Led migration to automated CI testing cutting regression defects by 60%.\nEDUCATION\nB.S. Computer Science"}, {"name": "target_keywords", "label": "Target Role Keywords (comma-separated)", "kind": "text_input", "default": "TypeScript, React, accessibility, CI, performance"}]}],
    fine_tune=[],
)
def run_resume_ats_structure_auditor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("resume_ats_structure_auditor", "ATS Document Structure Auditor", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="policy_handbook_html_builder",
    name="Clean SOP & Policy Handbook HTML",
    short_pitch="Compile a numbered Standard Operating Procedure (SOP) HTML handbook with version header, owner, and print pagination.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["sop", "policy", "handbook", "html", "documentation"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Handbook",
    companion_ids=["markdown_to_executive_pdf_html", "executive_onepager_builder"],
    steps=[{"id": "main", "title": "SOP Metadata & Steps", "subtitle": "Produces a structured printable policy document.", "controls": [{"name": "sop_title", "label": "SOP Title", "kind": "text_input", "default": "Production Release Verification SOP", "required": True}, {"name": "owner", "label": "Process Owner", "kind": "text_input", "default": "Platform Engineering"}, {"name": "steps_text", "label": "Procedure Steps (1 per line)", "kind": "prompt_box", "default": "Run automated unit and integration test suite.\nVerify staging build against Lighthouse & accessibility checks.\nTag semantic release version and deploy via CI.\nMonitor error rate for 15 minutes post-deploy.", "required": True}]}],
    fine_tune=[],
)
def run_policy_handbook_html_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("policy_handbook_html_builder", "Clean SOP & Policy Handbook HTML", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="executive_onepager_builder",
    name="One-Page Executive Brief Builder",
    short_pitch="Generate a crisp single-page HTML executive brief with situation, key recommendation, metrics bar, and decision ask.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["one-pager", "brief", "executive", "memo", "html"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build One-Pager",
    companion_ids=["markdown_to_executive_pdf_html", "policy_handbook_html_builder"],
    steps=[{"id": "main", "title": "Brief Structure", "subtitle": "Fits cleanly onto one printable page with clear visual hierarchy.", "controls": [{"name": "title", "label": "Brief Headline", "kind": "text_input", "default": "Self-Hosted Tooling Consolidation Proposal", "required": True}, {"name": "recommendation", "label": "Core Recommendation", "kind": "prompt_box", "default": "Consolidate 14 fragmented SaaS utilities into a single self-hosted PWA platform saving $42,000 annually while eliminating third-party data exposure.", "required": True}, {"name": "metrics_line", "label": "3 Key Figures (comma-separated)", "kind": "text_input", "default": "$42k Annual Savings, 0 External Trackers, 14-Day Rollout"}]}],
    fine_tune=[],
)
def run_executive_onepager_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("executive_onepager_builder", "One-Page Executive Brief Builder", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="signature_block_html_studio",
    name="Legal Sign-Off & Initials Block Studio",
    short_pitch="Generate clean dual-party HTML & Markdown execution signature blocks with date, title, and printed name lines.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["signature", "sign-off", "contract", "agreement", "html"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Block",
    companion_ids=["contract_clause_diff_auditor", "nda_mutual_template_builder"],
    steps=[{"id": "main", "title": "Signatory Details", "subtitle": "Ready to append to HTML proposals, SOWs, or PDF documents.", "controls": [{"name": "party_a", "label": "Party A Organization", "kind": "text_input", "default": "Acme Studio LLC", "required": True}, {"name": "party_b", "label": "Party B Organization", "kind": "text_input", "default": "Northstar Logistics Inc.", "required": True}]}],
    fine_tune=[],
)
def run_signature_block_html_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("signature_block_html_studio", "Legal Sign-Off & Initials Block Studio", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="doc_glossary_index_generator",
    name="Document Term & Acronym Indexer",
    short_pitch="Scan technical reports to extract uppercase acronyms and defined terms into an alphabetical Markdown glossary.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["glossary", "acronyms", "index", "documentation", "terms"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Extract Index",
    companion_ids=["citation_footnote_renumberer", "doc_reading_level_compliance"],
    steps=[{"id": "main", "title": "Paste Technical Document", "subtitle": "Automatically detects acronyms (e.g., API, SSRF, WCAG, PWA) and counts occurrences.", "controls": [{"name": "doc_text", "label": "Document Text", "kind": "prompt_box", "default": "The PWA uses SSE telemetry alongside strict SSRF protection and WCAG AA contrast tokens. Every API job exports clean JSON and CSV artifacts.", "required": True}]}],
    fine_tune=[],
)
def run_doc_glossary_index_generator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("doc_glossary_index_generator", "Document Term & Acronym Indexer", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="rtl_bilingual_document_builder",
    name="Bilingual LTR/RTL Parallel Document",
    short_pitch="Build a side-by-side bilingual HTML5 print document pairing English (LTR) with Arabic or Urdu (RTL).",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["rtl", "ltr", "bilingual", "arabic", "urdu", "document"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Document",
    companion_ids=["markdown_to_executive_pdf_html", "landing_blueprint_builder"],
    steps=[{"id": "main", "title": "Parallel Clauses", "subtitle": "Preserves exact logical reading directions on both columns.", "controls": [{"name": "title_ltr", "label": "LTR Document Title", "kind": "text_input", "default": "Service Summary", "required": True}, {"name": "title_rtl", "label": "RTL Document Title", "kind": "text_input", "default": "ملخص الخدمة", "required": True}, {"name": "body_ltr", "label": "LTR Body Copy", "kind": "prompt_box", "default": "All workspaces are isolated and automatically purged after 60 minutes for privacy."}, {"name": "body_rtl", "label": "RTL Body Copy", "kind": "prompt_box", "default": "يتم عزل جميع مساحات العمل وحذفها تلقائياً بعد 60 دقيقة حفاظاً على الخصوصية."}]}],
    fine_tune=[],
)
def run_rtl_bilingual_document_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("rtl_bilingual_document_builder", "Bilingual LTR/RTL Parallel Document", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="watermark_svg_overlay_builder",
    name="Diagonal Confidentiality Watermark SVG",
    short_pitch="Create a scalable semi-transparent diagonal watermark SVG stamp (`CONFIDENTIAL`, `DRAFT`, `INTERNAL`) for documents and previews.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["watermark", "confidential", "draft", "svg", "stamp"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Render SVG",
    companion_ids=["bates_stamp_page_numbering", "markdown_to_executive_pdf_html"],
    steps=[{"id": "main", "title": "Stamp Text & Opacity", "subtitle": "Generates lightweight repeatable SVG overlay artwork.", "controls": [{"name": "stamp_text", "label": "Watermark Label", "kind": "text_input", "default": "CONFIDENTIAL — INTERNAL REVIEW", "required": True}, {"name": "opacity_pct", "label": "Opacity (%)", "kind": "slider", "default": 18, "min_value": 5, "max_value": 60, "step": 1, "unit": "%"}, {"name": "color", "label": "Stamp Ink", "kind": "color_picker", "default": "#DC2626"}]}],
    fine_tune=[],
)
def run_watermark_svg_overlay_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("watermark_svg_overlay_builder", "Diagonal Confidentiality Watermark SVG", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="citation_footnote_renumberer",
    name="Footnote & Reference Renumberer",
    short_pitch="Automatically renumber out-of-order `[3]`, `[1]`, `[7]` Markdown footnotes sequentially from `[1]` while preserving link targets.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["footnotes", "citations", "markdown", "renumber", "academic"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Renumber Footnotes",
    companion_ids=["doc_glossary_index_generator", "markdown_to_executive_pdf_html"],
    steps=[{"id": "main", "title": "Paste Text With Footnote Markers", "subtitle": "Normalizes inline bracket numbers in strict appearance order.", "controls": [{"name": "doc_text", "label": "Draft Text", "kind": "prompt_box", "default": "Streaming telemetry improves user trust[^5]. Strict SSRF checks block loopback requests[^2]. Re-confirming telemetry benefits[^5].", "required": True}]}],
    fine_tune=[],
)
def run_citation_footnote_renumberer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("citation_footnote_renumberer", "Footnote & Reference Renumberer", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="ebook_chapter_epub_manifest",
    name="EPUB OPF Manifest & TOC Builder",
    short_pitch="Generate a valid EPUB 3 `content.opf` package manifest and `nav.xhtml` table of contents from your.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["epub", "ebook", "opf", "publishing", "xml"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Manifest",
    companion_ids=["markdown_to_executive_pdf_html", "doc_reading_level_compliance"],
    steps=[{"id": "main", "title": "Book Metadata & Chapters", "subtitle": "Produces standards-compliant XML ready for EPUB packaging.", "controls": [{"name": "book_title", "label": "Book Title", "kind": "text_input", "default": "Engineering Self-Hosted Systems", "required": True}, {"name": "author", "label": "Author", "kind": "text_input", "default": "Acme Press"}, {"name": "chapters", "label": "Chapters (1 per line)", "kind": "prompt_box", "default": "Architecture Foundations\nAsync Job Pipelines\nSecurity & Privacy Guardrails\nDeployment & Operations"}]}],
    fine_tune=[],
)
def run_ebook_chapter_epub_manifest(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("ebook_chapter_epub_manifest", "EPUB OPF Manifest & TOC Builder", "smart_documents_ocr", ctx, params, files)

@register_tool(
    id="doc_reading_level_compliance",
    name="Plain-Language Compliance Checker",
    short_pitch="Audit legal, healthcare, or government drafts against Grade-8 plain-language readability targets and flag long sentences.",
    category="smart_documents_ocr",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["readability", "plain language", "compliance", "grade level", "document"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Check Grade",
    companion_ids=["resume_ats_structure_auditor", "contract_clause_diff_auditor"],
    steps=[{"id": "main", "title": "Paste Policy or Notice Draft", "subtitle": "Highlights overly dense sentences and computes exact Flesch-Kincaid grade.", "controls": [{"name": "doc_text", "label": "Policy Draft", "kind": "prompt_box", "default": "You can delete your temporary files at any time. Every uploaded asset expires automatically after sixty minutes. Notwithstanding any prior provision to the contrary, users retain complete ownership and administrative control over all self-hosted outputs generated within their isolated workspace environment.", "required": True}]}],
    fine_tune=[],
)
def run_doc_reading_level_compliance(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("doc_reading_level_compliance", "Plain-Language Compliance Checker", "smart_documents_ocr", ctx, params, files)
