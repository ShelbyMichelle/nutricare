import { PageHeader } from "@/oc/components/layout/page-header";
import { AdultAssessment } from "@/oc/features/assess/adult/adult-assessment";
import { PAGES } from "@/oc/lib/navigation";

export const metadata = { title: `${PAGES.adult.label} · OfficialCare` };

export default function Page() {
  return (
    <div className="oc-tool">
      <PageHeader eyebrow="Assess" title={PAGES.adult.label} description={PAGES.adult.description} image="scale-tape" />
      <AdultAssessment />
    </div>
  );
}
