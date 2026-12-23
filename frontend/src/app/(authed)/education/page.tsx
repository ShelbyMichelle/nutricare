import { Suspense } from "react";
import { PageHeader } from "@/oc/components/layout/page-header";
import { EducationPage } from "@/oc/features/education/education-page";
import { PAGES } from "@/oc/lib/navigation";

export const metadata = { title: `${PAGES.education.label} · OfficialCare` };

type SP = Promise<Record<string, string | string[] | undefined>>;

async function Topics({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  return <EducationPage openTopics={null} initialTopic={typeof sp.topic === "string" ? sp.topic : undefined} />;
}

export default function Page({ searchParams }: { searchParams: SP }) {
  return (
    <div className="oc-tool">
      <PageHeader eyebrow="Knowledge" title={PAGES.education.label} description={PAGES.education.description} image="bananas" />
      <Suspense fallback={<EducationPage openTopics={null} />}>
        <Topics searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
