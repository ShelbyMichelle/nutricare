import type { Metadata } from "next";
import RecipeRoute from "./RecipeRoute";

export const metadata: Metadata = {
  title: "Recipe calculator · NutriCare",
};

type Props = {
  params: Promise<{ recipeId: string }>;
};

export default async function Page({ params }: Props) {
  const { recipeId } = await params;
  return <RecipeRoute recipeId={recipeId} />;
}
