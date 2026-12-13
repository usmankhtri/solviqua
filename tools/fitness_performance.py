"""
Category 27: Fitness, Sports & Performance Lab (tools/fitness_performance.py).
20 registered plugin tools powering Fitness, Sports & Performance Lab.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="tdee_mifflin_macro_planner",
    name="Mifflin-St Jeor TDEE & Macro Split Planner",
    short_pitch="Calculate exact BMR, daily Total Daily Energy Expenditure (TDEE), and protein/carb/fat gram targets for cut.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["tdee", "bmr", "macros", "calories", "nutrition", "fitness"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Macros",
    companion_ids=["protein_intake_bodyweight_calc", "water_electrolyte_sweat_calc"],
    steps=[{"id": "main", "title": "Body Metrics & Activity Level", "subtitle": "Uses the clinically validated Mifflin-St Jeor equation.", "controls": [{"name": "sex", "label": "Biological Reference", "kind": "chip_select", "default": "male", "options": [{"value": "male", "label": "Male (+5)"}, {"value": "female", "label": "Female (-161)"}]}, {"name": "weight_kg", "label": "Weight (kg)", "kind": "slider", "default": 76, "min_value": 40, "max_value": 160, "step": 1, "unit": "kg"}, {"name": "height_cm", "label": "Height (cm)", "kind": "slider", "default": 178, "min_value": 140, "max_value": 215, "step": 1, "unit": "cm"}, {"name": "age", "label": "Age (years)", "kind": "slider", "default": 29, "min_value": 16, "max_value": 80, "step": 1}, {"name": "activity", "label": "Activity Multiplier", "kind": "chip_select", "default": "1.55", "options": [{"value": "1.2", "label": "Sedentary (1.2×)"}, {"value": "1.375", "label": "Light 1-3d (1.375×)"}, {"value": "1.55", "label": "Moderate 3-5d (1.55×)"}, {"value": "1.725", "label": "Active 6-7d (1.725×)"}]}]}],
    fine_tune=[],
)
def run_tdee_mifflin_macro_planner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("tdee_mifflin_macro_planner", "Mifflin-St Jeor TDEE & Macro Split Planner", "fitness_performance", ctx, params, files)

@register_tool(
    id="riegel_race_time_predictor",
    name="Riegel Race Time Predictor (5K to Marathon)",
    short_pitch="Predict equivalent finish times and target splits across 5K, 10K, Half Marathon, and Marathon.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["running", "riegel", "5k", "10k", "marathon", "race predictor", "pace"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Predict Times",
    companion_ids=["running_pace_split_converter", "karvonen_hr_zones_lab"],
    steps=[{"id": "main", "title": "Recent Race Distance & Finish Time", "subtitle": "Formula: T2 = T1 × (D2 / D1)^1.06.", "controls": [{"name": "distance_km", "label": "Recent Race Distance", "kind": "chip_select", "default": "5", "options": [{"value": "5", "label": "5K (5.0 km)"}, {"value": "10", "label": "10K (10.0 km)"}, {"value": "21.0975", "label": "Half Marathon (21.1 km)"}]}, {"name": "time_mmss", "label": "Finish Time (MM:SS or HH:MM:SS)", "kind": "text_input", "default": "23:30", "required": True}]}],
    fine_tune=[],
)
def run_riegel_race_time_predictor(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("riegel_race_time_predictor", "Riegel Race Time Predictor (5K to Marathon)", "fitness_performance", ctx, params, files)

@register_tool(
    id="one_rm_strength_percent_lab",
    name="1RM Strength Estimator & % Load Chart",
    short_pitch="Calculate One-Rep Max (1RM) averaging Epley and Brzycki formulas and output a complete 50%–95% training.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["1rm", "strength", "epley", "brzycki", "powerlifting", "gym"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Loads",
    companion_ids=["barbell_plate_loader_svg", "wilks_dots_powerlifting_score"],
    steps=[{"id": "main", "title": "Working Weight & Reps", "subtitle": "Most accurate for sets of 1–10 reps.", "controls": [{"name": "weight", "label": "Lifted Weight (kg)", "kind": "slider", "default": 100, "min_value": 20, "max_value": 350, "step": 2.5, "unit": "kg"}, {"name": "reps", "label": "Completed Reps", "kind": "slider", "default": 5, "min_value": 1, "max_value": 12, "step": 1}]}],
    fine_tune=[],
)
def run_one_rm_strength_percent_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("one_rm_strength_percent_lab", "1RM Strength Estimator & % Load Chart", "fitness_performance", ctx, params, files)

@register_tool(
    id="karvonen_hr_zones_lab",
    name="Karvonen Heart-Rate Training Zones Lab",
    short_pitch="Compute personalized Zone 1–Zone 5 heart-rate bpm bands using Heart Rate Reserve.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["heart rate", "karvonen", "zone 2", "cardio", "vo2max", "running"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Zones",
    companion_ids=["riegel_race_time_predictor", "vo2max_cooper_test_calc"],
    steps=[{"id": "main", "title": "Age & Resting Heart Rate", "subtitle": "Far more accurate for trained athletes than naive % of Max HR.", "controls": [{"name": "age", "label": "Age (years)", "kind": "slider", "default": 30, "min_value": 16, "max_value": 80, "step": 1}, {"name": "resting_hr", "label": "Morning Resting HR (bpm)", "kind": "slider", "default": 58, "min_value": 35, "max_value": 100, "step": 1, "unit": "bpm"}]}],
    fine_tune=[],
)
def run_karvonen_hr_zones_lab(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("karvonen_hr_zones_lab", "Karvonen Heart-Rate Training Zones Lab", "fitness_performance", ctx, params, files)

@register_tool(
    id="progressive_overload_split_builder",
    name="4-Week Progressive Overload Split Builder",
    short_pitch="Generate a structured 4-week mesocycle (Upper/Lower or Push/Pull/Legs) with automatic weekly volume & RPE progression.",
    category="fitness_performance",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["workout", "progressive overload", "hypertrophy", "split", "strength"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Split",
    companion_ids=["one_rm_strength_percent_lab", "training_volume_tonnage_calc"],
    steps=[{"id": "main", "title": "Split Style & Training Days", "subtitle": "Includes Week 4 deload/peak option and rest intervals.", "controls": [{"name": "split", "label": "Program Split", "kind": "chip_select", "default": "upper_lower", "options": [{"value": "full_body", "label": "3-Day Full Body"}, {"value": "upper_lower", "label": "4-Day Upper / Lower"}, {"value": "ppl", "label": "6-Day Push / Pull / Legs"}]}, {"name": "goal", "label": "Primary Adaptation", "kind": "chip_select", "default": "hypertrophy", "options": [{"value": "hypertrophy", "label": "Muscle Hypertrophy (8-12 reps)"}, {"value": "strength", "label": "Max Strength (3-6 reps)"}]}]}],
    fine_tune=[],
)
def run_progressive_overload_split_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("progressive_overload_split_builder", "4-Week Progressive Overload Split Builder", "fitness_performance", ctx, params, files)

@register_tool(
    id="wilks_dots_powerlifting_score",
    name="DOTS Powerlifting Relative Strength Score",
    short_pitch="Compute official IPF DOTS score comparing Squat + Bench + Deadlift totals fairly across bodyweights.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["dots", "wilks", "powerlifting", "squat", "bench", "deadlift"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Score",
    companion_ids=["one_rm_strength_percent_lab", "barbell_plate_loader_svg"],
    steps=[{"id": "main", "title": "Bodyweight & 3-Lift Total (kg)", "subtitle": "Uses the 4th-order polynomial DOTS coefficient curve.", "controls": [{"name": "sex", "label": "Division", "kind": "chip_select", "default": "male", "options": [{"value": "male", "label": "Men’s Formula"}, {"value": "female", "label": "Women’s Formula"}]}, {"name": "bodyweight_kg", "label": "Bodyweight (kg)", "kind": "slider", "default": 82, "min_value": 45, "max_value": 150, "step": 1, "unit": "kg"}, {"name": "total_kg", "label": "SBD Total (kg)", "kind": "slider", "default": 520, "min_value": 150, "max_value": 1100, "step": 5, "unit": "kg"}]}],
    fine_tune=[],
)
def run_wilks_dots_powerlifting_score(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("wilks_dots_powerlifting_score", "DOTS Powerlifting Relative Strength Score", "fitness_performance", ctx, params, files)

@register_tool(
    id="barbell_plate_loader_svg",
    name="Barbell Plate Loader Visualizer SVG",
    short_pitch="Calculate exact plates needed per side on a 20kg Olympic bar and render a color-coded.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["barbell", "plates", "gym", "svg", "powerlifting", "weight"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Visualize Load",
    companion_ids=["one_rm_strength_percent_lab", "wilks_dots_powerlifting_score"],
    steps=[{"id": "main", "title": "Target Barbell Weight (kg)", "subtitle": "Uses official IPF plate colors (Red 25, Blue 20, Yellow 15, Green 10, White 5).", "controls": [{"name": "target_kg", "label": "Target Weight (kg)", "kind": "slider", "default": 142.5, "min_value": 20, "max_value": 320, "step": 2.5, "unit": "kg"}]}],
    fine_tune=[],
)
def run_barbell_plate_loader_svg(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("barbell_plate_loader_svg", "Barbell Plate Loader Visualizer SVG", "fitness_performance", ctx, params, files)

@register_tool(
    id="running_pace_split_converter",
    name="Running Pace (min/km ↔ min/mi) & Speed Lab",
    short_pitch="Convert between min/km pace, min/mile pace, km/h, mph, and generate exact 1km/1mi split sheets for races.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["pace", "running", "min/km", "min/mi", "treadmill", "splits"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Convert Splits",
    companion_ids=["riegel_race_time_predictor", "karvonen_hr_zones_lab"],
    steps=[{"id": "main", "title": "Target Pace (min/km)", "subtitle": "Handy for setting treadmill speeds accurately.", "controls": [{"name": "pace_km", "label": "Pace per km (MM:SS)", "kind": "text_input", "default": "5:00", "required": True}]}],
    fine_tune=[],
)
def run_running_pace_split_converter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("running_pace_split_converter", "Running Pace (min/km ↔ min/mi) & Speed Lab", "fitness_performance", ctx, params, files)

@register_tool(
    id="water_electrolyte_sweat_calc",
    name="Hydration & Sodium Sweat-Rate Calculator",
    short_pitch="Estimate daily baseline hydration plus workout fluid & sodium electrolyte replacement based on duration and heat.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["hydration", "water", "electrolytes", "sodium", "sweat", "endurance"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Plan Sodium",
    companion_ids=["tdee_mifflin_macro_planner", "cycling_ftp_power_zones"],
    steps=[{"id": "main", "title": "Bodyweight & Session Conditions", "subtitle": "Prevents both dehydration and exercise-associated hyponatremia.", "controls": [{"name": "weight_kg", "label": "Bodyweight (kg)", "kind": "slider", "default": 75, "min_value": 40, "max_value": 140, "step": 1, "unit": "kg"}, {"name": "workout_mins", "label": "Exercise Duration (min)", "kind": "slider", "default": 60, "min_value": 0, "max_value": 240, "step": 15, "unit": "min"}, {"name": "climate", "label": "Heat / Sweat Intensity", "kind": "chip_select", "default": "moderate", "options": [{"value": "cool", "label": "Cool / Indoor"}, {"value": "moderate", "label": "Moderate"}, {"value": "hot", "label": "Hot & Humid"}]}]}],
    fine_tune=[],
)
def run_water_electrolyte_sweat_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("water_electrolyte_sweat_calc", "Hydration & Sodium Sweat-Rate Calculator", "fitness_performance", ctx, params, files)

@register_tool(
    id="body_whtr_bmi_reference",
    name="Waist-to-Height Ratio (WHtR) & BMI Lab",
    short_pitch="Evaluate Waist-to-Height Ratio (superior central adiposity indicator) alongside BMI and healthy reference bands.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["whtr", "bmi", "waist", "health", "body composition", "fitness"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute BMI",
    companion_ids=["tdee_mifflin_macro_planner", "protein_intake_bodyweight_calc"],
    steps=[{"id": "main", "title": "Height, Weight & Waist", "subtitle": "Keeps waist < 0.50 × height as the evidence-backed baseline.", "controls": [{"name": "height_cm", "label": "Height (cm)", "kind": "slider", "default": 178, "min_value": 140, "max_value": 215, "step": 1, "unit": "cm"}, {"name": "weight_kg", "label": "Weight (kg)", "kind": "slider", "default": 76, "min_value": 40, "max_value": 160, "step": 1, "unit": "kg"}, {"name": "waist_cm", "label": "Waist Circumference (cm)", "kind": "slider", "default": 82, "min_value": 55, "max_value": 140, "step": 1, "unit": "cm"}]}],
    fine_tune=[],
)
def run_body_whtr_bmi_reference(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("body_whtr_bmi_reference", "Waist-to-Height Ratio (WHtR) & BMI Lab", "fitness_performance", ctx, params, files)

@register_tool(
    id="hiit_tabata_interval_builder",
    name="HIIT / Tabata Interval Protocol Sheet",
    short_pitch="Design a structured work/rest interval session with total active time, work-to-rest ratio, and warm-up/cool-down cues.",
    category="fitness_performance",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["hiit", "tabata", "intervals", "conditioning", "cardio", "timer"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Protocol",
    companion_ids=["karvonen_hr_zones_lab", "vo2max_cooper_test_calc"],
    steps=[{"id": "main", "title": "Interval Structure", "subtitle": "Calculates exact session duration and energy-system focus.", "controls": [{"name": "work_sec", "label": "Work Interval (sec)", "kind": "slider", "default": 30, "min_value": 10, "max_value": 120, "step": 5, "unit": "s"}, {"name": "rest_sec", "label": "Rest Interval (sec)", "kind": "slider", "default": 30, "min_value": 10, "max_value": 120, "step": 5, "unit": "s"}, {"name": "rounds", "label": "Total Rounds", "kind": "slider", "default": 12, "min_value": 4, "max_value": 30, "step": 1}]}],
    fine_tune=[],
)
def run_hiit_tabata_interval_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("hiit_tabata_interval_builder", "HIIT / Tabata Interval Protocol Sheet", "fitness_performance", ctx, params, files)

@register_tool(
    id="vo2max_cooper_test_calc",
    name="VO2max Estimator (12-Min Cooper Run Test)",
    short_pitch="Estimate aerobic capacity (VO2max in mL/kg/min) from a 12-minute maximum distance run with age-adjusted percentile ratings.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["vo2max", "cooper test", "cardio", "aerobic", "running", "endurance"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Estimate VO2max",
    companion_ids=["karvonen_hr_zones_lab", "riegel_race_time_predictor"],
    steps=[{"id": "main", "title": "12-Minute Distance Covered", "subtitle": "Uses Cooper’s formula: VO2max = (distance_m - 504.9) / 44.73.", "controls": [{"name": "distance_m", "label": "Distance in 12 Minutes (meters)", "kind": "slider", "default": 2650, "min_value": 1200, "max_value": 4200, "step": 50, "unit": "m"}]}],
    fine_tune=[],
)
def run_vo2max_cooper_test_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("vo2max_cooper_test_calc", "VO2max Estimator (12-Min Cooper Run Test)", "fitness_performance", ctx, params, files)

@register_tool(
    id="cycling_ftp_power_zones",
    name="Cycling Coggan 7-Zone FTP Power Table",
    short_pitch="Generate Andy Coggan’s 7 cycling power zones from Functional Threshold Power and rider bodyweight.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["cycling", "ftp", "watts", "w/kg", "coggan", "zwift"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Zones",
    companion_ids=["karvonen_hr_zones_lab", "water_electrolyte_sweat_calc"],
    steps=[{"id": "main", "title": "FTP & Rider Weight", "subtitle": "Computes exact watt bands from Active Recovery through Neuromuscular Power.", "controls": [{"name": "ftp_watts", "label": "FTP (Watts)", "kind": "slider", "default": 265, "min_value": 100, "max_value": 480, "step": 5, "unit": "W"}, {"name": "weight_kg", "label": "Rider Weight (kg)", "kind": "slider", "default": 74, "min_value": 45, "max_value": 120, "step": 1, "unit": "kg"}]}],
    fine_tune=[],
)
def run_cycling_ftp_power_zones(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("cycling_ftp_power_zones", "Cycling Coggan 7-Zone FTP Power Table", "fitness_performance", ctx, params, files)

@register_tool(
    id="protein_intake_bodyweight_calc",
    name="Daily Protein & Leucine Distribution Planner",
    short_pitch="Calculate optimal daily protein range (1.6–2.2 g/kg) and per-meal leucine-threshold servings based on training goal.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["protein", "nutrition", "leucine", "hypertrophy", "macros", "fitness"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Plan Intake",
    companion_ids=["tdee_mifflin_macro_planner", "creatine_caffeine_dosing_ref"],
    steps=[{"id": "main", "title": "Bodyweight & Meal Frequency", "subtitle": "Splits daily target evenly across 3–5 meals to maximize muscle protein synthesis.", "controls": [{"name": "weight_kg", "label": "Bodyweight (kg)", "kind": "slider", "default": 76, "min_value": 40, "max_value": 150, "step": 1, "unit": "kg"}, {"name": "meals", "label": "Meals per Day", "kind": "slider", "default": 4, "min_value": 2, "max_value": 6, "step": 1}, {"name": "goal", "label": "Goal Phase", "kind": "chip_select", "default": "hypertrophy", "options": [{"value": "general", "label": "General Health (1.4 g/kg)"}, {"value": "hypertrophy", "label": "Muscle Gain (1.8 g/kg)"}, {"value": "cut", "label": "Fat Loss Retention (2.1 g/kg)"}]}]}],
    fine_tune=[],
)
def run_protein_intake_bodyweight_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("protein_intake_bodyweight_calc", "Daily Protein & Leucine Distribution Planner", "fitness_performance", ctx, params, files)

@register_tool(
    id="sleep_cycle_recovery_planner",
    name="90-Minute Sleep Cycle & Recovery Planner",
    short_pitch="Compute optimal bedtimes and wake-up windows aligned to 90-minute ultradian sleep cycles plus 15-minute sleep-onset latency.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["sleep", "recovery", "circadian", "cycles", "performance", "health"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Plan Windows",
    companion_ids=["caffeine_halflife_cutoff_calc", "karvonen_hr_zones_lab"],
    steps=[{"id": "main", "title": "Target Wake-Up Time", "subtitle": "Avoids waking mid deep-wave sleep by hitting 4, 5, or 6 complete cycles.", "controls": [{"name": "wake_time", "label": "Desired Wake Time (HH:MM 24h)", "kind": "text_input", "default": "06:30", "required": True}]}],
    fine_tune=[],
)
def run_sleep_cycle_recovery_planner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("sleep_cycle_recovery_planner", "90-Minute Sleep Cycle & Recovery Planner", "fitness_performance", ctx, params, files)

@register_tool(
    id="training_volume_tonnage_calc",
    name="Workout Volume Tonnage & Weekly Set Auditor",
    short_pitch="Parse exercise log lines to compute total session tonnage and hypertrophy set-count adequacy.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["volume", "tonnage", "sets", "reps", "hypertrophy", "log"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Tonnage",
    companion_ids=["progressive_overload_split_builder", "one_rm_strength_percent_lab"],
    steps=[{"id": "main", "title": "Session Exercise Log", "subtitle": "One lift per line: `Lift, Sets, Reps, WeightKg`.", "controls": [{"name": "log", "label": "Workout Log Lines", "kind": "prompt_box", "default": "Back Squat, 4, 6, 110\nRomanian Deadlift, 3, 8, 95\nBulgarian Split Squat, 3, 10, 40\nStanding Calf Raise, 4, 12, 70"}]}],
    fine_tune=[],
)
def run_training_volume_tonnage_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("training_volume_tonnage_calc", "Workout Volume Tonnage & Weekly Set Auditor", "fitness_performance", ctx, params, files)

@register_tool(
    id="swimming_css_pace_calc",
    name="Swimming Critical Swim Speed (CSS) Lab",
    short_pitch="Compute Critical Swim Speed from 400m and 200m time-trial results to anchor threshold pool sets.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["swimming", "css", "triathlon", "100m", "threshold", "pace"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute Pace",
    companion_ids=["riegel_race_time_predictor", "cycling_ftp_power_zones"],
    steps=[{"id": "main", "title": "400m & 200m Time Trials (seconds)", "subtitle": "Formula: CSS (m/s) = (400 - 200) / (T400 - T200).", "controls": [{"name": "t400_sec", "label": "400m Time (seconds)", "kind": "slider", "default": 390, "min_value": 220, "max_value": 720, "step": 5, "unit": "s"}, {"name": "t200_sec", "label": "200m Time (seconds)", "kind": "slider", "default": 185, "min_value": 105, "max_value": 350, "step": 5, "unit": "s"}]}],
    fine_tune=[],
)
def run_swimming_css_pace_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("swimming_css_pace_calc", "Swimming Critical Swim Speed (CSS) Lab", "fitness_performance", ctx, params, files)

@register_tool(
    id="creatine_caffeine_dosing_ref",
    name="Ergogenic Evidence Dosing Reference",
    short_pitch="Calculate bodyweight-scaled evidence-based creatine monohydrate (0.05–0.07 g/kg) and pre-workout caffeine (3–6 mg/kg) ranges.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["creatine", "caffeine", "supplements", "preworkout", "sports science"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Ranges",
    companion_ids=["caffeine_halflife_cutoff_calc", "protein_intake_bodyweight_calc"],
    steps=[{"id": "main", "title": "Athlete Bodyweight", "subtitle": "Educational sports-nutrition reference using ISSN position stands.", "controls": [{"name": "weight_kg", "label": "Bodyweight (kg)", "kind": "slider", "default": 76, "min_value": 45, "max_value": 140, "step": 1, "unit": "kg"}]}],
    fine_tune=[],
)
def run_creatine_caffeine_dosing_ref(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("creatine_caffeine_dosing_ref", "Ergogenic Evidence Dosing Reference", "fitness_performance", ctx, params, files)

@register_tool(
    id="caffeine_halflife_cutoff_calc",
    name="Caffeine Half-Life & Sleep Cutoff Curve",
    short_pitch="Model residual blood caffeine from intake time to bedtime so sleep architecture stays protected.",
    category="fitness_performance",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["caffeine", "half life", "sleep", "coffee", "recovery", "focus"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Model Clearance",
    companion_ids=["sleep_cycle_recovery_planner", "creatine_caffeine_dosing_ref"],
    steps=[{"id": "main", "title": "Caffeine Dose & Bedtime", "subtitle": "Shows exact remaining mg at 2h, 5h, 8h, and target bedtime.", "controls": [{"name": "dose_mg", "label": "Caffeine Dose (mg)", "kind": "slider", "default": 200, "min_value": 40, "max_value": 500, "step": 20, "unit": "mg"}, {"name": "hours_before_bed", "label": "Hours Before Bedtime", "kind": "slider", "default": 8, "min_value": 2, "max_value": 16, "step": 1, "unit": "h"}]}],
    fine_tune=[],
)
def run_caffeine_halflife_cutoff_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("caffeine_halflife_cutoff_calc", "Caffeine Half-Life & Sleep Cutoff Curve", "fitness_performance", ctx, params, files)

@register_tool(
    id="warmup_mobility_flow_builder",
    name="Dynamic Warm-Up & Joint Mobility Sequencer",
    short_pitch="Generate a 10-minute joint-specific dynamic warm-up + ramp-up sets tailored to Lower Body, Upper Push/Pull.",
    category="fitness_performance",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["warmup", "mobility", "stretching", "injury prevention", "gym", "running"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Sequence",
    companion_ids=["progressive_overload_split_builder", "barbell_plate_loader_svg"],
    steps=[{"id": "main", "title": "Upcoming Session Focus", "subtitle": "Uses RAMP protocol (Raise, Activate, Mobilize, Potentiate).", "controls": [{"name": "session", "label": "Session Type", "kind": "chip_select", "default": "lower", "options": [{"value": "lower", "label": "Squat / Deadlift Lower Body"}, {"value": "upper", "label": "Bench / Overhead Upper Body"}, {"value": "run", "label": "Track / Tempo Run"}]}]}],
    fine_tune=[],
)
def run_warmup_mobility_flow_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("warmup_mobility_flow_builder", "Dynamic Warm-Up & Joint Mobility Sequencer", "fitness_performance", ctx, params, files)
