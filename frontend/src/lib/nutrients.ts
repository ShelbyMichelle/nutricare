// Nutrient catalogue and every food-composition calculation used in OfficialCare.
// Rules enforced here: a missing value is never treated as zero, a total is only
// reported when every contributing food recorded that nutrient, and household
// measures are only converted when a measured weight exists for that food.

export type NutrientKey =
  | "moisture_g"
  | "nitrogen_g"
  | "energy_kj"
  | "energy_kcal"
  | "protein_g"
  | "carb_g"
  | "fat_g"
  | "total_carbohydrate_g"
  | "fibre_g"
  | "available_carbohydrate_g"
  | "ash_g"
  | "vitamin_a_re_ug"
  | "vitamin_b6_mg"
  | "pantothenate_mg"
  | "biotin_ug"
  | "vitamin_d_ug"
  | "vitamin_e_mg"
  | "saturated_fat_g"
  | "monounsaturated_fat_g"
  | "polyunsaturated_fat_g"
  | "cholesterol_mg"
  | "total_sugars_g"
  | "added_sugars_g"
  | "starch_g"
  | "copper_mg"
  | "manganese_ug"
  | "iodine_ug"
  | "selenium_ug"
  | "phytate_mg"
  | "vitamin_a_ug"
  | "vitamin_a_rae_ug"
  | "retinol_ug"
  | "beta_carotene_ug"
  | "alpha_carotene_ug"
  | "beta_cryptoxanthin_ug"
  | "vitamin_c_mg"
  | "thiamin_mg"
  | "riboflavin_mg"
  | "niacin_mg"
  | "folate_ug"
  | "vitamin_b12_ug"
  | "calcium_mg"
  | "iron_mg"
  | "zinc_mg"
  | "magnesium_mg"
  | "potassium_mg"
  | "phosphorus_mg"
  | "sodium_mg";

export const MAFOODS_CALCULATION_VERSION = "mafoods-2019-v1";

export const MAFOODS_RETAINED_NUTRIENTS: NutrientKey[] = [
  "calcium_mg", "iron_mg", "magnesium_mg", "phosphorus_mg", "potassium_mg",
  "sodium_mg", "zinc_mg", "copper_mg", "thiamin_mg", "riboflavin_mg",
  "niacin_mg", "vitamin_a_ug", "vitamin_a_rae_ug", "vitamin_b6_mg",
  "vitamin_b12_ug", "vitamin_c_mg", "folate_ug",
];

export type MafoodsInputs = Partial<Record<NutrientKey, number | null>>;

/** Deterministic MFCT chapter 3 derivations. Inputs and outputs use g/100 g EP,
 * except energy (kcal/kJ per 100 g EP) and vitamins (mcg/100 g EP). */
export function calculateMafoodsDerivations(input: MafoodsInputs) {
  const derive = (keys: NutrientKey[], fn: (...values: number[]) => number) => {
    const values = keys.map((key) => numOrNull(input[key]));
    return values.some((value) => value === null)
      ? null
      : fn(...(values as number[]));
  };
  const protein = derive(["nitrogen_g"], (n) => n * 6.25);
  const availableCarbohydrate = derive(
    ["moisture_g", "protein_g", "fat_g", "fibre_g", "ash_g"],
    (moisture, prot, fat, fibre, ash) => 100 - moisture - prot - fat - fibre - ash,
  );
  const totalCarbohydrate = derive(
    ["available_carbohydrate_g", "fibre_g"], (available, fibre) => available + fibre,
  );
  const energyKcal = derive(
    ["protein_g", "fat_g", "total_carbohydrate_g"], (prot, fat, carb) => prot * 4 + fat * 9 + carb * 4,
  );
  const energyKj = derive(
    ["protein_g", "fat_g", "total_carbohydrate_g"], (prot, fat, carb) => prot * 17 + fat * 37 + carb * 17,
  );
  const vitaminARae = derive(
    ["retinol_ug", "beta_carotene_ug", "alpha_carotene_ug", "beta_cryptoxanthin_ug"],
    (retinol, beta, alpha, crypto) => retinol + beta / 12 + alpha / 24 + crypto / 24,
  );
  const vitaminARe = derive(
    ["retinol_ug", "beta_carotene_ug", "alpha_carotene_ug", "beta_cryptoxanthin_ug"],
    (retinol, beta, alpha, crypto) => retinol + beta / 6 + alpha / 12 + crypto / 12,
  );
  return { protein_g: protein, available_carbohydrate_g: availableCarbohydrate,
    total_carbohydrate_g: totalCarbohydrate, energy_kcal: energyKcal,
    energy_kj: energyKj, vitamin_a_rae_ug: vitaminARae, vitamin_a_re_ug: vitaminARe,
    version: MAFOODS_CALCULATION_VERSION };
}

