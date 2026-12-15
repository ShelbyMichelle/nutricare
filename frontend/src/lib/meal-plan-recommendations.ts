import {
  adequacyStatus,
  nutrientValue,
  scaleFood,
  sumScaled,
  type AdequacyStatus,
  type FoodRecord,
  type MealPlanItem,
  type NutrientKey,
  type NutrientValues,
  type RecipeRecord,
} from "@/lib/nutrients";
import type {
  PathwayDayTemplate,
  PathwayFoodGroupRules,
  PathwayNutrientCap,
} from "@/lib/schema";

export type MealPurpose =
  | "general"
  | "weight_gain"
  | "weight_loss"
  | "diabetes"
  | "hypertension"
  | "sports"
  | "paediatric"
  | "other";

export type PathwayRulesInput = {
  day_count?: number;
  day_templates?: PathwayDayTemplate[];
  food_group_rules?: PathwayFoodGroupRules;
  nutrient_caps?: Record<string, PathwayNutrientCap>;
  flags?: Record<string, boolean | undefined>;
};

export type CapBreach = {
  key: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  kind: "below_min" | "above_max";
};

export type GeneratedMealItem = MealPlanItem & {
  amount: number;
  unit: "g";
  grams: number;
  day: number;
};

export type MealGenerationResult = {
  meals: GeneratedMealItem[];
  estimatedEnergyKcal: number;
  estimatedProteinG: number | null;
  estimatedCostMwk: number | null;
  unpricedItems: number;
  budgetExceeded: boolean;
  warnings: string[];
};

export type UsualFoodRow = {
  food_id: string;
  grams: number;
  food_name?: string;
};

export type DietGapTargets = {
  energy_kcal?: number | null;
  protein_g?: number | null;
  fibre_g?: number | null;
  iron_mg?: number | null;
  calcium_mg?: number | null;
  vitamin_a_rae_ug?: number | null;
  vitamin_c_mg?: number | null;
  zinc_mg?: number | null;
};

export type DietGapRow = {
  key: NutrientKey;
  label: string;
  unit: string;
  intake: number | null;
  target: number | null;
  percent: number | null;
  delta: number | null;
  status: AdequacyStatus;
};

export type UsualDietGapReport = {
  intake: NutrientValues;
  gaps: DietGapRow[];
  deficits: DietGapRow[];
  surpluses: DietGapRow[];
  unlinked: string[];
  notes: string[];
};

export type FoodSubstitution = {
  food: FoodRecord;
  reasons: string[];
  /** Grams that approximately match the original item's energy. */
  suggestedGrams?: number;
};

export type LifeStage =
  | "child"
  | "adolescent"
  | "adult"
  | "pregnancy"
  | "breastfeeding";

/** EatLove-style cooking skill used to bias meal generation. */
export type CookingSkill = "beginner" | "intermediate" | "advanced";

function preparationComplexity(food: FoodRecord) {
  const text = `${food.preparation_state ?? ""} ${food.description ?? ""} ${food.notes ?? ""}`.toLowerCase();
  if (/raw|fresh|boiled|steam|porridge|nsima|plain|soak/.test(text)) return 1;
  if (/fried|roast|bake|grill|ferment|complex|stuff/.test(text)) return 3;
  return 2;
}

/** Infer life stage from patient demographics and free-text clinical notes. */
export function inferLifeStage(args: {
  ageYears?: number | null;
  gestationalAgeWeeks?: number | null;
  notes?: string | null;
  preferences?: string | null;
}): LifeStage {
  if (Number(args.gestationalAgeWeeks) > 0) return "pregnancy";
  const text = `${args.notes ?? ""} ${args.preferences ?? ""}`.toLowerCase();
  if (/\bbreast.?feed|\blactat|\bnursing\b/.test(text)) return "breastfeeding";
  const age = Number(args.ageYears);
  if (Number.isFinite(age)) {
    if (age < 12) return "child";
    if (age < 18) return "adolescent";
  }
  return "adult";
}

const MONTH_NAMES = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
] as const;

/** True when food seasonality mentions the given month (or is blank = year-round). */
export function foodInSeason(
  food: FoodRecord,
  monthIndex = new Date().getMonth(),
) {
  const season = String(food.seasonality ?? "").trim().toLowerCase();
  if (!season) return true;
  if (/year.?round|all.?year|always|any/.test(season)) return true;
  const month = MONTH_NAMES[Math.min(11, Math.max(0, monthIndex))];
  const short = month.slice(0, 3);
  return season.includes(month) || season.includes(short);
}

/** Short preparation / cooking cue for a meal-plan line. */
export function mealPrepHint(args: {
  food?: FoodRecord | null;
  recipe?: RecipeRecord | null;
}): string | null {
  if (args.recipe) {
    const method = String(args.recipe.cooking_method ?? "").trim();
    const desc = String(args.recipe.description ?? "").trim();
    if (method && desc) return `${method}. ${desc}`;
    if (method) return method;
    if (desc) return desc;
    return "Follow the saved recipe method and portion per serving.";
  }
  const food = args.food;
  if (!food) return null;
  const bits = [food.preparation_state, food.description, food.notes]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean);
  if (bits.length) return bits.join(". ");
  return "Weigh the edible portion; cook with minimal added oil/salt unless the plan specifies otherwise.";
}

/** Rough tissue-energy equivalent used only for illustrative projections. */
export const KCAL_PER_KG_TISSUE = 7700;

const GROUPS = {
  staples: "staples",
  protein: "protein",
  vegetables: "vegetables",
  fruit: "fruits",
} as const;

type PurposeKey = MealPurpose;

const GAP_LABELS: Partial<Record<NutrientKey, { label: string; unit: string }>> = {
  energy_kcal: { label: "Energy", unit: "kcal" },
  protein_g: { label: "Protein", unit: "g" },
  fibre_g: { label: "Fibre", unit: "g" },
  iron_mg: { label: "Iron", unit: "mg" },
  calcium_mg: { label: "Calcium", unit: "mg" },
  vitamin_a_rae_ug: { label: "Vitamin A (RAE)", unit: "µg" },
  vitamin_c_mg: { label: "Vitamin C", unit: "mg" },
  zinc_mg: { label: "Zinc", unit: "mg" },
};

