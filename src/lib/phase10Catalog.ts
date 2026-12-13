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

export const PHASE10_TOOLS: ToolSpec[] = [
  // =========================================================================
  // CATEGORY 28: CULINARY, RECIPES & NUTRITION CHEF (20 TOOLS)
  // =========================================================================
  t('global_recipe_themealdb_finder', 'Global Recipe Finder (Live TheMealDB)', 'Search global recipes live via TheMealDB public API with full ingredient lists, regional tags, and step-by-step directions.', 'culinary_recipes', 'spotlight_bar', 'Find Global Recipes', ['recipe', 'themealdb', 'cooking', 'chef', 'meal', 'global'], ['recipe_serving_ratio_scaler', 'macro_grocery_list_builder'], 'Dish or Key Ingredient', 'Queries TheMealDB public JSON API through Solviqua’s SSRF guard.', [
    { name: 'query', label: 'Dish or Ingredient', kind: 'spotlight_input', defaultValue: 'Arrabiata', placeholder: 'e.g. Arrabiata, Biryani, Salmon, Curry', required: true },
  ]),
  t('fridge_ingredient_meal_planner', 'Fridge-Inventory Meal Idea Planner', 'Turn whatever ingredients are already in your fridge and pantry into structured 20-minute balanced meal blueprints.', 'culinary_recipes', 'guided_wizard', 'Plan Fridge Meals', ['fridge', 'pantry', 'meal plan', 'leftovers', 'cooking', 'recipes'], ['global_recipe_themealdb_finder', 'macro_grocery_list_builder'], 'Available Ingredients & Dietary Mode', 'Matches proteins, aromatics, and starches into realistic recipes.', [
    { name: 'ingredients', label: 'Ingredients on Hand (comma-separated)', kind: 'text_input', defaultValue: 'chicken breast, spinach, garlic, lemon, rice, olive oil', required: true },
    { name: 'diet', label: 'Dietary Preference', kind: 'chip_select', defaultValue: 'balanced', options: [{ value: 'balanced', label: 'Balanced' }, { value: 'high_protein', label: 'High Protein' }, { value: 'vegetarian', label: 'Vegetarian' }, { value: 'low_carb', label: 'Low Carb' }] },
  ]),
  t('recipe_serving_ratio_scaler', 'Smart Recipe Serving Ratio Scaler', 'Scale any multi-line ingredient list cleanly from original servings to target portions, normalizing fractions and decimals.', 'culinary_recipes', 'live_workbench', 'Scale Ingredient List', ['scale', 'servings', 'recipe', 'portions', 'cooking', 'baking'], ['kitchen_weight_volume_converter', 'baking_pan_area_scaler'], 'Original vs Target Servings', 'Parses integers, decimals, and fractions like `1/2 cup` or `2.5 tbsp`.', [
    { name: 'from_servings', label: 'Original Servings', kind: 'slider', defaultValue: 4, min: 1, max: 24, step: 1 },
    { name: 'to_servings', label: 'Target Servings', kind: 'slider', defaultValue: 10, min: 1, max: 60, step: 1 },
    { name: 'ingredients', label: 'Ingredients (one per line)', kind: 'prompt_box', defaultValue: '2 cups all-purpose flour\n1.5 tsp baking powder\n0.5 cup unsalted butter\n3 large eggs\n1/2 tsp sea salt' },
  ]),
  t('kitchen_weight_volume_converter', 'Ingredient-Aware Weight ↔ Cup Converter', 'Convert cups, tablespoons, grams, and ounces accurately using true ingredient densities (flour vs butter vs sugar vs honey).', 'culinary_recipes', 'live_workbench', 'Convert Kitchen Units', ['cups to grams', 'baking', 'weight', 'density', 'flour', 'butter'], ['recipe_serving_ratio_scaler', 'sourdough_hydration_bakers_pct'], 'Ingredient & Measure', 'Because 1 cup of flour (120g) does not weigh the same as 1 cup of honey (340g).', [
    { name: 'ingredient', label: 'Ingredient Density Profile', kind: 'chip_select', defaultValue: 'ap_flour', options: [{ value: 'ap_flour', label: 'All-Purpose Flour (120 g/cup)' }, { value: 'white_sugar', label: 'Granulated Sugar (200 g/cup)' }, { value: 'butter', label: 'Butter (227 g/cup)' }, { value: 'water', label: 'Water / Milk (240 g/cup)' }, { value: 'honey', label: 'Honey / Syrup (340 g/cup)' }, { value: 'oats', label: 'Rolled Oats (90 g/cup)' }] },
    { name: 'cups', label: 'Volume (Cups)', kind: 'text_input', defaultValue: '1.5', required: true },
  ]),
  t('macro_grocery_list_builder', 'Aisle-Sorted Macro Grocery List Builder', 'Generate a categorized weekly grocery shopping list (Produce, Proteins, Pantry, Dairy) tailored to your calorie and protein goals.', 'culinary_recipes', 'guided_wizard', 'Build Grocery List', ['grocery', 'shopping list', 'meal prep', 'macros', 'nutrition'], ['meal_prep_batch_macro_calc', 'fridge_ingredient_meal_planner'], 'Household & Nutrition Goal', 'Groups items by supermarket aisle to cut shopping time in half.', [
    { name: 'people', label: 'Household Size', kind: 'slider', defaultValue: 2, min: 1, max: 8, step: 1 },
    { name: 'focus', label: 'Nutrition Style', kind: 'chip_select', defaultValue: 'high_protein', options: [{ value: 'high_protein', label: 'High-Protein Lean' }, { value: 'mediterranean', label: 'Mediterranean Whole Foods' }, { value: 'plant_based', label: 'Plant-Based Balanced' }] },
  ]),
  t('sourdough_hydration_bakers_pct', 'Sourdough Hydration & Baker’s % Calculator', 'Compute true total dough hydration (including starter flour/water contribution), salt %, and levain inoculation %.', 'culinary_recipes', 'live_workbench', 'Compute Baker’s %', ['sourdough', 'hydration', 'bakers percentage', 'bread', 'baking'], ['pizza_dough_fermentation_calc', 'kitchen_weight_volume_converter'], 'Dough Formula (Grams)', 'Accounts for 100% hydration starter water & flour accurately.', [
    { name: 'flour_g', label: 'Main Flour (g)', kind: 'slider', defaultValue: 500, min: 200, max: 3000, step: 50, unit: 'g' },
    { name: 'water_g', label: 'Main Water (g)', kind: 'slider', defaultValue: 360, min: 100, max: 2500, step: 10, unit: 'g' },
    { name: 'starter_g', label: 'Active Starter 100% Hydr. (g)', kind: 'slider', defaultValue: 100, min: 20, max: 600, step: 10, unit: 'g' },
    { name: 'salt_g', label: 'Salt (g)', kind: 'slider', defaultValue: 10, min: 2, max: 60, step: 1, unit: 'g' },
  ]),
  t('coffee_espresso_brew_ratio', 'Specialty Coffee & Espresso Brew Ratio Lab', 'Calculate exact coffee dose, water weight, bloom water, and extraction yield target for V60 Pour-Over, French Press, AeroPress, or Espresso.', 'culinary_recipes', 'live_workbench', 'Calculate Brew Recipe', ['coffee', 'espresso', 'v60', 'pour over', 'ratio', 'barista'], ['tea_steeping_temp_guide', 'kitchen_weight_volume_converter'], 'Brew Method & Dose', 'Includes 2×–3× bloom weight and step-by-step pour timing.', [
    { name: 'method', label: 'Brew Method', kind: 'chip_select', defaultValue: 'v60', options: [{ value: 'v60', label: 'V60 Pour-Over (1:16)' }, { value: 'french_press', label: 'French Press (1:15)' }, { value: 'espresso', label: 'Espresso Double (1:2)' }, { value: 'cold_brew', label: 'Cold Brew Concentrate (1:8)' }] },
    { name: 'dose_g', label: 'Ground Coffee Dose (g)', kind: 'slider', defaultValue: 18, min: 10, max: 120, step: 1, unit: 'g' },
  ]),
  t('baking_pan_area_scaler', 'Baking Pan Area & Batter Conversion Calc', 'Convert cake/brownie batter ratios accurately between round (8", 9", 10") and rectangular (9×13", 8×8") baking pans.', 'culinary_recipes', 'live_workbench', 'Compare Pan Areas', ['baking pan', 'cake', 'area', 'scale', 'oven', 'pastry'], ['recipe_serving_ratio_scaler', 'oven_temp_convection_converter'], 'Original Pan vs Your Pan', 'Computes exact batter scale multiplier using pan surface area.', [
    { name: 'from_pan', label: 'Recipe Pan', kind: 'chip_select', defaultValue: 'round_8', options: [{ value: 'round_8', label: '8" Round (50.3 in²)' }, { value: 'round_9', label: '9" Round (63.6 in²)' }, { value: 'sq_8', label: '8×8" Square (64 in²)' }, { value: 'rect_9_13', label: '9×13" Sheet (117 in²)' }] },
    { name: 'to_pan', label: 'Your Pan', kind: 'chip_select', defaultValue: 'rect_9_13', options: [{ value: 'round_8', label: '8" Round (50.3 in²)' }, { value: 'round_9', label: '9" Round (63.6 in²)' }, { value: 'sq_8', label: '8×8" Square (64 in²)' }, { value: 'rect_9_13', label: '9×13" Sheet (117 in²)' }] },
  ]),
  t('oven_temp_convection_converter', 'Oven Temperature (°F / °C / Gas Mark / Fan)', 'Convert conventional oven temperatures between Fahrenheit, Celsius, UK Gas Marks, and Convection/Air-Fryer fan adjustments.', 'culinary_recipes', 'live_workbench', 'Convert Oven Temp', ['oven', 'fahrenheit', 'celsius', 'gas mark', 'convection', 'air fryer'], ['baking_pan_area_scaler', 'meat_roasting_temp_guide'], 'Conventional Fahrenheit Temp', 'Applies the standard -25°F (-15°C) convection fan offset.', [
    { name: 'temp_f', label: 'Conventional Oven (°F)', kind: 'slider', defaultValue: 375, min: 225, max: 525, step: 5, unit: '°F' },
  ]),
  t('meat_roasting_temp_guide', 'Meat Roasting Safe Internal Temp & Rest Guide', 'Compute estimated roast time, pull-from-oven carryover temperature, and USDA-safe final resting internal temp.', 'culinary_recipes', 'live_workbench', 'Plan Roast Schedule', ['roast', 'chicken', 'beef', 'salmon', 'internal temp', 'cooking'], ['oven_temp_convection_converter', 'dinner_party_timeline_planner'], 'Protein & Weight', 'Accounts for +5°F to +10°F carryover cooking during rest.', [
    { name: 'protein', label: 'Protein Cut', kind: 'chip_select', defaultValue: 'chicken', options: [{ value: 'chicken', label: 'Whole Roast Chicken (165°F)' }, { value: 'beef_medrare', label: 'Beef Roast Med-Rare (135°F)' }, { value: 'salmon', label: 'Baked Salmon Fillet (130°F)' }, { value: 'turkey', label: 'Whole Turkey (165°F)' }] },
    { name: 'weight_lb', label: 'Weight (lbs)', kind: 'slider', defaultValue: 4, min: 1, max: 22, step: 0.5, unit: 'lb' },
  ]),
  t('pizza_dough_fermentation_calc', 'Neapolitan & NY Pizza Dough Ball Calculator', 'Calculate exact 00 flour, water, fine sea salt, and instant dry yeast weights for any number of dough balls and hydration.', 'culinary_recipes', 'live_workbench', 'Calculate Pizza Dough', ['pizza', 'dough', 'neapolitan', 'hydration', 'yeast', 'baking'], ['sourdough_hydration_bakers_pct', 'kitchen_weight_volume_converter'], 'Dough Ball Specs', 'Scales baker’s percentages for 24–72h cold fermentation.', [
    { name: 'balls', label: 'Number of Dough Balls', kind: 'slider', defaultValue: 4, min: 1, max: 20, step: 1 },
    { name: 'ball_weight_g', label: 'Weight per Ball (g)', kind: 'slider', defaultValue: 260, min: 180, max: 400, step: 10, unit: 'g' },
    { name: 'hydration_pct', label: 'Hydration (%)', kind: 'slider', defaultValue: 65, min: 55, max: 80, step: 1, unit: '%' },
  ]),
  t('meal_prep_batch_macro_calc', 'Weekly Meal-Prep Batch & Cost-Per-Box Calc', 'Split a bulk batch recipe across 4–10 containers showing exact calories, protein, carbs, fat, and cost per container.', 'culinary_recipes', 'live_workbench', 'Split Prep Containers', ['meal prep', 'macros', 'cost per meal', 'batch cooking', 'nutrition'], ['macro_grocery_list_builder', 'tdee_mifflin_macro_planner'], 'Batch Totals & Containers', 'Keeps weekly food budgets and macro targets predictable.', [
    { name: 'containers', label: 'Containers', kind: 'slider', defaultValue: 5, min: 2, max: 14, step: 1 },
    { name: 'total_cal', label: 'Total Batch Calories', kind: 'slider', defaultValue: 3000, min: 800, max: 12000, step: 100 },
    { name: 'total_protein_g', label: 'Total Batch Protein (g)', kind: 'slider', defaultValue: 220, min: 40, max: 800, step: 10, unit: 'g' },
    { name: 'total_cost', label: 'Total Grocery Cost ($)', kind: 'slider', defaultValue: 28, min: 5, max: 200, step: 1, unit: '$' },
  ]),
  t('spice_ingredient_sub_matrix', 'Emergency Baking & Spice Substitution Guide', 'Look up chef-tested emergency substitutions for buttermilk, eggs, heavy cream, baking powder, or specialty spices.', 'culinary_recipes', 'spotlight_bar', 'Find Substitutes', ['substitutes', 'baking', 'buttermilk', 'eggs', 'spices', 'cooking'], ['kitchen_weight_volume_converter', 'fridge_ingredient_meal_planner'], 'Missing Ingredient', 'Returns exact conversion ratios and flavor impact notes.', [
    { name: 'missing', label: 'Missing Ingredient', kind: 'chip_select', defaultValue: 'buttermilk', options: [{ value: 'buttermilk', label: 'Buttermilk (1 cup)' }, { value: 'egg_baking', label: 'Egg in Baking (1 large)' }, { value: 'heavy_cream', label: 'Heavy Cream (1 cup)' }, { value: 'baking_powder', label: 'Baking Powder (1 tsp)' }, { value: 'garam_masala', label: 'Garam Masala (1 tbsp)' }] },
  ]),
  t('tea_steeping_temp_guide', 'Artisan Tea Steeping Temp & Timer Guide', 'Get exact water temperature (°C/°F), leaf gram ratio, and steep duration for Green, Oolong, Black, White, and Herbal teas.', 'culinary_recipes', 'live_workbench', 'Get Steep Guide', ['tea', 'matcha', 'oolong', 'green tea', 'steeping', 'brewing'], ['coffee_espresso_brew_ratio', 'kitchen_weight_volume_converter'], 'Tea Variety & Cup Volume', 'Prevents bitter tannin over-extraction on delicate leaves.', [
    { name: 'tea_type', label: 'Tea Variety', kind: 'chip_select', defaultValue: 'green', options: [{ value: 'green', label: 'Japanese Green / Sencha' }, { value: 'oolong', label: 'Rolled Oolong' }, { value: 'black', label: 'Assam / Earl Grey Black' }, { value: 'white', label: 'Silver Needle White' }, { value: 'herbal', label: 'Chamomile / Peppermint Herbal' }] },
    { name: 'water_ml', label: 'Water Volume (mL)', kind: 'slider', defaultValue: 300, min: 150, max: 1200, step: 50, unit: 'mL' },
  ]),
  t('nutrition_label_svg_card', 'FDA-Style Nutrition Facts Label SVG Studio', 'Render a crisp, print-ready Nutrition Facts SVG card with automatic % Daily Value math for homemade products and meal kits.', 'culinary_recipes', 'guided_wizard', 'Render Nutrition SVG', ['nutrition label', 'calories', 'fda', 'svg', 'packaging', 'food'], ['meal_prep_batch_macro_calc', 'recipe_cost_menu_pricing'], 'Per-Serving Nutrition Values', 'Calculates %DV against standard 2,000-calorie reference values.', [
    { name: 'product', label: 'Product / Dish Name', kind: 'text_input', defaultValue: 'Artisan Granola Cluster', required: true },
    { name: 'calories', label: 'Calories / Serving', kind: 'slider', defaultValue: 240, min: 20, max: 1200, step: 10 },
    { name: 'protein_g', label: 'Protein (g)', kind: 'slider', defaultValue: 9, min: 0, max: 80, step: 1 },
    { name: 'carbs_g', label: 'Total Carbs (g)', kind: 'slider', defaultValue: 32, min: 0, max: 150, step: 1 },
    { name: 'fat_g', label: 'Total Fat (g)', kind: 'slider', defaultValue: 8, min: 0, max: 80, step: 1 },
  ]),
  t('recipe_cost_menu_pricing', 'Restaurant Food Cost % & Menu Pricing Lab', 'Calculate exact plate cost, gross profit per dish, and recommended menu price to hit a target 25%–32% food cost percentage.', 'culinary_recipes', 'live_workbench', 'Calculate Menu Price', ['food cost', 'restaurant', 'menu pricing', 'catering', 'margin', 'culinary'], ['nutrition_label_svg_card', 'meal_prep_batch_macro_calc'], 'Plate Ingredient Cost & Target %', 'Essential math for cafes, food trucks, and catering quotes.', [
    { name: 'plate_cost', label: 'Ingredient Cost per Plate ($)', kind: 'text_input', defaultValue: '4.25', required: true },
    { name: 'target_pct', label: 'Target Food Cost (%)', kind: 'slider', defaultValue: 28, min: 15, max: 45, step: 1, unit: '%' },
  ]),
  t('fermentation_brine_salt_calc', 'Lacto-Fermentation Salt Brine Calculator', 'Calculate exact non-iodized salt grams for 2%–5% weight-by-weight lacto-fermentation brines (kimchi, pickles, hot sauce).', 'culinary_recipes', 'live_workbench', 'Calculate Brine Salt', ['fermentation', 'brine', 'pickles', 'kimchi', 'hot sauce', 'salt'], ['sourdough_hydration_bakers_pct', 'kitchen_weight_volume_converter'], 'Produce + Water Total Weight', 'Uses total weight (vegetables + water) for food-safe salinity.', [
    { name: 'total_weight_g', label: 'Produce + Water Weight (g)', kind: 'slider', defaultValue: 1000, min: 200, max: 5000, step: 50, unit: 'g' },
    { name: 'salinity_pct', label: 'Salinity Target (%)', kind: 'chip_select', defaultValue: '2.5', options: [{ value: '2.0', label: '2.0% (Sauerkraut / Kimchi)' }, { value: '2.5', label: '2.5% (Hot Sauce / Peppers)' }, { value: '3.5', label: '3.5% (Whole Cucumber Pickles)' }] },
  ]),
  t('dinner_party_timeline_planner', 'Dinner Party Reverse-Countdown Cook Sheet', 'Generate a reverse-timed cooking schedule working backward from dinner serving time so every dish lands hot together.', 'culinary_recipes', 'guided_wizard', 'Build Cook Timeline', ['dinner party', 'cooking timeline', 'schedule', 'hosting', 'meal'], ['meat_roasting_temp_guide', 'recipe_serving_ratio_scaler'], 'Serving Time & Dishes', 'Prevents oven traffic jams and cold side dishes.', [
    { name: 'serve_time', label: 'Target Serve Time (HH:MM 24h)', kind: 'text_input', defaultValue: '19:30', required: true },
    { name: 'guests', label: 'Guest Count', kind: 'slider', defaultValue: 8, min: 2, max: 30, step: 1 },
  ]),
  t('rice_grain_water_ratio_guide', 'Precision Rice, Quinoa & Lentil Ratio Lab', 'Calculate exact grain weight, rinse/soak water volume, and simmer/rest times for fluffy basmati, jasmine, sushi rice, or quinoa.', 'culinary_recipes', 'live_workbench', 'Calculate Grain Ratio', ['rice', 'basmati', 'quinoa', 'lentils', 'water ratio', 'cooking'], ['fridge_ingredient_meal_planner', 'kitchen_weight_volume_converter'], 'Grain & Dry Cups', 'Eliminates mushy or undercooked grains on stovetop or rice cooker.', [
    { name: 'grain', label: 'Grain / Legume', kind: 'chip_select', defaultValue: 'basmati', options: [{ value: 'basmati', label: 'Aged Basmati Rice (1:1.5)' }, { value: 'jasmine', label: 'Thai Jasmine Rice (1:1.25)' }, { value: 'quinoa', label: 'White/Tri-Color Quinoa (1:1.75)' }, { value: 'red_lentils', label: 'Split Red Lentils (1:2.5)' }] },
    { name: 'dry_cups', label: 'Dry Grain (Cups)', kind: 'slider', defaultValue: 2, min: 0.5, max: 8, step: 0.5 },
  ]),
  t('flavor_pairing_wheel_builder', 'Culinary Flavor-Pairing & Balance Architect', 'Balance any dish across Salt, Fat, Acid, Heat, and Umami with complementary herb and aromatic pairing suggestions.', 'culinary_recipes', 'guided_wizard', 'Build Flavor Profile', ['flavor pairing', 'acid', 'umami', 'herbs', 'chef', 'seasoning'], ['spice_ingredient_sub_matrix', 'global_recipe_themealdb_finder'], 'Primary Base Ingredient', 'Diagnoses flat dishes and suggests finishing acids & garnishes.', [
    { name: 'base', label: 'Main Ingredient', kind: 'chip_select', defaultValue: 'tomato', options: [{ value: 'tomato', label: 'Roasted Tomato' }, { value: 'salmon', label: 'Seared Salmon' }, { value: 'chicken', label: 'Charred Chicken' }, { value: 'eggplant', label: 'Smoky Eggplant' }, { value: 'chocolate', label: 'Dark Chocolate' }] },
  ]),

  // =========================================================================
  // CATEGORY 29: PRODUCTIVITY, TIME & EVERYDAY TOOLS (20 TOOLS)
  // =========================================================================
  t('qr_code_svg_studio', 'QR Code SVG Studio (URL, WiFi & vCard)', 'Generate crisp, scalable vector QR codes for URLs, WiFi auto-join credentials (`WIFI:T:WPA;...`), or vCard contacts with custom colors.', 'everyday_productivity', 'live_workbench', 'Generate QR Code SVG', ['qr code', 'svg', 'wifi qr', 'vcard', 'barcode', 'productivity'], ['zip_security_auditor', 'universal_unit_converter'], 'Payload Type & Content', 'Renders a deterministic high-contrast vector QR matrix with finder & alignment markers.', [
    { name: 'mode', label: 'QR Payload Format', kind: 'chip_select', defaultValue: 'url', options: [{ value: 'url', label: 'Website URL / Text' }, { value: 'wifi', label: 'WiFi Auto-Join' }, { value: 'vcard', label: 'Contact vCard' }] },
    { name: 'payload', label: 'URL, WiFi SSID|Password, or Name|Email', kind: 'text_input', defaultValue: 'https://solviqua.example.com', required: true },
    { name: 'fg_color', label: 'Module Color', kind: 'color_picker', defaultValue: '#0F172A' },
  ]),
  t('zip_security_auditor', 'ZIP Archive Security & Zip-Bomb Auditor', 'Inspect dropped ZIP archives (or raw header specs) locally for path-traversal attacks (`../`), absolute paths, and zip-bomb compression ratios (>100:1).', 'everyday_productivity', 'drop_canvas', 'Audit ZIP Security', ['zip', 'security', 'zip bomb', 'path traversal', 'archive', 'audit'], ['qr_code_svg_studio', 'streaming_file_checksum_lab'], 'Drop .zip File or Inspect Sample Manifest', 'Parses ZIP local file headers (`PK\\x03\\x04`) safely without extracting a single byte to disk.', [
    { name: 'file', label: 'ZIP File (Optional)', kind: 'drop_zone', accept: '.zip' },
    { name: 'manifest_override', label: 'Or Paste Archive Entry Manifest (path, compressed_kb, uncompressed_kb)', kind: 'prompt_box', defaultValue: 'docs/report.pdf, 420, 610\nassets/logo.svg, 12, 34\n../../etc/passwd, 1, 2\nbomb/zeros.bin, 8, 950000' },
  ]),
  t('timezone_meeting_overlap_planner', 'Global Timezone Overlap Meeting Finder', 'Find humane overlapping working hours (09:00–18:00 local) across up to 4 global UTC offsets and export a clean invite table.', 'everyday_productivity', 'live_workbench', 'Find Overlap Hours', ['timezone', 'utc', 'meeting', 'remote', 'world clock', 'schedule'], ['business_days_deadline_calc', 'unix_epoch_iso_converter'], 'Participant UTC Offsets', 'Highlights golden overlap slots where nobody has to join at midnight.', [
    { name: 'zones', label: 'Team Cities & UTC Offsets (City:Offset)', kind: 'text_input', defaultValue: 'New York:-5, London:0, Dubai:+4, Karachi:+5', required: true },
  ]),
  t('business_days_deadline_calc', 'Business Days & Workday Deadline Calculator', 'Count exact Mon–Fri working days between two ISO dates or add N business days to a kickoff date cleanly.', 'everyday_productivity', 'live_workbench', 'Calculate Workdays', ['business days', 'workdays', 'deadline', 'calendar', 'date math'], ['timezone_meeting_overlap_planner', 'pomodoro_deep_work_planner'], 'Start Date & Target Span', 'Excludes Saturdays and Sundays automatically.', [
    { name: 'start_date', label: 'Start Date (YYYY-MM-DD)', kind: 'text_input', defaultValue: '2026-06-01', required: true },
    { name: 'add_business_days', label: 'Add Business Days', kind: 'slider', defaultValue: 15, min: 1, max: 180, step: 1 },
  ]),
  t('universal_unit_converter', 'Universal SI & Imperial Unit Converter', 'Convert Length, Mass, Temperature, Area, and Data Storage (SI KB vs IEC KiB) simultaneously in one precision reference table.', 'everyday_productivity', 'live_workbench', 'Convert Units', ['unit converter', 'metric', 'imperial', 'km to miles', 'kg to lbs', 'celsius'], ['kitchen_weight_volume_converter', 'unix_epoch_iso_converter'], 'Dimension & Input Value', 'Outputs every related unit in one glance.', [
    { name: 'dimension', label: 'Unit Family', kind: 'chip_select', defaultValue: 'length', options: [{ value: 'length', label: 'Length (meters)' }, { value: 'mass', label: 'Mass (kilograms)' }, { value: 'temp', label: 'Temperature (°C)' }, { value: 'data', label: 'Data Storage (GB)' }] },
    { name: 'value', label: 'Numeric Value', kind: 'text_input', defaultValue: '100', required: true },
  ]),
  t('smart_text_cleaner_deduper', 'Smart Text Cleaner, Trimmer & Line Deduper', 'Strip invisible zero-width chars, collapse extra whitespace, deduplicate lines preserving order, and optionally sort A–Z.', 'everyday_productivity', 'live_workbench', 'Clean & Dedupe Text', ['text cleaner', 'deduplicate', 'remove duplicates', 'trim', 'sort lines'], ['case_slug_transformer_lab', 'markdown_linter_toc_studio'], 'Raw Text Block', 'Reports exact lines removed and invisible characters stripped.', [
    { name: 'text', label: 'Input Text', kind: 'prompt_box', defaultValue: '  alpha@example.com  \nbeta@example.com\nalpha@example.com\n\n  gamma@example.com\u200B\nbeta@example.com' },
    { name: 'sort_az', label: 'Sort Alphabetically?', kind: 'chip_select', defaultValue: 'no', options: [{ value: 'no', label: 'Keep Original Order' }, { value: 'yes', label: 'Sort A → Z' }] },
  ]),
  t('unix_epoch_iso_converter', 'Unix Epoch Timestamp ↔ ISO-8601 Lab', 'Convert Unix seconds/milliseconds to UTC ISO-8601, RFC 2822, relative age, and vice versa.', 'everyday_productivity', 'live_workbench', 'Convert Timestamp', ['unix', 'epoch', 'timestamp', 'iso8601', 'utc', 'time'], ['timezone_meeting_overlap_planner', 'cron_humanizer_next_runs'], 'Unix Timestamp or ISO Date', 'Auto-detects 10-digit seconds vs 13-digit milliseconds.', [
    { name: 'input_ts', label: 'Epoch or ISO-8601 String', kind: 'text_input', defaultValue: '1767225600', required: true },
  ]),
  t('pomodoro_deep_work_planner', 'Deep-Work Pomodoro Day Schedule Builder', 'Generate a timestamped focus schedule alternating 25/5 or 50/10 deep-work blocks with long recovery breaks.', 'everyday_productivity', 'guided_wizard', 'Build Focus Schedule', ['pomodoro', 'deep work', 'time blocking', 'focus', 'productivity'], ['eisenhower_priority_matrix_html', 'kanban_sprint_board_html'], 'Start Time & Cadence', 'Prevents context-switching burnout with explicit buffer breaks.', [
    { name: 'start_hhmm', label: 'Workday Start (HH:MM)', kind: 'text_input', defaultValue: '09:00', required: true },
    { name: 'cadence', label: 'Block Cadence', kind: 'chip_select', defaultValue: '50_10', options: [{ value: '25_5', label: 'Classic 25m / 5m' }, { value: '50_10', label: 'Deep 50m / 10m' }, { value: '90_20', label: 'Ultradian 90m / 20m' }] },
    { name: 'blocks', label: 'Focus Blocks', kind: 'slider', defaultValue: 4, min: 2, max: 8, step: 1 },
  ]),
  t('roman_base_radix_converter', 'Number Base (Bin/Oct/Dec/Hex) & Roman Lab', 'Convert integers between Decimal, Binary, Octal, Hexadecimal, and Classical Roman Numerals (1–3999).', 'everyday_productivity', 'live_workbench', 'Convert Number Bases', ['binary', 'hex', 'octal', 'roman numerals', 'radix', 'converter'], ['universal_unit_converter', 'cidr_subnet_ip_calculator'], 'Integer Value', 'Supports decimal, `0x` hex, or `0b` binary input.', [
    { name: 'num', label: 'Number (e.g. 2026 or 0xFF)', kind: 'text_input', defaultValue: '2026', required: true },
  ]),
  t('kanban_sprint_board_html', 'Printable Kanban Task Board HTML Studio', 'Turn comma/line tasks tagged `[TODO]`, `[DOING]`, `[DONE]` into a clean, sandbox-previewable 3-column HTML Kanban board.', 'everyday_productivity', 'guided_wizard', 'Render Kanban Board', ['kanban', 'tasks', 'sprint', 'board', 'html', 'productivity'], ['eisenhower_priority_matrix_html', 'pomodoro_deep_work_planner'], 'Board Title & Tasks', 'Prefix lines with `TODO:`, `DOING:`, or `DONE:`.', [
    { name: 'title', label: 'Board Title', kind: 'text_input', defaultValue: 'Q3 Launch Readiness', required: true },
    { name: 'tasks', label: 'Tagged Tasks', kind: 'prompt_box', defaultValue: 'DONE: Finalize 30-category architecture\nDONE: Run automated test suite\nDOING: Publish release documentation\nTODO: Send beta invite newsletter\nTODO: Review customer feedback loop' },
  ]),
  t('eisenhower_priority_matrix_html', 'Eisenhower Urgent/Important Matrix Studio', 'Classify tasks across the 4 Eisenhower quadrants (Do Now, Schedule, Delegate, Eliminate) in a visual HTML decision matrix.', 'everyday_productivity', 'guided_wizard', 'Build Priority Matrix', ['eisenhower', 'prioritization', 'urgent', 'important', 'matrix', 'focus'], ['kanban_sprint_board_html', 'decision_weighted_scorecard'], 'Quadrant Inputs', 'Clarifies high-leverage deep work from noisy interruptions.', [
    { name: 'do_now', label: 'Q1 Urgent + Important (comma-sep)', kind: 'text_input', defaultValue: 'Fix checkout outage, Sign client MSA' },
    { name: 'schedule', label: 'Q2 Not Urgent + Important', kind: 'text_input', defaultValue: 'Q4 roadmap strategy, Architecture refactor' },
    { name: 'delegate', label: 'Q3 Urgent + Low Impact', kind: 'text_input', defaultValue: 'Routine vendor invoice reply, Status ping' },
    { name: 'eliminate', label: 'Q4 Neither', kind: 'text_input', defaultValue: 'Unscheduled chat browsing, Redundant slides' },
  ]),
  t('decision_weighted_scorecard', 'Weighted Multi-Criteria Decision Matrix', 'Score competing options objectively across weighted criteria (`Option, CostScore, SpeedScore, QualityScore`) with clear winner math.', 'everyday_productivity', 'live_workbench', 'Compute Weighted Winner', ['decision matrix', 'scorecard', 'weighted', 'comparison', 'productivity'], ['eisenhower_priority_matrix_html', 'kanban_sprint_board_html'], 'Criteria Weights & Option Scores (1–10)', 'Normalizes weights automatically so tradeoffs stay transparent.', [
    { name: 'weights', label: 'Weights (Cost, Speed, Quality)', kind: 'text_input', defaultValue: '30, 30, 40', required: true },
    { name: 'options', label: 'Options (Name, Cost, Speed, Quality)', kind: 'prompt_box', defaultValue: 'Vendor Alpha, 8, 7, 9\nVendor Beta, 9, 9, 6\nIn-House Build, 6, 5, 10' },
  ]),
  t('daily_meeting_action_extractor', 'Meeting Notes → Action Items & Owners Kit', 'Parse messy meeting transcripts or bullet notes into clean Decisions, Action Items (Owner + Due), and Follow-Up Questions.', 'everyday_productivity', 'live_workbench', 'Extract Action Items', ['meeting notes', 'minutes', 'action items', 'summary', 'productivity'], ['kanban_sprint_board_html', 'executive_email_polisher'], 'Raw Meeting Notes', 'Detects lines containing `TODO`, `ACTION`, `@owner`, or `DECIDED`.', [
    { name: 'notes', label: 'Meeting Notes', kind: 'prompt_box', defaultValue: 'DECIDED: Ship v2 onboarding flow on Tuesday\nACTION: @maya finalize mobile layout QA by Monday\nACTION: @alex update DNS records and SSL cert\nQUESTION: Do we need French locale copy before Friday?' },
  ]),
  t('packing_travel_checklist_kit', 'Smart Trip Packing Checklist Builder', 'Generate a categorized travel packing checklist (Documents, Tech, Clothing, Toiletries) scaled to trip length and climate.', 'everyday_productivity', 'guided_wizard', 'Build Packing List', ['travel', 'packing', 'checklist', 'trip', 'vacation', 'productivity'], ['timezone_meeting_overlap_planner', 'bill_split_tip_calculator'], 'Trip Duration & Climate', 'Scales garment counts cleanly to carry-on limits.', [
    { name: 'days', label: 'Trip Length (Days)', kind: 'slider', defaultValue: 5, min: 1, max: 30, step: 1 },
    { name: 'climate', label: 'Destination Climate', kind: 'chip_select', defaultValue: 'mild', options: [{ value: 'warm', label: 'Warm / Beach' }, { value: 'mild', label: 'Mild / City' }, { value: 'cold', label: 'Cold / Winter' }] },
  ]),
  t('bill_split_tip_calculator', 'Group Bill Split, Tax & Tip Calculator', 'Split restaurant or group bills cleanly with pre-tax tip calculation, exact per-person total, and fair rounding.', 'everyday_productivity', 'live_workbench', 'Split Group Bill', ['bill split', 'tip', 'restaurant', 'group', 'calculator', 'everyday'], ['packing_travel_checklist_kit', 'universal_unit_converter'], 'Subtotal, Tax, Tip & Diners', 'Calculates tip cleanly on pre-tax subtotal.', [
    { name: 'subtotal', label: 'Pre-Tax Subtotal ($)', kind: 'text_input', defaultValue: '164.50', required: true },
    { name: 'tax_pct', label: 'Sales Tax (%)', kind: 'slider', defaultValue: 8.5, min: 0, max: 25, step: 0.5, unit: '%' },
    { name: 'tip_pct', label: 'Tip (%)', kind: 'slider', defaultValue: 18, min: 0, max: 35, step: 1, unit: '%' },
    { name: 'people', label: 'People Splitting', kind: 'slider', defaultValue: 4, min: 1, max: 20, step: 1 },
  ]),
  t('age_milestone_date_span', 'Exact Age, Day-of-Week & Milestone Tracker', 'Calculate exact age in years/months/days, total days lived, day of week born, and upcoming round-number milestones (10,000th day!).', 'everyday_productivity', 'live_workbench', 'Calculate Milestones', ['age', 'birthday', 'days lived', 'milestone', 'date', 'calendar'], ['business_days_deadline_calc', 'unix_epoch_iso_converter'], 'Birth or Launch Date', 'Computes 10,000-day and 1,000-week milestone dates.', [
    { name: 'iso_date', label: 'Date (YYYY-MM-DD)', kind: 'text_input', defaultValue: '1996-08-14', required: true },
  ]),
  t('list_randomizer_team_shuffler', 'Fair Team Shuffler & Raffle Picker', 'Deterministically or randomly shuffle participants into balanced teams or draw unbiased winners with transparent audit seed.', 'everyday_productivity', 'live_workbench', 'Shuffle Balanced Teams', ['randomizer', 'team generator', 'shuffle', 'raffle', 'picker', 'everyday'], ['decision_weighted_scorecard', 'smart_text_cleaner_deduper'], 'Participant List & Team Count', 'Uses Fisher-Yates shuffle for mathematically unbiased distribution.', [
    { name: 'names', label: 'Participants (one per line)', kind: 'prompt_box', defaultValue: 'Alex\nMaya\nOmar\nSofia\nLiam\nZara\nNoah\nElena' },
    { name: 'teams', label: 'Number of Teams', kind: 'slider', defaultValue: 2, min: 2, max: 8, step: 1 },
  ]),
  t('aspect_paper_size_iso_ref', 'ISO A-Series & US Paper Size Reference', 'Look up exact mm, cm, inches, and 300-DPI pixel dimensions for A0–A6, US Letter, Legal, and Tabloid sheets.', 'everyday_productivity', 'live_workbench', 'Inspect Paper Specs', ['a4', 'letter', 'paper size', 'iso 216', 'print', 'dimensions'], ['print_dpi_megapixel_calc', 'universal_unit_converter'], 'Standard Sheet Format', 'Includes 300 DPI print pixel targets and bleed margins.', [
    { name: 'paper', label: 'Paper Standard', kind: 'chip_select', defaultValue: 'A4', options: [{ value: 'A4', label: 'ISO A4 (210×297 mm)' }, { value: 'A3', label: 'ISO A3 (297×420 mm)' }, { value: 'A5', label: 'ISO A5 (148×210 mm)' }, { value: 'LETTER', label: 'US Letter (8.5×11 in)' }, { value: 'LEGAL', label: 'US Legal (8.5×14 in)' }] },
  ]),
  t('habit_streak_consistency_calc', 'Habit Consistency & 1% Compounding Tracker', 'Calculate adherence percentage, missed-day recovery budget, and annual repetition count for any daily or weekly habit.', 'everyday_productivity', 'live_workbench', 'Analyze Habit Consistency', ['habit', 'streak', 'consistency', 'goals', 'productivity', 'tracker'], ['pomodoro_deep_work_planner', 'eisenhower_priority_matrix_html'], 'Weekly Frequency & Logged Days', 'Focuses on sustainable 85%+ adherence instead of fragile all-or-nothing streaks.', [
    { name: 'target_per_week', label: 'Target Days / Week', kind: 'slider', defaultValue: 5, min: 1, max: 7, step: 1 },
    { name: 'completed_30d', label: 'Completed in Last 30 Days', kind: 'slider', defaultValue: 19, min: 0, max: 30, step: 1 },
  ]),
  t('ascii_box_table_formatter', 'Clean ASCII & Markdown Table Formatter', 'Convert raw CSV or pipe-delimited rows into perfectly padded monospace ASCII box tables and aligned GitHub Markdown tables.', 'everyday_productivity', 'live_workbench', 'Format Monospace Table', ['ascii table', 'markdown table', 'formatter', 'cli', 'docs', 'productivity'], ['markdown_linter_toc_studio', 'smart_text_cleaner_deduper'], 'CSV Rows to Align', 'Auto-calculates column widths for crisp terminal or README pasting.', [
    { name: 'csv_rows', label: 'Rows (comma-separated)', kind: 'prompt_box', defaultValue: 'Service, Region, Latency, Status\nAPI Gateway, us-east, 18ms, Healthy\nWorker Pool, eu-west, 24ms, Healthy\nEdge Cache, ap-south, 11ms, Healthy' },
  ]),

  // =========================================================================
  // CATEGORY 30: WRITING, COPYWRITING & LANGUAGE CRAFT (20 TOOLS)
  // =========================================================================
  t('readability_passive_voice_auditor', 'Readability Grade & Passive-Voice Auditor', 'Audit any article or essay for Flesch-Kincaid grade level, passive-voice constructions (`was/were/been + participle`), and overlong sentences.', 'writing_language_craft', 'live_workbench', 'Audit Readability & Voice', ['readability', 'passive voice', 'flesch kincaid', 'editing', 'writing', 'prose'], ['sentence_rhythm_visualizer_svg', 'filler_cliche_word_detector'], 'Draft Prose to Audit', 'Flags exact passive clauses and sentences over 25 words.', [
    { name: 'prose', label: 'Draft Text', kind: 'prompt_box', defaultValue: 'The quarterly report was written by the operations team last Friday. Our product metrics were improved significantly when onboarding steps were reduced from six to two. Clear, active sentences keep readers engaged and drive immediate action.' },
  ]),
  t('headline_clarity_power_scorer', 'Headline Clarity, Specificity & Power Scorer', 'Score blog, newsletter, or landing-page headlines across character length, numeric specificity, emotional power words, and clarity.', 'writing_language_craft', 'live_workbench', 'Score Headline', ['headline', 'copywriting', 'ctr', 'title', 'blog', 'writing'], ['readability_passive_voice_auditor', 'cta_microcopy_ab_variants'], 'Candidate Headline', 'Benchmarks against optimal 45–65 character SERP and inbox widths.', [
    { name: 'headline', label: 'Headline to Evaluate', kind: 'text_input', defaultValue: '7 Proven Ways to Cut Build Latency by 40% Without Rewriting Your Stack', required: true },
  ]),
  t('markdown_linter_toc_studio', 'Markdown Linter & Automatic Anchor TOC', 'Lint Markdown headings (skipped levels, duplicate H1s, bare links) and generate a clean GitHub-compatible Table of Contents.', 'writing_language_craft', 'live_workbench', 'Lint Markdown & Build TOC', ['markdown', 'toc', 'table of contents', 'linter', 'documentation', 'writing'], ['ascii_box_table_formatter', 'readability_passive_voice_auditor'], 'Markdown Document', 'Generates exact `#slug-anchor` links matching GitHub Markdown rules.', [
    { name: 'markdown', label: 'Markdown Source', kind: 'prompt_box', defaultValue: '# Solviqua Architecture Guide\n\n## Core Principles\n\n### Modular Tool Registry\n\n### Async Job Streaming\n\n## Security & SSRF Defenses\n\n## Deployment Checklist' },
  ]),
  t('bilingual_ltr_rtl_brief_builder', 'Bilingual LTR / RTL Editorial Brief Studio', 'Render a polished side-by-side HTML editorial preview pairing English (LTR) with Arabic or Urdu (RTL) copy and proper `dir` attributes.', 'writing_language_craft', 'guided_wizard', 'Render Bilingual Brief', ['rtl', 'ltr', 'arabic', 'urdu', 'bilingual', 'localization', 'writing'], ['readability_passive_voice_auditor', 'executive_email_polisher'], 'LTR & RTL Copy Blocks', 'Applies clean `dir="rtl"` isolation and Noto/system typography stacks.', [
    { name: 'en_title', label: 'English Headline (LTR)', kind: 'text_input', defaultValue: 'Built for Clarity Across Every Language', required: true },
    { name: 'en_body', label: 'English Body', kind: 'text_input', defaultValue: 'Every tool adapts cleanly to your workflow with instant previews and zero clutter.' },
    { name: 'rtl_title', label: 'Arabic / Urdu Headline (RTL)', kind: 'text_input', defaultValue: 'مصمم للوضوح والسرعة في كل لغة' },
    { name: 'rtl_body', label: 'Arabic / Urdu Body', kind: 'text_input', defaultValue: 'تتكيف كل أداة بسلاسة مع سير عملك مع معاينات فورية وتجربة نظيفة.' },
  ]),
  t('filler_cliche_word_detector', 'Filler Words, Weasel Words & Cliché Stripper', 'Detect weak adverbs (`very`, `really`, `just`, `actually`), corporate buzzwords (`synergy`, `leverage`), and provide crisp replacements.', 'writing_language_craft', 'live_workbench', 'Detect Weak Fillers', ['filler words', 'weasel words', 'cliche', 'editing', 'copywriting', 'writing'], ['readability_passive_voice_auditor', 'executive_email_polisher'], 'Text to Tighten', 'Highlights exact counts of weak qualifiers and bloated phrases.', [
    { name: 'text', label: 'Draft Copy', kind: 'prompt_box', defaultValue: 'We really just want to leverage best-in-class synergy in order to basically make a very unique and game-changing platform for our users at the end of the day.' },
  ]),
  t('sentence_rhythm_visualizer_svg', 'Sentence Length Rhythm Visualizer SVG', 'Visualize paragraph cadence as an SVG bar chart contrasting punchy short sentences (<10w) against long analytical clauses (>25w).', 'writing_language_craft', 'live_workbench', 'Visualize Prose Rhythm', ['sentence length', 'rhythm', 'cadence', 'svg', 'editing', 'writing'], ['readability_passive_voice_auditor', 'lexical_diversity_ttr_lab'], 'Paragraph to Map', 'Great writing varies sentence length like music.', [
    { name: 'text', label: 'Prose Sample', kind: 'prompt_box', defaultValue: 'Short sentences land hard. When you follow a crisp opening with a slightly longer explanation that unpacks the mechanics and context behind the idea, readers glide effortlessly. Then stop. Reset the beat. Contrast creates momentum.' },
  ]),
  t('case_slug_transformer_lab', 'Case & URL Slug Transformer (All 8 Formats)', 'Convert any phrase simultaneously into `camelCase`, `PascalCase`, `snake_case`, `kebab-case`, `CONSTANT_CASE`, `Title Case`, and URL-safe slug.', 'writing_language_craft', 'live_workbench', 'Transform Case & Slug', ['case converter', 'camelCase', 'snake_case', 'kebab-case', 'slug', 'title case'], ['smart_text_cleaner_deduper', 'headline_clarity_power_scorer'], 'Source Phrase or Identifier', 'Handles punctuation, accents, and mixed casing cleanly.', [
    { name: 'phrase', label: 'Input Phrase', kind: 'text_input', defaultValue: 'Solviqua 600-Tool Self-Hosted Platform!', required: true },
  ]),
  t('lexical_diversity_ttr_lab', 'Vocabulary Richness (TTR) & Word Frequency', 'Calculate Type-Token Ratio (lexical diversity), top repeated content words, and overused-word flags for sharper essays.', 'writing_language_craft', 'live_workbench', 'Analyze Vocabulary', ['word frequency', 'vocabulary', 'ttr', 'lexical diversity', 'writing', 'nlp'], ['sentence_rhythm_visualizer_svg', 'filler_cliche_word_detector'], 'Article or Essay Text', 'Ignores common stopwords to spotlight true thematic repetition.', [
    { name: 'text', label: 'Text Sample', kind: 'prompt_box', defaultValue: 'Design systems scale product consistency when teams document design tokens clearly. Clear design tokens align engineering and design teams around shared color, spacing, and typography constraints.' },
  ]),
  t('reading_speech_time_estimator', 'Reading, Skimming & Keynote Speech Timer', 'Estimate silent reading time (238 WPM), fast skimming time, and confident stage keynote delivery time (130 WPM) from any draft.', 'writing_language_craft', 'live_workbench', 'Estimate Delivery Time', ['reading time', 'speech timer', 'keynote', 'wpm', 'blog', 'writing'], ['video_script_teleprompter_pacer', 'readability_passive_voice_auditor'], 'Article or Speech Draft', 'Also computes word, character, and paragraph counts.', [
    { name: 'text', label: 'Draft Copy', kind: 'prompt_box', defaultValue: 'Good morning everyone. Today we are talking about why fast, local-first software wins user trust. Every millisecond saved multiplies across thousands of daily decisions.' },
  ]),
  t('executive_email_polisher', 'Executive BLUF Email & Memo Architect', 'Restructure verbose drafts into crisp BLUF (Bottom Line Up Front) executive emails with clear asks, deadlines, and bullet context.', 'writing_language_craft', 'guided_wizard', 'Format BLUF Email', ['email', 'bluf', 'executive', 'memo', 'communication', 'writing'], ['meeting_minutes_action_extractor', 'bilingual_ltr_rtl_brief_builder'], 'Subject, Core Ask & Deadline', 'Busy leaders read the first 2 lines — put the decision right on top.', [
    { name: 'subject', label: 'Email Topic', kind: 'text_input', defaultValue: 'Q3 Infrastructure Budget Sign-Off', required: true },
    { name: 'ask', label: 'Decision / Action Needed', kind: 'text_input', defaultValue: 'Approve $4,200/mo dedicated cluster migration by Thursday 17:00 UTC' },
    { name: 'context', label: 'Key Supporting Facts (comma-separated)', kind: 'text_input', defaultValue: 'Cuts P95 latency 42%, Zero downtime cutover planned, Saves $1,800/mo vs managed tier' },
  ]),
  t('proofreading_style_linter', 'Typography & Punctuation Consistency Linter', 'Check drafts for doubled words (`the the`), mixed straight/curly quotes, double spaces, inconsistent Oxford commas, and trailing whitespace.', 'writing_language_craft', 'live_workbench', 'Lint Draft Punctuation', ['proofreading', 'grammar', 'typography', 'linter', 'editing', 'writing'], ['readability_passive_voice_auditor', 'markdown_linter_toc_studio'], 'Draft to Proofread', 'Catches mechanical errors spellcheckers routinely miss.', [
    { name: 'text', label: 'Draft Prose', kind: 'prompt_box', defaultValue: 'We shipped the the release on  Monday morning. Users loved the speed, clarity and reliability!  However "mixed quotes" and extra spaces should be cleaned up.' },
  ]),
  t('cta_microcopy_ab_variants', 'High-Converting CTA & UX Microcopy Lab', 'Generate 8 action-oriented button, empty-state, and signup microcopy variations tailored to your product value proposition.', 'writing_language_craft', 'guided_wizard', 'Generate CTA Variants', ['cta', 'ux writing', 'microcopy', 'conversion', 'copywriting', 'buttons'], ['headline_clarity_power_scorer', 'value_prop_framework_builder'], 'User Outcome & Friction Reducer', 'Replaces generic "Submit" labels with clear, low-friction verbs.', [
    { name: 'outcome', label: 'Core User Outcome', kind: 'text_input', defaultValue: 'audit site speed in 10 seconds', required: true },
    { name: 'reducer', label: 'Friction Reducer', kind: 'text_input', defaultValue: 'No account required' },
  ]),
  t('value_prop_framework_builder', 'PAS / AIDA / JTBD Copywriting Framework Kit', 'Structure any product offer simultaneously across Problem-Agitate-Solve (PAS), AIDA, and Jobs-To-Be-Done positioning statements.', 'writing_language_craft', 'guided_wizard', 'Build Copy Frameworks', ['copywriting', 'pas', 'aida', 'jtbd', 'positioning', 'marketing'], ['cta_microcopy_ab_variants', 'headline_clarity_power_scorer'], 'Product, Audience & Pain Point', 'Produces ready-to-test hero copy blocks without buzzwords.', [
    { name: 'product', label: 'Product Name', kind: 'text_input', defaultValue: 'Solviqua', required: true },
    { name: 'audience', label: 'Target Audience', kind: 'text_input', defaultValue: 'builders, analysts, and creators' },
    { name: 'pain', label: 'Core Frustration Solved', kind: 'text_input', defaultValue: 'juggling dozens of slow, ad-heavy utility sites' },
  ]),
  t('release_notes_changelog_craft', 'User-Facing Release Notes & Changelog Craft', 'Transform terse developer commit bullets (`feat:`, `fix:`, `perf:`) into clear, benefit-led customer release notes.', 'writing_language_craft', 'live_workbench', 'Polish Release Notes', ['release notes', 'changelog', 'product writing', 'saas', 'updates'], ['markdown_linter_toc_studio', 'executive_email_polisher'], 'Version & Raw Commit Lines', 'Groups changes under Highlights, Improvements, and Fixes cleanly.', [
    { name: 'version', label: 'Release Version', kind: 'text_input', defaultValue: 'v2.4.0', required: true },
    { name: 'commits', label: 'Raw Commits (one per line)', kind: 'prompt_box', defaultValue: 'feat: add QR SVG generator with WiFi and vCard modes\nperf: reduce SSE telemetry overhead by 35%\nfix: preserve RTL direction in bilingual brief exports\nfeat: add ZIP path-traversal and zip-bomb inspector' },
  ]),
  t('press_release_ap_formatter', 'AP-Style Press Release & Media Boilerplate', 'Assemble a journalist-ready press release with FOR IMMEDIATE RELEASE dateline, inverted-pyramid lead, quote block, and boilerplate.', 'writing_language_craft', 'guided_wizard', 'Draft Press Release', ['press release', 'pr', 'ap style', 'media', 'announcement', 'writing'], ['value_prop_framework_builder', 'headline_clarity_power_scorer'], 'Announcement Core Facts', 'Follows standard newsroom inverted-pyramid formatting.', [
    { name: 'org', label: 'Organization Name', kind: 'text_input', defaultValue: 'Acme Studio', required: true },
    { name: 'city', label: 'Dateline City', kind: 'text_input', defaultValue: 'SAN FRANCISCO' },
    { name: 'news', label: 'Headline Announcement', kind: 'text_input', defaultValue: 'Launches Self-Hosted 600-Tool Utility Platform for Global Teams' },
  ]),
  t('cold_outreach_personalizer', 'Non-Spammy B2B Cold Email Framework', 'Craft a crisp 75-word personalized outreach email anchored in a concrete observation, relevant proof, and low-friction ask.', 'writing_language_craft', 'guided_wizard', 'Draft Outreach Email', ['cold email', 'outreach', 'b2b', 'sales copy', 'writing'], ['executive_email_polisher', 'value_prop_framework_builder'], 'Prospect Observation & Value', 'Stays strictly under 90 words for maximum mobile reply rate.', [
    { name: 'recipient_role', label: 'Recipient Role / Team', kind: 'text_input', defaultValue: 'Head of Engineering', required: true },
    { name: 'observation', label: 'Specific Observation', kind: 'text_input', defaultValue: 'your recent post on consolidating internal dev scripts' },
    { name: 'offer', label: 'Concrete Value Offer', kind: 'text_input', defaultValue: 'a self-hosted toolkit covering DevOps, SEO, and security audits' },
  ]),
  t('glossary_acronym_extractor', 'Technical Acronym & Glossary Extractor', 'Automatically detect uppercase acronyms (API, SSRF, WCAG, EBU, TDEE) in technical prose and build a clean Markdown glossary table.', 'writing_language_craft', 'live_workbench', 'Extract Acronyms', ['glossary', 'acronyms', 'documentation', 'technical writing', 'editing'], ['markdown_linter_toc_studio', 'lexical_diversity_ttr_lab'], 'Technical Document Text', 'Lists every unique acronym with frequency and definition stubs.', [
    { name: 'doc', label: 'Technical Draft', kind: 'prompt_box', defaultValue: 'Our PWA streams SSE updates over HTTPS with strict SSRF validation, WCAG AA contrast checks, and automated JSON/CSV exports.' },
  ]),
  t('tone_voice_styleguide_kit', 'Brand Voice & Tone Matrix Builder', 'Generate a practical brand voice guide with concrete Do/Don’t sentence rewrites across Support, Docs, and Marketing channels.', 'writing_language_craft', 'guided_wizard', 'Build Voice Guide', ['brand voice', 'tone', 'style guide', 'content strategy', 'writing'], ['value_prop_framework_builder', 'cta_microcopy_ab_variants'], 'Brand Name & 3 Voice Pillars', 'Defines crisp guardrails any writer or contributor can follow immediately.', [
    { name: 'brand', label: 'Brand Name', kind: 'text_input', defaultValue: 'Solviqua', required: true },
    { name: 'pillars', label: '3 Voice Pillars (comma-sep)', kind: 'text_input', defaultValue: 'Direct, Technically Honest, Calmly Helpful' },
  ]),
  t('plain_english_jargon_translator', 'Plain-English Jargon Simplifier Audit', 'Identify bureaucratic and legalistic phrases (`utilize`, `aforementioned`, `in the event that`, `commence`) and replace them with clear English.', 'writing_language_craft', 'live_workbench', 'Simplify Jargon', ['plain english', 'jargon', 'clarity', 'editing', 'writing', 'accessibility'], ['filler_cliche_word_detector', 'readability_passive_voice_auditor'], 'Complex Draft', 'Produces an instant simplified rewrite alongside every substitution made.', [
    { name: 'text', label: 'Draft to Simplify', kind: 'prompt_box', defaultValue: 'In the event that users wish to utilize the aforementioned utility prior to commencing deployment, they should endeavor to ascertain whether all parameters are sufficient.' },
  ]),
  t('character_social_limits_checker', 'Multi-Platform Character & Byte Limit Checker', 'Check copy simultaneously against X (280), Meta Title (60), Meta Description (155), LinkedIn (3000), SMS GSM-7 (160), and UTF-8 bytes.', 'writing_language_craft', 'live_workbench', 'Check Platform Limits', ['character counter', 'word counter', 'meta description', 'sms', 'social limits', 'writing'], ['headline_clarity_power_scorer', 'case_slug_transformer_lab'], 'Copy to Measure', 'Shows exact remaining headroom or overflow for 6 major channels.', [
    { name: 'copy', label: 'Copy Block', kind: 'prompt_box', defaultValue: 'Solviqua brings 600 authentic, self-hosted tools across 30 categories into one fast installable PWA with live previews and zero clutter.' },
  ]),
];
