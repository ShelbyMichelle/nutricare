"use client";

import PremiumGate from "@/components/PremiumGate";
import RecipeBuilder from "@/components/recipes/RecipeBuilder";

export default function RecipeRoute({ recipeId }: { recipeId: string }) {
  return (
    <PremiumGate title="Premium recipe workspace">
      <RecipeBuilder recipeId={recipeId === "new" ? null : recipeId} />
    </PremiumGate>
  );
}
