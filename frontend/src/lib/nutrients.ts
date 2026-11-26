// Nutrient catalogue and every food-composition calculation used in NutriCare.
// Rules enforced here: a missing value is never treated as zero, a total is only
// reported when every contributing food recorded that nutrient, and household
// measures are only converted when a measured weight exists for that food.

export type NutrientKey =
  | "energy_kcal"
  | "protein_g"
  | "carb_g"
  | "fat_g"
  | "fibre_g"
  | "vitamin_a_ug"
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

export type NutrientMeta = {
  key: NutrientKey;
  label: string;
  unit: string;
  group: string;
};

export type NutrientValues = Partial<Record<NutrientKey, number | null>>;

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
  notes?: string | null;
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
  amount?: number | string;
  unit?: string;
  grams?: number | null;
  method?: string;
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
  percent: number | null;
  status: AdequacyStatus;
};

export type ScaledPart = {
  label?: string;
  values?: NutrientValues | null;
};

export type RecipeIngredient = {
  food_id: string;
  grams?: number | string | null;
  food?: FoodRecord | null;
};

export type RecipeRecord = {
  id: string;
  name: string;
  description?: string | null;
  purpose?: string | null;
  ingredients?: RecipeIngredient[];
  cooking_yield_percent?: number | string | null;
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
  name?: string;
  food_name?: string;
  servings?: number | string | null;
  grams?: number | string | null;
};

export type MealPlanRecord = {
  meals?: MealPlanItem[];
};

export const NUTRIENTS: NutrientMeta[] = [
  { key: "energy_kcal", label: "Energy", unit: "kcal", group: "Energy" },
  { key: "protein_g", label: "Protein", unit: "g", group: "Macronutrients" },
  {
    key: "carb_g",
    label: "Carbohydrate, available",
    unit: "g",
    group: "Macronutrients",
  },
  { key: "fat_g", label: "Fat, total", unit: "g", group: "Macronutrients" },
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
  note: "Values must come from an authorised copy of the table. Attribute every imported record to MAFOODS and its original source, and check the reuse licence before importing or republishing the dataset.",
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
) {
  const rows = (recipe?.ingredients ?? []).map((row) => ({
    ...row,
    food: foodIndex[row.food_id] ?? row.food ?? null,
    grams: numOrNull(row.grams) ?? 0,
  }));
  const linked = rows.filter((row) => row.food && row.grams > 0);
  const unlinked = rows.filter((row) => !row.food);
  const weighed = linked.filter((row) => row.grams > 0);

  const { values: totals, missing } = sumScaled(
    weighed.map((row) => ({
      label: row.food!.name,
      values: scaleFood(row.food, row.grams).values,
    })),
  );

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
  if (!recipe?.retention_note) {
    warnings.push(
      "No vitamin retention factors applied: values are summed from ingredient data without cooking losses.",
    );
  }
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
  };
}

/** Per-meal and whole-day totals for a meal plan. */
export function mealPlanBreakdown(
  plan: MealPlanRecord | null | undefined,
  foodIndex: Record<string, FoodRecord> = {},
  recipeIndex: Record<string, RecipeRecord> = {},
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
      const breakdown = recipeBreakdown(recipe, foodIndex);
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

/** Intake compared with a selected reference standard. Never a diagnosis. */
export function adequacyRows(
  dayTotals: { values?: NutrientValues } | NutrientValues | null | undefined,
  referenceValues: ReferenceValue[] = [],
): AdequacyRow[] {
  const source =
    dayTotals && "values" in dayTotals && dayTotals.values
      ? dayTotals.values
      : ((dayTotals as NutrientValues | null | undefined) ?? {});

  return referenceValues
    .filter((row) => numOrNull(row.amount) !== null)
    .map((row) => {
      const meta = metaOf(row.key);
      const reference = numOrNull(row.amount);
      const actual = numOrNull(source[row.key as NutrientKey]);
      const percent =
        actual === null || !reference ? null : (actual / reference) * 100;
      return {
        key: row.key,
        label: meta.label,
        unit: row.unit || meta.unit,
        actual,
        reference,
        percent,
        status: adequacyStatus(percent),
      };
    });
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
