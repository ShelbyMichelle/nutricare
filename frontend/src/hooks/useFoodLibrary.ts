"use client";

import { useQuery } from "@tanstack/react-query";
import { asArray } from "@/hooks/usePatientRecords";
import { api } from "@/lib/entities";
import type {
  FoodRecord,
  PortionRecord,
  RecipeRecord,
} from "@/lib/nutrients";

export const foodsQuery = {
  queryKey: ["foods"] as const,
  queryFn: async () =>
    asArray(await api.entities.FoodItem.list("-created_date")) as FoodRecord[],
};

export const portionsQuery = {
  queryKey: ["food-portions"] as const,
  queryFn: async () =>
    asArray(
      await api.entities.FoodPortion.list("-created_date"),
    ) as PortionRecord[],
};

export const recipesQuery = {
  queryKey: ["recipes"] as const,
  queryFn: async () =>
    asArray(
      await api.entities.Recipe.list("-created_date"),
    ) as RecipeRecord[],
};

export const referenceStandardsQuery = {
  queryKey: ["reference-standards"] as const,
  queryFn: async () =>
    asArray(
      await api.entities.ReferenceStandard.list("-created_date"),
    ) as Array<Record<string, unknown>>,
};

export function groupPortions(portions: PortionRecord[] = []) {
  return portions.reduce<Record<string, PortionRecord[]>>((acc, p) => {
    if (!p.food_id) return acc;
    (acc[p.food_id] ||= []).push(p);
    return acc;
  }, {});
}

/** Food list, portion weights and saved recipes used by every builder. */
export function useFoodLibrary() {
  const foods = useQuery(foodsQuery);
  const portions = useQuery(portionsQuery);
  const recipes = useQuery(recipesQuery);

  return {
    foods: foods.data ?? [],
    portions: portions.data ?? [],
    recipes: recipes.data ?? [],
    portionsByFood: groupPortions(portions.data ?? []),
    isLoading: foods.isLoading || portions.isLoading || recipes.isLoading,
  };
}
