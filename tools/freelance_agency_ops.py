"""
Category 15: Freelance, Agency & Client Ops (tools/freelance_agency_ops.py).
20 registered plugin tools powering Freelance, Agency & Client Ops.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="executive_proposal_html_studio",
    name="Executive Client Proposal Builder",
    short_pitch="Generate a clean, print-to-PDF HTML5 executive project proposal with objectives, deliverables, timeline, and investment table.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["proposal", "agency", "client", "pitch", "html", "pdf"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build HTML",
    companion_ids=["statement_of_work_builder", "client_invoice_receipt_studio"],
    steps=[{"id": "prop", "title": "Client & Engagement Scope", "subtitle": "Outputs a clean executive layout ready for browser Print-to-PDF.", "controls": [{"name": "agency_name", "label": "Your Studio Name", "kind": "text_input", "default": "Acme Digital Studio", "required": True}, {"name": "client_name", "label": "Client Organization", "kind": "text_input", "default": "Northstar Logistics", "required": True}, {"name": "project_title", "label": "Engagement Title", "kind": "text_input", "default": "Web Platform Performance & Redesign", "required": True}, {"name": "budget", "label": "Total Investment ($)", "kind": "text_input", "default": "$18,500"}]}],
    fine_tune=[],
)
def run_executive_proposal_html_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("executive_proposal_html_studio", "Executive Client Proposal Builder", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="statement_of_work_builder",
    name="Statement of Work (SOW) Generator",
    short_pitch="Draft a clear Statement of Work detailing deliverables, acceptance criteria, out-of-scope boundaries, and payment milestones.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["sow", "statement of work", "scope", "contract", "deliverables"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Document",
    companion_ids=["scope_creep_change_order_kit", "executive_proposal_html_studio"],
    steps=[{"id": "sow", "title": "Deliverables & Payment Terms", "subtitle": "Protects both studio and client with explicit acceptance milestones.", "controls": [{"name": "client_name", "label": "Client Name", "kind": "text_input", "default": "Northstar Logistics", "required": True}, {"name": "deliverables", "label": "Deliverables (1 per line)", "kind": "prompt_box", "default": "Technical architecture specification\nResponsive frontend build (6 core views)\nAutomated test suite & deployment handoff", "required": True}, {"name": "payment_split", "label": "Payment Schedule", "kind": "text_input", "default": "40% kickoff / 30% beta / 30% launch"}]}],
    fine_tune=[],
)
def run_statement_of_work_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("statement_of_work_builder", "Statement of Work (SOW) Generator", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="client_invoice_receipt_studio",
    name="Print-Ready Invoice & Receipt Studio",
    short_pitch="Compute itemized subtotals, tax, and totals automatically and render a crisp print-ready HTML5 invoice.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["invoice", "receipt", "billing", "freelance", "html", "tax"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Render HTML",
    companion_ids=["late_invoice_followup_kit", "freelance_day_rate_calculator"],
    steps=[{"id": "invoice", "title": "Issuer, Client & Line Items", "subtitle": "Format line items as `Description | Qty | Unit Rate`.", "controls": [{"name": "seller_name", "label": "From (Business Name)", "kind": "text_input", "default": "Acme Digital Studio", "required": True}, {"name": "client_name", "label": "Bill To (Client)", "kind": "text_input", "default": "Northstar Logistics", "required": True}, {"name": "invoice_number", "label": "Invoice #", "kind": "text_input", "default": "INV-2026-014"}, {"name": "tax_pct", "label": "Tax Rate (%)", "kind": "slider", "default": 0, "min_value": 0, "max_value": 30, "step": 1, "unit": "%"}, {"name": "items_text", "label": "Line Items (Description | Qty | Rate)", "kind": "prompt_box", "default": "Discovery & Architecture | 10 | 140\nProduction Implementation | 30 | 140\nQA & Documentation | 8 | 120", "required": True}]}],
    fine_tune=[],
)
def run_client_invoice_receipt_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("client_invoice_receipt_studio", "Print-Ready Invoice & Receipt Studio", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="retainer_margin_profit_model",
    name="Agency Retainer & Margin Modeler",
    short_pitch="Model monthly retainer revenue, delivery hours, blended contractor costs, overhead, and exact net profit margin.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["retainer", "margin", "profit", "agency", "pricing"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Profit",
    companion_ids=["agency_capacity_utilization_lab", "freelance_day_rate_calculator"],
    steps=[{"id": "model", "title": "Monthly Retainer Economics", "subtitle": "Flags low-margin retainers below the 45% healthy agency benchmark.", "controls": [{"name": "monthly_fee", "label": "Monthly Retainer ($)", "kind": "slider", "default": 6500, "min_value": 500, "max_value": 50000, "step": 250, "unit": "$"}, {"name": "hours_per_month", "label": "Delivery Hours / Month", "kind": "slider", "default": 40, "min_value": 5, "max_value": 200, "step": 5, "unit": "h"}, {"name": "delivery_cost_hr", "label": "Blended Cost / Hour ($)", "kind": "slider", "default": 65, "min_value": 15, "max_value": 250, "step": 5, "unit": "$"}, {"name": "overhead_pct", "label": "Overhead Allocation (%)", "kind": "slider", "default": 15, "min_value": 0, "max_value": 40, "step": 1, "unit": "%"}]}],
    fine_tune=[],
)
def run_retainer_margin_profit_model(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("retainer_margin_profit_model", "Agency Retainer & Margin Modeler", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="freelance_day_rate_calculator",
    name="Freelance Hourly & Day Rate Engine",
    short_pitch="Derive sustainable freelance hourly, daily, and weekly rates from target net income, taxes, vacation weeks.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["day rate", "hourly rate", "freelance", "income", "pricing"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Rates",
    companion_ids=["retainer_margin_profit_model", "client_invoice_receipt_studio"],
    steps=[{"id": "rates", "title": "Income & Utilization Targets", "subtitle": "Accounts for non-billable sales/admin time and self-employment tax.", "controls": [{"name": "target_annual_net", "label": "Target Annual Take-Home ($)", "kind": "slider", "default": 110000, "min_value": 20000, "max_value": 400000, "step": 5000, "unit": "$"}, {"name": "tax_reserve_pct", "label": "Tax & Benefits Reserve (%)", "kind": "slider", "default": 28, "min_value": 10, "max_value": 50, "step": 1, "unit": "%"}, {"name": "billable_weeks", "label": "Billable Weeks / Year", "kind": "slider", "default": 44, "min_value": 20, "max_value": 50, "step": 1, "unit": "w"}, {"name": "billable_hrs_wk", "label": "Billable Hours / Week", "kind": "slider", "default": 26, "min_value": 10, "max_value": 40, "step": 1, "unit": "h"}]}],
    fine_tune=[],
)
def run_freelance_day_rate_calculator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("freelance_day_rate_calculator", "Freelance Hourly & Day Rate Engine", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="project_milestone_gantt_svg",
    name="Project Milestone Timeline SVG",
    short_pitch="Render a crisp executive Gantt milestone bar chart SVG directly from `Phase | Start Week.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["gantt", "timeline", "milestones", "svg", "roadmap", "project"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Render SVG",
    companion_ids=["executive_proposal_html_studio", "statement_of_work_builder"],
    steps=[{"id": "gantt", "title": "Project Phases", "subtitle": "Format each line as `Milestone Name | Start Week | Duration Weeks`.", "controls": [{"name": "phases_text", "label": "Schedule Rows", "kind": "prompt_box", "default": "Discovery & Spec | 1 | 2\nUI System & Prototype | 2 | 3\nCore Engineering | 4 | 4\nQA & Production Launch | 8 | 2", "required": True}]}],
    fine_tune=[],
)
def run_project_milestone_gantt_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("project_milestone_gantt_svg", "Project Milestone Timeline SVG", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="scope_creep_change_order_kit",
    name="Change Order & Scope Addendum Kit",
    short_pitch="Generate a formal, client-friendly Change Order detailing added features, cost delta, and revised launch date.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["change order", "scope creep", "addendum", "agency", "contract"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Draft Order",
    companion_ids=["statement_of_work_builder", "client_invoice_receipt_studio"],
    steps=[{"id": "co", "title": "Requested Addition & Impact", "subtitle": "Keeps engagements transparent and prevents unpaid scope expansion.", "controls": [{"name": "project_name", "label": "Project Name", "kind": "text_input", "default": "Northstar Web Platform", "required": True}, {"name": "addition", "label": "Requested Scope Addition", "kind": "prompt_box", "default": "Add multi-currency checkout drawer and automated PDF invoice emails.", "required": True}, {"name": "fee_delta", "label": "Additional Fee ($)", "kind": "text_input", "default": "$2,400"}, {"name": "days_delta", "label": "Schedule Extension (Business Days)", "kind": "slider", "default": 5, "min_value": 1, "max_value": 30, "step": 1, "unit": "d"}]}],
    fine_tune=[],
)
def run_scope_creep_change_order_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("scope_creep_change_order_kit", "Change Order & Scope Addendum Kit", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="client_onboarding_checklist_kit",
    name="Client Kickoff & Asset Checklist",
    short_pitch="Build a structured client onboarding packet covering DNS/repo access, brand assets, stakeholder roles, and communication cadence.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["onboarding", "kickoff", "checklist", "client", "agency"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Generate Pack",
    companion_ids=["discovery_call_brief_architect", "client_handoff_pack_generator"],
    steps=[{"id": "onboard", "title": "Engagement Type", "subtitle": "Tailors asset and access checklists to the project discipline.", "controls": [{"name": "track", "label": "Service Track", "kind": "chip_select", "default": "web_build", "options": [{"value": "web_build", "label": "Web App / Site Build"}, {"value": "seo_growth", "label": "SEO & Growth Retainer"}, {"value": "brand_design", "label": "Brand & Design System"}]}, {"name": "client_name", "label": "Client Name", "kind": "text_input", "default": "Northstar Logistics"}]}],
    fine_tune=[],
)
def run_client_onboarding_checklist_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("client_onboarding_checklist_kit", "Client Kickoff & Asset Checklist", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="nda_mutual_template_builder",
    name="Plain-Language Mutual NDA Draft",
    short_pitch="Generate a clean mutual confidentiality draft with defined term, exclusions, and governing jurisdiction placeholders.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["nda", "confidentiality", "mutual", "agreement", "legal"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Draft NDA",
    companion_ids=["statement_of_work_builder", "executive_proposal_html_studio"],
    steps=[{"id": "nda", "title": "Parties & Term", "subtitle": "Educational template draft — review with qualified counsel before signing.", "controls": [{"name": "party_a", "label": "Party A (Studio)", "kind": "text_input", "default": "Acme Digital Studio LLC", "required": True}, {"name": "party_b", "label": "Party B (Client)", "kind": "text_input", "default": "Northstar Logistics Inc.", "required": True}, {"name": "term_years", "label": "Confidentiality Term (Years)", "kind": "slider", "default": 3, "min_value": 1, "max_value": 10, "step": 1, "unit": "yr"}, {"name": "jurisdiction", "label": "Governing Jurisdiction", "kind": "text_input", "default": "State of Delaware"}]}],
    fine_tune=[],
)
def run_nda_mutual_template_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("nda_mutual_template_builder", "Plain-Language Mutual NDA Draft", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="agency_capacity_utilization_lab",
    name="Team Utilization & Capacity Planner",
    short_pitch="Analyze billable hours vs total available capacity across roles to detect burnout risk and open.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["capacity", "utilization", "agency", "hours", "workload"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Analyze Capacity",
    companion_ids=["retainer_margin_profit_model", "contractor_payout_splitter"],
    steps=[{"id": "team", "title": "Team Allocation Rows (Role | Assigned Hrs | Weekly Capacity)", "subtitle": "Flags roles exceeding 85% sustainable utilization.", "controls": [{"name": "roster_text", "label": "Team Roster", "kind": "prompt_box", "default": "Lead Engineer | 34 | 40\nProduct Designer | 36 | 40\nFrontend Engineer | 28 | 40\nQA Specialist | 22 | 32", "required": True}]}],
    fine_tune=[],
)
def run_agency_capacity_utilization_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("agency_capacity_utilization_lab", "Team Utilization & Capacity Planner", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="discovery_call_brief_architect",
    name="Discovery Call Intake Brief Builder",
    short_pitch="Generate a structured 30-minute discovery call agenda with qualification questions on goals, budget, timeline.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["discovery", "sales call", "intake", "qualification", "agency"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Brief",
    companion_ids=["rfp_bid_scoring_matrix", "executive_proposal_html_studio"],
    steps=[{"id": "disc", "title": "Prospect Context", "subtitle": "Prepares tailored technical and commercial discovery prompts.", "controls": [{"name": "prospect", "label": "Prospect Company", "kind": "text_input", "default": "Northstar Logistics", "required": True}, {"name": "problem", "label": "Stated Problem", "kind": "prompt_box", "default": "Legacy customer portal is slow on mobile and lacks self-serve reporting."}]}],
    fine_tune=[],
)
def run_discovery_call_brief_architect(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("discovery_call_brief_architect", "Discovery Call Intake Brief Builder", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="project_postmortem_retro_kit",
    name="Client Project Retrospective Kit",
    short_pitch="Structure a balanced launch retrospective capturing wins, variance against estimate, client lessons, and repeatable SOP upgrades.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["retrospective", "postmortem", "agency", "lessons", "sop"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Compile Retrospective",
    companion_ids=["client_handoff_pack_generator", "quarterly_qbr_report_builder"],
    steps=[{"id": "retro", "title": "Engagement Outcomes", "subtitle": "Computes hours variance and formats clean leadership takeaways.", "controls": [{"name": "project_name", "label": "Project Name", "kind": "text_input", "default": "Northstar Portal v2", "required": True}, {"name": "est_hours", "label": "Estimated Hours", "kind": "slider", "default": 120, "min_value": 10, "max_value": 1000, "step": 10, "unit": "h"}, {"name": "actual_hours", "label": "Actual Hours", "kind": "slider", "default": 132, "min_value": 10, "max_value": 1000, "step": 10, "unit": "h"}]}],
    fine_tune=[],
)
def run_project_postmortem_retro_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("project_postmortem_retro_kit", "Client Project Retrospective Kit", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="sla_uptime_credit_calculator",
    name="SLA Uptime & Downtime Budget Lab",
    short_pitch="Compute exact monthly and yearly allowed downtime for 99.0% through 99.999% SLAs plus breach credit tiers.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["sla", "uptime", "nines", "downtime", "credits", "availability"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Budget",
    companion_ids=["retainer_margin_profit_model", "statement_of_work_builder"],
    steps=[{"id": "sla", "title": "Target Availability & Observed Outage", "subtitle": "Calculates exact error budget remaining and monthly credit exposure.", "controls": [{"name": "sla_pct", "label": "SLA Tier", "kind": "chip_select", "default": "99.9", "options": [{"value": "99.5", "label": "99.5% Standard"}, {"value": "99.9", "label": "99.9% (Three Nines)"}, {"value": "99.95", "label": "99.95% Business"}, {"value": "99.99", "label": "99.99% (Four Nines)"}]}, {"name": "outage_minutes", "label": "Observed Monthly Downtime (min)", "kind": "slider", "default": 18, "min_value": 0, "max_value": 500, "step": 1, "unit": "m"}]}],
    fine_tune=[],
)
def run_sla_uptime_credit_calculator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("sla_uptime_credit_calculator", "SLA Uptime & Downtime Budget Lab", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="quarterly_qbr_report_builder",
    name="Quarterly Business Review (QBR) HTML",
    short_pitch="Build an executive HTML5 QBR summary deck highlighting KPI wins, completed milestones, and next-quarter priorities.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["qbr", "quarterly review", "client report", "executive", "html"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Report",
    companion_ids=["executive_proposal_html_studio", "project_milestone_gantt_svg"],
    steps=[{"id": "qbr", "title": "Quarter & Headline Metrics", "subtitle": "Generates a print-ready HTML executive summary.", "controls": [{"name": "client_name", "label": "Client Name", "kind": "text_input", "default": "Northstar Logistics", "required": True}, {"name": "quarter", "label": "Review Period", "kind": "text_input", "default": "Q1 2026"}, {"name": "kpis_text", "label": "KPIs (Metric | Result per line)", "kind": "prompt_box", "default": "Page Load Speed | -42% LCP\nOrganic Signups | +31% QoQ\nRelease Uptime | 99.98%"}]}],
    fine_tune=[],
)
def run_quarterly_qbr_report_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("quarterly_qbr_report_builder", "Quarterly Business Review (QBR) HTML", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="contractor_payout_splitter",
    name="Multi-Contractor Revenue Split Lab",
    short_pitch="Split project revenue cleanly across agency margin and multiple collaborators by percentage or logged hours.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["payout", "split", "contractor", "revenue share", "agency"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Split",
    companion_ids=["client_invoice_receipt_studio", "agency_capacity_utilization_lab"],
    steps=[{"id": "split", "title": "Gross Revenue & Contributors", "subtitle": "Format lines as `Name | Share %` (auto-validates sum = 100%).", "controls": [{"name": "gross_revenue", "label": "Total Project Revenue ($)", "kind": "slider", "default": 15000, "min_value": 500, "max_value": 200000, "step": 500, "unit": "$"}, {"name": "shares_text", "label": "Shares (Name | Percent)", "kind": "prompt_box", "default": "Agency Reserve | 30\nLead Engineer | 35\nDesign Lead | 25\nQA Partner | 10", "required": True}]}],
    fine_tune=[],
)
def run_contractor_payout_splitter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("contractor_payout_splitter", "Multi-Contractor Revenue Split Lab", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="rfp_bid_scoring_matrix",
    name="RFP Opportunity Go/No-Go Scorer",
    short_pitch="Score inbound RFPs across budget fit, strategic value, timeline realism, and win probability to make.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["rfp", "bid", "qualification", "go no-go", "agency"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Score Opportunity",
    companion_ids=["discovery_call_brief_architect", "executive_proposal_html_studio"],
    steps=[{"id": "rfp", "title": "Opportunity Scores (1–10)", "subtitle": "Weighted decision matrix prevents chasing low-fit RFPs.", "controls": [{"name": "client_name", "label": "Opportunity Name", "kind": "text_input", "default": "Regional Transit Portal RFP", "required": True}, {"name": "budget_fit", "label": "Budget Fit (1–10)", "kind": "slider", "default": 8, "min_value": 1, "max_value": 10, "step": 1}, {"name": "domain_fit", "label": "Technical Fit (1–10)", "kind": "slider", "default": 9, "min_value": 1, "max_value": 10, "step": 1}, {"name": "timeline_fit", "label": "Timeline Realism (1–10)", "kind": "slider", "default": 6, "min_value": 1, "max_value": 10, "step": 1}, {"name": "relationship", "label": "Stakeholder Access (1–10)", "kind": "slider", "default": 7, "min_value": 1, "max_value": 10, "step": 1}]}],
    fine_tune=[],
)
def run_rfp_bid_scoring_matrix(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("rfp_bid_scoring_matrix", "RFP Opportunity Go/No-Go Scorer", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="client_handoff_pack_generator",
    name="Final Launch Handoff Dossier",
    short_pitch="Compile a clean end-of-project handoff index listing repositories, environments, credentials checklist, and support windows.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["handoff", "launch", "documentation", "client", "deliverables"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Dossier",
    companion_ids=["client_onboarding_checklist_kit", "project_postmortem_retro_kit"],
    steps=[{"id": "handoff", "title": "Launch Assets & Warranty Window", "subtitle": "Gives clients a clear day-one operations handbook.", "controls": [{"name": "project_name", "label": "Delivered System", "kind": "text_input", "default": "Northstar Customer Portal", "required": True}, {"name": "prod_url", "label": "Production URL", "kind": "text_input", "default": "https://portal.example.com"}, {"name": "warranty_days", "label": "Post-Launch Support Window (Days)", "kind": "slider", "default": 30, "min_value": 7, "max_value": 90, "step": 1, "unit": "d"}]}],
    fine_tune=[],
)
def run_client_handoff_pack_generator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("client_handoff_pack_generator", "Final Launch Handoff Dossier", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="late_invoice_followup_kit",
    name="Tactful Payment Reminder Sequence",
    short_pitch="Generate a 3-stage professional payment follow-up email series (Friendly Reminder, 14-Day Overdue, Final Notice).",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["invoice", "overdue", "payment", "reminder", "freelance"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate Series",
    companion_ids=["client_invoice_receipt_studio", "statement_of_work_builder"],
    steps=[{"id": "late", "title": "Overdue Invoice Details", "subtitle": "Firm, polite templates that preserve client relationships.", "controls": [{"name": "client_name", "label": "Client Contact Name", "kind": "text_input", "default": "Jordan", "required": True}, {"name": "invoice_no", "label": "Invoice Number", "kind": "text_input", "default": "INV-2026-014"}, {"name": "amount", "label": "Balance Due", "kind": "text_input", "default": "$4,800.00"}, {"name": "days_overdue", "label": "Days Past Due", "kind": "slider", "default": 14, "min_value": 1, "max_value": 90, "step": 1, "unit": "d"}]}],
    fine_tune=[],
)
def run_late_invoice_followup_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("late_invoice_followup_kit", "Tactful Payment Reminder Sequence", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="tiered_package_pricing_builder",
    name="3-Tier Agency Package Matrix HTML",
    short_pitch="Design an interactive Good / Better / Best HTML5 service tier comparison table to anchor.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["pricing", "packages", "tiers", "proposal", "html"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build HTML",
    companion_ids=["executive_proposal_html_studio", "retainer_margin_profit_model"],
    steps=[{"id": "tiers", "title": "Service Line & Anchor Price", "subtitle": "Automatically scales Essential (1x), Growth (1.8x), and Flagship (3x) tiers.", "controls": [{"name": "service_name", "label": "Core Offering", "kind": "text_input", "default": "Web Performance & SEO Sprint", "required": True}, {"name": "base_price", "label": "Essential Tier Price ($)", "kind": "slider", "default": 3500, "min_value": 500, "max_value": 50000, "step": 250, "unit": "$"}]}],
    fine_tune=[],
)
def run_tiered_package_pricing_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("tiered_package_pricing_builder", "3-Tier Agency Package Matrix HTML", "freelance_agency_ops", ctx, params, files)

@register_tool(
    id="meeting_minutes_action_extractor",
    name="Meeting Notes Action-Item Extractor",
    short_pitch="Drop raw call transcripts or meeting notes to extract decisions, owner action items, due dates.",
    category="freelance_agency_ops",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["meeting", "minutes", "actions", "notes", "client call"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Extract Items",
    companion_ids=["client_onboarding_checklist_kit", "project_postmortem_retro_kit"],
    steps=[{"id": "notes", "title": "Drop Notes File or Paste Transcript", "subtitle": "Detects TODO, Action, Decision, and @Owner tags automatically.", "controls": [{"name": "file", "label": "Notes File (Optional)", "kind": "drop_zone", "accept": ".txt,.md"}, {"name": "notes_text", "label": "Raw Meeting Notes", "kind": "prompt_box", "default": "Decision: Launch beta on March 18 with SSO enabled.\nAction: @Alex to finalize OpenAPI docs by Friday.\nTODO: @Sam to verify DNS cutover checklist before Monday.\nDecision: Keep legacy billing endpoint active for 30 days."}]}],
    fine_tune=[],
)
def run_meeting_minutes_action_extractor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("meeting_minutes_action_extractor", "Meeting Notes Action-Item Extractor", "freelance_agency_ops", ctx, params, files)
