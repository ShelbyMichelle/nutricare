import { PageHeader } from "@/oc/components/layout/page-header";
import { GrowthPage } from "@/oc/features/growth/growth-page";
import { PAGES } from "@/oc/lib/navigation";

export const metadata = { title: `${PAGES.growth.label} · OfficialCare` };

export default function Page() {
  return (
    <div className="oc-tool">
      <PageHeader eyebrow="Assess" title={PAGES.growth.label} description={PAGES.growth.description} image="breastfeeding" />
      <GrowthPage />
    </div>
  );
}
