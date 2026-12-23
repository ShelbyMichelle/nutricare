import { PageHeader } from "@/oc/components/layout/page-header";
import { KnowledgeHub } from "@/oc/features/hub/knowledge-hub";
import { PAGES } from "@/oc/lib/navigation";

export const metadata = { title: `${PAGES.hub.label} · OfficialCare` };

export default function Page() {
  return (
    <div className="oc-tool">
      <PageHeader eyebrow="Knowledge" title={PAGES.hub.label} description={PAGES.hub.description} image="legumes" />
      <KnowledgeHub />
    </div>
  );
}
