import { currentMarketPriceMwkPerKg } from "@/lib/meal-plan-recommendations";
import type { FoodRecord, MealPlanItem, RecipeRecord } from "@/lib/nutrients";
import type { ShoppingListItem } from "@/lib/schema";

type AggregateRow = {
  food_id: string | null;
  name: string;
  total_g: number;
  cost: number;
  priced_g: number;
  sources: Set<string>;
};

/** Aggregate plan foods and recipe ingredients into a shoppable checklist. */
export function buildShoppingListItems(args: {
  meals: MealPlanItem[];
  foods: FoodRecord[];
  recipes: RecipeRecord[];
}): ShoppingListItem[] {
  const byKey = new Map<string, AggregateRow>();

  const bump = (
    key: string,
    name: string,
    foodId: string | null,
    grams: number,
    source: string,
    food?: FoodRecord,
  ) => {
    if (!(grams > 0)) return;
    const existing = byKey.get(key);
    const row: AggregateRow = existing ?? {
      food_id: foodId,
      name,
      total_g: 0,
      cost: 0,
      priced_g: 0,
      sources: new Set<string>(),
    };
    row.food_id = row.food_id ?? foodId;
    row.name = row.name || name;
    row.total_g += grams;
    row.sources.add(source);
    if (food) {
      const price = currentMarketPriceMwkPerKg(food);
      if (price != null) {
        row.cost += (price * grams) / 1000;
        row.priced_g += grams;
      }
    }
    byKey.set(key, row);
  };

  for (const meal of args.meals) {
    const day = Number(meal.day) > 0 ? Number(meal.day) : 1;
    const slot = meal.slot || "meal";
    const source = `Day ${day} · ${slot}`;
    if (meal.kind === "recipe") {
      const recipe = args.recipes.find((item) => item.id === meal.id);
      if (!recipe?.ingredients?.length) continue;
      const scale =
        (Number(meal.servings) || 1) / (Number(recipe.servings) || 1);
      for (const ingredient of recipe.ingredients) {
        const food = args.foods.find((item) => item.id === ingredient.food_id);
        const grams = Number(ingredient.grams) * scale;
        bump(
          food?.id
            ? `food:${food.id}`
            : `name:${ingredient.food_name || ingredient.food_id}`,
          food?.name || ingredient.food_name || "Ingredient",
          food?.id ?? ingredient.food_id ?? null,
          grams,
          `${source} · ${recipe.name}`,
          food,
        );
      }
      continue;
    }
    const food = args.foods.find((item) => item.id === meal.id);
    const grams = Number(meal.grams);
    bump(
      food?.id ? `food:${food.id}` : `id:${meal.id}`,
      food?.name || meal.name || meal.food_name || "Food",
      food?.id ?? meal.id,
      grams,
      source,
      food,
    );
  }

  return [...byKey.values()]
    .map((row) => ({
      food_id: row.food_id,
      name: row.name,
      total_g: Math.round(row.total_g * 10) / 10,
      estimated_cost_mwk: row.priced_g > 0 ? Math.round(row.cost) : null,
      sources: [...row.sources].slice(0, 8),
    }))
    .filter((row) => row.total_g > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}
