"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import type { WorkspaceSubscription } from "@/hooks/useWorkspace";

const STATUS_COPY: Record<string, string> = {
  trialing: "Premium trial",
  active: "Premium active",
  expired: "Basic access",
  pending: "Payment pending",
};

export default function TrialBadge({
  subscription,
}: {
  subscription: WorkspaceSubscription;
}) {
  const status = subscription?.status ?? "trialing";
  const days = subscription?.days_left ?? 0;
  const tone =
    status === "active"
      ? "bg-accent text-primary ring-primary/15"
      : status === "trialing"
        ? "bg-primary text-primary-foreground ring-primary/30"
        : "bg-white text-muted-foreground ring-border";

  return (
    <Link
      href="/subscription"
      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ring-1 transition hover:opacity-90 ${tone}`}
    >
      <span className="flex items-center gap-1.5">
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        {STATUS_COPY[status] ?? STATUS_COPY.trialing}
      </span>
      <span className="tabular-nums opacity-80">
        {status === "trialing"
          ? `${days}d left`
          : status === "active"
            ? "Renews"
            : "Upgrade"}
      </span>
    </Link>
  );
}
