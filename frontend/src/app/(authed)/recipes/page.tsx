import type { Metadata } from "next";
import RecipesPage from "./RecipesPage";

export const metadata: Metadata = {
  title: "Recipes · NutriCare",
};

export default function Page() {
  return <RecipesPage />;
}
