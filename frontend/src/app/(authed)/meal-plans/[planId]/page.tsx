import type { Metadata } from "next";
import MealPlanRoute from "./MealPlanRoute";

export const metadata: Metadata = {
  title: "Meal plan · NutriCare",
};

type Props = {
  params: Promise<{ planId: string }>;
  searchParams: Promise<{ recipe?: string; patientId?: string }>;
};

export default async function Page({ params, searchParams }: Props) {
  const { planId } = await params;
  const search = await searchParams;
  return (
    <MealPlanRoute
      planId={planId}
      recipe={search.recipe}
      patientId={search.patientId}
    />
  );
}
