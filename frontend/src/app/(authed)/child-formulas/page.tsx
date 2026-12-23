import { PageHeader } from "@/oc/components/layout/page-header";
import { ChildFormulas } from "@/oc/features/assess/child/child-formulas";
import { PAGES } from "@/oc/lib/navigation";

export const metadata = { title: `${PAGES.formulas.label} · OfficialCare` };

export default function Page() {
  return (
    <div className="oc-tool">
      <PageHeader eyebrow="Assess" title={PAGES.formulas.label} description={PAGES.formulas.description} image="maize" />
      <ChildFormulas />
    </div>
  );
}
