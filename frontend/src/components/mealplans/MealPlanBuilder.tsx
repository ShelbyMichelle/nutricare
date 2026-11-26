"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Save, Trash2, X } from "lucide-react";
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
import { asArray } from "@/hooks/usePatientRecords";
import { api } from "@/lib/entities";
import {
  MEAL_SLOTS,
  RECIPE_PURPOSES,
  byId,
  foodsById,
  mealPlanBreakdown,
  resolvePortion,
  round,
  type FoodRecord,
  type MealPlanItem,
  type RecipeRecord,
} from "@/lib/nutrients";
import type { Patient } from "@/lib/patient-types";

const rowKey = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

type MealRow = MealPlanItem & {
  key: string;
  amount?: string;
  unit?: string;
  servings?: string;
  grams?: number | null;
  error?: string | null;
};

type MealPlanEntity = {
  id: string;
  title?: string | null;
  patient_id?: string | null;
  purpose?: string | null;
  target_energy_kcal?: number | null;
  target_protein_g?: number | null;
  status?: string | null;
  notes?: string | null;
  meals?: Array<Record<string, unknown>>;
};

type MealPlanBuilderProps = {
  planId?: string | null;
  prefill?: {
    recipe?: string;
    patientId?: string;
  };
};

export default function MealPlanBuilder({
  planId,
  prefill,
}: MealPlanBuilderProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { foods, portionsByFood, recipes, isLoading } = useFoodLibrary();
  const foodIndex = foodsById(foods);
  const recipeIndex = byId(recipes);

  const planQuery = useQuery({
    queryKey: ["meal-plan", planId],
    enabled: !!planId,
    queryFn: () => api.entities.MealPlan.get(planId!) as Promise<MealPlanEntity>,
  });
  const plan = planQuery.data;

  const patients = useQuery({
    queryKey: ["patients", "picker"],
    queryFn: async () =>
      asArray(
        await api.entities.Patient.list("-created_at", { limit: 100 }),
      ) as Patient[],
  });

  const [loaded, setLoaded] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    title: "",
    patient_id: "",
    purpose: "general",
    target_energy_kcal: "",
    target_protein_g: "",
    status: "draft",
    notes: "",
    meals: [] as MealRow[],
  });

  useEffect(() => {
    if (!plan || loaded === plan.id) return;
    setLoaded(plan.id);
    setForm({
      title: plan.title ?? "",
      patient_id: plan.patient_id ?? "",
      purpose: plan.purpose ?? "general",
      target_energy_kcal:
        plan.target_energy_kcal != null ? String(plan.target_energy_kcal) : "",
      target_protein_g:
        plan.target_protein_g != null ? String(plan.target_protein_g) : "",
      status: plan.status ?? "draft",
      notes: plan.notes ?? "",
      meals: (plan.meals ?? []).map((row) => {
        const item = row as MealPlanItem & {
          amount?: number | string | null;
          unit?: string | null;
        };
        const grams =
          item.grams == null || item.grams === ""
            ? null
            : Number(item.grams);
        return {
          key: rowKey(),
          kind: item.kind,
          id: item.id,
          slot: item.slot,
          name: item.name,
          food_name: item.food_name,
          grams: Number.isFinite(grams) ? grams : null,
          amount:
            item.amount != null
              ? String(item.amount)
              : item.kind === "food"
                ? String(item.grams ?? "")
                : "",
          unit: item.unit ?? "g",
          servings:
            item.servings != null ? String(item.servings) : undefined,
        } satisfies MealRow;
      }),
    });
  }, [plan, loaded]);

  useEffect(() => {
    if (planId || loaded === "new") return;
    setLoaded("new");
    if (prefill?.recipe && recipeIndex[prefill.recipe]) {
      const recipe = recipeIndex[prefill.recipe];
      setForm((f) => ({
        ...f,
        meals: [
          {
            key: rowKey(),
            slot: "lunch",
            kind: "recipe",
            id: recipe.id,
            name: recipe.name,
            servings: String(recipe.servings ?? 1),
          },
        ],
      }));
    }
    if (prefill?.patientId) {
      setForm((f) => ({ ...f, patient_id: prefill.patientId! }));
    }
  }, [planId, loaded, prefill, recipeIndex]);

  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));
  const setValue = (key: keyof typeof form) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  function addFood(slot: string, food: FoodRecord) {
    setForm((f) => ({
      ...f,
      meals: [
        ...f.meals,
        {
          key: rowKey(),
          slot,
          kind: "food",
          id: food.id,
          name: food.name,
          amount: "100",
          unit: "g",
        },
      ],
    }));
  }

  function addRecipe(slot: string, recipeId: string) {
    const recipe = recipeIndex[recipeId];
    if (!recipe) return;
    setForm((f) => ({
      ...f,
      meals: [
        ...f.meals,
        {
          key: rowKey(),
          slot,
          kind: "recipe",
          id: recipe.id,
          name: recipe.name,
          servings: "1",
        },
      ],
    }));
  }

  function updateRow(key: string, patch: Partial<MealRow>) {
    setForm((f) => ({
      ...f,
      meals: f.meals.map((row) =>
        row.key === key ? { ...row, ...patch } : row,
      ),
    }));
  }

  function removeRow(key: string) {
    setForm((f) => ({
      ...f,
      meals: f.meals.filter((row) => row.key !== key),
    }));
  }

  const liveRows = form.meals.map((row) => {
    if (row.kind === "recipe") return row;
    const food = foodIndex[row.id];
    const resolved = resolvePortion({
      food,
      portions: portionsByFood[row.id] ?? [],
      amount: row.amount,
      unit: row.unit ?? "g",
    });
    return { ...row, grams: resolved.grams ?? 0, error: resolved.error };
  });

  const breakdown = useMemo(
    () => mealPlanBreakdown({ meals: liveRows }, foodIndex, recipeIndex),
    // liveRows is rebuilt each render; stringify keys for stable memo input
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [form.meals, foodIndex, recipeIndex, portionsByFood],
  );

  const dayEnergy = breakdown.day.values.energy_kcal;
  const dayProtein = breakdown.day.values.protein_g;
  const energyPercent =
    dayEnergy != null && Number(form.target_energy_kcal) > 0
      ? (dayEnergy / Number(form.target_energy_kcal)) * 100
      : null;

  async function save() {
    if (!form.title.trim()) {
      toast.error("Give the plan a title.");
      return;
    }
    if (!form.meals.length) {
      toast.error("Add at least one item to the day.");
      return;
    }
    setBusy(true);
    try {
      const patient = (patients.data ?? []).find(
        (p) => p.id === form.patient_id,
      );
      const payload = {
        title: form.title.trim(),
        patient_id: form.patient_id || undefined,
        patient_name: patient?.full_name,
        purpose: form.purpose,
        target_energy_kcal:
          form.target_energy_kcal === ""
            ? undefined
            : Number(form.target_energy_kcal),
        target_protein_g:
          form.target_protein_g === ""
            ? undefined
            : Number(form.target_protein_g),
        status: form.status,
        notes: form.notes || undefined,
        meals: liveRows.map((row) =>
          row.kind === "recipe"
            ? {
                slot: row.slot,
                kind: "recipe",
                id: row.id,
                name: row.name,
                servings: Number(row.servings) || 1,
              }
            : {
                slot: row.slot,
                kind: "food",
                id: row.id,
                name: row.name,
                amount: Number(row.amount) || 0,
                unit: row.unit,
                grams: row.grams ?? null,
              },
        ),
      };
      if (planId) {
        await api.entities.MealPlan.update(planId, payload);
        queryClient.invalidateQueries({ queryKey: ["meal-plan", planId] });
        toast.success("Meal plan updated");
      } else {
        const created = (await api.entities.MealPlan.create(
          payload,
        )) as MealPlanEntity;
        queryClient.invalidateQueries({ queryKey: ["meal-plans"] });
        toast.success("Meal plan saved");
        router.replace(`/meal-plans/${created.id}`);
        return;
      }
      queryClient.invalidateQueries({ queryKey: ["meal-plans"] });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save the plan",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!planId || !window.confirm("Delete this meal plan?")) return;
    setBusy(true);
    try {
      await api.entities.MealPlan.delete(planId);
      queryClient.invalidateQueries({ queryKey: ["meal-plans"] });
      toast.success("Meal plan deleted");
      router.push("/meal-plans");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete the plan",
      );
    } finally {
      setBusy(false);
    }
  }

  if (planId && planQuery.isLoading) {
    return <div className="surface h-56 animate-pulse" />;
  }
  if (planId && !planQuery.isLoading && !plan) {
    return (
      <div className="surface px-5 py-12 text-center text-[13px]">
        This meal plan is not available.{" "}
        <Link
          href="/meal-plans"
          className="font-semibold text-primary underline-offset-2 hover:underline"
        >
          Back to meal plans
        </Link>
      </div>
    );
  }
  if (isLoading) return <div className="surface h-56 animate-pulse" />;

  return (
    <div className="space-y-4">
      <Link
        href="/meal-plans"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Meal plans
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="label-xs">Meal planner</p>
          <h1 className="mt-1 text-[22px] font-semibold leading-tight sm:text-[26px]">
            {form.title || "New meal plan"}
          </h1>
        </div>
        <div className="flex gap-1.5">
          <Button size="sm" onClick={save} disabled={busy}>
            <Save className="h-3.5 w-3.5" /> {busy ? "Saving…" : "Save"}
          </Button>
          {planId ? (
            <Button size="sm" variant="ghost" onClick={remove} disabled={busy}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          ) : null}
        </div>
      </header>

      <section className="surface grid gap-2.5 p-4 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <Label>Plan title</Label>
          <Input
            className="soft-input"
            value={form.title}
            onChange={set("title")}
            placeholder="e.g. Day plan for weight gain, week 1"
          />
        </div>
        <div className="space-y-1">
          <Label>Patient (optional)</Label>
          <Select
            value={form.patient_id || "none"}
            onValueChange={(v) =>
              setValue("patient_id")(v === "none" ? "" : v)
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue placeholder="No patient linked" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No patient linked</SelectItem>
              {(patients.data ?? []).map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.full_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
          <Label>Energy target (kcal)</Label>
          <Input
            type="number"
            className="soft-input"
            value={form.target_energy_kcal}
            onChange={set("target_energy_kcal")}
            placeholder="From the care plan"
          />
        </div>
        <div className="space-y-1">
          <Label>Protein target (g)</Label>
          <Input
            type="number"
            className="soft-input"
            value={form.target_protein_g}
            onChange={set("target_protein_g")}
          />
        </div>
        <div className="space-y-1">
          <Label>Status</Label>
          <Select value={form.status} onValueChange={setValue("status")}>
            <SelectTrigger className="soft-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="shared">Shared with the patient</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label>Notes</Label>
          <Textarea
            className="min-h-[56px]"
            value={form.notes}
            onChange={set("notes")}
            placeholder="Advice, substitutions, who reviewed the plan"
          />
        </div>
      </section>

      <section className="surface space-y-3 p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[14px] font-semibold">The day</h2>
          <span className="text-[11px] text-muted-foreground">
            Energy{" "}
            {dayEnergy == null
              ? "not calculable"
              : `${round(dayEnergy, 0)} kcal`}
            {energyPercent != null
              ? ` · ${round(energyPercent, 0)}% of target`
              : ""}
          </span>
        </div>

        {MEAL_SLOTS.map((slot) => {
          const slotTotals = breakdown.slots.find(
            (s) => s.value === slot.value,
          )?.totals;
          const items = liveRows.filter((row) => row.slot === slot.value);
          return (
            <div
              key={slot.value}
              className="rounded-xl border border-border/70 p-3"
            >
              <div className="flex items-baseline justify-between">
                <p className="text-[13px] font-semibold">{slot.label}</p>
                <span className="text-[11px] text-muted-foreground">
                  {slotTotals?.values.energy_kcal == null
                    ? "energy not calculable"
                    : `${round(slotTotals.values.energy_kcal, 0)} kcal`}
                </span>
              </div>

              {items.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {items.map((row) => (
                    <li key={row.key} className="rounded-lg bg-muted/40 p-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[12.5px] font-medium">
                          {row.name}
                          <span className="ml-1.5 text-[10.5px] font-normal text-muted-foreground">
                            {row.kind === "recipe" ? "recipe" : "food"}
                          </span>
                        </p>
                        <button
                          type="button"
                          onClick={() => removeRow(row.key)}
                          className="rounded p-1 text-muted-foreground hover:bg-accent"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {row.kind === "recipe" ? (
                        <div className="mt-1 flex items-center gap-2">
                          <Input
                            type="number"
                            min="0"
                            step="0.5"
                            className="h-9 w-20 rounded-lg"
                            value={row.servings ?? "1"}
                            onChange={(e) =>
                              updateRow(row.key, {
                                servings: e.target.value,
                              })
                            }
                          />
                          <span className="text-[11px] text-muted-foreground">
                            servings of the recipe
                          </span>
                        </div>
                      ) : (
                        <PortionInput
                          className="mt-1"
                          food={foodIndex[row.id]}
                          portions={portionsByFood[row.id] ?? []}
                          amount={row.amount ?? ""}
                          unit={row.unit ?? "g"}
                          onAmount={(v) => updateRow(row.key, { amount: v })}
                          onUnit={(v) => updateRow(row.key, { unit: v })}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="mt-2 space-y-1.5">
                <FoodPicker
                  foods={foods}
                  onSelect={(food) => addFood(slot.value, food)}
                  placeholder={`Add a food to ${slot.label.toLowerCase()}`}
                />
                {recipes.length > 0 ? (
                  <Select
                    key={`${slot.value}-${items.length}`}
                    onValueChange={(v) => addRecipe(slot.value, v)}
                  >
                    <SelectTrigger className="h-9 rounded-lg text-[12px]">
                      <SelectValue placeholder="Add a saved recipe" />
                    </SelectTrigger>
                    <SelectContent>
                      {recipes.map((r: RecipeRecord) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
              </div>
            </div>
          );
        })}

        {breakdown.warnings.length > 0 ? (
          <ul className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11.5px] leading-relaxed text-amber-900">
            {breakdown.warnings.map((w) => (
              <li key={w} className="flex gap-1.5">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {w}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="surface space-y-2 p-4">
        <h2 className="text-[14px] font-semibold">Day totals</h2>
        <NutrientTable
          values={breakdown.day.values}
          missing={breakdown.day.missing}
          compact
        />
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl bg-muted/50 p-2.5">
            <p className="label-xs">Energy against target</p>
            <p className="mt-0.5 text-[13px] font-semibold">
              {dayEnergy == null
                ? "Not calculable"
                : `${round(dayEnergy, 0)} kcal`}
              {energyPercent != null ? ` · ${round(energyPercent, 0)}%` : ""}
            </p>
          </div>
          <div className="rounded-xl bg-muted/50 p-2.5">
            <p className="label-xs">Protein against target</p>
            <p className="mt-0.5 text-[13px] font-semibold">
              {dayProtein == null
                ? "Not calculable"
                : `${round(dayProtein, 1)} g`}
              {Number(form.target_protein_g) > 0 && dayProtein != null
                ? ` · ${round((dayProtein / Number(form.target_protein_g)) * 100, 0)}%`
                : ""}
            </p>
          </div>
        </div>
        <p className="rounded-xl bg-secondary/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
          A plan built here supports counselling; it is not a prescription.
          Clinical targets and any nutrition support plan need review by the
          treating team.
        </p>
      </section>
    </div>
  );
}
