import type { Metadata } from "next";
import MealPlansPage from "./MealPlansPage";

export const metadata: Metadata = {
  title: "Meal plans · OfficialCare",
};

export default function Page() {
  return <MealPlansPage />;
}
