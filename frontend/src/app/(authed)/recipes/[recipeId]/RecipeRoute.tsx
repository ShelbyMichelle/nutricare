"use client";

import RecipeBuilder from "@/components/recipes/RecipeBuilder";

export default function RecipeRoute({ recipeId }: { recipeId: string }) {
  return <RecipeBuilder recipeId={recipeId === "new" ? null : recipeId} />;
}
