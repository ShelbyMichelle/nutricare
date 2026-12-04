"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Copy, Plus, UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";
import PremiumGate from "@/components/PremiumGate";
import { Button } from "@/components/ui/button";
import { useFoodLibrary } from "@/hooks/useFoodLibrary";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate } from "@/lib/format";
import {
  RECIPE_PURPOSES,
  byId,
  foodsById,
  labelOf,
  recipeBreakdown,
  round,
  type RecipeRecord,
  type RetentionFactorRecord,
} from "@/lib/nutrients";

export default function RecipesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { foods, retentionFactors } = useFoodLibrary();
  const { role } = useWorkspace();
  const foodIndex = foodsById(foods);
  const retentionFactorIndex = byId(retentionFactors) as Record<
    string,
    RetentionFactorRecord
  >;

  const recipes = useQuery({
    queryKey: ["recipes"],
    queryFn: async () =>
      asArray(
        await api.entities.Recipe.list("-created_date"),
      ) as RecipeRecord[],
  });
  const rows = recipes.data ?? [];

  async function copy(recipe: RecipeRecord) {
    try {
      const created = (await api.entities.Recipe.create({
        name: `${recipe.name} (copy)`,
        description: recipe.description,
        purpose: recipe.purpose,
        servings: recipe.servings != null ? Number(recipe.servings) : undefined,
        ingredients: recipe.ingredients ?? [],
        cooking_yield_percent:
          recipe.cooking_yield_percent != null
            ? Number(recipe.cooking_yield_percent)
            : undefined,
        cooking_method: recipe.cooking_method,
        retains_cooking_liquid: recipe.retains_cooking_liquid,
        yield_factor_id: recipe.yield_factor_id,
        calculation_version: recipe.calculation_version,
        final_weight_g:
          recipe.final_weight_g != null
            ? Number(recipe.final_weight_g)
            : undefined,
        retention_note: recipe.retention_note,
        notes: recipe.notes,
      })) as RecipeRecord;
      await queryClient.invalidateQueries({ queryKey: ["recipes"] });
      toast.success("Recipe copied");
      router.push(`/recipes/${created.id}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not copy the recipe",
      );
    }
  }

  return (
    <PremiumGate title="Premium recipe workspace">
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="label-xs">Recipe calculator</p>
          <h1 className="mt-1 text-[24px] font-semibold leading-tight sm:text-[28px]">
            Recipes
          </h1>
          <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-muted-foreground">
            Build a dish from weighed MAFOODS foods. Nutrients come from the
            ingredient values, with prepared weight and any approved retention
            factors you apply.
          </p>
        </div>
        <Button size="sm" onClick={() => router.push("/recipes/new")}>
          <Plus className="h-3.5 w-3.5" /> New recipe
        </Button>
      </header>

      {role === "patient" && (
        <p className="rounded-xl bg-secondary/70 px-3 py-2 text-[11.5px] text-muted-foreground">
          Recipes are dietitian working documents. Your shared plan is in My
          care.
        </p>
      )}

      {recipes.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="surface h-32 animate-pulse" />
          ))}
        </div>
      ) : rows.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {rows.map((recipe) => {
            const breakdown = recipeBreakdown(
              recipe,
              foodIndex,
              retentionFactorIndex,
            );
            const kcal = breakdown.perServing?.energy_kcal;
            return (
              <article key={recipe.id} className="surface p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/recipes/${recipe.id}`}
                    className="min-w-0"
                  >
                    <h2 className="truncate text-[14px] font-semibold leading-snug">
                      {recipe.name}
                    </h2>
                    <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                      {labelOf(RECIPE_PURPOSES, recipe.purpose, "General")} ·{" "}
                      {recipe.servings ?? 1} serving
                      {Number(recipe.servings) === 1 ? "" : "s"}
                    </p>
                  </Link>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => copy(recipe)}
                    aria-label="Copy recipe"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <p className="mt-2 text-[12px]">
                  <span className="font-semibold">
                    {kcal == null
                      ? "Energy not calculable"
                      : `${round(kcal, 0)} kcal`}
                  </span>
                  <span className="text-muted-foreground"> per serving</span>
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {(recipe.ingredients ?? []).length} ingredients
                  {breakdown.finalWeight
                    ? ` · ${round(breakdown.finalWeight, 0)} g prepared`
                    : " · prepared weight not recorded"}
                  {recipe.created_date
                    ? ` · ${fmtDate(recipe.created_date)}`
                    : ""}
                </p>
                {!!breakdown.warnings.length && (
                  <p className="mt-1.5 flex items-start gap-1 text-[11px] text-amber-700">
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />{" "}
                    {breakdown.warnings.length} calculation note
                    {breakdown.warnings.length === 1 ? "" : "s"}
                  </p>
                )}
                <div className="mt-2.5 flex gap-1.5">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/recipes/${recipe.id}`}>Open</Link>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="surface flex flex-col items-center px-5 py-14 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-secondary text-primary">
            <UtensilsCrossed className="h-5 w-5" />
          </span>
          <h2 className="mt-3 text-[15px] font-semibold">No recipes yet</h2>
          <p className="mt-1 max-w-sm text-[12.5px] text-muted-foreground">
            Create a recipe from the imported MAFOODS library. Weigh edible
            portions in grams; missing nutrient values stay blank instead of
            being guessed.
          </p>
          <Button
            className="mt-3"
            size="sm"
            onClick={() => router.push("/recipes/new")}
          >
            <Plus className="h-3.5 w-3.5" /> New recipe
          </Button>
        </div>
      )}
    </div>
    </PremiumGate>
  );
}
