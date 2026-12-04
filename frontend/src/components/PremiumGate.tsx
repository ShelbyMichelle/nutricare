"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Lock, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/hooks/useWorkspace";

/**
 * Wraps a premium surface. While the trial is running or a subscription is
 * active the content renders normally; otherwise basic access continues and
 * the premium feature explains how to restore it. Access is never granted by
 * submitting a reference — only an administrator can activate a subscription.
 */
export default function PremiumGate({
  children,
  title = "Premium clinical workspace",
}: {
  children: ReactNode;
  title?: string;
}) {
  const { isPremium, subscription, loading } = useWorkspace();

  if (loading) {
    return <div className="surface h-40 animate-pulse" />;
  }

  if (isPremium) return <>{children}</>;

  return (
    <div className="surface flex flex-col items-center px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-primary">
        <Lock className="h-5 w-5" />
      </span>
      <h2 className="mt-3 text-lg font-semibold">{title}</h2>
      <p className="mt-1 max-w-md text-[13px] leading-relaxed text-muted-foreground">
        Premium access is required for patient records, ADIME, meal plans,
        recipes and the care portal. Your account, the formula library, the food
        database and the education library stay open.
      </p>
      <p className="mt-2 text-[11.5px] text-muted-foreground">
        Status: {subscription?.status ?? "no subscription"} · premium access
        resumes as soon as an administrator verifies your payment.
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Button asChild className="gap-1.5 rounded-xl">
          <Link href="/payment">
            <Sparkles className="h-4 w-4" /> Submit a payment
          </Link>
        </Button>
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/subscription">See plans</Link>
        </Button>
      </div>
    </div>
  );
}
