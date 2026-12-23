"use client";

import type { ReactNode } from "react";
import { RequireSignedIn } from "@/components/auth/AuthGate";
import { IdleGuard } from "@/components/idle-guard";
import { PrintPrep } from "@/components/print-prep";
import AppShell from "@/components/shell/AppShell";

/**
 * Next.js equivalent of TanStack `/_authed` layout:
 * require signed-in → wrap children in AppShell.
 */
export default function AuthedLayout({ children }: { children: ReactNode }) {
  return (
    <RequireSignedIn>
      <AppShell>{children}</AppShell>
      <PrintPrep />
      <IdleGuard />
    </RequireSignedIn>
  );
}
