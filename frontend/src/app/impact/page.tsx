import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { loadImpact } from "@/lib/impact.server";
import { ImpactView } from "@/oc/features/impact/impact-view";

export const metadata: Metadata = { title: "Our impact · OfficialCare", description: "Live, anonymous figures showing how health workers use OfficialCare." };

async function Live() {
  await connection();
  return <ImpactView data={await loadImpact()} />;
}

/** Public impact page for NGOs, donors and partners. */
export default function ImpactPage() {
  return (
    <Suspense fallback={<ImpactView data={null} />}>
      <Live />
    </Suspense>
  );
}