export type NutrientMeta = {
  key: NutrientKey;
  label: string;
  unit: string;
  group: string;
};

export type NutrientValues = Partial<Record<NutrientKey, number | null>>;

export type NutrientQualifier = {
  marker: "uncertain" | "assumed" | "quality_check";
  raw_value: string;
};

export type NutrientOrigin = "malawi_analytical" | "borrowed";

export type FoodRecord = {
  id: string;
  name: string;
  english_name?: string | null;
  food_code?: string | null;
  local_names?: string | null;
  regional_names?: string | null;
  food_group?: string | null;
  preparation_state?: string | null;
  description?: string | null;
  edible_portion_percent?: number | null;
  density_g_per_ml?: number | null;
  household_measure?: string | null;
  serving_size_g?: number | null;
  provenance?: string | null;
  data_quality?: string | null;
  dataset_edition?: string | null;
  dataset_version?: string | null;
  source?: string | null;
  source_url?: string | null;
  reference?: string | null;
  year?: number | null;
  seasonality?: string | null;
  market_price_mwk_per_kg?: number | null;
  market_price_source?: string | null;
  market_price_date?: string | null;
  notes?: string | null;
  nutrient_qualifiers?: Partial<Record<NutrientKey, NutrientQualifier>> | null;
  nutrient_origins?: Partial<Record<NutrientKey, NutrientOrigin>> | null;
  image_url?: string | null;
  image_credit?: string | null;
  verified?: boolean | null;
  verified_by?: string | null;
  verified_at?: string | null;
  revision?: number | null;
  created_date?: string | null;
  nutrients?: NutrientValues;
} & Partial<Record<NutrientKey, number | null>>;

export type PortionRecord = {
  id: string;
  food_id: string;
  food_name?: string | null;
  label?: string;
  measure?: string;
  unit_type?: string | null;
  grams: number;
  source?: string | null;
  verified?: boolean | null;
};

export type DietaryEntryInput = {
  food_id: string;
  food_name?: string;
  meal?: string;
  /** Clock time eaten/drunk, HH:MM */
  eaten_at?: string | null;
  /** Preparation as consumed (boiled, fried, …) — not the food-library state alone */
  preparation_method?: string | null;
  amount?: number | string;
  unit?: string;
  grams?: number | null;
  method?: string;
  /** Beverage / fluid source for fluid intake (not food moisture). */
  counts_as_fluid?: boolean | null;
  food?: FoodRecord | null;
};

export type ReferenceValue = {
  key: string;
  amount: number;
  unit?: string;
};

export type AdequacyStatus = "below" | "within" | "above" | "unknown";

export type AdequacyRow = {
  key: string;
  label: string;
  unit: string;
  actual: number | null;
  reference: number | null;
  /** actual − reference (same unit); null when either side missing */
  difference: number | null;
  percent: number | null;
  status: AdequacyStatus;
};

export const PREPARATION_METHODS = [
  { value: "as_eaten", label: "As eaten / not stated" },
  { value: "raw", label: "Raw" },
  { value: "boiled", label: "Boiled" },
  { value: "steamed", label: "Steamed" },
  { value: "fried", label: "Fried" },
  { value: "roasted", label: "Roasted / baked" },
  { value: "grilled", label: "Grilled" },
  { value: "mashed", label: "Mashed" },
  { value: "other", label: "Other" },
] as const;

export const FLUID_TARGET_METHODS = [
  { value: "manual", label: "Manual clinical target" },
  { value: "intervention", label: "From active intervention prescription" },
  { value: "adult_fluid", label: "Adult mL/kg estimate (library)" },
  { value: "holliday_segar", label: "Holliday–Segar paediatric estimate (library)" },
  { value: "none", label: "No fluid target" },
] as const;

export type ScaledPart = {
  label?: string;
  values?: NutrientValues | null;
};

export type RecipeIngredient = {
  food_id: string;
  food_name?: string | null;
  grams?: number | string | null;
  food?: FoodRecord | null;
  /** Nutrient key to approved retention-factor ID. Values are resolved from
   * the reference library, never accepted as recipe-supplied numbers. */
  retention_factor_ids?: Partial<Record<NutrientKey, string>>;
};

export type RetentionFactorRecord = {
  id: string;
  name: string;
  nutrient_code: NutrientKey;
  factor: number;
  food_id?: string | null;
  food_group?: string | null;
  cooking_method?: string | null;
  retains_cooking_liquid?: boolean | null;
  source: string;
  source_version: string;
  status: "draft" | "pending_review" | "approved" | "rejected" | string;
};

