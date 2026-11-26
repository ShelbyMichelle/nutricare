import type { Metadata } from "next";
import FoodPracticePage from "./FoodPracticePage";

export const metadata: Metadata = {
  title: "Food composition practice · NutriCare",
};

export default function Page() {
  return <FoodPracticePage />;
}
