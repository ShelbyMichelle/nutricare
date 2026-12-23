import { PageHeader } from "@/oc/components/layout/page-header";
import { ChildAssessment } from "@/oc/features/assess/child/child-assessment";
import { PAGES } from "@/oc/lib/navigation";

export const metadata = { title: `${PAGES.child.label} · OfficialCare` };

export default function Page() {
  return (
    <div className="oc-tool">
      <PageHeader eyebrow="Assess" title={PAGES.child.label} description={PAGES.child.description} image="breastfeeding" />
      <ChildAssessment />
    </div>
  );
}