export type RecipeRecord = {
  id: string;
  name: string;
  description?: string | null;
  purpose?: string | null;
  ingredients?: RecipeIngredient[];
  cooking_yield_percent?: number | string | null;
  cooking_method?: string | null;
  retains_cooking_liquid?: boolean | null;
  yield_factor_id?: string | null;
  calculation_version?: string | null;
  final_weight_g?: number | string | null;
  servings?: number | string | null;
  retention_note?: string | null;
  notes?: string | null;
  created_date?: string | null;
};

export type MealPlanItem = {
  kind?: "food" | "recipe" | string;
  id: string;
  slot?: string;
  /** 1-based day index for multi-day plans; defaults to 1 when omitted. */
  day?: number | string | null;
  name?: string;
  food_name?: string;
  servings?: number | string | null;
  grams?: number | string | null;
};

export type MealPlanRecord = {
  meals?: MealPlanItem[];
};

export const NUTRIENTS: NutrientMeta[] = [
  { key: "energy_kj", label: "Energy", unit: "kJ", group: "Energy" },
  { key: "vitamin_a_re_ug", label: "Vitamin A (RE)", unit: "µg", group: "Vitamins" },
  { key: "moisture_g", label: "Moisture", unit: "g", group: "Proximates" },
  { key: "nitrogen_g", label: "Nitrogen", unit: "g", group: "Proximates" },
  { key: "energy_kcal", label: "Energy", unit: "kcal", group: "Energy" },
  { key: "protein_g", label: "Protein", unit: "g", group: "Macronutrients" },
  {
    key: "carb_g",
    label: "Carbohydrate, available",
    unit: "g",
    group: "Macronutrients",
  },
  { key: "fat_g", label: "Fat, total", unit: "g", group: "Macronutrients" },
  { key: "total_carbohydrate_g", label: "Carbohydrate, total", unit: "g", group: "Macronutrients" },
  { key: "available_carbohydrate_g", label: "Carbohydrate, available", unit: "g", group: "Macronutrients" },
  { key: "ash_g", label: "Ash", unit: "g", group: "Proximates" },
  {
    key: "fibre_g",
    label: "Dietary fibre",
    unit: "g",
    group: "Macronutrients",
  },
  {
    key: "vitamin_a_ug",
    label: "Vitamin A (RE)",
    unit: "µg",
    group: "Vitamins",
  },
  { key: "vitamin_c_mg", label: "Vitamin C", unit: "mg", group: "Vitamins" },
  { key: "vitamin_a_rae_ug", label: "Vitamin A (RAE)", unit: "µg", group: "Vitamins" },
  { key: "retinol_ug", label: "Retinol", unit: "µg", group: "Vitamins" },
  { key: "beta_carotene_ug", label: "β-carotene", unit: "µg", group: "Vitamins" },
  { key: "alpha_carotene_ug", label: "α-carotene", unit: "µg", group: "Vitamins" },
  { key: "beta_cryptoxanthin_ug", label: "β-cryptoxanthin", unit: "µg", group: "Vitamins" },
  { key: "vitamin_b6_mg", label: "Vitamin B6", unit: "mg", group: "Vitamins" },
  { key: "pantothenate_mg", label: "Pantothenate", unit: "mg", group: "Vitamins" },
  { key: "biotin_ug", label: "Biotin", unit: "µg", group: "Vitamins" },
  { key: "vitamin_d_ug", label: "Vitamin D", unit: "µg", group: "Vitamins" },
  { key: "vitamin_e_mg", label: "Vitamin E", unit: "mg", group: "Vitamins" },
  { key: "saturated_fat_g", label: "Saturated fatty acids", unit: "g", group: "Macronutrients" },
  { key: "monounsaturated_fat_g", label: "Monounsaturated fatty acids", unit: "g", group: "Macronutrients" },
  { key: "polyunsaturated_fat_g", label: "Polyunsaturated fatty acids", unit: "g", group: "Macronutrients" },
  { key: "cholesterol_mg", label: "Cholesterol", unit: "mg", group: "Macronutrients" },
  { key: "total_sugars_g", label: "Total sugars", unit: "g", group: "Macronutrients" },
  { key: "added_sugars_g", label: "Added sugars", unit: "g", group: "Macronutrients" },
  { key: "starch_g", label: "Starch", unit: "g", group: "Macronutrients" },
  { key: "copper_mg", label: "Copper", unit: "mg", group: "Minerals" },
  { key: "manganese_ug", label: "Manganese", unit: "µg", group: "Minerals" },
  { key: "iodine_ug", label: "Iodine", unit: "µg", group: "Minerals" },
  { key: "selenium_ug", label: "Selenium", unit: "µg", group: "Minerals" },
  { key: "phytate_mg", label: "Phytic acid", unit: "mg", group: "Other" },
  { key: "thiamin_mg", label: "Thiamin (B1)", unit: "mg", group: "Vitamins" },
  {
    key: "riboflavin_mg",
    label: "Riboflavin (B2)",
    unit: "mg",
    group: "Vitamins",
  },
  { key: "niacin_mg", label: "Niacin (B3)", unit: "mg", group: "Vitamins" },
  { key: "folate_ug", label: "Folate", unit: "µg", group: "Vitamins" },
  {
    key: "vitamin_b12_ug",
    label: "Vitamin B12",
    unit: "µg",
    group: "Vitamins",
  },
  { key: "calcium_mg", label: "Calcium", unit: "mg", group: "Minerals" },
  { key: "iron_mg", label: "Iron", unit: "mg", group: "Minerals" },
  { key: "zinc_mg", label: "Zinc", unit: "mg", group: "Minerals" },
  { key: "magnesium_mg", label: "Magnesium", unit: "mg", group: "Minerals" },
  { key: "potassium_mg", label: "Potassium", unit: "mg", group: "Minerals" },
  { key: "phosphorus_mg", label: "Phosphorus", unit: "mg", group: "Minerals" },
  { key: "sodium_mg", label: "Sodium", unit: "mg", group: "Minerals" },
];

