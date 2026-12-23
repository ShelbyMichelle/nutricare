import { PageHeader } from "@/oc/components/layout/page-header";
import { FoodsPage } from "@/oc/features/foods/foods-page";
import { PAGES } from "@/oc/lib/navigation";

export const metadata = { title: `${PAGES.foods.label} · OfficialCare` };

export default function Page() {
  return (
    <div className="oc-tool">
      <PageHeader eyebrow="Food" title={PAGES.foods.label} description={PAGES.foods.description} image="fruit-market" />
      <FoodsPage />
    </div>
  );
}
