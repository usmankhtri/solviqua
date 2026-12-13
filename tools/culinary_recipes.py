"""
Category 28: Culinary, Recipes & Nutrition Chef (tools/culinary_recipes.py).
20 registered plugin tools powering Culinary, Recipes & Nutrition Chef.
"""
from __future__ import annotations

from typing import Any

from core.jobs import JobContext
from core.registry import register_tool
from tools._phase5_10_engines import execute_python_domain_tool

@register_tool(
    id="global_recipe_themealdb_finder",
    name="Global Recipe Finder (Live TheMealDB)",
    short_pitch="Search global recipes live via TheMealDB public API.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Spotlight Bar",
    keywords=["recipe", "themealdb", "cooking", "chef", "meal", "global"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Find Recipes",
    companion_ids=["recipe_serving_ratio_scaler", "macro_grocery_list_builder"],
    steps=[{"id": "main", "title": "Dish or Key Ingredient", "subtitle": "Queries TheMealDB public JSON API through Solviqua’s SSRF guard.", "controls": [{"name": "query", "label": "Dish or Ingredient", "kind": "spotlight_input", "default": "Arrabiata", "placeholder": "e.g. Arrabiata, Biryani, Salmon, Curry", "required": True}]}],
    fine_tune=[],
)
def run_global_recipe_themealdb_finder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("global_recipe_themealdb_finder", "Global Recipe Finder (Live TheMealDB)", "culinary_recipes", ctx, params, files)

@register_tool(
    id="fridge_ingredient_meal_planner",
    name="Fridge-Inventory Meal Idea Planner",
    short_pitch="Turn whatever ingredients are already in your fridge and pantry into structured 20-minute balanced meal blueprints.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["fridge", "pantry", "meal plan", "leftovers", "cooking", "recipes"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Plan Meals",
    companion_ids=["global_recipe_themealdb_finder", "macro_grocery_list_builder"],
    steps=[{"id": "main", "title": "Available Ingredients & Dietary Mode", "subtitle": "Matches proteins, aromatics, and starches into realistic recipes.", "controls": [{"name": "ingredients", "label": "Ingredients on Hand (comma-separated)", "kind": "text_input", "default": "chicken breast, spinach, garlic, lemon, rice, olive oil", "required": True}, {"name": "diet", "label": "Dietary Preference", "kind": "chip_select", "default": "balanced", "options": [{"value": "balanced", "label": "Balanced"}, {"value": "high_protein", "label": "High Protein"}, {"value": "vegetarian", "label": "Vegetarian"}, {"value": "low_carb", "label": "Low Carb"}]}]}],
    fine_tune=[],
)
def run_fridge_ingredient_meal_planner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("fridge_ingredient_meal_planner", "Fridge-Inventory Meal Idea Planner", "culinary_recipes", ctx, params, files)

@register_tool(
    id="recipe_serving_ratio_scaler",
    name="Smart Recipe Serving Ratio Scaler",
    short_pitch="Scale any multi-line ingredient list cleanly from original servings to target portions, normalizing fractions and decimals.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["scale", "servings", "recipe", "portions", "cooking", "baking"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Scale List",
    companion_ids=["kitchen_weight_volume_converter", "baking_pan_area_scaler"],
    steps=[{"id": "main", "title": "Original vs Target Servings", "subtitle": "Parses integers, decimals, and fractions like `1/2 cup` or `2.5 tbsp`.", "controls": [{"name": "from_servings", "label": "Original Servings", "kind": "slider", "default": 4, "min_value": 1, "max_value": 24, "step": 1}, {"name": "to_servings", "label": "Target Servings", "kind": "slider", "default": 10, "min_value": 1, "max_value": 60, "step": 1}, {"name": "ingredients", "label": "Ingredients (one per line)", "kind": "prompt_box", "default": "2 cups all-purpose flour\n1.5 tsp baking powder\n0.5 cup unsalted butter\n3 large eggs\n1/2 tsp sea salt"}]}],
    fine_tune=[],
)
def run_recipe_serving_ratio_scaler(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("recipe_serving_ratio_scaler", "Smart Recipe Serving Ratio Scaler", "culinary_recipes", ctx, params, files)

@register_tool(
    id="kitchen_weight_volume_converter",
    name="Ingredient-Aware Weight ↔ Cup Converter",
    short_pitch="Convert cups, tablespoons, grams, and ounces accurately using true ingredient densities.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["cups to grams", "baking", "weight", "density", "flour", "butter"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Convert Units",
    companion_ids=["recipe_serving_ratio_scaler", "sourdough_hydration_bakers_pct"],
    steps=[{"id": "main", "title": "Ingredient & Measure", "subtitle": "Because 1 cup of flour (120g) does not weigh the same as 1 cup of honey (340g).", "controls": [{"name": "ingredient", "label": "Ingredient Density Profile", "kind": "chip_select", "default": "ap_flour", "options": [{"value": "ap_flour", "label": "All-Purpose Flour (120 g/cup)"}, {"value": "white_sugar", "label": "Granulated Sugar (200 g/cup)"}, {"value": "butter", "label": "Butter (227 g/cup)"}, {"value": "water", "label": "Water / Milk (240 g/cup)"}, {"value": "honey", "label": "Honey / Syrup (340 g/cup)"}, {"value": "oats", "label": "Rolled Oats (90 g/cup)"}]}, {"name": "cups", "label": "Volume (Cups)", "kind": "text_input", "default": "1.5", "required": True}]}],
    fine_tune=[],
)
def run_kitchen_weight_volume_converter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("kitchen_weight_volume_converter", "Ingredient-Aware Weight ↔ Cup Converter", "culinary_recipes", ctx, params, files)

@register_tool(
    id="macro_grocery_list_builder",
    name="Aisle-Sorted Macro Grocery List Builder",
    short_pitch="Generate a categorized weekly grocery shopping list tailored to your calorie and protein goals.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["grocery", "shopping list", "meal prep", "macros", "nutrition"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build List",
    companion_ids=["meal_prep_batch_macro_calc", "fridge_ingredient_meal_planner"],
    steps=[{"id": "main", "title": "Household & Nutrition Goal", "subtitle": "Groups items by supermarket aisle to cut shopping time in half.", "controls": [{"name": "people", "label": "Household Size", "kind": "slider", "default": 2, "min_value": 1, "max_value": 8, "step": 1}, {"name": "focus", "label": "Nutrition Style", "kind": "chip_select", "default": "high_protein", "options": [{"value": "high_protein", "label": "High-Protein Lean"}, {"value": "mediterranean", "label": "Mediterranean Whole Foods"}, {"value": "plant_based", "label": "Plant-Based Balanced"}]}]}],
    fine_tune=[],
)
def run_macro_grocery_list_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("macro_grocery_list_builder", "Aisle-Sorted Macro Grocery List Builder", "culinary_recipes", ctx, params, files)

@register_tool(
    id="sourdough_hydration_bakers_pct",
    name="Sourdough Hydration & Baker’s % Calculator",
    short_pitch="Compute true total dough hydration (including starter flour/water contribution), salt %, and levain inoculation %.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["sourdough", "hydration", "bakers percentage", "bread", "baking"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compute %",
    companion_ids=["pizza_dough_fermentation_calc", "kitchen_weight_volume_converter"],
    steps=[{"id": "main", "title": "Dough Formula (Grams)", "subtitle": "Accounts for 100% hydration starter water & flour accurately.", "controls": [{"name": "flour_g", "label": "Main Flour (g)", "kind": "slider", "default": 500, "min_value": 200, "max_value": 3000, "step": 50, "unit": "g"}, {"name": "water_g", "label": "Main Water (g)", "kind": "slider", "default": 360, "min_value": 100, "max_value": 2500, "step": 10, "unit": "g"}, {"name": "starter_g", "label": "Active Starter 100% Hydr. (g)", "kind": "slider", "default": 100, "min_value": 20, "max_value": 600, "step": 10, "unit": "g"}, {"name": "salt_g", "label": "Salt (g)", "kind": "slider", "default": 10, "min_value": 2, "max_value": 60, "step": 1, "unit": "g"}]}],
    fine_tune=[],
)
def run_sourdough_hydration_bakers_pct(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("sourdough_hydration_bakers_pct", "Sourdough Hydration & Baker’s % Calculator", "culinary_recipes", ctx, params, files)

@register_tool(
    id="coffee_espresso_brew_ratio",
    name="Specialty Coffee & Espresso Brew Ratio Lab",
    short_pitch="Calculate exact coffee dose, water weight, bloom water, and extraction yield target for V60 Pour-Over.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["coffee", "espresso", "v60", "pour over", "ratio", "barista"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Recipe",
    companion_ids=["tea_steeping_temp_guide", "kitchen_weight_volume_converter"],
    steps=[{"id": "main", "title": "Brew Method & Dose", "subtitle": "Includes 2×–3× bloom weight and step-by-step pour timing.", "controls": [{"name": "method", "label": "Brew Method", "kind": "chip_select", "default": "v60", "options": [{"value": "v60", "label": "V60 Pour-Over (1:16)"}, {"value": "french_press", "label": "French Press (1:15)"}, {"value": "espresso", "label": "Espresso Double (1:2)"}, {"value": "cold_brew", "label": "Cold Brew Concentrate (1:8)"}]}, {"name": "dose_g", "label": "Ground Coffee Dose (g)", "kind": "slider", "default": 18, "min_value": 10, "max_value": 120, "step": 1, "unit": "g"}]}],
    fine_tune=[],
)
def run_coffee_espresso_brew_ratio(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("coffee_espresso_brew_ratio", "Specialty Coffee & Espresso Brew Ratio Lab", "culinary_recipes", ctx, params, files)

@register_tool(
    id="baking_pan_area_scaler",
    name="Baking Pan Area & Batter Conversion Calc",
    short_pitch="Convert cake/brownie batter ratios accurately between round (8\", 9\", 10\") and rectangular (9×13\", 8×8\") baking pans.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["baking pan", "cake", "area", "scale", "oven", "pastry"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Compare Areas",
    companion_ids=["recipe_serving_ratio_scaler", "oven_temp_convection_converter"],
    steps=[{"id": "main", "title": "Original Pan vs Your Pan", "subtitle": "Computes exact batter scale multiplier using pan surface area.", "controls": [{"name": "from_pan", "label": "Recipe Pan", "kind": "chip_select", "default": "round_8", "options": [{"value": "round_8", "label": "8\" Round (50.3 in²)"}, {"value": "round_9", "label": "9\" Round (63.6 in²)"}, {"value": "sq_8", "label": "8×8\" Square (64 in²)"}, {"value": "rect_9_13", "label": "9×13\" Sheet (117 in²)"}]}, {"name": "to_pan", "label": "Your Pan", "kind": "chip_select", "default": "rect_9_13", "options": [{"value": "round_8", "label": "8\" Round (50.3 in²)"}, {"value": "round_9", "label": "9\" Round (63.6 in²)"}, {"value": "sq_8", "label": "8×8\" Square (64 in²)"}, {"value": "rect_9_13", "label": "9×13\" Sheet (117 in²)"}]}]}],
    fine_tune=[],
)
def run_baking_pan_area_scaler(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("baking_pan_area_scaler", "Baking Pan Area & Batter Conversion Calc", "culinary_recipes", ctx, params, files)

@register_tool(
    id="oven_temp_convection_converter",
    name="Oven Temperature (°F / °C / Gas Mark / Fan)",
    short_pitch="Convert conventional oven temperatures between Fahrenheit, Celsius, UK Gas Marks, and Convection/Air-Fryer fan adjustments.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["oven", "fahrenheit", "celsius", "gas mark", "convection", "air fryer"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Convert Temp",
    companion_ids=["baking_pan_area_scaler", "meat_roasting_temp_guide"],
    steps=[{"id": "main", "title": "Conventional Fahrenheit Temp", "subtitle": "Applies the standard -25°F (-15°C) convection fan offset.", "controls": [{"name": "temp_f", "label": "Conventional Oven (°F)", "kind": "slider", "default": 375, "min_value": 225, "max_value": 525, "step": 5, "unit": "°F"}]}],
    fine_tune=[],
)
def run_oven_temp_convection_converter(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("oven_temp_convection_converter", "Oven Temperature (°F / °C / Gas Mark / Fan)", "culinary_recipes", ctx, params, files)

@register_tool(
    id="meat_roasting_temp_guide",
    name="Meat Roasting Safe Internal Temp & Rest Guide",
    short_pitch="Compute estimated roast time, pull-from-oven carryover temperature, and USDA-safe final resting internal temp.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["roast", "chicken", "beef", "salmon", "internal temp", "cooking"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Plan Schedule",
    companion_ids=["oven_temp_convection_converter", "dinner_party_timeline_planner"],
    steps=[{"id": "main", "title": "Protein & Weight", "subtitle": "Accounts for +5°F to +10°F carryover cooking during rest.", "controls": [{"name": "protein", "label": "Protein Cut", "kind": "chip_select", "default": "chicken", "options": [{"value": "chicken", "label": "Whole Roast Chicken (165°F)"}, {"value": "beef_medrare", "label": "Beef Roast Med-Rare (135°F)"}, {"value": "salmon", "label": "Baked Salmon Fillet (130°F)"}, {"value": "turkey", "label": "Whole Turkey (165°F)"}]}, {"name": "weight_lb", "label": "Weight (lbs)", "kind": "slider", "default": 4, "min_value": 1, "max_value": 22, "step": 0.5, "unit": "lb"}]}],
    fine_tune=[],
)
def run_meat_roasting_temp_guide(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("meat_roasting_temp_guide", "Meat Roasting Safe Internal Temp & Rest Guide", "culinary_recipes", ctx, params, files)

@register_tool(
    id="pizza_dough_fermentation_calc",
    name="Neapolitan & NY Pizza Dough Ball Calculator",
    short_pitch="Calculate exact 00 flour, water, fine sea salt, and instant dry yeast weights for any.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["pizza", "dough", "neapolitan", "hydration", "yeast", "baking"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Dough",
    companion_ids=["sourdough_hydration_bakers_pct", "kitchen_weight_volume_converter"],
    steps=[{"id": "main", "title": "Dough Ball Specs", "subtitle": "Scales baker’s percentages for 24–72h cold fermentation.", "controls": [{"name": "balls", "label": "Number of Dough Balls", "kind": "slider", "default": 4, "min_value": 1, "max_value": 20, "step": 1}, {"name": "ball_weight_g", "label": "Weight per Ball (g)", "kind": "slider", "default": 260, "min_value": 180, "max_value": 400, "step": 10, "unit": "g"}, {"name": "hydration_pct", "label": "Hydration (%)", "kind": "slider", "default": 65, "min_value": 55, "max_value": 80, "step": 1, "unit": "%"}]}],
    fine_tune=[],
)
def run_pizza_dough_fermentation_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("pizza_dough_fermentation_calc", "Neapolitan & NY Pizza Dough Ball Calculator", "culinary_recipes", ctx, params, files)

@register_tool(
    id="meal_prep_batch_macro_calc",
    name="Weekly Meal-Prep Batch & Cost-Per-Box Calc",
    short_pitch="Split a bulk batch recipe across 4–10 containers showing exact calories, protein, carbs, fat.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["meal prep", "macros", "cost per meal", "batch cooking", "nutrition"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Split Containers",
    companion_ids=["macro_grocery_list_builder", "tdee_mifflin_macro_planner"],
    steps=[{"id": "main", "title": "Batch Totals & Containers", "subtitle": "Keeps weekly food budgets and macro targets predictable.", "controls": [{"name": "containers", "label": "Containers", "kind": "slider", "default": 5, "min_value": 2, "max_value": 14, "step": 1}, {"name": "total_cal", "label": "Total Batch Calories", "kind": "slider", "default": 3000, "min_value": 800, "max_value": 12000, "step": 100}, {"name": "total_protein_g", "label": "Total Batch Protein (g)", "kind": "slider", "default": 220, "min_value": 40, "max_value": 800, "step": 10, "unit": "g"}, {"name": "total_cost", "label": "Total Grocery Cost ($)", "kind": "slider", "default": 28, "min_value": 5, "max_value": 200, "step": 1, "unit": "$"}]}],
    fine_tune=[],
)
def run_meal_prep_batch_macro_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("meal_prep_batch_macro_calc", "Weekly Meal-Prep Batch & Cost-Per-Box Calc", "culinary_recipes", ctx, params, files)

@register_tool(
    id="spice_ingredient_sub_matrix",
    name="Emergency Baking & Spice Substitution Guide",
    short_pitch="Look up chef-tested emergency substitutions for buttermilk, eggs, heavy cream, baking powder, or specialty spices.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Spotlight Bar",
    keywords=["substitutes", "baking", "buttermilk", "eggs", "spices", "cooking"],
    ui_mode="spotlight_bar",
    output_kind="markdown",
    cta_label="Find Substitutes",
    companion_ids=["kitchen_weight_volume_converter", "fridge_ingredient_meal_planner"],
    steps=[{"id": "main", "title": "Missing Ingredient", "subtitle": "Returns exact conversion ratios and flavor impact notes.", "controls": [{"name": "missing", "label": "Missing Ingredient", "kind": "chip_select", "default": "buttermilk", "options": [{"value": "buttermilk", "label": "Buttermilk (1 cup)"}, {"value": "egg_baking", "label": "Egg in Baking (1 large)"}, {"value": "heavy_cream", "label": "Heavy Cream (1 cup)"}, {"value": "baking_powder", "label": "Baking Powder (1 tsp)"}, {"value": "garam_masala", "label": "Garam Masala (1 tbsp)"}]}]}],
    fine_tune=[],
)
def run_spice_ingredient_sub_matrix(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("spice_ingredient_sub_matrix", "Emergency Baking & Spice Substitution Guide", "culinary_recipes", ctx, params, files)

@register_tool(
    id="tea_steeping_temp_guide",
    name="Artisan Tea Steeping Temp & Timer Guide",
    short_pitch="Get exact water temperature (°C/°F), leaf gram ratio, and steep duration for Green, Oolong, Black.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["tea", "matcha", "oolong", "green tea", "steeping", "brewing"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Get Guide",
    companion_ids=["coffee_espresso_brew_ratio", "kitchen_weight_volume_converter"],
    steps=[{"id": "main", "title": "Tea Variety & Cup Volume", "subtitle": "Prevents bitter tannin over-extraction on delicate leaves.", "controls": [{"name": "tea_type", "label": "Tea Variety", "kind": "chip_select", "default": "green", "options": [{"value": "green", "label": "Japanese Green / Sencha"}, {"value": "oolong", "label": "Rolled Oolong"}, {"value": "black", "label": "Assam / Earl Grey Black"}, {"value": "white", "label": "Silver Needle White"}, {"value": "herbal", "label": "Chamomile / Peppermint Herbal"}]}, {"name": "water_ml", "label": "Water Volume (mL)", "kind": "slider", "default": 300, "min_value": 150, "max_value": 1200, "step": 50, "unit": "mL"}]}],
    fine_tune=[],
)
def run_tea_steeping_temp_guide(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("tea_steeping_temp_guide", "Artisan Tea Steeping Temp & Timer Guide", "culinary_recipes", ctx, params, files)

@register_tool(
    id="nutrition_label_svg_card",
    name="FDA-Style Nutrition Facts Label SVG Studio",
    short_pitch="Render a crisp, print-ready Nutrition Facts SVG card with automatic % Daily Value math.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["nutrition label", "calories", "fda", "svg", "packaging", "food"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Render SVG",
    companion_ids=["meal_prep_batch_macro_calc", "recipe_cost_menu_pricing"],
    steps=[{"id": "main", "title": "Per-Serving Nutrition Values", "subtitle": "Calculates %DV against standard 2,000-calorie reference values.", "controls": [{"name": "product", "label": "Product / Dish Name", "kind": "text_input", "default": "Artisan Granola Cluster", "required": True}, {"name": "calories", "label": "Calories / Serving", "kind": "slider", "default": 240, "min_value": 20, "max_value": 1200, "step": 10}, {"name": "protein_g", "label": "Protein (g)", "kind": "slider", "default": 9, "min_value": 0, "max_value": 80, "step": 1}, {"name": "carbs_g", "label": "Total Carbs (g)", "kind": "slider", "default": 32, "min_value": 0, "max_value": 150, "step": 1}, {"name": "fat_g", "label": "Total Fat (g)", "kind": "slider", "default": 8, "min_value": 0, "max_value": 80, "step": 1}]}],
    fine_tune=[],
)
def run_nutrition_label_svg_card(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("nutrition_label_svg_card", "FDA-Style Nutrition Facts Label SVG Studio", "culinary_recipes", ctx, params, files)

@register_tool(
    id="recipe_cost_menu_pricing",
    name="Restaurant Food Cost % & Menu Pricing Lab",
    short_pitch="Calculate exact plate cost, gross profit per dish, and recommended menu price to hit.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["food cost", "restaurant", "menu pricing", "catering", "margin", "culinary"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Price",
    companion_ids=["nutrition_label_svg_card", "meal_prep_batch_macro_calc"],
    steps=[{"id": "main", "title": "Plate Ingredient Cost & Target %", "subtitle": "Essential math for cafes, food trucks, and catering quotes.", "controls": [{"name": "plate_cost", "label": "Ingredient Cost per Plate ($)", "kind": "text_input", "default": "4.25", "required": True}, {"name": "target_pct", "label": "Target Food Cost (%)", "kind": "slider", "default": 28, "min_value": 15, "max_value": 45, "step": 1, "unit": "%"}]}],
    fine_tune=[],
)
def run_recipe_cost_menu_pricing(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("recipe_cost_menu_pricing", "Restaurant Food Cost % & Menu Pricing Lab", "culinary_recipes", ctx, params, files)

@register_tool(
    id="fermentation_brine_salt_calc",
    name="Lacto-Fermentation Salt Brine Calculator",
    short_pitch="Calculate exact non-iodized salt grams for 2%–5% weight-by-weight lacto-fermentation brines (kimchi, pickles, hot sauce).",
    category="culinary_recipes",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["fermentation", "brine", "pickles", "kimchi", "hot sauce", "salt"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Salt",
    companion_ids=["sourdough_hydration_bakers_pct", "kitchen_weight_volume_converter"],
    steps=[{"id": "main", "title": "Produce + Water Total Weight", "subtitle": "Uses total weight (vegetables + water) for food-safe salinity.", "controls": [{"name": "total_weight_g", "label": "Produce + Water Weight (g)", "kind": "slider", "default": 1000, "min_value": 200, "max_value": 5000, "step": 50, "unit": "g"}, {"name": "salinity_pct", "label": "Salinity Target (%)", "kind": "chip_select", "default": "2.5", "options": [{"value": "2.0", "label": "2.0% (Sauerkraut / Kimchi)"}, {"value": "2.5", "label": "2.5% (Hot Sauce / Peppers)"}, {"value": "3.5", "label": "3.5% (Whole Cucumber Pickles)"}]}]}],
    fine_tune=[],
)
def run_fermentation_brine_salt_calc(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("fermentation_brine_salt_calc", "Lacto-Fermentation Salt Brine Calculator", "culinary_recipes", ctx, params, files)

@register_tool(
    id="dinner_party_timeline_planner",
    name="Dinner Party Reverse-Countdown Cook Sheet",
    short_pitch="Generate a reverse-timed cooking schedule working backward from dinner serving time so every dish lands.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["dinner party", "cooking timeline", "schedule", "hosting", "meal"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Timeline",
    companion_ids=["meat_roasting_temp_guide", "recipe_serving_ratio_scaler"],
    steps=[{"id": "main", "title": "Serving Time & Dishes", "subtitle": "Prevents oven traffic jams and cold side dishes.", "controls": [{"name": "serve_time", "label": "Target Serve Time (HH:MM 24h)", "kind": "text_input", "default": "19:30", "required": True}, {"name": "guests", "label": "Guest Count", "kind": "slider", "default": 8, "min_value": 2, "max_value": 30, "step": 1}]}],
    fine_tune=[],
)
def run_dinner_party_timeline_planner(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("dinner_party_timeline_planner", "Dinner Party Reverse-Countdown Cook Sheet", "culinary_recipes", ctx, params, files)

@register_tool(
    id="rice_grain_water_ratio_guide",
    name="Precision Rice, Quinoa & Lentil Ratio Lab",
    short_pitch="Calculate exact grain weight, rinse/soak water volume, and simmer/rest times for fluffy basmati, jasmine, sushi.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Live Workbench",
    keywords=["rice", "basmati", "quinoa", "lentils", "water ratio", "cooking"],
    ui_mode="live_workbench",
    output_kind="markdown",
    cta_label="Calculate Ratio",
    companion_ids=["fridge_ingredient_meal_planner", "kitchen_weight_volume_converter"],
    steps=[{"id": "main", "title": "Grain & Dry Cups", "subtitle": "Eliminates mushy or undercooked grains on stovetop or rice cooker.", "controls": [{"name": "grain", "label": "Grain / Legume", "kind": "chip_select", "default": "basmati", "options": [{"value": "basmati", "label": "Aged Basmati Rice (1:1.5)"}, {"value": "jasmine", "label": "Thai Jasmine Rice (1:1.25)"}, {"value": "quinoa", "label": "White/Tri-Color Quinoa (1:1.75)"}, {"value": "red_lentils", "label": "Split Red Lentils (1:2.5)"}]}, {"name": "dry_cups", "label": "Dry Grain (Cups)", "kind": "slider", "default": 2, "min_value": 0.5, "max_value": 8, "step": 0.5}]}],
    fine_tune=[],
)
def run_rice_grain_water_ratio_guide(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("rice_grain_water_ratio_guide", "Precision Rice, Quinoa & Lentil Ratio Lab", "culinary_recipes", ctx, params, files)

@register_tool(
    id="flavor_pairing_wheel_builder",
    name="Culinary Flavor-Pairing & Balance Architect",
    short_pitch="Balance any dish across Salt, Fat, Acid, Heat, and Umami with complementary herb and aromatic.",
    category="culinary_recipes",
    icon="sparkles",
    badge="Guided Wizard",
    keywords=["flavor pairing", "acid", "umami", "herbs", "chef", "seasoning"],
    ui_mode="guided_wizard",
    output_kind="markdown",
    cta_label="Build Profile",
    companion_ids=["spice_ingredient_sub_matrix", "global_recipe_themealdb_finder"],
    steps=[{"id": "main", "title": "Primary Base Ingredient", "subtitle": "Diagnoses flat dishes and suggests finishing acids & garnishes.", "controls": [{"name": "base", "label": "Main Ingredient", "kind": "chip_select", "default": "tomato", "options": [{"value": "tomato", "label": "Roasted Tomato"}, {"value": "salmon", "label": "Seared Salmon"}, {"value": "chicken", "label": "Charred Chicken"}, {"value": "eggplant", "label": "Smoky Eggplant"}, {"value": "chocolate", "label": "Dark Chocolate"}]}]}],
    fine_tune=[],
)
def run_flavor_pairing_wheel_builder(ctx: JobContext, params: dict[str, Any], files: list[dict[str, Any]]) -> dict[str, Any]:
    return execute_python_domain_tool("flavor_pairing_wheel_builder", "Culinary Flavor-Pairing & Balance Architect", "culinary_recipes", ctx, params, files)
