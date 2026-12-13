"""
Category 24: Finance, Business & E-Commerce Math (tools/finance_business_math.py).
20 registered plugin tools powering Finance, Business & E-Commerce Math.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="saas_mrr_ltv_cac_engine",
    name="SaaS MRR, Churn, LTV/CAC Engine",
    short_pitch="Compute ARR, Gross-Margin-Adjusted LTV, LTV:CAC ratio, and CAC payback months with SaaS benchmark grading.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["saas", "mrr", "arr", "ltv", "cac", "churn", "unit economics"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Economics",
    companion_ids=["rule_of_40_saas_grader", "saas_net_dollar_retention"],
    steps=[{"id": "main", "title": "Unit Economics Inputs", "subtitle": "Benchmarks LTV:CAC (>=3x) and CAC payback (<=12 mo).", "controls": [{"name": "arpa", "label": "Monthly ARPA ($)", "kind": "slider", "default": 99, "min_value": 10, "max_value": 2000, "step": 5, "unit": "$"}, {"name": "customers", "label": "Active Customers", "kind": "slider", "default": 240, "min_value": 5, "max_value": 5000, "step": 5}, {"name": "churn_pct", "label": "Monthly Logo Churn (%)", "kind": "slider", "default": 3, "min_value": 1, "max_value": 25, "step": 1, "unit": "%"}, {"name": "cac", "label": "Customer Acquisition Cost ($)", "kind": "slider", "default": 480, "min_value": 20, "max_value": 10000, "step": 20, "unit": "$"}]}],
    fine_tune=[],
)
def run_saas_mrr_ltv_cac_engine(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("saas_mrr_ltv_cac_engine", "SaaS MRR, Churn, LTV/CAC Engine", "finance_business_math", ctx, params, files)

@register_tool(
    id="loan_emi_amortization_engine",
    name="Loan EMI & Amortization Schedule Lab",
    short_pitch="Calculate exact monthly EMI payment, total interest paid, and year-by-year amortization schedule with principal/interest SVG chart.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["loan", "emi", "mortgage", "amortization", "interest", "finance"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate EMI",
    companion_ids=["compound_interest_growth_svg", "npv_irr_project_evaluator"],
    steps=[{"id": "main", "title": "Loan Principal, Rate & Term", "subtitle": "Uses exact reducing-balance compounding formula.", "controls": [{"name": "principal", "label": "Loan Principal ($)", "kind": "slider", "default": 250000, "min_value": 5000, "max_value": 2000000, "step": 5000, "unit": "$"}, {"name": "annual_rate", "label": "Annual Interest Rate (%)", "kind": "slider", "default": 6.5, "min_value": 1, "max_value": 24, "step": 0.25, "unit": "%"}, {"name": "years", "label": "Loan Term (Years)", "kind": "slider", "default": 15, "min_value": 1, "max_value": 30, "step": 1, "unit": "yr"}]}],
    fine_tune=[],
)
def run_loan_emi_amortization_engine(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("loan_emi_amortization_engine", "Loan EMI & Amortization Schedule Lab", "finance_business_math", ctx, params, files)

@register_tool(
    id="profit_margin_markup_breakeven",
    name="Profit Margin, Markup & Break-Even",
    short_pitch="Compute gross profit, margin %, markup %, contribution margin, and exact monthly break-even unit volume.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["profit margin", "markup", "break even", "pricing", "ecommerce"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate",
    companion_ids=["discount_impact_margin_lab", "ecommerce_roas_mer_calc"],
    steps=[{"id": "main", "title": "Unit Cost, Price & Fixed Costs", "subtitle": "Clearly separates gross margin % from markup %.", "controls": [{"name": "unit_cost", "label": "Unit COGS ($)", "kind": "slider", "default": 28, "min_value": 1, "max_value": 1000, "step": 1, "unit": "$"}, {"name": "unit_price", "label": "Selling Price ($)", "kind": "slider", "default": 79, "min_value": 5, "max_value": 2000, "step": 1, "unit": "$"}, {"name": "fixed_costs", "label": "Monthly Fixed Overhead ($)", "kind": "slider", "default": 8500, "min_value": 500, "max_value": 100000, "step": 500, "unit": "$"}]}],
    fine_tune=[],
)
def run_profit_margin_markup_breakeven(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("profit_margin_markup_breakeven", "Profit Margin, Markup & Break-Even", "finance_business_math", ctx, params, files)

@register_tool(
    id="compound_interest_growth_svg",
    name="Compound Growth & Contribution SVG",
    short_pitch="Project long-term compound investment growth with monthly contributions and render a visual principal-vs-interest SVG chart.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["compound interest", "investment", "growth", "svg", "finance"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Project Growth",
    companion_ids=["cagr_investment_return_calc", "emergency_fund_savings_calc"],
    steps=[{"id": "main", "title": "Principal, Monthly Deposit & Rate", "subtitle": "Shows exact breakdown between total deposits and compound earnings.", "controls": [{"name": "initial", "label": "Initial Deposit ($)", "kind": "slider", "default": 10000, "min_value": 0, "max_value": 500000, "step": 1000, "unit": "$"}, {"name": "monthly", "label": "Monthly Contribution ($)", "kind": "slider", "default": 750, "min_value": 0, "max_value": 10000, "step": 50, "unit": "$"}, {"name": "annual_pct", "label": "Expected Annual Return (%)", "kind": "slider", "default": 8, "min_value": 1, "max_value": 20, "step": 0.5, "unit": "%"}, {"name": "years", "label": "Horizon (Years)", "kind": "slider", "default": 15, "min_value": 1, "max_value": 40, "step": 1, "unit": "yr"}]}],
    fine_tune=[],
)
def run_compound_interest_growth_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("compound_interest_growth_svg", "Compound Growth & Contribution SVG", "finance_business_math", ctx, params, files)

@register_tool(
    id="startup_burn_runway_planner",
    name="Startup Cash Burn & Runway Planner",
    short_pitch="Calculate gross burn, net monthly burn, zero-cash date, and runway extension sensitivity for startups.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["runway", "burn rate", "startup", "cashflow", "finance"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Runway",
    companion_ids=["saas_mrr_ltv_cac_engine", "cap_table_dilution_modeler"],
    steps=[{"id": "main", "title": "Cash Balance & Monthly Flows", "subtitle": "Models exact months to zero-cash and default-alive gap.", "controls": [{"name": "cash", "label": "Cash on Hand ($)", "kind": "slider", "default": 480000, "min_value": 10000, "max_value": 10000000, "step": 10000, "unit": "$"}, {"name": "monthly_rev", "label": "Monthly Revenue ($)", "kind": "slider", "default": 32000, "min_value": 0, "max_value": 500000, "step": 2000, "unit": "$"}, {"name": "monthly_exp", "label": "Monthly Operating Spend ($)", "kind": "slider", "default": 68000, "min_value": 5000, "max_value": 800000, "step": 2000, "unit": "$"}]}],
    fine_tune=[],
)
def run_startup_burn_runway_planner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("startup_burn_runway_planner", "Startup Cash Burn & Runway Planner", "finance_business_math", ctx, params, files)

@register_tool(
    id="ecommerce_roas_mer_calc",
    name="E-Commerce ROAS, AOV & Net Profit",
    short_pitch="Calculate break-even ROAS, actual ROAS, contribution profit per order, and paid ad profitability.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["roas", "ecommerce", "aov", "ads", "profit", "mer"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Profit",
    companion_ids=["profit_margin_markup_breakeven", "stripe_payment_fee_pass"],
    steps=[{"id": "main", "title": "Order & Ad Spend Metrics", "subtitle": "Prevents scaling unprofitable ad campaigns that look good on vanity ROAS.", "controls": [{"name": "aov", "label": "Average Order Value ($)", "kind": "slider", "default": 95, "min_value": 10, "max_value": 1000, "step": 5, "unit": "$"}, {"name": "cogs_pct", "label": "COGS + Shipping (%)", "kind": "slider", "default": 38, "min_value": 5, "max_value": 85, "step": 1, "unit": "%"}, {"name": "ad_cpa", "label": "Paid Ad CPA / Order ($)", "kind": "slider", "default": 26, "min_value": 1, "max_value": 300, "step": 1, "unit": "$"}]}],
    fine_tune=[],
)
def run_ecommerce_roas_mer_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("ecommerce_roas_mer_calc", "E-Commerce ROAS, AOV & Net Profit", "finance_business_math", ctx, params, files)

@register_tool(
    id="saas_net_dollar_retention",
    name="Net Dollar Retention (NDR / GRR) Lab",
    short_pitch="Compute Gross Revenue Retention (GRR) and Net Dollar Retention (NDR) from starting MRR, expansion, contraction.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["ndr", "nrr", "grr", "saas", "retention", "expansion"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute GRR",
    companion_ids=["saas_mrr_ltv_cac_engine", "cohort_retention_matrix_svg"],
    steps=[{"id": "main", "title": "Monthly Cohort MRR Movements", "subtitle": "Benchmarks elite >110% NDR expansion performance.", "controls": [{"name": "start_mrr", "label": "Starting MRR ($)", "kind": "slider", "default": 50000, "min_value": 1000, "max_value": 1000000, "step": 1000, "unit": "$"}, {"name": "expansion", "label": "Expansion MRR ($)", "kind": "slider", "default": 6500, "min_value": 0, "max_value": 200000, "step": 500, "unit": "$"}, {"name": "churn_contraction", "label": "Churned + Contraction MRR ($)", "kind": "slider", "default": 2800, "min_value": 0, "max_value": 200000, "step": 200, "unit": "$"}]}],
    fine_tune=[],
)
def run_saas_net_dollar_retention(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("saas_net_dollar_retention", "Net Dollar Retention (NDR / GRR) Lab", "finance_business_math", ctx, params, files)

@register_tool(
    id="rule_of_40_saas_grader",
    name="SaaS Rule of 40 Efficiency Grader",
    short_pitch="Evaluate YoY revenue growth % plus Free Cash Flow margin % against the institutional SaaS.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["rule of 40", "saas", "growth", "fcf", "valuation"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Grade 40",
    companion_ids=["saas_mrr_ltv_cac_engine", "startup_burn_runway_planner"],
    steps=[{"id": "main", "title": "Growth & Cash Margin", "subtitle": "Scores balanced durable SaaS performance.", "controls": [{"name": "yoy_growth", "label": "YoY Revenue Growth (%)", "kind": "slider", "default": 42, "min_value": -20, "max_value": 200, "step": 2, "unit": "%"}, {"name": "fcf_margin", "label": "Operating / FCF Margin (%)", "kind": "slider", "default": 8, "min_value": -80, "max_value": 60, "step": 2, "unit": "%"}]}],
    fine_tune=[],
)
def run_rule_of_40_saas_grader(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("rule_of_40_saas_grader", "SaaS Rule of 40 Efficiency Grader", "finance_business_math", ctx, params, files)

@register_tool(
    id="discount_impact_margin_lab",
    name="Discount Margin-Erosion Calculator",
    short_pitch="Calculate how much additional sales volume is required to earn the exact same gross profit.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["discount", "margin", "pricing", "sales", "profit"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Analyze Cost",
    companion_ids=["profit_margin_markup_breakeven", "pricing_elasticity_revenue"],
    steps=[{"id": "main", "title": "Baseline Margin & Proposed Discount", "subtitle": "Reveals why a 20% discount on a 40% margin requires +100% extra volume.", "controls": [{"name": "margin_pct", "label": "Current Gross Margin (%)", "kind": "slider", "default": 45, "min_value": 10, "max_value": 90, "step": 1, "unit": "%"}, {"name": "discount_pct", "label": "Proposed Discount (%)", "kind": "slider", "default": 15, "min_value": 2, "max_value": 50, "step": 1, "unit": "%"}]}],
    fine_tune=[],
)
def run_discount_impact_margin_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("discount_impact_margin_lab", "Discount Margin-Erosion Calculator", "finance_business_math", ctx, params, files)

@register_tool(
    id="subscription_annual_prepay",
    name="Annual vs Monthly Prepay Cashflow",
    short_pitch="Compare upfront annual plan cash inflow and churn reduction against offering 2 months free (16.7% discount).",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["annual billing", "prepay", "saas", "cashflow", "discount"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Model Prepay",
    companion_ids=["saas_mrr_ltv_cac_engine", "discount_impact_margin_lab"],
    steps=[{"id": "main", "title": "Plan Pricing & Conversion", "subtitle": "Quantifies immediate runway boost from annual upgrades.", "controls": [{"name": "monthly_price", "label": "Monthly Plan ($)", "kind": "slider", "default": 49, "min_value": 5, "max_value": 500, "step": 1, "unit": "$"}, {"name": "free_months", "label": "Free Months on Annual", "kind": "slider", "default": 2, "min_value": 0, "max_value": 4, "step": 1}, {"name": "upgraders", "label": "Customers Upgrading", "kind": "slider", "default": 50, "min_value": 1, "max_value": 1000, "step": 5}]}],
    fine_tune=[],
)
def run_subscription_annual_prepay(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("subscription_annual_prepay", "Annual vs Monthly Prepay Cashflow", "finance_business_math", ctx, params, files)

@register_tool(
    id="payroll_fully_loaded_cost",
    name="Fully Loaded Employee Cost Estimator",
    short_pitch="Calculate total annual employer cost including base salary, payroll taxes, healthcare benefits, and equipment overhead.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["payroll", "hiring", "salary", "overhead", "finance"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Cost",
    companion_ids=["startup_burn_runway_planner", "retainer_margin_profit_model"],
    steps=[{"id": "main", "title": "Compensation & Burden Rate", "subtitle": "Helps founders budget accurately before opening headcount.", "controls": [{"name": "base_salary", "label": "Annual Base Salary ($)", "kind": "slider", "default": 120000, "min_value": 25000, "max_value": 350000, "step": 5000, "unit": "$"}, {"name": "burden_pct", "label": "Taxes & Benefits Load (%)", "kind": "slider", "default": 22, "min_value": 8, "max_value": 45, "step": 1, "unit": "%"}]}],
    fine_tune=[],
)
def run_payroll_fully_loaded_cost(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("payroll_fully_loaded_cost", "Fully Loaded Employee Cost Estimator", "finance_business_math", ctx, params, files)

@register_tool(
    id="cagr_investment_return_calc",
    name="CAGR & Real Inflation Return Calc",
    short_pitch="Compute Compound Annual Growth Rate (CAGR) and real inflation-adjusted return over any multi-year holding period.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["cagr", "return", "inflation", "investment", "finance"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate CAGR",
    companion_ids=["compound_interest_growth_svg", "npv_irr_project_evaluator"],
    steps=[{"id": "main", "title": "Start Value, End Value & Years", "subtitle": "Adjusts nominal CAGR cleanly using the Fisher equation.", "controls": [{"name": "start_val", "label": "Starting Value ($)", "kind": "slider", "default": 50000, "min_value": 1000, "max_value": 1000000, "step": 1000, "unit": "$"}, {"name": "end_val", "label": "Ending Value ($)", "kind": "slider", "default": 135000, "min_value": 1000, "max_value": 5000000, "step": 1000, "unit": "$"}, {"name": "years", "label": "Years Held", "kind": "slider", "default": 6, "min_value": 1, "max_value": 40, "step": 1, "unit": "yr"}, {"name": "inflation_pct", "label": "Avg. Inflation (%)", "kind": "slider", "default": 3, "min_value": 0, "max_value": 12, "step": 0.5, "unit": "%"}]}],
    fine_tune=[],
)
def run_cagr_investment_return_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cagr_investment_return_calc", "CAGR & Real Inflation Return Calc", "finance_business_math", ctx, params, files)

@register_tool(
    id="vat_sales_tax_reverse_calc",
    name="Inclusive / Exclusive VAT & Tax Calc",
    short_pitch="Compute both tax-exclusive -> gross totals and reverse-extract net amount + VAT from a tax-inclusive.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["vat", "gst", "sales tax", "reverse tax", "invoice"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Tax",
    companion_ids=["client_invoice_receipt_studio", "stripe_payment_fee_pass"],
    steps=[{"id": "main", "title": "Amount & Tax Percentage", "subtitle": "Shows both forward add-tax and reverse extract-tax results simultaneously.", "controls": [{"name": "amount", "label": "Amount ($)", "kind": "slider", "default": 1200, "min_value": 10, "max_value": 50000, "step": 10, "unit": "$"}, {"name": "tax_pct", "label": "VAT / Tax Rate (%)", "kind": "slider", "default": 20, "min_value": 1, "max_value": 30, "step": 0.5, "unit": "%"}]}],
    fine_tune=[],
)
def run_vat_sales_tax_reverse_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("vat_sales_tax_reverse_calc", "Inclusive / Exclusive VAT & Tax Calc", "finance_business_math", ctx, params, files)

@register_tool(
    id="npv_irr_project_evaluator",
    name="Project NPV & Payback Period Lab",
    short_pitch="Evaluate capital project Net Present Value (NPV), profitability index, and undiscounted payback period from annual cashflows.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["npv", "payback", "dcf", "capital budgeting", "finance"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Evaluate NPV",
    companion_ids=["cagr_investment_return_calc", "loan_emi_amortization_engine"],
    steps=[{"id": "main", "title": "Initial Outlay & Cashflows", "subtitle": "Discounts future cashflows cleanly at your hurdle rate.", "controls": [{"name": "initial_cost", "label": "Initial Investment ($)", "kind": "slider", "default": 50000, "min_value": 1000, "max_value": 1000000, "step": 1000, "unit": "$"}, {"name": "discount_pct", "label": "Discount / Hurdle Rate (%)", "kind": "slider", "default": 10, "min_value": 1, "max_value": 30, "step": 1, "unit": "%"}, {"name": "cashflows", "label": "Annual Cashflows (comma-separated)", "kind": "text_input", "default": "18000, 22000, 25000, 28000", "required": True}]}],
    fine_tune=[],
)
def run_npv_irr_project_evaluator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("npv_irr_project_evaluator", "Project NPV & Payback Period Lab", "finance_business_math", ctx, params, files)

@register_tool(
    id="inventory_eoq_reorder_calc",
    name="Inventory Reorder Point & EOQ Calc",
    short_pitch="Calculate Economic Order Quantity (EOQ) and safety-stock Reorder Point (ROP) for e-commerce and physical inventory.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["inventory", "eoq", "reorder point", "supply chain", "ecommerce"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate ROP",
    companion_ids=["ecommerce_roas_mer_calc", "profit_margin_markup_breakeven"],
    steps=[{"id": "main", "title": "Demand & Lead-Time Metrics", "subtitle": "Uses Wilson’s EOQ formula `sqrt(2DS / H)`.", "controls": [{"name": "annual_demand", "label": "Annual Unit Demand", "kind": "slider", "default": 6000, "min_value": 100, "max_value": 100000, "step": 100}, {"name": "order_cost", "label": "Fixed Order Cost ($)", "kind": "slider", "default": 120, "min_value": 10, "max_value": 2000, "step": 10, "unit": "$"}, {"name": "holding_cost", "label": "Annual Holding Cost / Unit ($)", "kind": "slider", "default": 6, "min_value": 1, "max_value": 200, "step": 1, "unit": "$"}, {"name": "lead_days", "label": "Supplier Lead Time (Days)", "kind": "slider", "default": 14, "min_value": 1, "max_value": 90, "step": 1, "unit": "d"}]}],
    fine_tune=[],
)
def run_inventory_eoq_reorder_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("inventory_eoq_reorder_calc", "Inventory Reorder Point & EOQ Calc", "finance_business_math", ctx, params, files)

@register_tool(
    id="pricing_elasticity_revenue",
    name="Price Change Volume Break-Even Lab",
    short_pitch="Determine how much customer churn you can absorb after a price increase.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["pricing", "elasticity", "margin", "saas", "revenue"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Model Increase",
    companion_ids=["discount_impact_margin_lab", "profit_margin_markup_breakeven"],
    steps=[{"id": "main", "title": "Current Margin & Price Lift", "subtitle": "Quantifies exact volume cushion on price increases.", "controls": [{"name": "margin_pct", "label": "Current Gross Margin (%)", "kind": "slider", "default": 75, "min_value": 15, "max_value": 95, "step": 5, "unit": "%"}, {"name": "increase_pct", "label": "Price Increase (%)", "kind": "slider", "default": 15, "min_value": 2, "max_value": 50, "step": 1, "unit": "%"}]}],
    fine_tune=[],
)
def run_pricing_elasticity_revenue(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("pricing_elasticity_revenue", "Price Change Volume Break-Even Lab", "finance_business_math", ctx, params, files)

@register_tool(
    id="cap_table_dilution_modeler",
    name="Seed / Series A Cap Table Dilution",
    short_pitch="Compute post-money valuation, investor ownership %, and founder dilution for a priced equity round.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["cap table", "dilution", "valuation", "fundraising", "startup"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Model Dilution",
    companion_ids=["startup_burn_runway_planner", "rule_of_40_saas_grader"],
    steps=[{"id": "main", "title": "Round Valuation & Raise", "subtitle": "Calculates exact pre-money, post-money, and option pool dilution.", "controls": [{"name": "pre_money", "label": "Pre-Money Valuation ($M)", "kind": "slider", "default": 8, "min_value": 1, "max_value": 100, "step": 0.5, "unit": "M"}, {"name": "raise_m", "label": "New Investment ($M)", "kind": "slider", "default": 2, "min_value": 0.25, "max_value": 50, "step": 0.25, "unit": "M"}, {"name": "option_pool", "label": "New Option Pool (%)", "kind": "slider", "default": 10, "min_value": 0, "max_value": 25, "step": 1, "unit": "%"}]}],
    fine_tune=[],
)
def run_cap_table_dilution_modeler(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cap_table_dilution_modeler", "Seed / Series A Cap Table Dilution", "finance_business_math", ctx, params, files)

@register_tool(
    id="stripe_payment_fee_pass",
    name="Payment Processing Fee & Net Calc",
    short_pitch="Calculate card processing fees, net payout received, and exact gross-up invoice amount to net your.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["stripe", "fees", "payment", "gross up", "invoice"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Payout",
    companion_ids=["client_invoice_receipt_studio", "vat_sales_tax_reverse_calc"],
    steps=[{"id": "main", "title": "Charge Amount & Fee Rate", "subtitle": "Computes both net received and exact fee-covered invoice total.", "controls": [{"name": "amount", "label": "Target Amount ($)", "kind": "slider", "default": 1000, "min_value": 10, "max_value": 50000, "step": 10, "unit": "$"}, {"name": "fee_pct", "label": "Card Fee (%)", "kind": "slider", "default": 2.9, "min_value": 0.5, "max_value": 6, "step": 0.1, "unit": "%"}]}],
    fine_tune=[],
)
def run_stripe_payment_fee_pass(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("stripe_payment_fee_pass", "Payment Processing Fee & Net Calc", "finance_business_math", ctx, params, files)

@register_tool(
    id="emergency_fund_savings_calc",
    name="Savings Goal & Target Date Planner",
    short_pitch="Compute exact months to reach a cash reserve or down-payment goal with monthly savings.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["savings", "emergency fund", "goal", "apy", "personal finance"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Plan Timeline",
    companion_ids=["compound_interest_growth_svg", "currency_budget_allocator"],
    steps=[{"id": "main", "title": "Target & Monthly Savings", "subtitle": "Calculates exact completion timeline with monthly compounding.", "controls": [{"name": "goal", "label": "Savings Target ($)", "kind": "slider", "default": 30000, "min_value": 1000, "max_value": 500000, "step": 1000, "unit": "$"}, {"name": "current", "label": "Current Balance ($)", "kind": "slider", "default": 6000, "min_value": 0, "max_value": 250000, "step": 500, "unit": "$"}, {"name": "monthly", "label": "Monthly Deposit ($)", "kind": "slider", "default": 1200, "min_value": 50, "max_value": 20000, "step": 50, "unit": "$"}]}],
    fine_tune=[],
)
def run_emergency_fund_savings_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("emergency_fund_savings_calc", "Savings Goal & Target Date Planner", "finance_business_math", ctx, params, files)

@register_tool(
    id="currency_budget_allocator",
    name="50/30/20 & Operating Budget Split",
    short_pitch="Allocate monthly net income or business revenue cleanly across Essentials, Growth/Wants, and Reserve/Savings buckets.",
    category="finance_business_math",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["budget", "50/30/20", "allocation", "cashflow", "finance"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Allocate Budget",
    companion_ids=["emergency_fund_savings_calc", "startup_burn_runway_planner"],
    steps=[{"id": "main", "title": "Monthly Net Income & Profile", "subtitle": "Supports personal 50/30/20 and small-business Profit-First splits.", "controls": [{"name": "income", "label": "Monthly Net Income ($)", "kind": "slider", "default": 8500, "min_value": 500, "max_value": 100000, "step": 250, "unit": "$"}, {"name": "template", "label": "Allocation Framework", "kind": "chip_select", "default": "50_30_20", "options": [{"value": "50_30_20", "label": "50% Needs / 30% Wants / 20% Save"}, {"value": "biz_pf", "label": "50% Ops / 25% Tax / 15% Owner / 10% Profit"}]}]}],
    fine_tune=[],
)
def run_currency_budget_allocator(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("currency_budget_allocator", "50/30/20 & Operating Budget Split", "finance_business_math", ctx, params, files)
