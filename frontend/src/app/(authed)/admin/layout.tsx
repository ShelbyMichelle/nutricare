"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { useWorkspace } from "@/hooks/useWorkspace";
import { cn } from "@/lib/utils";
import { FREE_FOR_EVERYONE } from "@/lib/free";

// While the app is free, the payment and plan tabs are hidden (their pages stay for later).
const ALL_TABS: Array<{ to: string; label: string; exact?: boolean }> = [
  { to: "/admin", label: "Overview", exact: true },
  { to: "/admin/payments", label: "Payments" },
  { to: "/admin/users", label: "Users & roles" },
  { to: "/admin/clinics", label: "Clinics" },
  { to: "/admin/plans", label: "Plans & pricing" },
  { to: "/admin/food-data", label: "Food data" },
  { to: "/admin/pathways", label: "Pathways" },
  { to: "/admin/recipe-factors", label: "Recipe factors" },
  { to: "/admin/content", label: "Content" },
  { to: "/admin/audit", label: "Audit & requests" },
];
const TABS = FREE_FOR_EVERYONE ? ALL_TABS.filter((t) => t.to !== "/admin/payments" && t.to !== "/admin/plans") : ALL_TABS;

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { isAdmin, isLoading } = useWorkspace();
  const pathname = usePathname();

  if (isLoading) return <div className="surface h-40 animate-pulse" />;

  if (!isAdmin) {
    return (
      <div className="surface flex flex-col items-center px-6 py-14 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-700">
          <ShieldAlert className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-lg font-semibold">Administrator access only</h1>
        <p className="mt-1 max-w-md text-[13px] text-muted-foreground">
          This area manages users, subscriptions and payment verification. Ask a
          platform administrator to grant access if you need it.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header>
        <p className="label-xs">Platform administrator</p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight sm:text-[30px]">
          Administration
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Users and roles, subscriptions, payment verification, plans, content
          and audit history.
        </p>
      </header>

      <nav className="-mx-1 overflow-x-auto">
        <ul className="flex min-w-max gap-1 px-1">
          {TABS.map((tab) => {
            const active = tab.exact
              ? pathname === tab.to
              : pathname === tab.to || pathname.startsWith(`${tab.to}/`);
            return (
              <li key={tab.to}>
                <Link
                  href={tab.to}
                  className={cn(
                    "block rounded-xl px-3.5 py-2 text-[12.5px] font-semibold transition",
                    active
                      ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent/60 hover:text-primary",
                  )}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {children}
    </div>
  );
}