export const NUTRIENT_KEYS = NUTRIENTS.map((nutrient) => nutrient.key);
export const NUTRIENT_MAP = Object.fromEntries(
  NUTRIENTS.map((nutrient) => [nutrient.key, nutrient]),
) as Record<NutrientKey, NutrientMeta>;
export const NUTRIENT_GROUPS = [
  "Energy",
  "Macronutrients",
  "Vitamins",
  "Minerals",
] as const;
export const CORE_NUTRIENT_KEYS = [
  "energy_kcal",
  "protein_g",
  "carb_g",
  "fat_g",
  "fibre_g",
] as const;

export const FOOD_GROUPS = [
  { value: "staples", label: "Staples & cereals" },
  { value: "legumes", label: "Legumes, nuts & seeds" },
  { value: "animal", label: "Animal foods" },
  { value: "vegetables", label: "Vegetables" },
  { value: "fruits", label: "Fruits" },
  { value: "fats", label: "Fats & oils" },
  { value: "drinks", label: "Drinks" },
  { value: "baby_foods", label: "Baby & complementary foods" },
  { value: "other", label: "Miscellaneous" },
] as const;

export const PREPARATION_STATES = [
  { value: "raw", label: "Raw" },
  { value: "boiled", label: "Boiled" },
  { value: "steamed", label: "Steamed" },
  { value: "cooked", label: "Cooked (method not stated)" },
  { value: "fried", label: "Fried" },
  { value: "roasted", label: "Roasted" },
  { value: "dried", label: "Dried" },
  { value: "fermented", label: "Fermented" },
  { value: "recipe", label: "Recipe or mixed dish" },
  { value: "not_stated", label: "Not stated" },
] as const;

export const DATA_QUALITY = [
  {
    value: "analytical",
    label: "Analytically measured",
    tone: "green",
    blurb: "Measured in a laboratory for this table.",
  },
  {
    value: "recipe_calculated",
    label: "Recipe calculated",
    tone: "blue",
    blurb: "Calculated from an ingredient recipe, not measured.",
  },
  {
    value: "borrowed",
    label: "Borrowed from another database",
    tone: "yellow",
    blurb: "Taken from another composition table; its own citation applies.",
  },
  {
    value: "user_entered",
    label: "User entered",
    tone: "purple",
    blurb: "Entered in this app, not an official MAFOODS value.",
  },
  {
    value: "awaiting_data",
    label: "Awaiting verified data",
    tone: "gray",
    blurb: "No verified nutrient values recorded yet.",
  },
  {
    value: "mafoods_published",
    label: "Published MAFOODS record",
    tone: "blue",
    blurb: "Transcribed from the published table; individual values may have different sources or qualifiers.",
  },
] as const;

export const PROVENANCE = [
  { value: "mafoods_2019", label: "MAFOODS 2019" },
  { value: "borrowed_database", label: "Other composition database" },
  { value: "local_extension", label: "Local extension" },
  { value: "awaiting_data", label: "Awaiting data" },
] as const;

export const RECIPE_PURPOSES = [
  { value: "general", label: "General healthy eating" },
  { value: "weight_gain", label: "Weight gain / undernutrition" },
  { value: "weight_loss", label: "Weight loss" },
  { value: "diabetes", label: "Diabetes" },
  { value: "hypertension", label: "Hypertension" },
  { value: "sports", label: "Sports nutrition" },
  { value: "paediatric", label: "Paediatrics" },
  { value: "other", label: "Other clinical situation" },
] as const;

