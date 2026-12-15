"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, CalendarClock, FileText, ShieldAlert } from "lucide-react";
import CareActions from "@/components/patients/CareActions";
import ConditionEducationPanel from "@/components/patients/ConditionEducationPanel";
import EditPatientDialog from "@/components/patients/EditPatientDialog";
import PremiumGate from "@/components/PremiumGate";
import { usePatient, usePatientRecords } from "@/hooks/usePatientRecords";
import { athleteProfileSummary } from "@/lib/athlete-profile";
import { getModule } from "@/lib/clinical-modules";
import { displayAgeYears, fmtDate, todayISO, TONE_CLASSES } from "@/lib/format";
import { cn } from "@/lib/utils";

const TABS = [
  { href: (id: string) => `/patients/${id}`, label: "Assessment", exact: true },
  { href: (id: string) => `/patients/${id}/diagnosis`, label: "Diagnosis" },
  {
    href: (id: string) => `/patients/${id}/intervention`,
    label: "Intervention",
  },
  {
    href: (id: string) => `/patients/${id}/dietary`,
    label: "Dietary intake",
  },
  {
    href: (id: string) => `/patients/${id}/monitoring`,
    label: "Monitoring & evaluation",
  },
  { href: (id: string) => `/patients/${id}/timeline`, label: "Timeline" },
];

export default function PatientLayout({
  patientId,
  children,
}: {
  patientId: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const patientQuery = usePatient(patientId);
  const recordsQuery = usePatientRecords(patientId);
  const patient = patientQuery.data;
  const records = recordsQuery.data ?? {
    assessments: [],
    diagnoses: [],
    interventions: [],
    monitoring: [],
    evaluations: [],
  };

  if (patientQuery.isLoading || recordsQuery.isLoading) {
    return <div className="surface h-56 animate-pulse" />;
  }

  if (!patient) {
    return (
      <div className="surface flex flex-col items-center px-6 py-14 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-700">
          <ShieldAlert className="h-5 w-5" />
        </span>
        <h1 className="mt-4 text-lg font-semibold">
          This record is not available
        </h1>
        <p className="mt-1 max-w-md text-[13px] text-muted-foreground">
          It may have been removed, or it belongs to another clinician&apos;s
          workspace. NutriCare only shows records your account created.
        </p>
        <button
          type="button"
          onClick={() => router.push("/patients")}
          className="mt-4 text-[13px] font-semibold text-primary underline-offset-2 hover:underline"
        >
          Back to patients
        </button>
      </div>
    );
  }

  const latest = records.assessments[0];
  const athleteSummary = athleteProfileSummary(patient.athlete_profile);
  const nextFollowUp = [
    ...records.interventions
      .filter((i) => i.status === "active" && i.review_date)
      .map((i) => i.review_date!),
    ...(records.evaluations ?? [])
      .filter((e) => e.next_review_date)
      .map((e) => e.next_review_date!),
  ]
    .filter((d) => d >= todayISO())
    .sort()[0];

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/patients"
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground transition hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> All patients
        </Link>
      </div>

      <header className="surface p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary text-[14px] font-semibold text-primary-foreground">
              {patient.full_name?.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[22px] font-semibold leading-tight">
                  {patient.full_name}
                </h1>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1",
                    TONE_CLASSES.green,
                  )}
                >
                  {patient.status === "on_hold" ? "On hold" : patient.status}
                </span>
              </div>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                {patient.mrn} ·{" "}
                {displayAgeYears(patient) ?? "—"} years · {patient.sex}{" "}
                · {patient.clinic_name}
                {patient.district ? ` · ${patient.district}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(patient.conditions ?? []).map((key) => (
                  <span
                    key={key}
                    className="rounded-full bg-accent px-2 py-0.5 text-[10.5px] font-medium text-primary"
                  >
                    {getModule(key)?.name ?? key}
                  </span>
                ))}
                {athleteSummary ? (
                  <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10.5px] font-medium text-sky-900 ring-1 ring-sky-200">
                    Athlete · {athleteSummary}
                  </span>
                ) : null}
                {latest?.weight_kg ? (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground">
                    Latest weight {latest.weight_kg} kg ·{" "}
                    {fmtDate(latest.assessment_date)}
                  </span>
                ) : null}
                {nextFollowUp ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 ring-1 ring-amber-200">
                    <CalendarClock className="h-3 w-3" /> Next review{" "}
                    {fmtDate(nextFollowUp)}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            <EditPatientDialog patient={patient} />
            <CareActions patient={patient} records={records} />
            <Link
              href={`/patients/${patientId}/report`}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-[12px] font-semibold text-primary transition hover:bg-accent/60"
            >
              <FileText className="h-3.5 w-3.5" /> Printable report
            </Link>
          </div>
        </div>
      </header>

      <ConditionEducationPanel conditions={patient.conditions} />

      <nav className="-mx-1 overflow-x-auto">
        <ul className="flex min-w-max gap-1 px-1">
          {TABS.map((tab) => {
            const href = tab.href(patientId);
            const active = tab.exact
              ? pathname === href
              : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={href}>
                <Link
                  href={href}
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

      <PremiumGate>{children}</PremiumGate>
    </div>
  );
}
