"use client";

import MealPlanBuilder from "@/components/mealplans/MealPlanBuilder";

export default function MealPlanRoute({
  planId,
  recipe,
  patientId,
}: {
  planId: string;
  recipe?: string;
  patientId?: string;
}) {
  return (
    <MealPlanBuilder
      planId={planId === "new" ? null : planId}
      prefill={{ recipe, patientId }}
    />
  );
}