export const MEAL_SLOTS = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snacks" },
] as const;

export const ASSESSMENT_METHODS = [
  { value: "recall_24h", label: "24-hour recall" },
  { value: "food_diary", label: "Food diary (weighed or estimated)" },
  { value: "food_frequency", label: "Food frequency record" },
  { value: "diet_history", label: "Dietary history" },
  { value: "meal_frequency", label: "Meal frequency questionnaire" },
] as const;

export const MAFOODS = {
  title: "Malawian Food Composition Table 2019 (MAFOODS), 1st edition",
  publisher: "Malawi Food Data System, LUANAR",
  url: "https://mafoods.luanar.ac.mw/composition-table",
  note: "Keep each MAFOODS food code, reference, edition, and source marker with its values. Blank cells are missing data; bracketed values have source-specific qualifications and must not be presented as unqualified measurements.",
};

export const labelOf = (
  list: ReadonlyArray<{ value: string; label: string }>,
  value: string | null | undefined,
  fallback = "Not stated",
) => list.find((item) => item.value === value)?.label ?? fallback;

export function metaOf(key: string): NutrientMeta {
  return (
    NUTRIENT_MAP[key as NutrientKey] ?? {
      key: key as NutrientKey,
      label: key,
      unit: "",
      group: "",
    }
  );
}

export function isMissing(value: unknown) {
  return (
    value === null ||
    value === undefined ||
    value === "" ||
    Number.isNaN(Number(value))
  );
}

export function numOrNull(value: unknown) {
  if (isMissing(value)) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function round(value: unknown, digits = 1) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return null;
  }
  const factor = 10 ** digits;
  return Math.round(Number(value) * factor) / factor;
}

export function fmtNutrient(
  value: unknown,
  unit = "",
  digits = 1,
) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return "—";
  }
  const n = Number(value);
  const digitsUsed = Math.abs(n) >= 100 ? 0 : digits;
  const text = n.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digitsUsed,
  });
  return unit ? `${text} ${unit}` : text;
}

export function foodsById(list: Array<FoodRecord | null | undefined> = []) {
  return Object.fromEntries(
    (list ?? []).filter(Boolean).map((food) => [food!.id, food!]),
  ) as Record<string, FoodRecord>;
}

export function byId<T extends { id: string }>(
  list: Array<T | null | undefined> = [],
) {
  return Object.fromEntries(
    (list ?? []).filter(Boolean).map((item) => [item!.id, item!]),
  ) as Record<string, T>;
}

/** Prefer flat nutrient fields, then nested `nutrients` bag. */
export function nutrientValue(
  food: FoodRecord | null | undefined,
  key: NutrientKey,
) {
  if (!food) return null;
  const flat = food[key];
  if (!isMissing(flat) && Number.isFinite(Number(flat))) return Number(flat);
  const nested = food.nutrients?.[key];
  if (!isMissing(nested) && Number.isFinite(Number(nested))) return Number(nested);
  return null;
}

/** How many nutrient fields a food records. */
export function foodCompleteness(food: FoodRecord | null | undefined) {
  const recorded = NUTRIENT_KEYS.filter(
    (key) => !isMissing(nutrientValue(food, key)),
  ).length;
  return { recorded, total: NUTRIENT_KEYS.length };
}

/** Nutrients of a food scaled from its per-100 g values to a weighed amount. */
export function scaleFood(food: FoodRecord | null | undefined, grams: unknown) {
  const g = Number(grams);
  const values: NutrientValues = {};
  for (const { key } of NUTRIENTS) {
    const per100 = nutrientValue(food, key);
    values[key] =
      per100 === null || !Number.isFinite(g) ? null : (per100 * g) / 100;
  }
  return { values };
}

export function mapValues(
  values: NutrientValues | null | undefined,
  fn: (value: number, key: NutrientKey) => number | null,
) {
  const out: NutrientValues = {};
  for (const { key } of NUTRIENTS) {
    const current = values?.[key];
    out[key] = current == null ? null : fn(current, key);
  }
  return out;
}

/**
 * Add up nutrient amounts. A nutrient is only totalled when every contributing
 * item recorded it; otherwise the total stays unknown and the items missing it
 * are listed. Nothing is ever filled in with an estimate.
 */
