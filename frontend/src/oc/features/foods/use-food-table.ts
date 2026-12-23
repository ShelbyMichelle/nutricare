"use client";

import { useEffect, useState } from "react";
import { createFoodIndex, type Food, type NutrientDef } from "@/oc/lib/clinical/foods/engine";
import { createMealPlanner } from "@/oc/lib/clinical/foods/meal-plan";

export interface FoodMeta { title: string; publisher: string; year: number; basis: string; sourceUrl: string; licenceStatus: string; disclaimer: string; footnotes: Record<string, string>; nutrients: NutrientDef[] }
export interface FoodTable { meta: FoodMeta; foods: Food[]; groups: string[]; index: ReturnType<typeof createFoodIndex>; planner: ReturnType<typeof createMealPlanner>; nutrient: (code: string) => NutrientDef | undefined }

let pending: Promise<FoodTable> | null = null;

function load(): Promise<FoodTable> {
  pending ??= fetch("/api/foods/table", { credentials: "same-origin" })
    .then((r) => { if (!r.ok) throw new Error("The food table could not be loaded."); return r.json() as Promise<{ meta: FoodMeta; foods: Food[] }>; })
    .then(({ meta, foods }) => {
      const index = createFoodIndex(foods, meta.nutrients);
      const byCode = new Map(meta.nutrients.map((n) => [n.code, n]));
      return { meta, foods, groups: [...new Set(foods.map((f) => f.group))], index, planner: createMealPlanner(index.foodByCode), nutrient: (c: string) => byCode.get(c) };
    })
    .catch((e) => { pending = null; throw e; });
  return pending;
}

/** Loads the food table once per page session. */
export function useFoodTable(): { table: FoodTable | null; error: string | null } {
  const [state, setState] = useState<{ table: FoodTable | null; error: string | null }>({ table: null, error: null });
  useEffect(() => {
    let live = true;
    load().then((table) => live && setState({ table, error: null }), (e: Error) => live && setState({ table: null, error: e.message }));
    return () => { live = false; };
  }, []);
  return state;
}

export const fmt = (v: number) => (v >= 100 ? String(Math.round(v)) : v >= 10 ? v.toFixed(1) : v >= 1 ? v.toFixed(2) : v.toFixed(3));
export const FLAG_TEXT: Record<string, string> = {
  assumed: "assumed value",
  low_confidence: "low confidence",
  proximate_check_failed: "checks did not add up",
};
