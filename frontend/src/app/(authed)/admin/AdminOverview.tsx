"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  CreditCard,
  FileText,
  ShieldCheck,
  Users,
  Utensils,
} from "lucide-react";
import StatCard from "@/components/dashboard/StatCard";
import { asArray } from "@/hooks/usePatientRecords";
import { api } from "@/lib/entities";
import { fmtDate, fmtMoney } from "@/lib/format";

type Payment = {
  id: string;
  status?: string;
  amount?: number | string;
  currency?: string;
  user_email?: string;
  method?: string;
  transaction_reference?: string;
};

type Subscription = { id: string; status?: string };
type Profile = { id: string };
type Patient = { id: string };
type Food = { id: string; verified?: boolean | null };
type Audit = {
  id: string;
  action?: string;
  actor_email?: string;
  target_label?: string;
  created_date?: string;
};
type DataRequest = { id: string; status?: string };

function useAdminCounts() {
  const profiles = useQuery({
    queryKey: ["admin-profiles"],
    queryFn: async () =>
      asArray(await api.entities.UserProfile.list()) as Profile[],
  });
  const payments = useQuery({
    queryKey: ["admin-payments"],
    queryFn: async () =>
      asArray(
        await api.entities.PaymentSubmission.list("-created_date"),
      ) as Payment[],
  });
  const subs = useQuery({
    queryKey: ["admin-subs"],
    queryFn: async () =>
      asArray(await api.entities.Subscription.list()) as Subscription[],
  });
  const patients = useQuery({
    queryKey: ["admin-patients"],
    queryFn: async () =>
      asArray(await api.entities.Patient.list()) as Patient[],
  });
  const foods = useQuery({
    queryKey: ["foods"],
    queryFn: async () =>
      asArray(await api.entities.FoodItem.list()) as Food[],
  });
  const audit = useQuery({
    queryKey: ["admin-audit"],
    queryFn: async () =>
      asArray(
        await api.entities.AuditLog.list("-created_date"),
      ) as Audit[],
  });
  const requests = useQuery({
    queryKey: ["admin-requests"],
    queryFn: async () =>
      asArray(
        await api.entities.DataRequest.list("-created_date"),
      ) as DataRequest[],
  });
  return { profiles, payments, subs, patients, foods, audit, requests };
}

export default function AdminOverview() {
  const { profiles, payments, subs, patients, foods, audit, requests } =
    useAdminCounts();
  const pending = (payments.data ?? []).filter((p) => p.status === "pending");
  const approved = (payments.data ?? []).filter((p) => p.status === "approved");
  const revenue = approved.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const unverifiedFoods = (foods.data ?? []).filter((f) => !f.verified);
  const activeSubs = (subs.data ?? []).filter(
    (s) => s.status === "active",
  ).length;
  const trials = (subs.data ?? []).filter(
    (s) => s.status === "trialing",
  ).length;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Accounts"
          value={profiles.data?.length ?? 0}
          icon={Users}
          hint={`${activeSubs} paid · ${trials} trialling`}
        />
        <StatCard
          label="Pending payments"
          value={pending.length}
          icon={CreditCard}
          tone="white"
          hint={pending.length ? "Awaiting verification" : "Nothing waiting"}
        />
        <StatCard
          label="Patient records"
          value={patients.data?.length ?? 0}
          icon={FileText}
          tone="white"
          hint="Across all clinicians"
        />
        <StatCard
          label="Foods to verify"
          value={unverifiedFoods.length}
          icon={Utensils}
          hint="Nutrient values pending"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold">Payments to verify</h2>
            <Link
              href="/admin/payments"
              className="text-[11.5px] font-semibold text-primary underline-offset-2 hover:underline"
            >
              Open queue
            </Link>
          </div>
          {pending.length === 0 ? (
            <p className="mt-2 text-[12.5px] text-muted-foreground">
              No submissions waiting. Verified revenue recorded:{" "}
              {fmtMoney(revenue, "MWK")}.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-border/70">
              {pending.slice(0, 4).map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold">
                      {p.user_email}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {p.method?.replace(/_/g, " ")} · ref{" "}
                      {p.transaction_reference}
                    </p>
                  </div>
                  <span className="shrink-0 text-[12px] font-semibold">
                    {fmtMoney(p.amount, p.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold">Needs attention</h2>
            <Link
              href="/admin/audit"
              className="text-[11.5px] font-semibold text-primary underline-offset-2 hover:underline"
            >
              Audit log
            </Link>
          </div>
          <ul className="mt-2 space-y-2 text-[12.5px]">
            <li className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                {unverifiedFoods.length} food entries still need verified
                nutrient values from an approved composition table.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                {
                  (requests.data ?? []).filter((r) => r.status === "open")
                    .length
                }{" "}
                open privacy requests (export, correction or deletion).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                Only administrators can verify payments or change subscription
                status. These actions are written to the audit log.
              </span>
            </li>
          </ul>
        </section>
      </div>

      <section className="surface p-5">
        <h2 className="text-[16px] font-semibold">
          Recent administrative activity
        </h2>
        <ul className="mt-2 divide-y divide-border/70">
          {(audit.data ?? []).slice(0, 6).map((a) => (
            <li
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <div>
                <p className="text-[12.5px] font-semibold">
                  {a.action?.replace(/\./g, " · ")}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {a.actor_email} · {a.target_label}
                </p>
              </div>
              <span className="text-[11px] text-muted-foreground">
                {fmtDate(a.created_date)}
              </span>
            </li>
          ))}
          {(audit.data ?? []).length === 0 && (
            <li className="py-2 text-[12.5px] text-muted-foreground">
              No administrative actions recorded yet.
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