export function sumScaled(parts: ScaledPart[] = []) {
  const values: NutrientValues = {};
  const missingMap: Record<string, string[]> = {};

  for (const part of parts) {
    for (const { key } of NUTRIENTS) {
      const value = numOrNull(part.values?.[key]);
      if (value === null) {
        if (!missingMap[key]) missingMap[key] = [];
        missingMap[key].push(part.label ?? "unnamed item");
      } else {
        values[key] = (values[key] ?? 0) + value;
      }
    }
  }

  const missing = Object.entries(missingMap).map(([key, sources]) => ({
    key,
    sources,
  }));
  for (const key of Object.keys(missingMap)) values[key as NutrientKey] = null;
  if (!parts.length) {
    for (const { key } of NUTRIENTS) values[key] = null;
  }
  return { values, missing };
}

/** Recipe totals, per-100 g of the prepared dish and per serving, with warnings. */
export function recipeBreakdown(
  recipe: RecipeRecord | null | undefined,
  foodIndex: Record<string, FoodRecord> = {},
  retentionFactorIndex: Record<string, RetentionFactorRecord> = {},
) {
  const rows = (recipe?.ingredients ?? []).map((row) => ({
    ...row,
    food: foodIndex[row.food_id] ?? row.food ?? null,
    grams: numOrNull(row.grams) ?? 0,
  }));
  const linked = rows.filter((row) => row.food && row.grams > 0);
  const unlinked = rows.filter((row) => !row.food);
  const unweighed = rows.filter((row) => row.food && row.grams <= 0);
  const weighed = linked.filter((row) => row.grams > 0);

  const unadjustedNutrients = new Set<NutrientKey>();
  const ingredientSources = rows.map((row) => ({
    foodId: row.food_id,
    foodCode: row.food?.food_code ?? null,
    preparationState: row.food?.preparation_state ?? null,
    grams: row.grams > 0 ? row.grams : null,
    source: row.food?.source ?? row.food?.provenance ?? null,
  }));
  const parts = rows.map((row) => {
    if (!row.food || row.grams <= 0) {
      return { label: row.food?.name ?? row.food_name ?? "missing ingredient", values: null };
    }
    const values = scaleFood(row.food, row.grams).values;
    for (const key of MAFOODS_RETAINED_NUTRIENTS) {
      const factorId = row.retention_factor_ids?.[key];
      const factor = factorId ? retentionFactorIndex[factorId] : null;
      if (factor && factor.status === "approved" && factor.nutrient_code === key && Number.isFinite(factor.factor) && factor.factor >= 0 && factor.factor <= 1) {
        if (values[key] != null) values[key] = values[key]! * factor.factor;
      } else if (values[key] != null) {
        unadjustedNutrients.add(key);
      }
    }
    return { label: row.food!.name, values };
  });
  const { values: totals, missing } = sumScaled(parts);

  const ingredientGrams = weighed.reduce((total, row) => total + row.grams, 0);
  const yieldPct = numOrNull(recipe?.cooking_yield_percent);
  const finalWeight =
    numOrNull(recipe?.final_weight_g) ??
    (yieldPct !== null ? (ingredientGrams * yieldPct) / 100 : null);
  const servings = numOrNull(recipe?.servings) || 1;

  const per100 =
    finalWeight && finalWeight > 0
      ? mapValues(totals, (value) => (value * 100) / finalWeight)
      : mapValues(totals, () => null);
  const perServing = mapValues(totals, (value) => value / servings);

  const warnings: string[] = [];
  if (!weighed.length) {
    warnings.push("No weighed ingredient yet, so nothing can be calculated.");
  }
  if (unlinked.length) {
    warnings.push(
      `${unlinked.length} ingredient line${unlinked.length === 1 ? " no longer matches" : "s no longer match"} a food record and ${unlinked.length === 1 ? "was" : "were"} left out.`,
    );
  }
  if (unweighed.length) warnings.push(`${unweighed.length} ingredient${unweighed.length === 1 ? " has" : "s have"} no weight; totals for nutrients are incomplete.`);
  if (missing.length) {
    warnings.push(
      `No total for ${missing.map((item) => metaOf(item.key).label).join(", ")}: at least one ingredient has no recorded value for it.`,
    );
  }
  if (!finalWeight) {
    warnings.push(
      "No prepared weight or cooking yield recorded, so nutrients per 100 g of the finished dish are not shown.",
    );
  }
  if (unadjustedNutrients.size) warnings.push(`Cooking retention is unadjusted for ${[...unadjustedNutrients].map((key) => metaOf(key).label).join(", ")}; no sourced, versioned factor was supplied.`);
  const partialEdible = weighed.filter((row) => {
    const edible = numOrNull(row.food?.edible_portion_percent);
    return edible !== null && edible < 100;
  });
  if (partialEdible.length) {
    warnings.push(
      `Values are per 100 g edible portion. For ${partialEdible
        .map((row) => row.food!.name)
        .slice(0, 3)
        .join(", ")}${partialEdible.length > 3 ? " and others" : ""} only part of the food as purchased is edible, so enter the edible weight you weighed.`,
    );
  }

  return {
    rows,
    weighed,
    unlinked,
    totals,
    missing,
    ingredientGrams,
    finalWeight,
    per100,
    perServing,
    servings,
    warnings,
    unadjustedNutrients: [...unadjustedNutrients],
    ingredientSources,
    calculationVersion: MAFOODS_CALCULATION_VERSION,
  };
}

