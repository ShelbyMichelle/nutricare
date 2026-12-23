import { PageHeader } from "@/oc/components/layout/page-header";
import { AboutContent } from "@/oc/features/about/about-content";
import { PAGES } from "@/oc/lib/navigation";

export const metadata = { title: "About OfficialCare" };

export default function Page() {
  return (
    <div className="oc-tool">
      <PageHeader eyebrow="Help" title={PAGES.about.label} />
      <AboutContent />
    </div>
  );
}
