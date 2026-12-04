"use client";

import { useQuery } from "@tanstack/react-query";
import { asArray } from "@/hooks/usePatientRecords";
import { api } from "@/lib/entities";
import type {
  FoodRecord,
  PortionRecord,
  RecipeRecord,
  RetentionFactorRecord,
} from "@/lib/nutrients";

export type YieldFactorRecord = {
  id: string;
  name: string;
  factor: number;
  food_id?: string | null;
  food_group?: string | null;
  cooking_method: string;
  status: string;
  source: string;
  source_version: string;
  source_reference?: string | null;
  notes?: string | null;
};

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

export const retentionFactorsQuery = {
  queryKey: ["retention-factors"] as const,
  queryFn: async () =>
    asArray(
      await api.entities.RetentionFactor.list(),
    ) as RetentionFactorRecord[],
};

export const yieldFactorsQuery = {
  queryKey: ["yield-factors"] as const,
  queryFn: async () =>
    asArray(await api.entities.YieldFactor.list()) as YieldFactorRecord[],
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
  const retentionFactors = useQuery(retentionFactorsQuery);
  const yieldFactors = useQuery(yieldFactorsQuery);

  return {
    foods: foods.data ?? [],
    portions: portions.data ?? [],
    recipes: recipes.data ?? [],
    retentionFactors: retentionFactors.data ?? [],
    yieldFactors: yieldFactors.data ?? [],
    portionsByFood: groupPortions(portions.data ?? []),
    isLoading:
      foods.isLoading ||
      portions.isLoading ||
      recipes.isLoading ||
      retentionFactors.isLoading ||
      yieldFactors.isLoading,
  };
}