/** Per-meal and whole-day totals for a meal plan. */
export function mealPlanBreakdown(
  plan: MealPlanRecord | null | undefined,
  foodIndex: Record<string, FoodRecord> = {},
  recipeIndex: Record<string, RecipeRecord> = {},
  retentionFactorIndex: Record<string, RetentionFactorRecord> = {},
) {
  const slotParts = Object.fromEntries(
    MEAL_SLOTS.map((slot) => [slot.value, [] as ScaledPart[]]),
  );
  const unlinked: string[] = [];

  for (const row of plan?.meals ?? []) {
    const label = row.name ?? row.food_name ?? "unnamed item";
    if (row.kind === "recipe") {
      const recipe = recipeIndex[row.id];
      if (!recipe) {
        unlinked.push(label);
        continue;
      }
      const breakdown = recipeBreakdown(
        recipe,
        foodIndex,
        retentionFactorIndex,
      );
      const servings = numOrNull(row.servings) || 1;
      const parts = {
        label,
        values: mapValues(breakdown.perServing, (value) => value * servings),
      };
      (slotParts[row.slot ?? "snack"] ?? slotParts.snack).push(parts);
    } else {
      const food = foodIndex[row.id];
      if (!food) {
        unlinked.push(label);
        continue;
      }
      (slotParts[row.slot ?? "snack"] ?? slotParts.snack).push({
        label,
        values: scaleFood(food, numOrNull(row.grams) ?? 0).values,
      });
    }
  }

  const slots = MEAL_SLOTS.map((slot) => ({
    ...slot,
    totals: sumScaled(slotParts[slot.value] ?? []),
  }));
  const day = sumScaled(Object.values(slotParts).flat());
  const warnings: string[] = [];
  if (unlinked.length) {
    warnings.push(
      `${unlinked.length} item${unlinked.length === 1 ? " no longer matches" : "s no longer match"} the database and ${unlinked.length === 1 ? "was" : "were"} left out.`,
    );
  }
  if (day.missing.length) {
    warnings.push(
      `Day totals are incomplete for ${day.missing.map((item) => metaOf(item.key).label).join(", ")}.`,
    );
  }
  return { slots, day, warnings };
}

/** Dietary assessment totals, overall and per meal. */
export function dietaryTotals(
  entries: DietaryEntryInput[] = [],
  foodIndex: Record<string, FoodRecord> = {},
) {
  const slotParts = Object.fromEntries(
    MEAL_SLOTS.map((slot) => [slot.value, [] as ScaledPart[]]),
  );
  const unlinked: string[] = [];

  for (const row of entries) {
    const food = row.food ?? foodIndex[row.food_id];
    const grams = numOrNull(row.grams) ?? 0;
    if (!food || !grams) {
      if (!food) unlinked.push(row.food_name ?? "unnamed food");
      continue;
    }
    (slotParts[row.meal ?? "snack"] ?? slotParts.snack).push({
      label: food.name,
      values: scaleFood(food, grams).values,
    });
  }

  const slots = MEAL_SLOTS.map((slot) => ({
    ...slot,
    totals: sumScaled(slotParts[slot.value] ?? []),
  }));
  const day = sumScaled(Object.values(slotParts).flat());
  return { slots, day, unlinked };
}

export function adequacyStatus(percent: unknown): AdequacyStatus {
  if (percent === null || percent === undefined || !Number.isFinite(Number(percent))) {
    return "unknown";
  }
  if (Number(percent) < 80) return "below";
  if (Number(percent) > 120) return "above";
  return "within";
}

export const ADEQUACY_LABELS: Record<AdequacyStatus, string> = {
  below: "Below reference",
  within: "Within 80–120% of reference",
  above: "Above reference",
  unknown: "Not calculable",
};

