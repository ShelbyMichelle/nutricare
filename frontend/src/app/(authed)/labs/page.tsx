import { Suspense } from "react";
import { PageHeader } from "@/oc/components/layout/page-header";
import { LabsPage, type LabsTab } from "@/oc/features/labs/labs-page";
import { PAGES } from "@/oc/lib/navigation";

export const metadata = { title: `${PAGES.labs.label} · OfficialCare` };

type SP = Promise<Record<string, string | string[] | undefined>>;
const TABS: LabsTab[] = ["interp", "drugs", "tests", "refs"];

async function Labs({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const tab = TABS.find((t) => t === one("tab"));
  return <LabsPage initialTab={tab ?? (one("test") ? "interp" : one("drug") ? "drugs" : "interp")} initialTest={one("test")} initialDrug={one("drug")} />;
}

export default function Page({ searchParams }: { searchParams: SP }) {
  return (
    <div className="oc-tool">
      <PageHeader eyebrow="Knowledge" title={PAGES.labs.label} description={PAGES.labs.description} image="blood-tubes" />
      <Suspense fallback={<LabsPage initialTab="interp" />}>
        <Labs searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
