"use client";

import PremiumGate from "@/components/PremiumGate";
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
    <PremiumGate title="Premium meal planner">
      <MealPlanBuilder
        planId={planId === "new" ? null : planId}
        prefill={{ recipe, patientId }}
      />
    </PremiumGate>
  );
}
