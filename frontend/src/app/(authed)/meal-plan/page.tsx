import { PageHeader } from "@/oc/components/layout/page-header";
import { MealPlanPage } from "@/oc/features/foods/meal-plan-page";
import { PAGES } from "@/oc/lib/navigation";

export const metadata = { title: `${PAGES.mealPlan.label} · OfficialCare` };

export default function Page() {
  return (
    <div className="oc-tool">
      <PageHeader eyebrow="Food" title={PAGES.mealPlan.label} description={PAGES.mealPlan.description} image="healthy-foods" />
      <MealPlanPage />
    </div>
  );
}