/** Intake compared with a selected reference / target. Never a diagnosis. */
export function adequacyRows(
  dayTotals: { values?: NutrientValues } | NutrientValues | null | undefined,
  referenceValues: ReferenceValue[] = [],
): AdequacyRow[] {
  const source =
    dayTotals && "values" in dayTotals && dayTotals.values
      ? dayTotals.values
      : ((dayTotals as NutrientValues | null | undefined) ?? {});

  const values = source as Record<string, number | null | undefined>;
  return referenceValues
    .filter((row) => numOrNull(row.amount) !== null)
    .map((row) => {
      const isFluid = row.key === "fluid_ml";
      const meta = isFluid
        ? { label: "Fluid", unit: "ml" }
        : metaOf(row.key as NutrientKey);
      const reference = numOrNull(row.amount);
      const actual = numOrNull(values[row.key]);
      const percent =
        actual === null || !reference || reference === 0
          ? null
          : (actual / reference) * 100;
      const difference =
        actual === null || reference === null ? null : actual - reference;
      return {
        key: row.key,
        label: meta.label,
        unit: row.unit || meta.unit,
        actual,
        reference,
        difference,
        percent,
        status: adequacyStatus(percent),
      };
    });
}

/**
 * Beverage / fluid-source intake in ml. Separate from food moisture_g.
 * Defaults: food_group "drinks" counts as fluid unless counts_as_fluid is false.
 */
export function fluidIntakeMl(
  entries: DietaryEntryInput[] = [],
  foodIndex: Record<string, FoodRecord> = {},
): number | null {
  let total = 0;
  let any = false;
  for (const row of entries) {
    const food = row.food ?? foodIndex[row.food_id];
    const counts = row.counts_as_fluid ?? food?.food_group === "drinks";
    if (!counts) continue;
    const amount = numOrNull(row.amount);
    const unit = String(row.unit ?? "g");
    if (unit === "ml" && amount != null) {
      total += amount;
      any = true;
      continue;
    }
    const grams = numOrNull(row.grams);
    if (grams == null || grams <= 0) continue;
    const density = numOrNull(food?.density_g_per_ml);
    total += density && density > 0 ? grams / density : grams;
    any = true;
  }
  return any ? total : null;
}

/** Compact per-meal macros for the recall summary. */
export function mealMacroSummary(slotTotals: {
  values?: NutrientValues | null;
}) {
  const v = slotTotals.values ?? {};
  return {
    energy_kcal: numOrNull(v.energy_kcal),
    protein_g: numOrNull(v.protein_g),
    carb_g: numOrNull(v.carb_g) ?? numOrNull(v.available_carbohydrate_g),
    fat_g: numOrNull(v.fat_g),
  };
}

/** Convert an entered amount to grams using only recorded weights. */
export function convertAmountToGrams({
  amount,
  unit,
  portionGrams,
  density,
}: {
  amount: unknown;
  unit: string;
  portionGrams?: unknown;
  density?: unknown;
}) {
  const a = numOrNull(amount);
  if (a === null || a < 0) return { grams: null, error: "Enter an amount." };
  if (unit === "g") return { grams: a, error: null };
  if (unit === "ml") {
    const d = numOrNull(density);
    if (d === null) {
      return {
        grams: null,
        error:
          "No measured density is recorded for this food, so millilitres cannot be converted to grams.",
      };
    }
    return { grams: a * d, error: null };
  }
  const perUnit = numOrNull(portionGrams);
  if (perUnit === null) {
    return {
      grams: null,
      error:
        "No verified weight is recorded for this measure. Ask an administrator to add it, or enter grams.",
    };
  }
  return { grams: a * perUnit, error: null };
}

/** Resolve the grams behind an amount + selected unit for one food. */
export function resolvePortion({
  food,
  portions = [],
  amount,
  unit,
}: {
  food?: FoodRecord | null;
  portions?: PortionRecord[];
  amount: unknown;
  unit?: string | null;
}) {
  const selected = unit || "g";
  const portion = portions.find(
    (item) =>
      item.id === selected ||
      item.measure === selected ||
      item.label === selected,
  );
  const kind =
    selected === "g" || selected === "ml" ? selected : "measure";
  const { grams, error } = convertAmountToGrams({
    amount,
    unit: kind,
    portionGrams: portion?.grams,
    density: food?.density_g_per_ml,
  });
  const unitLabel =
    kind === "measure" ? portion?.measure ?? portion?.label ?? "portion" : kind;
  return { grams, error, unitLabel, measure: portion ?? null };
}

export function availableUnits(
  food?: FoodRecord | null,
  portions: PortionRecord[] = [],
) {
  const units = [{ value: "g", label: "grams (g)" }];
  if (numOrNull(food?.density_g_per_ml) !== null) {
    units.push({ value: "ml", label: "millilitres (ml)" });
  }
  for (const portion of portions) {
    if (numOrNull(portion.grams) !== null) {
      units.push({
        value: portion.id,
        label: `${portion.measure || portion.label || "portion"} · ${round(portion.grams, 0)} g`,
      });
    }
  }
  return units;
}