function groupRole(food: FoodRecord) {
  const group = food.food_group?.toLowerCase();
  if (group === "staples") return GROUPS.staples;
  if (group === "animal" || group === "legumes") return GROUPS.protein;
  if (group === "vegetables") return GROUPS.vegetables;
  if (group === "fruits") return GROUPS.fruit;
  return null;
}

function foodGroupToken(food: FoodRecord) {
  return String(food.food_group ?? "")
    .trim()
    .toLowerCase();
}

function roleMatchesGroup(role: string, group: string) {
  const g = group.toLowerCase();
  if (role === GROUPS.protein) return g === "animal" || g === "legumes" || g === "protein";
  if (role === GROUPS.fruit) return g === "fruits" || g === "fruit";
  return g === role || g === `${role}s`;
}

function isAvoided(food: FoodRecord, rules?: PathwayFoodGroupRules) {
  const avoid = (rules?.avoid ?? []).map((item) => item.toLowerCase());
  if (!avoid.length) return false;
  const token = foodGroupToken(food);
  const role = groupRole(food);
  return avoid.some(
    (item) =>
      item === token ||
      (role != null && roleMatchesGroup(role, item)) ||
      item === role,
  );
}

function preferBoost(food: FoodRecord, rules?: PathwayFoodGroupRules) {
  const prefer = (rules?.prefer ?? []).map((item) => item.toLowerCase());
  if (!prefer.length) return 0;
  const token = foodGroupToken(food);
  const role = groupRole(food);
  return prefer.some(
    (item) =>
      item === token ||
      (role != null && roleMatchesGroup(role, item)) ||
      item === role,
  )
    ? 1.2
    : 0;
}

function allergyTokens(raw?: string | null) {
  return String(raw ?? "")
    .toLowerCase()
    .split(/[,;/|]+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 3);
}

