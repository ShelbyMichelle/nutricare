"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Plus, Utensils } from "lucide-react";
import PremiumGate from "@/components/PremiumGate";
import { Button } from "@/components/ui/button";
import { useFoodLibrary } from "@/hooks/useFoodLibrary";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate } from "@/lib/format";
import {
  RECIPE_PURPOSES,
  byId,
  foodsById,
  labelOf,
  mealPlanBreakdown,
  round,
  type MealPlanItem,
  type RetentionFactorRecord,
} from "@/lib/nutrients";

type MealPlanListItem = {
  id: string;
  title?: string;
  purpose?: string | null;
  status?: string | null;
  patient_name?: string | null;
  target_energy_kcal?: number | null;
  created_date?: string | null;
  meals?: MealPlanItem[];
};

function asArray<T>(res: T[] | { items?: T[] } | null | undefined): T[] {
  if (Array.isArray(res)) return res;
  return res?.items ?? [];
}

export default function MealPlansPage() {
  const router = useRouter();
  const { isAdmin, role } = useWorkspace();
  const { foods, recipes, retentionFactors } = useFoodLibrary();
  const foodIndex = foodsById(foods);
  const recipeIndex = byId(recipes);
  const retentionFactorIndex = byId(retentionFactors) as Record<
    string,
    RetentionFactorRecord
  >;
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const plans = useQuery({
    queryKey: ["meal-plans"],
    queryFn: async () =>
      asArray(
        await api.entities.MealPlan.list("-created_date"),
      ) as MealPlanListItem[],
  });
  const rows = useMemo(() => {
    const all = plans.data ?? [];
    if (statusFilter === "all") return all;
    return all.filter((plan) => plan.status === statusFilter);
  }, [plans.data, statusFilter]);
  const pendingCount = (plans.data ?? []).filter(
    (plan) => plan.status === "pending_review",
  ).length;
  const canReview = isAdmin || role === "clinic_admin";

  return (
    <PremiumGate title="Premium meal planner">
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="label-xs">Meal planner</p>
          <h1 className="mt-1 text-[24px] font-semibold leading-tight sm:text-[28px]">
            Meal plans
          </h1>
          <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-muted-foreground">
            Build a plan manually or generate a Malawi food-group suggestion
            from a reviewed target, purpose and current local prices. Sharing
            requires clinical approval.
          </p>
        </div>
        <Button size="sm" onClick={() => router.push("/meal-plans/new")}>
          <Plus className="h-3.5 w-3.5" /> New plan
        </Button>
      </header>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["all", "All"],
            ["draft", "Draft"],
            ["pending_review", canReview ? `Pending (${pendingCount})` : "Pending"],
            ["approved", "Approved"],
            ["shared", "Shared"],
            ["rejected", "Rejected"],
          ] as const
        ).map(([value, label]) => (
          <Button
            key={value}
            size="sm"
            variant={statusFilter === value ? "default" : "outline"}
            className="h-7 px-2.5 text-[11px]"
            onClick={() => setStatusFilter(value)}
          >
            {label}
          </Button>
        ))}
      </div>

      {plans.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="surface h-32 animate-pulse" />
          ))}
        </div>
      ) : rows.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {rows.map((plan) => {
            const breakdown = mealPlanBreakdown(
              plan,
              foodIndex,
              recipeIndex,
              retentionFactorIndex,
            );
            const kcal = breakdown.day.values.energy_kcal;
            return (
              <article key={plan.id} className="surface p-3.5">
                <Link href={`/meal-plans/${plan.id}`}>
                  <h2 className="truncate text-[14px] font-semibold leading-snug">
                    {plan.title}
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                    {labelOf(RECIPE_PURPOSES, plan.purpose, "General")} ·{" "}
                    <span className="font-medium capitalize">
                      {(plan.status ?? "draft").replaceAll("_", " ")}
                    </span>
                    {plan.patient_name ? ` · ${plan.patient_name}` : ""}
                  </p>
                  <p className="mt-2 text-[12px]">
                    <span className="font-semibold">
                      {kcal == null
                        ? "Energy not calculable"
                        : `${round(kcal, 0)} kcal`}
                    </span>
                    {plan.target_energy_kcal ? (
                      <span className="text-muted-foreground">
                        {" "}
                        of {round(plan.target_energy_kcal, 0)} kcal target
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {(plan.meals ?? []).length} items
                    {plan.created_date ? ` · ${fmtDate(plan.created_date)}` : ""}
                  </p>
                </Link>
                {!!breakdown.warnings.length && (
                  <p className="mt-1.5 flex items-start gap-1 text-[11px] text-amber-700">
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> Totals
                    incomplete for{" "}
                    {breakdown.day.missing
                      .map((m) => m.key)
                      .slice(0, 3)
                      .join(", ")}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="surface flex flex-col items-center px-5 py-14 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-secondary text-primary">
            <Utensils className="h-5 w-5" />
          </span>
          <h2 className="mt-3 text-[15px] font-semibold">No meal plans yet</h2>
          <p className="mt-1 max-w-sm text-[12.5px] text-muted-foreground">
            Use the generator with the patient&apos;s reviewed energy target and
            purpose, or add foods and saved recipes yourself. Local price
            estimates need dated market prices in the food library.
          </p>
          <Button
            className="mt-3"
            size="sm"
            onClick={() => router.push("/meal-plans/new")}
          >
            <Plus className="h-3.5 w-3.5" /> New plan
          </Button>
        </div>
      )}
    </div>
    </PremiumGate>
  );
}
