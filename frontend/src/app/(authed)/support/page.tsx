import { SupportView } from "@/oc/features/support/support-view";
import { DEFAULT_CONFIG } from "@/oc/lib/billing/plans";

export const metadata = { title: "Support OfficialCare" };

export default function Page() {
  return (
    <div className="oc-tool">
      <SupportView accounts={DEFAULT_CONFIG.accounts} />
    </div>
  );
}
