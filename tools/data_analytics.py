"""
Category 23: Data Science, CSV & Analytics (tools/data_analytics.py).
20 registered plugin tools powering Data Science, CSV & Analytics.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="dataset_quality_profiler",
    name="CSV Dataset Quality & Anomaly Profiler",
    short_pitch="Drop or paste CSV data to profile column types, missing/null rates, unique cardinalities, and duplicate rows.",
    category="data_analytics",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["csv", "profiler", "data quality", "nulls", "analytics"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Profile Quality",
    companion_ids=["csv_deduplicator_cleaner", "csv_pivot_aggregator_engine"],
    steps=[{"id": "main", "title": "Drop CSV File or Paste Rows", "subtitle": "Computes completeness score and per-column summary table.", "controls": [{"name": "file", "label": "CSV File (Optional)", "kind": "drop_zone", "accept": ".csv,.txt"}, {"name": "csv_text", "label": "CSV Data", "kind": "prompt_box", "default": "id,plan,mrr,country\n1,pro,49,US\n2,starter,0,UK\n3,pro,49,US\n4,team,,DE\n3,pro,49,US"}]}],
    fine_tune=[],
)
def run_dataset_quality_profiler(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("dataset_quality_profiler", "CSV Dataset Quality & Anomaly Profiler", "data_analytics", ctx, params, files)

@register_tool(
    id="csv_json_sql_multi_converter",
    name="CSV / JSON / Markdown / SQL Converter",
    short_pitch="Convert dropped or pasted CSV tables simultaneously into JSON arrays, Markdown tables, and SQL INSERTs.",
    category="data_analytics",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["csv", "json", "markdown", "sql", "convert"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Convert Formats",
    companion_ids=["dataset_quality_profiler", "json_array_to_csv_flattener"],
    steps=[{"id": "main", "title": "Drop CSV or Paste Table", "subtitle": "Preserves column headers and escapes quotes safely.", "controls": [{"name": "file", "label": "CSV File (Optional)", "kind": "drop_zone", "accept": ".csv"}, {"name": "csv_text", "label": "CSV Input", "kind": "prompt_box", "default": "region,orders,revenue\nNorth,142,18400\nWest,198,26100\nEurope,124,15900"}]}],
    fine_tune=[],
)
def run_csv_json_sql_multi_converter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("csv_json_sql_multi_converter", "CSV / JSON / Markdown / SQL Converter", "data_analytics", ctx, params, files)

@register_tool(
    id="summary_stats_percentiles_lab",
    name="Mean, Median, StdDev & P95 Stats Lab",
    short_pitch="Compute exact count, min, max, mean, median, sample/population standard deviation, and P90/P95/P99 percentiles.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["statistics", "mean", "median", "stddev", "p95", "percentiles"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Stats",
    companion_ids=["outlier_iqr_zscore_detector", "histogram_bin_chart_svg"],
    steps=[{"id": "main", "title": "Numeric Series", "subtitle": "Paste comma- or newline-separated numbers.", "controls": [{"name": "numbers", "label": "Numeric Values", "kind": "prompt_box", "default": "12, 15, 14, 18, 22, 19, 16, 48, 21, 17, 15, 25, 19, 14, 31", "required": True}]}],
    fine_tune=[],
)
def run_summary_stats_percentiles_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("summary_stats_percentiles_lab", "Mean, Median, StdDev & P95 Stats Lab", "data_analytics", ctx, params, files)

@register_tool(
    id="csv_pivot_aggregator_engine",
    name="Interactive CSV Group-By Pivot Engine",
    short_pitch="Group CSV rows by any categorical column and compute count, sum, average, min, and max.",
    category="data_analytics",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["pivot", "group by", "csv", "aggregate", "sum", "analytics"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Run Aggregation",
    companion_ids=["dataset_quality_profiler", "pareto_80_20_ranker"],
    steps=[{"id": "main", "title": "Drop CSV & Choose Columns", "subtitle": "Produces clean aggregated Markdown and CSV summary tables.", "controls": [{"name": "file", "label": "CSV File (Optional)", "kind": "drop_zone", "accept": ".csv"}, {"name": "csv_text", "label": "CSV Dataset", "kind": "prompt_box", "default": "channel,revenue\nOrganic,4200\nPaid,3100\nOrganic,5100\nReferral,2400\nPaid,2800"}, {"name": "group_col", "label": "Group-By Column", "kind": "text_input", "default": "channel"}, {"name": "metric_col", "label": "Numeric Metric Column", "kind": "text_input", "default": "revenue"}]}],
    fine_tune=[],
)
def run_csv_pivot_aggregator_engine(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("csv_pivot_aggregator_engine", "Interactive CSV Group-By Pivot Engine", "data_analytics", ctx, params, files)

@register_tool(
    id="side_by_side_html_text_diff",
    name="Side-by-Side HTML Diff Viewer",
    short_pitch="Compare two text blocks or configs and render a clean color-coded side-by-side HTML diff report.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["diff", "compare", "html", "side by side", "text"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Render Diff",
    companion_ids=["contract_clause_diff_auditor", "api_contract_json_differ"],
    steps=[{"id": "main", "title": "Left (Before) vs Right (After)", "subtitle": "Highlights exact added, removed, and unchanged lines.", "controls": [{"name": "left_text", "label": "Original Text", "kind": "prompt_box", "default": "timeout_ms=3000\nmax_retries=2\ncache_enabled=false\nlog_level=debug", "required": True}, {"name": "right_text", "label": "Updated Text", "kind": "prompt_box", "default": "timeout_ms=5000\nmax_retries=4\ncache_enabled=true\nlog_level=info", "required": True}]}],
    fine_tune=[],
)
def run_side_by_side_html_text_diff(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("side_by_side_html_text_diff", "Side-by-Side HTML Diff Viewer", "data_analytics", ctx, params, files)

@register_tool(
    id="csv_deduplicator_cleaner",
    name="CSV Deduplicator & Whitespace Cleaner",
    short_pitch="Remove exact duplicate rows, trim cell whitespace, and drop blank lines from CSV datasets.",
    category="data_analytics",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["deduplicate", "csv", "clean", "trim", "data"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Clean CSV",
    companion_ids=["dataset_quality_profiler", "csv_json_sql_multi_converter"],
    steps=[{"id": "main", "title": "Drop or Paste CSV", "subtitle": "Reports exact rows removed and exports clean CSV.", "controls": [{"name": "file", "label": "CSV File (Optional)", "kind": "drop_zone", "accept": ".csv"}, {"name": "csv_text", "label": "Raw CSV", "kind": "prompt_box", "default": "email,tier\n alex@example.com , pro \nsam@example.com,starter\nalex@example.com,pro\n\njordan@example.com,team"}]}],
    fine_tune=[],
)
def run_csv_deduplicator_cleaner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("csv_deduplicator_cleaner", "CSV Deduplicator & Whitespace Cleaner", "data_analytics", ctx, params, files)

@register_tool(
    id="ab_test_significance_calc",
    name="A/B Test Two-Proportion Z-Test Calc",
    short_pitch="Calculate conversion lift, pooled Z-score, two-tailed p-value, and 95% statistical significance for A/B experiments.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["ab test", "significance", "p-value", "z-test", "conversion"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Evaluate Test",
    companion_ids=["sample_size_power_calculator", "funnel_dropoff_analyzer"],
    steps=[{"id": "main", "title": "Control (A) vs Variant (B)", "subtitle": "Uses exact two-proportion pooled standard error math.", "controls": [{"name": "vis_a", "label": "Control Visitors (A)", "kind": "slider", "default": 5000, "min_value": 100, "max_value": 100000, "step": 100}, {"name": "conv_a", "label": "Control Conversions (A)", "kind": "slider", "default": 220, "min_value": 1, "max_value": 50000, "step": 5}, {"name": "vis_b", "label": "Variant Visitors (B)", "kind": "slider", "default": 5000, "min_value": 100, "max_value": 100000, "step": 100}, {"name": "conv_b", "label": "Variant Conversions (B)", "kind": "slider", "default": 275, "min_value": 1, "max_value": 50000, "step": 5}]}],
    fine_tune=[],
)
def run_ab_test_significance_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("ab_test_significance_calc", "A/B Test Two-Proportion Z-Test Calc", "data_analytics", ctx, params, files)

@register_tool(
    id="correlation_linear_regression",
    name="Pearson r & Linear Regression Lab",
    short_pitch="Fit an ordinary least-squares line `y = mx + b`.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["regression", "pearson", "correlation", "r squared", "statistics"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Fit Model",
    companion_ids=["summary_stats_percentiles_lab", "moving_average_smoother"],
    steps=[{"id": "main", "title": "Paired Points (x,y per line)", "subtitle": "Calculates exact slope, intercept, r, and R².", "controls": [{"name": "pairs_text", "label": "Data Points (x, y per line)", "kind": "prompt_box", "default": "1, 2.4\n2, 4.1\n3, 5.9\n4, 8.2\n5, 9.8\n6, 12.1", "required": True}]}],
    fine_tune=[],
)
def run_correlation_linear_regression(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("correlation_linear_regression", "Pearson r & Linear Regression Lab", "data_analytics", ctx, params, files)

@register_tool(
    id="outlier_iqr_zscore_detector",
    name="IQR & Z-Score Outlier Detector",
    short_pitch="Detect statistical anomalies in any numeric list using Tukey 1.5×IQR fences and |Z| > 2.5 thresholds.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["outliers", "iqr", "z-score", "anomalies", "statistics"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Detect Outliers",
    companion_ids=["summary_stats_percentiles_lab", "histogram_bin_chart_svg"],
    steps=[{"id": "main", "title": "Numeric Observations", "subtitle": "Separates clean inliers from statistical outliers.", "controls": [{"name": "numbers", "label": "Numeric Series", "kind": "prompt_box", "default": "42, 44, 41, 45, 43, 46, 40, 185, 44, 42, 3, 45", "required": True}]}],
    fine_tune=[],
)
def run_outlier_iqr_zscore_detector(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("outlier_iqr_zscore_detector", "IQR & Z-Score Outlier Detector", "data_analytics", ctx, params, files)

@register_tool(
    id="cohort_retention_matrix_svg",
    name="Cohort Retention Heatmap SVG",
    short_pitch="Render a color-scaled SVG cohort retention heatmap directly from CSV retention percentages.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["cohort", "retention", "heatmap", "svg", "saas", "analytics"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Render SVG",
    companion_ids=["funnel_dropoff_analyzer", "saas_net_dollar_retention"],
    steps=[{"id": "main", "title": "Cohort Rows (Label, M0, M1, M2, M3)", "subtitle": "Shades cells cleanly from deep navy to luminous blue.", "controls": [{"name": "cohorts_text", "label": "Cohort Percentages", "kind": "prompt_box", "default": "Jan, 100, 74, 62, 55\nFeb, 100, 78, 66, 60\nMar, 100, 82, 71, 65", "required": True}]}],
    fine_tune=[],
)
def run_cohort_retention_matrix_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cohort_retention_matrix_svg", "Cohort Retention Heatmap SVG", "data_analytics", ctx, params, files)

@register_tool(
    id="funnel_dropoff_analyzer",
    name="Conversion Funnel Drop-Off Analyzer",
    short_pitch="Measure stage-to-stage conversion rates, biggest leak step, and overall end-to-end funnel efficiency.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["funnel", "conversion", "dropoff", "growth", "analytics"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Analyze Leaks",
    companion_ids=["ab_test_significance_calc", "cohort_retention_matrix_svg"],
    steps=[{"id": "main", "title": "Funnel Stages (Stage | Users per line)", "subtitle": "Identifies the exact step losing the most volume.", "controls": [{"name": "stages_text", "label": "Funnel Counts", "kind": "prompt_box", "default": "Landing Visit | 12000\nTool Opened | 5400\nJob Executed | 3100\nArtifact Exported | 2200", "required": True}]}],
    fine_tune=[],
)
def run_funnel_dropoff_analyzer(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("funnel_dropoff_analyzer", "Conversion Funnel Drop-Off Analyzer", "data_analytics", ctx, params, files)

@register_tool(
    id="moving_average_smoother",
    name="Time-Series Moving Average Smoother",
    short_pitch="Compute Simple Moving Average (SMA) and Exponential Moving Average (EMA) series to remove daily noise.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["moving average", "sma", "ema", "time series", "analytics"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Smooth Series",
    companion_ids=["kpi_sparkline_svg_generator", "correlation_linear_regression"],
    steps=[{"id": "main", "title": "Values & Window Size", "subtitle": "Outputs tabular SMA and EMA values cleanly.", "controls": [{"name": "values", "label": "Comma-Separated Series", "kind": "text_input", "default": "102, 118, 95, 130, 142, 128, 155, 168, 160, 179", "required": True}, {"name": "window", "label": "Moving Window (Periods)", "kind": "slider", "default": 3, "min_value": 2, "max_value": 10, "step": 1}]}],
    fine_tune=[],
)
def run_moving_average_smoother(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("moving_average_smoother", "Time-Series Moving Average Smoother", "data_analytics", ctx, params, files)

@register_tool(
    id="sample_size_power_calculator",
    name="Experiment Sample Size Calculator",
    short_pitch="Calculate minimum visitors per variant required for 80% statistical power at 95% confidence.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["sample size", "power", "mde", "ab test", "statistics"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Size",
    companion_ids=["ab_test_significance_calc", "funnel_dropoff_analyzer"],
    steps=[{"id": "main", "title": "Baseline & Minimum Detectable Lift", "subtitle": "Prevents calling underpowered A/B tests too early.", "controls": [{"name": "baseline_pct", "label": "Baseline Conversion (%)", "kind": "slider", "default": 5, "min_value": 1, "max_value": 50, "step": 1, "unit": "%"}, {"name": "rel_lift_pct", "label": "Relative Lift MDE (%)", "kind": "slider", "default": 15, "min_value": 5, "max_value": 50, "step": 1, "unit": "%"}]}],
    fine_tune=[],
)
def run_sample_size_power_calculator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("sample_size_power_calculator", "Experiment Sample Size Calculator", "data_analytics", ctx, params, files)

@register_tool(
    id="histogram_bin_chart_svg",
    name="Distribution Histogram SVG Chart",
    short_pitch="Bucket numeric observations into uniform histogram bins and render a clean vector bar chart SVG.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["histogram", "distribution", "chart", "svg", "data"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Render SVG",
    companion_ids=["summary_stats_percentiles_lab", "kpi_sparkline_svg_generator"],
    steps=[{"id": "main", "title": "Numeric Observations & Bins", "subtitle": "Visualizes skewness and modal clusters instantly.", "controls": [{"name": "numbers", "label": "Numeric Values", "kind": "prompt_box", "default": "12,14,15,15,18,19,20,21,22,22,23,25,27,28,31,34,39,42", "required": True}, {"name": "bins", "label": "Bin Count", "kind": "slider", "default": 6, "min_value": 3, "max_value": 12, "step": 1}]}],
    fine_tune=[],
)
def run_histogram_bin_chart_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("histogram_bin_chart_svg", "Distribution Histogram SVG Chart", "data_analytics", ctx, params, files)

@register_tool(
    id="json_array_to_csv_flattener",
    name="Nested JSON Array-to-CSV Flattener",
    short_pitch="Flatten an array of nested JSON objects into dot-notation columns and export clean RFC-4180 CSV.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["json to csv", "flatten", "etl", "data", "export"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Flatten CSV",
    companion_ids=["csv_json_sql_multi_converter", "json_payload_mapper_studio"],
    steps=[{"id": "main", "title": "Paste JSON Array", "subtitle": "Unrolls nested objects cleanly into `parent.child` CSV columns.", "controls": [{"name": "json_array", "label": "JSON Array", "kind": "prompt_box", "default": "[{\"id\":1,\"user\":{\"name\":\"Alex\",\"tier\":\"pro\"},\"mrr\":49},{\"id\":2,\"user\":{\"name\":\"Sam\",\"tier\":\"team\"},\"mrr\":149}]", "required": True}]}],
    fine_tune=[],
)
def run_json_array_to_csv_flattener(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("json_array_to_csv_flattener", "Nested JSON Array-to-CSV Flattener", "data_analytics", ctx, params, files)

@register_tool(
    id="kpi_sparkline_svg_generator",
    name="Crisp KPI Trend Sparkline SVG",
    short_pitch="Generate a sleek inline vector sparkline SVG with area fill, min/max markers, and period-over-period delta badge.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["sparkline", "kpi", "chart", "svg", "dashboard"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Render SVG",
    companion_ids=["moving_average_smoother", "histogram_bin_chart_svg"],
    steps=[{"id": "main", "title": "Trend Series & Label", "subtitle": "Lightweight inline SVG ready for dashboards and emails.", "controls": [{"name": "label", "label": "Metric Name", "kind": "text_input", "default": "Weekly Active Workspaces", "required": True}, {"name": "series", "label": "Values (comma-separated)", "kind": "text_input", "default": "120, 138, 134, 152, 169, 184, 212", "required": True}, {"name": "accent", "label": "Stroke Color", "kind": "color_picker", "default": "#2563EB"}]}],
    fine_tune=[],
)
def run_kpi_sparkline_svg_generator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("kpi_sparkline_svg_generator", "Crisp KPI Trend Sparkline SVG", "data_analytics", ctx, params, files)

@register_tool(
    id="confusion_matrix_ml_metrics",
    name="ML Precision, Recall & F1 Calculator",
    short_pitch="Calculate Accuracy, Precision, Recall, Specificity, and F1-Score from TP, FP, TN, and FN counts.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["confusion matrix", "f1 score", "precision", "recall", "ml"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Metrics",
    companion_ids=["ab_test_significance_calc", "summary_stats_percentiles_lab"],
    steps=[{"id": "main", "title": "Classification Counts", "subtitle": "Essential diagnostic for imbalanced binary classifiers.", "controls": [{"name": "tp", "label": "True Positives (TP)", "kind": "slider", "default": 86, "min_value": 0, "max_value": 1000, "step": 1}, {"name": "fp", "label": "False Positives (FP)", "kind": "slider", "default": 12, "min_value": 0, "max_value": 1000, "step": 1}, {"name": "fn", "label": "False Negatives (FN)", "kind": "slider", "default": 9, "min_value": 0, "max_value": 1000, "step": 1}, {"name": "tn", "label": "True Negatives (TN)", "kind": "slider", "default": 193, "min_value": 0, "max_value": 1000, "step": 1}]}],
    fine_tune=[],
)
def run_confusion_matrix_ml_metrics(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("confusion_matrix_ml_metrics", "ML Precision, Recall & F1 Calculator", "data_analytics", ctx, params, files)

@register_tool(
    id="pareto_80_20_ranker",
    name="Pareto 80/20 Cumulative Share Ranker",
    short_pitch="Rank categories by impact value and identify the exact vital few driving 80% of total.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["pareto", "80/20", "ranking", "cumulative", "analytics"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Run 80/20",
    companion_ids=["csv_pivot_aggregator_engine", "weighted_decision_matrix"],
    steps=[{"id": "main", "title": "Items (Name | Impact Value per line)", "subtitle": "Sorts descending and marks the 80% cutoff cleanly.", "controls": [{"name": "items_text", "label": "Categories & Values", "kind": "prompt_box", "default": "Checkout Timeout | 420\nSearch Latency | 290\nCSV Export Bug | 140\nEmail Delay | 65\nIcon Clipping | 30", "required": True}]}],
    fine_tune=[],
)
def run_pareto_80_20_ranker(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("pareto_80_20_ranker", "Pareto 80/20 Cumulative Share Ranker", "data_analytics", ctx, params, files)

@register_tool(
    id="weighted_decision_matrix",
    name="Multi-Criteria Weighted Decision Lab",
    short_pitch="Score competing options against weighted criteria to produce an objective ranked decision matrix.",
    category="data_analytics",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["decision matrix", "weighted", "ranking", "product", "analytics"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Score Matrix",
    companion_ids=["pareto_80_20_ranker", "rfp_bid_scoring_matrix"],
    steps=[{"id": "main", "title": "Options (Name | CostScore | SpeedScore | FitScore)", "subtitle": "Applies 30% Cost, 35% Speed, 35% Fit weights transparently.", "controls": [{"name": "options_text", "label": "Candidates (Name | Cost | Speed | Fit out of 10)", "kind": "prompt_box", "default": "Self-Hosted Stack | 9 | 9 | 9\nManaged Cloud PaaS | 6 | 8 | 8\nLegacy Vendor Suite | 4 | 5 | 6", "required": True}]}],
    fine_tune=[],
)
def run_weighted_decision_matrix(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("weighted_decision_matrix", "Multi-Criteria Weighted Decision Lab", "data_analytics", ctx, params, files)

@register_tool(
    id="data_dictionary_schema_md",
    name="Auto-Generated CSV Data Dictionary",
    short_pitch="Infer field types, nullability, sample values, and documentation stubs from any dropped CSV into clean Markdown.",
    category="data_analytics",
    icon="sparkles",
    badge="Drop Canvas",
    keywords=["data dictionary", "schema", "csv", "documentation", "analytics"],
    ui_mode="drop_canvas",
    output_kind="markdown",
    cta_label="Generate Dictionary",
    companion_ids=["dataset_quality_profiler", "sql_ddl_table_migrator"],
    steps=[{"id": "main", "title": "Drop CSV or Paste Sample", "subtitle": "Documents dataset columns automatically for engineering handoffs.", "controls": [{"name": "file", "label": "CSV File (Optional)", "kind": "drop_zone", "accept": ".csv"}, {"name": "csv_text", "label": "CSV Sample", "kind": "prompt_box", "default": "user_id,signup_date,plan,monthly_usd\n101,2026-01-14,pro,49.00\n102,2026-01-19,team,149.00"}]}],
    fine_tune=[],
)
def run_data_dictionary_schema_md(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("data_dictionary_schema_md", "Auto-Generated CSV Data Dictionary", "data_analytics", ctx, params, files)
