import { PageHeader } from "@/oc/components/layout/page-header";
import { LearnGuides } from "@/oc/features/learn/learn-guides";
import { PAGES } from "@/oc/lib/navigation";

export const metadata = { title: `${PAGES.learn.label} · OfficialCare` };

export default function Page() {
  return (
    <div className="oc-tool">
      <PageHeader eyebrow="Help" title={PAGES.learn.label} description={PAGES.learn.description} />
      <LearnGuides />
    </div>
  );
}
