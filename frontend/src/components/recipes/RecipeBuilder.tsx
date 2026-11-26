"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Copy,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import FoodPicker from "@/components/foods/FoodPicker";
import NutrientTable from "@/components/foods/NutrientTable";
import PortionInput from "@/components/foods/PortionInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useFoodLibrary } from "@/hooks/useFoodLibrary";
import { api } from "@/lib/entities";
import { fmtDate } from "@/lib/format";
import {
  RECIPE_PURPOSES,
  foodsById,
  recipeBreakdown,
  resolvePortion,
  round,
  type FoodRecord,
  type RecipeRecord,
} from "@/lib/nutrients";

const rowKey = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

type IngredientRow = {
  key: string;
  food_id: string;
  food_name?: string;
  amount: string;
  unit: string;
};

type RecipeBuilderProps = {
  recipeId?: string | null;
};

export default function RecipeBuilder({ recipeId }: RecipeBuilderProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { foods, portionsByFood, isLoading } = useFoodLibrary();
  const foodIndex = foodsById(foods);

  const recipeQuery = useQuery({
    queryKey: ["recipe", recipeId],
    enabled: !!recipeId,
    queryFn: () =>
      api.entities.Recipe.get(recipeId!) as Promise<RecipeRecord>,
  });
  const recipe = recipeQuery.data;

  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    purpose: "general",
    servings: "4",
    cooking_yield_percent: "",
    final_weight_g: "",
    retention_note: "",
    notes: "",
    ingredients: [] as IngredientRow[],
  });

  useEffect(() => {
    if (!recipe || loadedKey === recipe.id) return;
    setLoadedKey(recipe.id);
    setForm({
      name: recipe.name ?? "",
      description: recipe.description ?? "",
      purpose: recipe.purpose ?? "general",
      servings: String(recipe.servings ?? 4),
      cooking_yield_percent:
        recipe.cooking_yield_percent != null
          ? String(recipe.cooking_yield_percent)
          : "",
      final_weight_g:
        recipe.final_weight_g != null ? String(recipe.final_weight_g) : "",
      retention_note: recipe.retention_note ?? "",
      notes: recipe.notes ?? "",
      ingredients: (recipe.ingredients ?? []).map((row) => {
        const item = row as Record<string, unknown>;
        return {
          key: rowKey(),
          food_id: String(item.food_id ?? ""),
          food_name:
            typeof item.food_name === "string" ? item.food_name : undefined,
          amount:
            item.amount != null
              ? String(item.amount)
              : item.grams != null
                ? String(item.grams)
                : "100",
          unit: typeof item.unit === "string" ? item.unit : "g",
        };
      }),
    });
  }, [recipe, loadedKey]);

  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));
  const setValue = (key: keyof typeof form) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  function addFood(food: FoodRecord) {
    setForm((f) => ({
      ...f,
      ingredients: [
        ...f.ingredients,
        {
          key: rowKey(),
          food_id: food.id,
          food_name: food.name,
          amount: "100",
          unit: "g",
        },
      ],
    }));
  }

  function updateRow(key: string, patch: Partial<IngredientRow>) {
    setForm((f) => ({
      ...f,
      ingredients: f.ingredients.map((row) =>
        row.key === key ? { ...row, ...patch } : row,
      ),
    }));
  }

  function removeRow(key: string) {
    setForm((f) => ({
      ...f,
      ingredients: f.ingredients.filter((row) => row.key !== key),
    }));
  }

  const ingredientRows = form.ingredients.map((row) => {
    const food = foodIndex[row.food_id];
    const resolved = resolvePortion({
      food,
      portions: portionsByFood[row.food_id] ?? [],
      amount: row.amount,
      unit: row.unit ?? "g",
    });
    return { ...row, food, resolved };
  });

  const breakdown = recipeBreakdown(
    {
      id: recipeId ?? "draft",
      name: form.name || "Draft",
      ingredients: ingredientRows.map((row) => ({
        food_id: row.food_id,
        grams: row.resolved.grams ?? 0,
      })),
      cooking_yield_percent: form.cooking_yield_percent,
      final_weight_g: form.final_weight_g,
      servings: form.servings,
      retention_note: form.retention_note,
    },
    foodIndex,
  );

  function payload() {
    return {
      name: form.name.trim(),
      description: form.description || undefined,
      purpose: form.purpose,
      servings: Number(form.servings) || 1,
      cooking_yield_percent:
        form.cooking_yield_percent === ""
          ? undefined
          : Number(form.cooking_yield_percent),
      final_weight_g:
        form.final_weight_g === "" ? undefined : Number(form.final_weight_g),
      retention_note: form.retention_note || undefined,
      notes: form.notes || undefined,
      ingredients: ingredientRows
        .filter((row) => row.food)
        .map((row) => ({
          food_id: row.food_id,
          food_name: row.food!.name,
          amount: Number(row.amount) || 0,
          unit: row.unit,
          unit_label: row.resolved.unitLabel,
          grams: row.resolved.grams ?? null,
        })),
    };
  }

  async function save() {
    if (!form.name.trim()) {
      toast.error("Give the recipe a name.");
      return;
    }
    if (!form.ingredients.length) {
      toast.error("Add at least one ingredient.");
      return;
    }
    setBusy(true);
    try {
      if (recipeId) {
        await api.entities.Recipe.update(recipeId, payload());
      } else {
        const created = (await api.entities.Recipe.create(
          payload(),
        )) as RecipeRecord;
        queryClient.invalidateQueries({ queryKey: ["recipes"] });
        toast.success("Recipe saved");
        router.replace(`/recipes/${created.id}`);
        return;
      }
      queryClient.invalidateQueries({ queryKey: ["recipes"] });
      queryClient.invalidateQueries({ queryKey: ["recipe", recipeId] });
      toast.success("Recipe updated");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save the recipe",
      );
    } finally {
      setBusy(false);
    }
  }

  async function copyRecipe() {
    if (!recipeId) return;
    setBusy(true);
    try {
      const created = (await api.entities.Recipe.create({
        ...payload(),
        name: `${form.name || recipe?.name} (copy)`,
      })) as RecipeRecord;
      queryClient.invalidateQueries({ queryKey: ["recipes"] });
      toast.success("Recipe copied");
      router.push(`/recipes/${created.id}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not copy the recipe",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!recipeId) return;
    if (!window.confirm("Delete this recipe? This cannot be undone.")) return;
    setBusy(true);
    try {
      await api.entities.Recipe.delete(recipeId);
      queryClient.invalidateQueries({ queryKey: ["recipes"] });
      toast.success("Recipe deleted");
      router.push("/recipes");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete the recipe",
      );
    } finally {
      setBusy(false);
    }
  }

  if (recipeId && recipeQuery.isLoading) {
    return <div className="surface h-56 animate-pulse" />;
  }
  if (recipeId && !recipeQuery.isLoading && !recipe) {
    return (
      <div className="surface px-5 py-12 text-center text-[13px]">
        This recipe is not available.{" "}
        <Link
          href="/recipes"
          className="font-semibold text-primary underline-offset-2 hover:underline"
        >
          Back to recipes
        </Link>
      </div>
    );
  }
  if (isLoading) return <div className="surface h-56 animate-pulse" />;

  return (
    <div className="space-y-4">
      <Link
        href="/recipes"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Recipes
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="label-xs">Recipe calculator</p>
          <h1 className="mt-1 text-[22px] font-semibold leading-tight sm:text-[26px]">
            {form.name || "New recipe"}
          </h1>
          {recipe ? (
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              Created {fmtDate(recipe.created_date)}
            </p>
          ) : null}
        </div>
        <div className="flex gap-1.5">
          <Button size="sm" onClick={save} disabled={busy}>
            <Save className="h-3.5 w-3.5" /> {busy ? "Saving…" : "Save"}
          </Button>
          {recipeId ? (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={copyRecipe}
                disabled={busy}
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={remove}
                disabled={busy}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </>
          ) : null}
        </div>
      </header>

      <section className="surface space-y-2.5 p-4">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Recipe name</Label>
            <Input
              className="soft-input"
              value={form.name}
              onChange={set("name")}
              placeholder="e.g. Nsima with pumpkin leaves and beans"
            />
          </div>
          <div className="space-y-1">
            <Label>Purpose</Label>
            <Select value={form.purpose} onValueChange={setValue("purpose")}>
              <SelectTrigger className="soft-input">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RECIPE_PURPOSES.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Servings</Label>
            <Input
              type="number"
              min="1"
              className="soft-input"
              value={form.servings}
              onChange={set("servings")}
            />
          </div>
          <div className="space-y-1">
            <Label>Cooking yield (%)</Label>
            <Input
              type="number"
              className="soft-input"
              value={form.cooking_yield_percent}
              onChange={set("cooking_yield_percent")}
              placeholder="Only if measured"
            />
          </div>
          <div className="space-y-1">
            <Label>Prepared weight (g)</Label>
            <Input
              type="number"
              className="soft-input"
              value={form.final_weight_g}
              onChange={set("final_weight_g")}
              placeholder="Weigh the finished dish"
            />
          </div>
          <div className="space-y-1">
            <Label>Vitamins retention factors applied</Label>
            <Input
              className="soft-input"
              value={form.retention_note}
              onChange={set("retention_note")}
              placeholder="e.g. none applied"
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Description</Label>
          <Textarea
            className="min-h-[56px]"
            value={form.description}
            onChange={set("description")}
          />
        </div>
      </section>

      <section className="surface space-y-2.5 p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[14px] font-semibold">Ingredients</h2>
          <span className="text-[11px] text-muted-foreground">
            {form.ingredients.length} lines
          </span>
        </div>
        <FoodPicker foods={foods} onSelect={addFood} excludeIds={[]} />

        {ingredientRows.length ? (
          <ul className="space-y-2">
            {ingredientRows.map((row) => (
              <li
                key={row.key}
                className="rounded-xl border border-border/70 p-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[12.5px] font-medium">
                    {row.food?.name ?? row.food_name ?? "Food removed"}
                  </p>
                  <button
                    type="button"
                    onClick={() => removeRow(row.key)}
                    className="rounded-lg p-1 text-muted-foreground hover:bg-accent"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {row.food ? (
                  <>
                    <PortionInput
                      className="mt-1.5"
                      food={row.food}
                      portions={portionsByFood[row.food.id] ?? []}
                      amount={row.amount}
                      unit={row.unit ?? "g"}
                      onAmount={(v) => updateRow(row.key, { amount: v })}
                      onUnit={(v) => updateRow(row.key, { unit: v })}
                    />
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {row.resolved.grams
                        ? `Energy ${
                            row.food.energy_kcal == null
                              ? "not recorded"
                              : `${round(
                                  (row.food.energy_kcal * row.resolved.grams) /
                                    100,
                                  0,
                                )} kcal`
                          }`
                        : "Grams not resolved"}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-[11px] text-amber-700">
                    This ingredient is no longer in the database and is left out
                    of the totals.
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-[12px] text-muted-foreground">
            Search above to add the first ingredient. Weigh each ingredient
            where you can.
          </p>
        )}
      </section>

      <section className="surface space-y-3 p-4">
        <h2 className="text-[14px] font-semibold">Calculated nutrients</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <SummaryTile
            label="Ingredient weight"
            value={`${round(breakdown.ingredientGrams, 0) ?? 0} g`}
          />
          <SummaryTile
            label="Prepared weight"
            value={
              breakdown.finalWeight
                ? `${round(breakdown.finalWeight, 0)} g`
                : "not recorded"
            }
          />
          <SummaryTile
            label="Servings"
            value={String(breakdown.servings)}
          />
        </div>

        {breakdown.warnings.length > 0 ? (
          <ul className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11.5px] leading-relaxed text-amber-900">
            {breakdown.warnings.map((warning) => (
              <li key={warning} className="flex gap-1.5">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{" "}
                {warning}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-3">
          <div>
            <p className="mb-1 text-[12px] font-semibold">Whole recipe</p>
            <NutrientTable
              values={breakdown.totals}
              missing={breakdown.missing}
              compact
            />
          </div>
          <div>
            <p className="mb-1 text-[12px] font-semibold">Per 100 g prepared</p>
            {breakdown.finalWeight ? (
              <NutrientTable
                values={breakdown.per100}
                missing={breakdown.missing}
                compact
              />
            ) : (
              <p className="rounded-xl border border-dashed border-border p-3 text-[11.5px] text-muted-foreground">
                Add the weighed weight of the finished dish (or a measured
                cooking yield) to see values per 100 g of the cooked food.
              </p>
            )}
          </div>
          <div>
            <p className="mb-1 text-[12px] font-semibold">Per serving</p>
            <NutrientTable
              values={breakdown.perServing}
              missing={breakdown.missing}
              compact
            />
          </div>
        </div>

        <p className="rounded-xl bg-secondary/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
          Raw and cooked foods are not interchangeable: this calculation sums
          the ingredient values you selected and does not convert raw values
          into cooked ones. Add the weighed cooked weight and your retention
          source to keep the comparison honest.
        </p>
      </section>

      <section className="surface space-y-2 p-4">
        <h2 className="text-[14px] font-semibold">Notes</h2>
        <Textarea
          className="min-h-[64px]"
          value={form.notes}
          onChange={set("notes")}
          placeholder="Cooking method, substitutions, household measures used"
        />
        {recipeId ? (
          <div className="flex flex-wrap gap-2 pt-1">
            <Button asChild size="sm" variant="outline">
              <Link href={`/meal-plans/new?recipe=${recipeId}`}>
                <Plus className="h-3.5 w-3.5" /> Use in a meal plan
              </Link>
            </Button>
            <span className="text-[11px] text-muted-foreground">
              Save first, then add it to a day plan.
            </span>
          </div>
        ) : (
          <p className="text-[11.5px] text-muted-foreground">
            Save the recipe to use it in meal plans.
          </p>
        )}
      </section>
    </div>
  );
}

function SummaryTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/50 p-2.5">
      <p className="label-xs">{label}</p>
      <p className="mt-0.5 text-[14px] font-semibold">{value}</p>
    </div>
  );
}
