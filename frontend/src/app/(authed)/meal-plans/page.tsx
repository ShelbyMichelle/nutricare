import type { Metadata } from "next";
import MealPlansPage from "./MealPlansPage";

export const metadata: Metadata = {
  title: "Meal plans · NutriCare",
};

export default function Page() {
  return <MealPlansPage />;
}
