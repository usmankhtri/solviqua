"""
Category 29: Productivity, Time & Everyday Tools (tools/everyday_productivity.py).
20 registered plugin tools powering Productivity, Time & Everyday Tools.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="qr_code_svg_studio",
    name="QR Code SVG Studio (URL, WiFi & vCard)",
    short_pitch="Generate crisp, scalable vector QR codes for URLs, WiFi auto-join credentials, or vCard contacts.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["qr code", "svg", "wifi qr", "vcard", "barcode", "productivity"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Generate SVG",
    companion_ids=["zip_security_auditor", "universal_unit_converter"],
    steps=[{"id": "main", "title": "Payload Type & Content", "subtitle": "Renders a deterministic high-contrast vector QR matrix with finder & alignment markers.", "controls": [{"name": "mode", "label": "QR Payload Format", "kind": "chip_select", "default": "url", "options": [{"value": "url", "label": "Website URL / Text"}, {"value": "wifi", "label": "WiFi Auto-Join"}, {"value": "vcard", "label": "Contact vCard"}]}, {"name": "payload", "label": "URL, WiFi SSID|Password, or Name|Email", "kind": "text_input", "default": "https://solviqua.example.com", "required": True}, {"name": "fg_color", "label": "Module Color", "kind": "color_picker", "default": "#0F172A"}]}],
    fine_tune=[],
)
def run_qr_code_svg_studio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("qr_code_svg_studio", "QR Code SVG Studio (URL, WiFi & vCard)", "everyday_productivity", ctx, params, files)

@register_tool(
    id="zip_security_auditor",
    name="ZIP Archive Security & Zip-Bomb Auditor",
    short_pitch="Inspect dropped ZIP archives locally for path-traversal attacks (`../`), absolute paths, and zip-bomb compression ratios (>100:1).",
    category="everyday_productivity",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["zip", "security", "zip bomb", "path traversal", "archive", "audit"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Audit Security",
    companion_ids=["qr_code_svg_studio", "streaming_file_checksum_lab"],
    steps=[{"id": "main", "title": "Drop .zip File or Inspect Sample Manifest", "subtitle": "Parses ZIP local file headers (`PK\\x03\\x04`) safely without extracting a single byte to disk.", "controls": [{"name": "file", "label": "ZIP File (Optional)", "kind": "drop_zone", "accept": ".zip"}, {"name": "manifest_override", "label": "Or Paste Archive Entry Manifest (path, compressed_kb, uncompressed_kb)", "kind": "prompt_box", "default": "docs/report.pdf, 420, 610\nassets/logo.svg, 12, 34\n../../etc/passwd, 1, 2\nbomb/zeros.bin, 8, 950000"}]}],
    fine_tune=[],
)
def run_zip_security_auditor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("zip_security_auditor", "ZIP Archive Security & Zip-Bomb Auditor", "everyday_productivity", ctx, params, files)

@register_tool(
    id="timezone_meeting_overlap_planner",
    name="Global Timezone Overlap Meeting Finder",
    short_pitch="Find humane overlapping working hours across up to 4 global UTC offsets and export.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["timezone", "utc", "meeting", "remote", "world clock", "schedule"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Find Hours",
    companion_ids=["business_days_deadline_calc", "unix_epoch_iso_converter"],
    steps=[{"id": "main", "title": "Participant UTC Offsets", "subtitle": "Highlights golden overlap slots where nobody has to join at midnight.", "controls": [{"name": "zones", "label": "Team Cities & UTC Offsets (City:Offset)", "kind": "text_input", "default": "New York:-5, London:0, Dubai:+4, Karachi:+5", "required": True}]}],
    fine_tune=[],
)
def run_timezone_meeting_overlap_planner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("timezone_meeting_overlap_planner", "Global Timezone Overlap Meeting Finder", "everyday_productivity", ctx, params, files)

@register_tool(
    id="business_days_deadline_calc",
    name="Business Days & Workday Deadline Calculator",
    short_pitch="Count exact Mon–Fri working days between two ISO dates or add N business days.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["business days", "workdays", "deadline", "calendar", "date math"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Workdays",
    companion_ids=["timezone_meeting_overlap_planner", "pomodoro_deep_work_planner"],
    steps=[{"id": "main", "title": "Start Date & Target Span", "subtitle": "Excludes Saturdays and Sundays automatically.", "controls": [{"name": "start_date", "label": "Start Date (YYYY-MM-DD)", "kind": "text_input", "default": "2026-06-01", "required": True}, {"name": "add_business_days", "label": "Add Business Days", "kind": "slider", "default": 15, "min_value": 1, "max_value": 180, "step": 1}]}],
    fine_tune=[],
)
def run_business_days_deadline_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("business_days_deadline_calc", "Business Days & Workday Deadline Calculator", "everyday_productivity", ctx, params, files)

@register_tool(
    id="universal_unit_converter",
    name="Universal SI & Imperial Unit Converter",
    short_pitch="Convert Length, Mass, Temperature, Area, and Data Storage simultaneously in one precision reference table.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["unit converter", "metric", "imperial", "km to miles", "kg to lbs", "celsius"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Convert Units",
    companion_ids=["kitchen_weight_volume_converter", "unix_epoch_iso_converter"],
    steps=[{"id": "main", "title": "Dimension & Input Value", "subtitle": "Outputs every related unit in one glance.", "controls": [{"name": "dimension", "label": "Unit Family", "kind": "chip_select", "default": "length", "options": [{"value": "length", "label": "Length (meters)"}, {"value": "mass", "label": "Mass (kilograms)"}, {"value": "temp", "label": "Temperature (°C)"}, {"value": "data", "label": "Data Storage (GB)"}]}, {"name": "value", "label": "Numeric Value", "kind": "text_input", "default": "100", "required": True}]}],
    fine_tune=[],
)
def run_universal_unit_converter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("universal_unit_converter", "Universal SI & Imperial Unit Converter", "everyday_productivity", ctx, params, files)

@register_tool(
    id="smart_text_cleaner_deduper",
    name="Smart Text Cleaner, Trimmer & Line Deduper",
    short_pitch="Strip invisible zero-width chars, collapse extra whitespace, deduplicate lines preserving order, and optionally sort A–Z.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["text cleaner", "deduplicate", "remove duplicates", "trim", "sort lines"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Clean Text",
    companion_ids=["case_slug_transformer_lab", "markdown_linter_toc_studio"],
    steps=[{"id": "main", "title": "Raw Text Block", "subtitle": "Reports exact lines removed and invisible characters stripped.", "controls": [{"name": "text", "label": "Input Text", "kind": "prompt_box", "default": "  alpha@example.com  \nbeta@example.com\nalpha@example.com\n\n  gamma@example.com​\nbeta@example.com"}, {"name": "sort_az", "label": "Sort Alphabetically?", "kind": "chip_select", "default": "no", "options": [{"value": "no", "label": "Keep Original Order"}, {"value": "yes", "label": "Sort A → Z"}]}]}],
    fine_tune=[],
)
def run_smart_text_cleaner_deduper(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("smart_text_cleaner_deduper", "Smart Text Cleaner, Trimmer & Line Deduper", "everyday_productivity", ctx, params, files)

@register_tool(
    id="unix_epoch_iso_converter",
    name="Unix Epoch Timestamp ↔ ISO-8601 Lab",
    short_pitch="Convert Unix seconds/milliseconds to UTC ISO-8601, RFC 2822, relative age, and vice versa.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["unix", "epoch", "timestamp", "iso8601", "utc", "time"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Convert Timestamp",
    companion_ids=["timezone_meeting_overlap_planner", "cron_humanizer_next_runs"],
    steps=[{"id": "main", "title": "Unix Timestamp or ISO Date", "subtitle": "Auto-detects 10-digit seconds vs 13-digit milliseconds.", "controls": [{"name": "input_ts", "label": "Epoch or ISO-8601 String", "kind": "text_input", "default": "1767225600", "required": True}]}],
    fine_tune=[],
)
def run_unix_epoch_iso_converter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("unix_epoch_iso_converter", "Unix Epoch Timestamp ↔ ISO-8601 Lab", "everyday_productivity", ctx, params, files)

@register_tool(
    id="pomodoro_deep_work_planner",
    name="Deep-Work Pomodoro Day Schedule Builder",
    short_pitch="Generate a timestamped focus schedule alternating 25/5 or 50/10 deep-work blocks with long recovery breaks.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["pomodoro", "deep work", "time blocking", "focus", "productivity"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Schedule",
    companion_ids=["eisenhower_priority_matrix_html", "kanban_sprint_board_html"],
    steps=[{"id": "main", "title": "Start Time & Cadence", "subtitle": "Prevents context-switching burnout with explicit buffer breaks.", "controls": [{"name": "start_hhmm", "label": "Workday Start (HH:MM)", "kind": "text_input", "default": "09:00", "required": True}, {"name": "cadence", "label": "Block Cadence", "kind": "chip_select", "default": "50_10", "options": [{"value": "25_5", "label": "Classic 25m / 5m"}, {"value": "50_10", "label": "Deep 50m / 10m"}, {"value": "90_20", "label": "Ultradian 90m / 20m"}]}, {"name": "blocks", "label": "Focus Blocks", "kind": "slider", "default": 4, "min_value": 2, "max_value": 8, "step": 1}]}],
    fine_tune=[],
)
def run_pomodoro_deep_work_planner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("pomodoro_deep_work_planner", "Deep-Work Pomodoro Day Schedule Builder", "everyday_productivity", ctx, params, files)

@register_tool(
    id="roman_base_radix_converter",
    name="Number Base (Bin/Oct/Dec/Hex) & Roman Lab",
    short_pitch="Convert integers between Decimal, Binary, Octal, Hexadecimal, and Classical Roman Numerals (1–3999).",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["binary", "hex", "octal", "roman numerals", "radix", "converter"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Convert Bases",
    companion_ids=["universal_unit_converter", "cidr_subnet_ip_calculator"],
    steps=[{"id": "main", "title": "Integer Value", "subtitle": "Supports decimal, `0x` hex, or `0b` binary input.", "controls": [{"name": "num", "label": "Number (e.g. 2026 or 0xFF)", "kind": "text_input", "default": "2026", "required": True}]}],
    fine_tune=[],
)
def run_roman_base_radix_converter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("roman_base_radix_converter", "Number Base (Bin/Oct/Dec/Hex) & Roman Lab", "everyday_productivity", ctx, params, files)

@register_tool(
    id="kanban_sprint_board_html",
    name="Printable Kanban Task Board HTML Studio",
    short_pitch="Turn comma/line tasks tagged `[TODO]`, `[DOING]`, `[DONE]` into a clean, sandbox-previewable 3-column HTML Kanban board.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["kanban", "tasks", "sprint", "board", "html", "productivity"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Render Board",
    companion_ids=["eisenhower_priority_matrix_html", "pomodoro_deep_work_planner"],
    steps=[{"id": "main", "title": "Board Title & Tasks", "subtitle": "Prefix lines with `TODO:`, `DOING:`, or `DONE:`.", "controls": [{"name": "title", "label": "Board Title", "kind": "text_input", "default": "Q3 Launch Readiness", "required": True}, {"name": "tasks", "label": "Tagged Tasks", "kind": "prompt_box", "default": "DONE: Finalize 30-category architecture\nDONE: Run automated test suite\nDOING: Publish release documentation\nTODO: Send beta invite newsletter\nTODO: Review customer feedback loop"}]}],
    fine_tune=[],
)
def run_kanban_sprint_board_html(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("kanban_sprint_board_html", "Printable Kanban Task Board HTML Studio", "everyday_productivity", ctx, params, files)

@register_tool(
    id="eisenhower_priority_matrix_html",
    name="Eisenhower Urgent/Important Matrix Studio",
    short_pitch="Classify tasks across the 4 Eisenhower quadrants in a visual HTML decision matrix.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["eisenhower", "prioritization", "urgent", "important", "matrix", "focus"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Matrix",
    companion_ids=["kanban_sprint_board_html", "decision_weighted_scorecard"],
    steps=[{"id": "main", "title": "Quadrant Inputs", "subtitle": "Clarifies high-leverage deep work from noisy interruptions.", "controls": [{"name": "do_now", "label": "Q1 Urgent + Important (comma-sep)", "kind": "text_input", "default": "Fix checkout outage, Sign client MSA"}, {"name": "schedule", "label": "Q2 Not Urgent + Important", "kind": "text_input", "default": "Q4 roadmap strategy, Architecture refactor"}, {"name": "delegate", "label": "Q3 Urgent + Low Impact", "kind": "text_input", "default": "Routine vendor invoice reply, Status ping"}, {"name": "eliminate", "label": "Q4 Neither", "kind": "text_input", "default": "Unscheduled chat browsing, Redundant slides"}]}],
    fine_tune=[],
)
def run_eisenhower_priority_matrix_html(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("eisenhower_priority_matrix_html", "Eisenhower Urgent/Important Matrix Studio", "everyday_productivity", ctx, params, files)

@register_tool(
    id="decision_weighted_scorecard",
    name="Weighted Multi-Criteria Decision Matrix",
    short_pitch="Score competing options objectively across weighted criteria (`Option, CostScore, SpeedScore, QualityScore`) with clear winner math.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["decision matrix", "scorecard", "weighted", "comparison", "productivity"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Winner",
    companion_ids=["eisenhower_priority_matrix_html", "kanban_sprint_board_html"],
    steps=[{"id": "main", "title": "Criteria Weights & Option Scores (1–10)", "subtitle": "Normalizes weights automatically so tradeoffs stay transparent.", "controls": [{"name": "weights", "label": "Weights (Cost, Speed, Quality)", "kind": "text_input", "default": "30, 30, 40", "required": True}, {"name": "options", "label": "Options (Name, Cost, Speed, Quality)", "kind": "prompt_box", "default": "Vendor Alpha, 8, 7, 9\nVendor Beta, 9, 9, 6\nIn-House Build, 6, 5, 10"}]}],
    fine_tune=[],
)
def run_decision_weighted_scorecard(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("decision_weighted_scorecard", "Weighted Multi-Criteria Decision Matrix", "everyday_productivity", ctx, params, files)

@register_tool(
    id="daily_meeting_action_extractor",
    name="Meeting Notes → Action Items & Owners Kit",
    short_pitch="Parse messy meeting transcripts or bullet notes into clean Decisions, Action Items, and Follow-Up Questions.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["meeting notes", "minutes", "action items", "summary", "productivity"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Extract Items",
    companion_ids=["kanban_sprint_board_html", "executive_email_polisher"],
    steps=[{"id": "main", "title": "Raw Meeting Notes", "subtitle": "Detects lines containing `TODO`, `ACTION`, `@owner`, or `DECIDED`.", "controls": [{"name": "notes", "label": "Meeting Notes", "kind": "prompt_box", "default": "DECIDED: Ship v2 onboarding flow on Tuesday\nACTION: @maya finalize mobile layout QA by Monday\nACTION: @alex update DNS records and SSL cert\nQUESTION: Do we need French locale copy before Friday?"}]}],
    fine_tune=[],
)
def run_daily_meeting_action_extractor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("daily_meeting_action_extractor", "Meeting Notes → Action Items & Owners Kit", "everyday_productivity", ctx, params, files)

@register_tool(
    id="packing_travel_checklist_kit",
    name="Smart Trip Packing Checklist Builder",
    short_pitch="Generate a categorized travel packing checklist (Documents, Tech, Clothing, Toiletries) scaled to trip length and climate.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["travel", "packing", "checklist", "trip", "vacation", "productivity"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build List",
    companion_ids=["timezone_meeting_overlap_planner", "bill_split_tip_calculator"],
    steps=[{"id": "main", "title": "Trip Duration & Climate", "subtitle": "Scales garment counts cleanly to carry-on limits.", "controls": [{"name": "days", "label": "Trip Length (Days)", "kind": "slider", "default": 5, "min_value": 1, "max_value": 30, "step": 1}, {"name": "climate", "label": "Destination Climate", "kind": "chip_select", "default": "mild", "options": [{"value": "warm", "label": "Warm / Beach"}, {"value": "mild", "label": "Mild / City"}, {"value": "cold", "label": "Cold / Winter"}]}]}],
    fine_tune=[],
)
def run_packing_travel_checklist_kit(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("packing_travel_checklist_kit", "Smart Trip Packing Checklist Builder", "everyday_productivity", ctx, params, files)

@register_tool(
    id="bill_split_tip_calculator",
    name="Group Bill Split, Tax & Tip Calculator",
    short_pitch="Split restaurant or group bills cleanly with pre-tax tip calculation, exact per-person total, and fair rounding.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["bill split", "tip", "restaurant", "group", "calculator", "everyday"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Split Bill",
    companion_ids=["packing_travel_checklist_kit", "universal_unit_converter"],
    steps=[{"id": "main", "title": "Subtotal, Tax, Tip & Diners", "subtitle": "Calculates tip cleanly on pre-tax subtotal.", "controls": [{"name": "subtotal", "label": "Pre-Tax Subtotal ($)", "kind": "text_input", "default": "164.50", "required": True}, {"name": "tax_pct", "label": "Sales Tax (%)", "kind": "slider", "default": 8.5, "min_value": 0, "max_value": 25, "step": 0.5, "unit": "%"}, {"name": "tip_pct", "label": "Tip (%)", "kind": "slider", "default": 18, "min_value": 0, "max_value": 35, "step": 1, "unit": "%"}, {"name": "people", "label": "People Splitting", "kind": "slider", "default": 4, "min_value": 1, "max_value": 20, "step": 1}]}],
    fine_tune=[],
)
def run_bill_split_tip_calculator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("bill_split_tip_calculator", "Group Bill Split, Tax & Tip Calculator", "everyday_productivity", ctx, params, files)

@register_tool(
    id="age_milestone_date_span",
    name="Exact Age, Day-of-Week & Milestone Tracker",
    short_pitch="Calculate exact age in years/months/days, total days lived, day of week born, and upcoming round-number milestones.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["age", "birthday", "days lived", "milestone", "date", "calendar"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Milestones",
    companion_ids=["business_days_deadline_calc", "unix_epoch_iso_converter"],
    steps=[{"id": "main", "title": "Birth or Launch Date", "subtitle": "Computes 10,000-day and 1,000-week milestone dates.", "controls": [{"name": "iso_date", "label": "Date (YYYY-MM-DD)", "kind": "text_input", "default": "1996-08-14", "required": True}]}],
    fine_tune=[],
)
def run_age_milestone_date_span(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("age_milestone_date_span", "Exact Age, Day-of-Week & Milestone Tracker", "everyday_productivity", ctx, params, files)

@register_tool(
    id="list_randomizer_team_shuffler",
    name="Fair Team Shuffler & Raffle Picker",
    short_pitch="Deterministically or randomly shuffle participants into balanced teams or draw unbiased winners with transparent audit seed.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["randomizer", "team generator", "shuffle", "raffle", "picker", "everyday"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Shuffle Teams",
    companion_ids=["decision_weighted_scorecard", "smart_text_cleaner_deduper"],
    steps=[{"id": "main", "title": "Participant List & Team Count", "subtitle": "Uses Fisher-Yates shuffle for mathematically unbiased distribution.", "controls": [{"name": "names", "label": "Participants (one per line)", "kind": "prompt_box", "default": "Alex\nMaya\nOmar\nSofia\nLiam\nZara\nNoah\nElena"}, {"name": "teams", "label": "Number of Teams", "kind": "slider", "default": 2, "min_value": 2, "max_value": 8, "step": 1}]}],
    fine_tune=[],
)
def run_list_randomizer_team_shuffler(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("list_randomizer_team_shuffler", "Fair Team Shuffler & Raffle Picker", "everyday_productivity", ctx, params, files)

@register_tool(
    id="aspect_paper_size_iso_ref",
    name="ISO A-Series & US Paper Size Reference",
    short_pitch="Look up exact mm, cm, inches, and 300-DPI pixel dimensions for A0–A6, US Letter, Legal.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["a4", "letter", "paper size", "iso 216", "print", "dimensions"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Inspect Specs",
    companion_ids=["print_dpi_megapixel_calc", "universal_unit_converter"],
    steps=[{"id": "main", "title": "Standard Sheet Format", "subtitle": "Includes 300 DPI print pixel targets and bleed margins.", "controls": [{"name": "paper", "label": "Paper Standard", "kind": "chip_select", "default": "A4", "options": [{"value": "A4", "label": "ISO A4 (210×297 mm)"}, {"value": "A3", "label": "ISO A3 (297×420 mm)"}, {"value": "A5", "label": "ISO A5 (148×210 mm)"}, {"value": "LETTER", "label": "US Letter (8.5×11 in)"}, {"value": "LEGAL", "label": "US Legal (8.5×14 in)"}]}]}],
    fine_tune=[],
)
def run_aspect_paper_size_iso_ref(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("aspect_paper_size_iso_ref", "ISO A-Series & US Paper Size Reference", "everyday_productivity", ctx, params, files)

@register_tool(
    id="habit_streak_consistency_calc",
    name="Habit Consistency & 1% Compounding Tracker",
    short_pitch="Calculate adherence percentage, missed-day recovery budget, and annual repetition count for any daily or weekly habit.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["habit", "streak", "consistency", "goals", "productivity", "tracker"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Analyze Consistency",
    companion_ids=["pomodoro_deep_work_planner", "eisenhower_priority_matrix_html"],
    steps=[{"id": "main", "title": "Weekly Frequency & Logged Days", "subtitle": "Focuses on sustainable 85%+ adherence instead of fragile all-or-nothing streaks.", "controls": [{"name": "target_per_week", "label": "Target Days / Week", "kind": "slider", "default": 5, "min_value": 1, "max_value": 7, "step": 1}, {"name": "completed_30d", "label": "Completed in Last 30 Days", "kind": "slider", "default": 19, "min_value": 0, "max_value": 30, "step": 1}]}],
    fine_tune=[],
)
def run_habit_streak_consistency_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("habit_streak_consistency_calc", "Habit Consistency & 1% Compounding Tracker", "everyday_productivity", ctx, params, files)

@register_tool(
    id="ascii_box_table_formatter",
    name="Clean ASCII & Markdown Table Formatter",
    short_pitch="Convert raw CSV or pipe-delimited rows into perfectly padded monospace ASCII box tables and aligned.",
    category="everyday_productivity",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["ascii table", "markdown table", "formatter", "cli", "docs", "productivity"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Format Table",
    companion_ids=["markdown_linter_toc_studio", "smart_text_cleaner_deduper"],
    steps=[{"id": "main", "title": "CSV Rows to Align", "subtitle": "Auto-calculates column widths for crisp terminal or README pasting.", "controls": [{"name": "csv_rows", "label": "Rows (comma-separated)", "kind": "prompt_box", "default": "Service, Region, Latency, Status\nAPI Gateway, us-east, 18ms, Healthy\nWorker Pool, eu-west, 24ms, Healthy\nEdge Cache, ap-south, 11ms, Healthy"}]}],
    fine_tune=[],
)
def run_ascii_box_table_formatter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("ascii_box_table_formatter", "Clean ASCII & Markdown Table Formatter", "everyday_productivity", ctx, params, files)
