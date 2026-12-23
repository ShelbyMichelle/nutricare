"use client";

import Link from "next/link";
import { useWorkspace } from "@/hooks/useWorkspace";
import { HomeContent } from "@/oc/features/home/home-content";

/** Home: the OfficialCare Home page, plus admin shortcuts for administrators and clinic admins. */
export default function DashboardPage() {
  const { role, profile, isAdmin } = useWorkspace();
  const firstName = (profile?.full_name || "").trim().split(/\s+/)[0] ?? "";
  const clinical = role !== "patient";
  const admin = isAdmin || role === "admin";
  const clinicAdmin = role === "clinic_admin";

  return (
    <div className="oc-tool space-y-6">
      <HomeContent firstName={firstName} clinical={clinical} />
      {admin || clinicAdmin ? (
        <section className="rounded-xl border border-line bg-white p-5 shadow-e1">
          <h2 className="font-serif text-lg font-semibold">Management</h2>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {admin ? <Link href="/admin" className="rounded-md bg-brand-100 px-3 py-2 font-medium text-brand-900">Administration</Link> : null}
            <Link href="/clinic" className="rounded-md bg-brand-100 px-3 py-2 font-medium text-brand-900">Clinic team</Link>
            <Link href="/meal-plans" className="rounded-md bg-brand-100 px-3 py-2 font-medium text-brand-900">Meal plans to review</Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