function foodHaystack(food: FoodRecord) {
  return [
    food.name,
    food.english_name,
    food.local_names,
    food.regional_names,
    food.food_group,
    food.description,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/** True when a food name/group matches an allergy / intolerance token. */
export function foodMatchesAllergy(food: FoodRecord, allergies?: string | null) {
  const tokens = allergyTokens(allergies);
  if (!tokens.length) return false;
  const haystack = foodHaystack(food);
  return tokens.some((token) => haystack.includes(token));
}

/** True when food matches allergies, restrictions, or disliked foods. */
export function foodMatchesAvoidText(
  food: FoodRecord,
  ...lists: Array<string | null | undefined>
) {
  return lists.some((list) => foodMatchesAllergy(food, list));
}

/** Soft preference: boost foods whose names appear in preference text. */
export function foodMatchesPreference(
  food: FoodRecord,
  preferences?: string | null,
) {
  const tokens = allergyTokens(preferences);
  if (!tokens.length) return false;
  return tokens.some((token) => foodHaystack(food).includes(token));
}

export type MealConflict = {
  mealKey?: string;
  foodId: string;
  foodName: string;
  reason: "allergy" | "restriction" | "dislike" | "non_mfct";
  detail: string;
};

/** Scan plan rows (and recipe ingredients) for allergy / restriction / MFCT issues. */
export function scanMealPlanConflicts(args: {
  meals: Array<{
    key?: string;
    kind?: string;
    id: string;
    name?: string;
  }>;
  foods: FoodRecord[];
  recipes?: Array<{
    id: string;
    name?: string;
    ingredients?: Array<{ food_id: string; food_name?: string | null }>;
  }>;
  allergies?: string | null;
  restrictions?: string | null;
  dislikes?: string | null;
}): MealConflict[] {
  const foodIndex = Object.fromEntries(args.foods.map((f) => [f.id, f]));
  const recipeIndex = Object.fromEntries(
    (args.recipes ?? []).map((r) => [r.id, r]),
  );
  const conflicts: MealConflict[] = [];

  const checkFood = (
    food: FoodRecord | undefined,
    fallbackName: string,
    mealKey?: string,
  ) => {
    if (!food) {
      conflicts.push({
        mealKey,
        foodId: "",
        foodName: fallbackName,
        reason: "non_mfct",
        detail: "Food is missing from the library — request an authorised MFCT addition or labelled alternative.",
      });
      return;
    }
    if (foodMatchesAllergy(food, args.allergies)) {
      conflicts.push({
        mealKey,
        foodId: food.id,
        foodName: food.name,
        reason: "allergy",
        detail: `Conflicts with recorded allergy/intolerance (${args.allergies}).`,
      });
    }
    if (foodMatchesAllergy(food, args.restrictions)) {
      conflicts.push({
        mealKey,
        foodId: food.id,
        foodName: food.name,
        reason: "restriction",
        detail: `Conflicts with dietary restrictions (${args.restrictions}).`,
      });
    }
    if (foodMatchesAllergy(food, args.dislikes)) {
      conflicts.push({
        mealKey,
        foodId: food.id,
        foodName: food.name,
        reason: "dislike",
        detail: `Matches a disliked food (${args.dislikes}).`,
      });
    }
    if (food.provenance !== "mafoods_2019") {
      conflicts.push({
        mealKey,
        foodId: food.id,
        foodName: food.name,
        reason: "non_mfct",
        detail:
          "Not an MFCT/MAFOODS entry. Prefer MFCT foods when available, or request authorised addition.",
      });
    }
  };

  for (const meal of args.meals) {
    if (meal.kind === "recipe") {
      const recipe = recipeIndex[meal.id];
      for (const ingredient of recipe?.ingredients ?? []) {
        checkFood(
          foodIndex[ingredient.food_id],
          ingredient.food_name ?? "Recipe ingredient",
          meal.key,
        );
      }
      continue;
    }
    checkFood(foodIndex[meal.id], meal.name ?? "Food", meal.key);
  }
  return conflicts;
}

const CAP_LABELS: Record<string, string> = {
  energy_kcal: "Energy",
  protein_g: "Protein",
  fibre_g: "Fibre",
  sodium_mg: "Sodium",
  potassium_mg: "Potassium",
  phosphorus_mg: "Phosphorus",
  iron_mg: "Iron",
  calcium_mg: "Calcium",
  vitamin_a_rae_ug: "Vitamin A",
  vitamin_c_mg: "Vitamin C",
  zinc_mg: "Zinc",
  fluid_ml: "Fluid",
};

/** Compare day or plan nutrient totals against pathway hard caps. */
export function checkNutrientCaps(
  totals: Partial<Record<string, number | null | undefined>>,
  caps?: Record<string, PathwayNutrientCap> | null,
): CapBreach[] {
  if (!caps) return [];
  const breaches: CapBreach[] = [];
  for (const [key, bound] of Object.entries(caps)) {
    const value = totals[key];
    if (value == null || !Number.isFinite(value)) continue;
    if (bound.min != null && value < bound.min) {
      breaches.push({
        key,
        label: CAP_LABELS[key] ?? key,
        value,
        min: bound.min,
        max: bound.max,
        kind: "below_min",
      });
    }
    if (bound.max != null && value > bound.max) {
      breaches.push({
        key,
        label: CAP_LABELS[key] ?? key,
        value,
        min: bound.min,
        max: bound.max,
        kind: "above_max",
      });
    }
  }
  return breaches;
}

export function estimateMealNutrientTotals(
  meals: MealPlanItem[],
  foods: FoodRecord[],
  recipes: RecipeRecord[] = [],
) {
  const totals: Record<string, number> = {};
  const add = (key: string, amount: number) => {
    totals[key] = (totals[key] ?? 0) + amount;
  };
  for (const meal of meals) {
    if (meal.kind === "recipe") {
      const recipe = recipes.find((item) => item.id === meal.id);
      if (!recipe?.ingredients?.length) continue;
      const scale =
        (Number(meal.servings) || 1) / (Number(recipe.servings) || 1);
      for (const ingredient of recipe.ingredients) {
        const food = foods.find((item) => item.id === ingredient.food_id);
        const grams = Number(ingredient.grams) * scale;
        if (!food || !(grams > 0)) continue;
        for (const key of Object.keys(CAP_LABELS)) {
          if (key === "fluid_ml") continue;
          const per100 = nutrientValue(food, key as NutrientKey);
          if (per100 == null) continue;
          add(key, (per100 * grams) / 100);
        }
      }
      continue;
    }
    const food = foods.find((item) => item.id === meal.id);
    const grams = Number(meal.grams);
    if (!food || !(grams > 0)) continue;
    for (const key of Object.keys(CAP_LABELS)) {
      if (key === "fluid_ml") continue;
      const per100 = nutrientValue(food, key as NutrientKey);
      if (per100 == null) continue;
      add(key, (per100 * grams) / 100);
    }
  }
  return totals;
}

export function currentMarketPriceMwkPerKg(food: FoodRecord) {
  const price = Number(food.market_price_mwk_per_kg);
  const date = food.market_price_date ? new Date(food.market_price_date) : null;
  const ageDays =
    date && Number.isFinite(date.getTime())
      ? (Date.now() - date.getTime()) / 86_400_000
      : Number.POSITIVE_INFINITY;
  return Number.isFinite(price) &&
    price > 0 &&
    !!food.market_price_source &&
    ageDays >= 0 &&
    ageDays <= 180
    ? price
    : null;
}

function foodScore(
  food: FoodRecord,
  purpose: PurposeKey,
  budgeted: boolean,
  deficitKeys: NutrientKey[] = [],
  extras?: {
    preferences?: string | null;
    foodAvailability?: string | null;
    preferInSeason?: boolean;
    lifeStage?: LifeStage | null;
    cookingSkill?: CookingSkill | null;
  },
) {
  const energy = nutrientValue(food, "energy_kcal") ?? 0;
  const protein = nutrientValue(food, "protein_g") ?? 0;
  const fibre = nutrientValue(food, "fibre_g") ?? 0;
  const sodium = nutrientValue(food, "sodium_mg");
  const availableCarb = nutrientValue(food, "available_carbohydrate_g");
  const iron = nutrientValue(food, "iron_mg") ?? 0;
  const calcium = nutrientValue(food, "calcium_mg") ?? 0;
  // MFCT/MAFOODS is the default clinical food source. Prefer it strongly even
  // before administrator verification so meal plans stay Malawi-local.
  let score = food.verified ? 1.5 : 0;
  if (food.provenance === "mafoods_2019") score += 3.5;
  if (purpose === "sports") {
    const group = groupRole(food);
    score += protein * 0.22 + energy * 0.007;
    if (group === "staples" || group === "fruits") score += 1.2;
    if (availableCarb != null && availableCarb > 0) score += availableCarb * 0.04;
  } else if (purpose === "weight_gain") {
    score += protein * 0.25 + energy * 0.008;
  } else if (purpose === "weight_loss") {
    score += protein * 0.35 + fibre * 0.45 - energy * 0.002;
  } else if (purpose === "diabetes") {
    score += fibre * 0.6 - (availableCarb ?? energy / 4) * 0.08;
  } else if (purpose === "hypertension") {
    score += protein * 0.1 - (sodium ?? 500) * 0.003;
  } else {
    score += protein * 0.15 + fibre * 0.1;
  }
  for (const key of deficitKeys) {
    const value = nutrientValue(food, key);
    if (value != null && value > 0) score += value * 0.05;
  }
  if (budgeted) {
    const price = currentMarketPriceMwkPerKg(food) ?? 0;
    score -= (price / Math.max(energy, 1)) * 0.2;
  }
  if (extras?.preferences && foodMatchesPreference(food, extras.preferences)) {
    score += 2.2;
  }
  if (
    extras?.foodAvailability &&
    foodMatchesPreference(food, extras.foodAvailability)
  ) {
    score += 1.8;
  }
  if (extras?.preferInSeason) {
    score += foodInSeason(food) ? 1.2 : -1.5;
  }
  if (
    extras?.lifeStage === "pregnancy" ||
    extras?.lifeStage === "breastfeeding"
  ) {
    score += protein * 0.12 + iron * 0.15 + calcium * 0.05;
  } else if (
    extras?.lifeStage === "child" ||
    extras?.lifeStage === "adolescent"
  ) {
    score += protein * 0.1 + calcium * 0.002 + calcium * 0.08;
  }
  if (extras?.cookingSkill) {
    const complexity = preparationComplexity(food);
    if (extras.cookingSkill === "beginner") {
      score += complexity === 1 ? 2 : complexity === 2 ? 0.3 : -2;
    } else if (extras.cookingSkill === "advanced") {
      score += complexity >= 2 ? 0.8 : 0;
    }
  }
  return score;
}

function isUsable(food: FoodRecord, budgeted: boolean) {
  const energy = nutrientValue(food, "energy_kcal");
  return (
    energy != null &&
    energy > 0 &&
    groupRole(food) != null &&
    (!budgeted || currentMarketPriceMwkPerKg(food) != null)
  );
}

type ScoreExtras = {
  preferences?: string | null;
  foodAvailability?: string | null;
  preferInSeason?: boolean;
  lifeStage?: LifeStage | null;
  cookingSkill?: CookingSkill | null;
};

function chooseFood(
  foods: FoodRecord[],
  role: string,
  purpose: PurposeKey,
  budgeted: boolean,
  useCount: Map<string, number>,
  deficitKeys: NutrientKey[] = [],
  excludeIds: Set<string> = new Set(),
  extras?: ScoreExtras,
) {
  return foods
    .filter(
      (food) =>
        !excludeIds.has(food.id) &&
        groupRole(food) === role &&
        isUsable(food, budgeted),
    )
    .map((food) => ({
      food,
      score:
        foodScore(food, purpose, budgeted, deficitKeys, extras) -
        (useCount.get(food.id) ?? 0) * 0.8,
    }))
    .sort((a, b) => b.score - a.score)[0]?.food;
}

function mealItemCost(food: FoodRecord | undefined, grams: number) {
  const price = food ? currentMarketPriceMwkPerKg(food) : null;
  if (price == null || !(grams > 0)) return null;
  return (price * grams) / 1000;
}

function summarizePlan(
  meals: GeneratedMealItem[],
  foods: FoodRecord[],
  args: {
    targetEnergyKcal: number;
    targetProteinG?: number | null;
    budgetMwk?: number | null;
  },
  warnings: string[],
): MealGenerationResult {
  const budgeted = Number(args.budgetMwk) > 0;
  const cost = estimateMealCostMwk(meals, foods);
  const estimatedEnergyKcal = meals.reduce((sum, item) => {
    const food = foods.find((candidate) => candidate.id === item.id);
    return sum + ((nutrientValue(food, "energy_kcal") ?? 0) * item.grams) / 100;
  }, 0);
  const proteinValues = meals.map((item) => {
    const food = foods.find((candidate) => candidate.id === item.id);
    return nutrientValue(food, "protein_g") == null
      ? null
      : ((nutrientValue(food, "protein_g") ?? 0) * item.grams) / 100;
  });
  const estimatedProteinG = proteinValues.some((value) => value == null)
    ? null
    : proteinValues.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  if (args.targetProteinG && estimatedProteinG == null) {
    warnings.push(
      "Protein target comparison is unavailable because one or more suggested foods lack protein data.",
    );
  } else if (
    args.targetProteinG &&
    estimatedProteinG != null &&
    Math.abs(estimatedProteinG - args.targetProteinG) / args.targetProteinG >
      0.15
  ) {
    warnings.push(
      `Suggested protein is about ${estimatedProteinG} g against the ${args.targetProteinG} g target; adjust portions or choices.`,
    );
  }
  if (
    meals.length &&
    Math.abs(estimatedEnergyKcal - args.targetEnergyKcal) /
      args.targetEnergyKcal >
      0.1
  ) {
    warnings.push(
      `Available food groups produce about ${Math.round(estimatedEnergyKcal)} kcal, outside 10% of the ${Math.round(args.targetEnergyKcal)} kcal target.`,
    );
  }
  const unpricedItems = meals.filter((item) => {
    const food = foods.find((candidate) => candidate.id === item.id);
    return !food || currentMarketPriceMwkPerKg(food) == null;
  }).length;
  const budgetExceeded =
    budgeted && cost != null && cost > Number(args.budgetMwk);
  if (budgetExceeded) {
    warnings.push(
      "The lowest-cost available suggestion still exceeds the entered budget. Review portions or update local prices.",
    );
  }
  if (unpricedItems && !budgeted) {
    warnings.push(
      "Cost is partial because some suggested foods have no current local price.",
    );
  }
  if (meals.length) {
    warnings.push(
      "Check allergies, food preferences, availability and clinical restrictions manually before sharing.",
    );
  }
  return {
    meals,
    estimatedEnergyKcal: Math.round(estimatedEnergyKcal),
    estimatedProteinG:
      estimatedProteinG == null
        ? null
        : Math.round(estimatedProteinG * 10) / 10,
    estimatedCostMwk: cost,
    unpricedItems,
    budgetExceeded,
    warnings: [...new Set(warnings)],
  };
}

function replanForBudget(
  meals: GeneratedMealItem[],
  foods: FoodRecord[],
  purpose: PurposeKey,
  budgetMwk: number,
  deficitKeys: NutrientKey[],
  warnings: string[],
) {
  const next = meals.map((meal) => ({ ...meal }));
  const foodById = Object.fromEntries(foods.map((food) => [food.id, food]));

  // Pass 1: swap to cheaper same-role priced foods.
  for (let i = 0; i < next.length; i += 1) {
    const cost = estimateMealCostMwk(next, foods);
    if (cost != null && cost <= budgetMwk) break;
    const current = next[i];
    const currentFood = foodById[current.id];
    if (!currentFood) continue;
    const role = groupRole(currentFood);
    if (!role) continue;
    const currentItemCost = mealItemCost(currentFood, current.grams) ?? Infinity;
    const candidates = foods
      .filter(
        (food) =>
          food.id !== current.id &&
          groupRole(food) === role &&
          isUsable(food, true),
      )
      .map((food) => {
        const energy = nutrientValue(food, "energy_kcal") ?? 0;
        const currentEnergy = nutrientValue(currentFood, "energy_kcal") ?? 0;
        const grams =
          energy > 0 && currentEnergy > 0
            ? Math.max(
                5,
                Math.round((current.grams * currentEnergy) / energy),
              )
            : current.grams;
        const itemCost = mealItemCost(food, grams);
        return { food, grams, itemCost };
      })
      .filter(
        (candidate) =>
          candidate.itemCost != null && candidate.itemCost < currentItemCost,
      )
      .sort((a, b) => {
        const gapBoost =
          foodScore(b.food, purpose, true, deficitKeys) -
          foodScore(a.food, purpose, true, deficitKeys);
        return (a.itemCost! - b.itemCost!) || -gapBoost;
      });
    const best = candidates[0];
    if (!best) continue;
    next[i] = {
      ...current,
      id: best.food.id,
      name: best.food.name,
      grams: best.grams,
      amount: best.grams,
    };
  }

  // Pass 2: modest portion trim (up to ~15%) while staying above 5 g.
  let cost = estimateMealCostMwk(next, foods);
  if (cost != null && cost > budgetMwk) {
    const scale = Math.max(0.85, budgetMwk / cost);
    if (scale < 1) {
      for (let i = 0; i < next.length; i += 1) {
        const grams = Math.max(5, Math.round(next[i].grams * scale));
        next[i] = { ...next[i], grams, amount: grams };
      }
      warnings.push(
        `Portions were trimmed by about ${Math.round((1 - scale) * 100)}% to move closer to the MWK budget.`,
      );
    }
  }

  cost = estimateMealCostMwk(next, foods);
  if (cost != null && cost <= budgetMwk) {
    warnings.push("Budget replan swapped or trimmed items to fit the entered MWK budget.");
  }
  return next;
}

/**
 * Compare a usual weighed diet with reviewed nutrient targets.
 * Missing nutrient values stay blank; gaps are never a diagnosis.
 */
export function analyzeUsualDietGaps(args: {
  usualFoods: UsualFoodRow[];
  foods: FoodRecord[];
  targets: DietGapTargets;
}): UsualDietGapReport {
  const foodIndex = Object.fromEntries(args.foods.map((food) => [food.id, food]));
  const parts: Array<{ label: string; values: NutrientValues | null }> = [];
  const unlinked: string[] = [];
  const notes: string[] = [];

  for (const row of args.usualFoods) {
    const food = foodIndex[row.food_id];
    const grams = Number(row.grams);
    if (!food) {
      unlinked.push(row.food_name || row.food_id);
      continue;
    }
    if (!Number.isFinite(grams) || grams <= 0) {
      notes.push(`${food.name} has no usable weight and was left out of intake totals.`);
      continue;
    }
    parts.push({ label: food.name, values: scaleFood(food, grams).values });
  }

  const summed = sumScaled(parts);
  const intake = summed.values;
  if (summed.missing.length) {
    notes.push(
      `Some nutrients could not be totalled because at least one usual food lacks a recorded value (${summed.missing
        .slice(0, 4)
        .map((item) => GAP_LABELS[item.key as NutrientKey]?.label ?? item.key)
        .join(", ")}${summed.missing.length > 4 ? ", …" : ""}).`,
    );
  }
  if (unlinked.length) {
    notes.push(
      `${unlinked.length} usual-food line${unlinked.length === 1 ? "" : "s"} no longer match the food library.`,
    );
  }
  notes.push(
    "Gap percentages compare intake with the targets you entered. They are not a nutrient-deficiency diagnosis.",
  );

  const gaps: DietGapRow[] = [];
  for (const [key, meta] of Object.entries(GAP_LABELS) as Array<
    [NutrientKey, { label: string; unit: string }]
  >) {
    const target = Number(args.targets[key as keyof DietGapTargets]);
    if (!Number.isFinite(target) || target <= 0) continue;
    const value = intake[key];
    const intakeValue = value == null ? null : Number(value);
    const percent =
      intakeValue == null ? null : (intakeValue / target) * 100;
    const delta = intakeValue == null ? null : intakeValue - target;
    gaps.push({
      key,
      label: meta.label,
      unit: meta.unit,
      intake: intakeValue == null ? null : Math.round(intakeValue * 10) / 10,
      target,
      percent: percent == null ? null : Math.round(percent),
      delta: delta == null ? null : Math.round(delta * 10) / 10,
      status: adequacyStatus(percent),
    });
  }

  return {
    intake,
    gaps,
    deficits: gaps.filter((gap) => gap.status === "below"),
    surpluses: gaps.filter((gap) => gap.status === "above"),
    unlinked,
    notes: [...new Set(notes)],
  };
}

/** Pull weighed food lines from a dietary assessment payload. */
export function usualFoodsFromDietaryEntries(
  entries: Array<Record<string, unknown>> = [],
): UsualFoodRow[] {
  const rows: UsualFoodRow[] = [];
  for (const entry of entries) {
    const foodId = String(entry.food_id ?? "");
    const grams = Number(entry.grams);
    if (!foodId || !Number.isFinite(grams) || grams <= 0) continue;
    rows.push({
      food_id: foodId,
      grams,
      food_name:
        typeof entry.food_name === "string" ? entry.food_name : undefined,
    });
  }
  return rows;
}

const DEFAULT_DAY_TEMPLATE: PathwayDayTemplate = {
  day: 1,
  slots: [
    {
      slot: "breakfast",
      energy: 0.25,
      roles: [
        { group: GROUPS.staples, share: 0.7 },
        { group: GROUPS.protein, share: 0.3 },
      ],
    },
    {
      slot: "snack",
      energy: 0.1,
      roles: [
        { group: GROUPS.fruit, share: 0.65 },
        { group: GROUPS.protein, share: 0.35 },
      ],
    },
    {
      slot: "lunch",
      energy: 0.35,
      roles: [
        { group: GROUPS.staples, share: 0.55 },
        { group: GROUPS.protein, share: 0.3 },
        { group: GROUPS.vegetables, share: 0.15 },
      ],
    },
    {
      slot: "dinner",
      energy: 0.3,
      roles: [
        { group: GROUPS.staples, share: 0.55 },
        { group: GROUPS.protein, share: 0.3 },
        { group: GROUPS.vegetables, share: 0.15 },
      ],
    },
  ],
};

function normalizeRole(group: string) {
  const token = group.toLowerCase();
  if (token === "animal" || token === "legumes" || token === "protein") {
    return GROUPS.protein;
  }
  if (token === "fruits" || token === "fruit") return GROUPS.fruit;
  if (token === "vegetables" || token === "vegetable") return GROUPS.vegetables;
  if (token === "staples" || token === "staple") return GROUPS.staples;
  return token;
}

function resolveDayTemplates(pathway?: PathwayRulesInput | null) {
  const count = Math.min(7, Math.max(1, Number(pathway?.day_count) || 1));
  const templates = pathway?.day_templates?.length
    ? pathway.day_templates
    : [DEFAULT_DAY_TEMPLATE];
  const byDay = new Map(templates.map((template) => [template.day, template]));
  return Array.from({ length: count }, (_, index) => {
    const day = index + 1;
    return (
      byDay.get(day) ?? {
        ...DEFAULT_DAY_TEMPLATE,
        day,
        slots: DEFAULT_DAY_TEMPLATE.slots.map((slot) => ({
          ...slot,
          roles: slot.roles?.map((role) => ({ ...role })),
        })),
      }
    );
  });
}

/**
 * Builds a suggested Malawi food-group pattern (1–7 days) from the local
 * library, optionally constrained by a persisted condition pathway.
 */
export function generateMalawiMealPlan(args: {
  foods: FoodRecord[];
  purpose: PurposeKey;
  targetEnergyKcal: number;
  targetProteinG?: number | null;
  budgetMwk?: number | null;
  deficitKeys?: NutrientKey[];
  pathway?: PathwayRulesInput | null;
  allergies?: string | null;
  restrictions?: string | null;
  dislikes?: string | null;
  preferences?: string | null;
  foodAvailability?: string | null;
  /** When true, soft-prefer foods marked in season for the current month. */
  preferInSeason?: boolean;
  lifeStage?: LifeStage | null;
  cookingSkill?: CookingSkill | null;
  /** Override pathway day count (1–7). */
  dayCount?: number | null;
  /** Only regenerate these days (defaults to all template days). */
  days?: number[] | null;
  /** Only regenerate these meal slots. */
  slots?: string[] | null;
  /** Exclude these food ids (e.g. when replacing a single item). */
  excludeFoodIds?: string[] | null;
}): MealGenerationResult {
  const { foods, purpose, targetEnergyKcal } = args;
  const deficitKeys = args.deficitKeys ?? [];
  const lifeStage = args.lifeStage ?? null;
  if (purpose === "paediatric" || lifeStage === "child") {
    return {
      meals: [],
      estimatedEnergyKcal: 0,
      estimatedProteinG: null,
      estimatedCostMwk: null,
      unpricedItems: 0,
      budgetExceeded: false,
      warnings: [
        "The general generator is not suitable for paediatric / child plans. Use an individually reviewed paediatric care plan and build the meals with the treating team.",
      ],
    };
  }
  const budgeted = Number(args.budgetMwk) > 0;
  const rules = args.pathway?.food_group_rules;
  const scoreExtras: ScoreExtras = {
    preferences: args.preferences,
    foodAvailability: args.foodAvailability,
    preferInSeason: !!args.preferInSeason,
    lifeStage,
    cookingSkill: args.cookingSkill ?? null,
  };
  const excludeIds = new Set(args.excludeFoodIds ?? []);
  const eligible = foods.filter(
    (food) =>
      !excludeIds.has(food.id) &&
      !isAvoided(food, rules) &&
      !foodMatchesAvoidText(
        food,
        args.allergies,
        args.restrictions,
        args.dislikes,
      ),
  );
  const mafoodsEligible = eligible.filter(
    (food) => food.provenance === "mafoods_2019",
  );
  // Default food source for generation is the Malawian Food Composition Table.
  const pool = mafoodsEligible.length ? mafoodsEligible : eligible;
  const pathwayForDays: PathwayRulesInput = {
    ...(args.pathway ?? {}),
    day_count:
      Number(args.dayCount) > 0
        ? Number(args.dayCount)
        : args.pathway?.day_count,
  };
  const dayTemplates = resolveDayTemplates(pathwayForDays).filter((template) =>
    args.days?.length ? args.days.includes(template.day) : true,
  );
  const useCount = new Map<string, number>();
  let meals: GeneratedMealItem[] = [];
  const warnings: string[] = [];
  if (args.allergies) {
    warnings.push(
      `Allergies / intolerances applied — never recommending: ${args.allergies}.`,
    );
  }
  if (args.restrictions) {
    warnings.push(`Dietary restrictions applied: ${args.restrictions}.`);
  }
  if (args.dislikes) {
    warnings.push(`Disliked foods avoided where possible: ${args.dislikes}.`);
  }
  if (lifeStage && lifeStage !== "adult") {
    warnings.push(`Life stage personalisation: ${lifeStage}.`);
  }
  if (args.cookingSkill) {
    warnings.push(
      `Cooking skill applied: ${args.cookingSkill} (EatLove-style meal bias).`,
    );
  }
  if (!mafoodsEligible.length && eligible.length) {
    warnings.push(
      "No Malawian Food Composition Table (MFCT/MAFOODS) foods were available, so the planner used other library foods. Import or restore MFCT as the default source.",
    );
  } else if (!eligible.length) {
    warnings.push(
      "No eligible MFCT foods remain after allergies, restrictions and pathway avoid rules. Review the patient profile or broaden the food library.",
    );
  }

  for (const dayTemplate of dayTemplates) {
    for (const planSlot of dayTemplate.slots) {
      if (args.slots?.length && !args.slots.includes(planSlot.slot)) continue;
      const roles = (planSlot.roles?.length
        ? planSlot.roles
        : [{ group: GROUPS.staples, share: 1 }]
      ).map((role) => ({
        role: normalizeRole(role.group),
        share: role.share,
      }));
      const selected = roles.flatMap(({ role, share }) => {
        const candidates = pool.filter((food) => !isAvoided(food, rules));
        const preferred = [...candidates].sort(
          (a, b) =>
            preferBoost(b, rules) - preferBoost(a, rules) ||
            foodScore(b, purpose, budgeted, deficitKeys, scoreExtras) -
              foodScore(a, purpose, budgeted, deficitKeys, scoreExtras),
        );
        const food =
          chooseFood(
            preferred,
            role,
            purpose,
            budgeted,
            useCount,
            deficitKeys,
            excludeIds,
            scoreExtras,
          ) ??
          chooseFood(
            pool,
            role,
            purpose,
            budgeted,
            useCount,
            deficitKeys,
            excludeIds,
            scoreExtras,
          );
        if (!food) return [];
        useCount.set(food.id, (useCount.get(food.id) ?? 0) + 1);
        return [{ food, share }];
      });
      if (selected.length !== roles.length) {
        warnings.push(
          `Day ${dayTemplate.day}: some ${planSlot.slot} food groups were unavailable after allergy/restriction filters.`,
        );
      }
      const shareTotal = selected.reduce((sum, item) => sum + item.share, 0);
      if (!shareTotal) continue;
      for (const { food, share } of selected) {
        const per100 = nutrientValue(food, "energy_kcal");
        if (per100 == null || per100 <= 0) continue;
        const kcal =
          targetEnergyKcal * planSlot.energy * (share / shareTotal);
        const grams = Math.max(5, Math.round((kcal / per100) * 100));
        meals.push({
          day: dayTemplate.day,
          slot: planSlot.slot,
          kind: "food",
          id: food.id,
          name: food.name,
          amount: grams,
          unit: "g",
          grams,
        });
      }
    }
  }

  if (!meals.length) {
    warnings.push(
      "No foods with usable energy values and meal-group classification are available. Add nutrient data to the food library first.",
    );
  }
  if (budgeted) {
    if (!pool.some((food) => isUsable(food, true))) {
      warnings.push(
        "Budget-based selection needs food records with a price, price source and check date.",
      );
    }
  }

  if (budgeted && meals.length) {
    const before = estimateMealCostMwk(meals, foods);
    if (before != null && before > Number(args.budgetMwk)) {
      meals = replanForBudget(
        meals,
        foods,
        purpose,
        Number(args.budgetMwk),
        deficitKeys,
        warnings,
      ).map((meal) => ({
        ...meal,
        day: meal.day ?? 1,
      }));
    }
  }

  const totals = estimateMealNutrientTotals(meals, foods);
  const perDayDivisor = Math.max(
    1,
    Number(pathwayForDays.day_count) || dayTemplates.length || 1,
  );
  const dailyTotals = Object.fromEntries(
    Object.entries(totals).map(([key, value]) => [key, value / perDayDivisor]),
  );
  const breaches = checkNutrientCaps(
    dailyTotals,
    args.pathway?.nutrient_caps,
  );
  for (const breach of breaches) {
    warnings.push(
      breach.kind === "above_max"
        ? `Pathway cap: average daily ${breach.label} is ${Math.round(breach.value)} (max ${breach.max}).`
        : `Pathway floor: average daily ${breach.label} is ${Math.round(breach.value)} (min ${breach.min}).`,
    );
  }

  return summarizePlan(meals, foods, args, warnings);
}

export type MealCostItem = {
  id: string;
  kind?: string;
  grams?: number | string | null;
  servings?: number | string | null;
};

export function estimateMealCostMwk(
  meals: MealCostItem[],
  foods: FoodRecord[],
  recipes: RecipeRecord[] = [],
) {
  let total = 0;
  let priced = 0;
  for (const meal of meals) {
    if (meal.kind === "recipe") {
      const recipe = recipes.find((item) => item.id === meal.id);
      if (!recipe?.ingredients?.length) continue;
      const scale =
        (Number(meal.servings) || 1) / (Number(recipe.servings) || 1);
      for (const ingredient of recipe.ingredients) {
        const food = foods.find((item) => item.id === ingredient.food_id);
        const price = food ? currentMarketPriceMwkPerKg(food) : null;
        const grams = Number(ingredient.grams);
        if (price == null || !Number.isFinite(grams) || grams <= 0) continue;
        total += (price * grams * scale) / 1000;
        priced += 1;
      }
      continue;
    }
    const food = foods.find((item) => item.id === meal.id);
    const price = food ? currentMarketPriceMwkPerKg(food) : null;
    const grams = Number(meal.grams);
    if (price == null || !Number.isFinite(grams) || grams < 0) continue;
    total += (price * grams) / 1000;
    priced += 1;
  }
  return priced ? Math.round(total) : null;
}

export function countUnpricedMealItems(
  meals: MealCostItem[],
  foods: FoodRecord[],
  recipes: RecipeRecord[] = [],
) {
  let missing = 0;
  for (const meal of meals) {
    if (meal.kind === "recipe") {
      const recipe = recipes.find((item) => item.id === meal.id);
      if (!recipe?.ingredients?.length) {
        missing += 1;
        continue;
      }
      missing += recipe.ingredients.filter((ingredient) => {
        const food = foods.find((item) => item.id === ingredient.food_id);
        return (
          !food ||
          currentMarketPriceMwkPerKg(food) == null ||
          !(Number(ingredient.grams) > 0)
        );
      }).length;
      continue;
    }
    const food = foods.find((item) => item.id === meal.id);
    if (!food || currentMarketPriceMwkPerKg(food) == null) missing += 1;
  }
  return missing;
}

export function suggestFoodSubstitutions(args: {
  food: FoodRecord;
  foods: FoodRecord[];
  purpose: PurposeKey;
  requirePrice?: boolean;
  deficitKeys?: NutrientKey[];
  pathway?: PathwayRulesInput | null;
  allergies?: string | null;
  restrictions?: string | null;
  dislikes?: string | null;
  preferences?: string | null;
  foodAvailability?: string | null;
  preferInSeason?: boolean;
  lifeStage?: LifeStage | null;
  cookingSkill?: CookingSkill | null;
  /** Current plan totals excluding this item; used to prefer swaps that stay under caps. */
  otherTotals?: Partial<Record<string, number>>;
  portionGrams?: number;
}): FoodSubstitution[] {
  const role = groupRole(args.food);
  if (!role) return [];
  const deficitKeys = args.deficitKeys ?? [];
  const requirePrice = !!args.requirePrice;
  const currentPrice = currentMarketPriceMwkPerKg(args.food);
  const currentProtein = nutrientValue(args.food, "protein_g") ?? 0;
  const caps = args.pathway?.nutrient_caps ?? {};
  const grams = Number(args.portionGrams) > 0 ? Number(args.portionGrams) : 100;
  const rules = args.pathway?.food_group_rules;
  const scoreExtras: ScoreExtras = {
    preferences: args.preferences,
    foodAvailability: args.foodAvailability,
    preferInSeason: !!args.preferInSeason,
    lifeStage: args.lifeStage,
    cookingSkill: args.cookingSkill ?? null,
  };
  const originalEnergy =
    ((nutrientValue(args.food, "energy_kcal") ?? 0) * grams) / 100;

  return args.foods
    .filter(
      (food) =>
        food.id !== args.food.id &&
        groupRole(food) === role &&
        !isAvoided(food, rules) &&
        !foodMatchesAvoidText(
          food,
          args.allergies,
          args.restrictions,
          args.dislikes,
        ) &&
        isUsable(food, requirePrice),
    )
    .map((food) => {
      const reasons: string[] = [];
      let score =
        foodScore(food, args.purpose, requirePrice, deficitKeys, scoreExtras) +
        preferBoost(food, rules);
      const altEnergyPer100 = nutrientValue(food, "energy_kcal") ?? 0;
      const suggestedGrams =
        altEnergyPer100 > 0 && originalEnergy > 0
          ? Math.max(5, Math.round((originalEnergy / altEnergyPer100) * 100))
          : grams;
      const price = currentMarketPriceMwkPerKg(food);
      if (
        requirePrice &&
        price != null &&
        currentPrice != null &&
        price < currentPrice
      ) {
        reasons.push("lower cost");
        score += 0.8;
      }
      const protein = nutrientValue(food, "protein_g") ?? 0;
      if (protein > currentProtein + 0.5) reasons.push("more protein");
      for (const key of deficitKeys) {
        const candidate = nutrientValue(food, key) ?? 0;
        const current = nutrientValue(args.food, key) ?? 0;
        if (candidate > current + 0.5) {
          reasons.push(`more ${GAP_LABELS[key]?.label ?? key}`);
        }
      }
      if (Object.keys(caps).length && args.otherTotals) {
        let withinCaps = true;
        for (const [key, bound] of Object.entries(caps)) {
          if (bound.max == null) continue;
          const per100 = nutrientValue(food, key as NutrientKey) ?? 0;
          const projected =
            (args.otherTotals[key] ?? 0) + (per100 * suggestedGrams) / 100;
          if (projected > bound.max) {
            withinCaps = false;
            break;
          }
        }
        if (withinCaps) {
          reasons.push("within pathway caps");
          score += 1.5;
        } else {
          score -= 2;
        }
      }
      if (food.provenance === "mafoods_2019") reasons.push("MAFOODS");
      else reasons.push("non-MFCT — prefer MAFOODS");
      if (preferBoost(food, rules) > 0) reasons.push("pathway prefer");
      if (foodMatchesPreference(food, args.preferences)) {
        reasons.push("matches preference");
        score += 1;
      }
      if (args.preferInSeason && foodInSeason(food)) {
        reasons.push("in season");
        score += 0.6;
      }
      if (suggestedGrams !== grams) reasons.push(`~${suggestedGrams} g`);
      if (!reasons.length) reasons.push("same food group");
      return {
        food,
        reasons: [...new Set(reasons)].slice(0, 4),
        suggestedGrams,
        score,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ food, reasons, suggestedGrams }) => ({
      food,
      reasons,
      suggestedGrams,
    }));
}

export function estimateObservedWeightTrajectory(
  observations: Array<{ assessment_date: string; weight_kg?: number | null }>,
) {
  const points = observations
    .map((item) => ({
      day: new Date(item.assessment_date).getTime() / 86_400_000,
      weight: Number(item.weight_kg),
    }))
    .filter(
      (item) =>
        Number.isFinite(item.day) &&
        Number.isFinite(item.weight) &&
        item.weight > 0,
    )
    .sort((a, b) => a.day - b.day)
    .slice(-6);
  if (
    points.length < 2 ||
    points[points.length - 1].day - points[0].day < 7
  ) {
    return null;
  }
  const meanDay =
    points.reduce((sum, item) => sum + item.day, 0) / points.length;
  const meanWeight =
    points.reduce((sum, item) => sum + item.weight, 0) / points.length;
  const denominator = points.reduce(
    (sum, item) => sum + (item.day - meanDay) ** 2,
    0,
  );
  if (!denominator) return null;
  const kgPerDay =
    points.reduce(
      (sum, item) =>
        sum + (item.day - meanDay) * (item.weight - meanWeight),
      0,
    ) / denominator;
  const last = points[points.length - 1];
  return {
    latestWeightKg: last.weight,
    kgPerWeek: kgPerDay * 7,
    weeks: [4, 8, 12].map((weeks) => ({
      weeks,
      weightKg: last.weight + kgPerDay * weeks * 7,
    })),
  };
}

/**
 * Illustrative weight change from planned energy vs maintenance.
 * Uses ≈7700 kcal per kg tissue energy equivalent. Not a guarantee.
 */
export function estimatePlanWeightTrajectory(args: {
  currentWeightKg: number;
  maintenanceKcal: number;
  plannedDailyKcal: number;
  weeks?: number[];
}) {
  const current = Number(args.currentWeightKg);
  const maintenance = Number(args.maintenanceKcal);
  const planned = Number(args.plannedDailyKcal);
  if (
    !Number.isFinite(current) ||
    current <= 0 ||
    !Number.isFinite(maintenance) ||
    maintenance <= 0 ||
    !Number.isFinite(planned) ||
    planned <= 0
  ) {
    return null;
  }
  const dailyDelta = planned - maintenance;
  const kgPerDay = dailyDelta / KCAL_PER_KG_TISSUE;
  const weekList = args.weeks?.length ? args.weeks : [4, 8, 12];
  return {
    currentWeightKg: current,
    dailyEnergyDeltaKcal: Math.round(dailyDelta),
    kgPerWeek: kgPerDay * 7,
    weeks: weekList.map((weeks) => ({
      weeks,
      weightKg: current + kgPerDay * weeks * 7,
    })),
    conversionNote: `Uses ≈${KCAL_PER_KG_TISSUE} kcal ≈ 1 kg tissue-energy equivalent for illustration only.`,
    disclaimer:
      "Illustrative estimate, not a guarantee. Actual weight change depends on adherence, health, activity and individual metabolism.",
  };
}

