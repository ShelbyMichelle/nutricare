"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Share2,
  Stethoscope,
  Target,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { asArray } from "@/hooks/usePatientRecords";
import type { PatientRecords } from "@/lib/adime-types";
import { api } from "@/lib/entities";
import { fmtDate, fmtNumber, todayISO, TONE_CLASSES } from "@/lib/format";
import type { Appointment, CarePlan } from "@/lib/patient-types";
import { cn } from "@/lib/utils";

const TABS: Record<string, string> = {
  assessment: "",
  diagnosis: "/diagnosis",
  intervention: "/intervention",
  monitoring: "/monitoring",
  dietary: "/dietary",
  timeline: "/timeline",
};

const OUTCOME_LABEL: Record<string, string> = {
  met: "Goal met",
  partially_met: "Partially met",
  not_met: "Not met",
  ongoing: "In progress",
};
const OUTCOME_TONE: Record<string, keyof typeof TONE_CLASSES> = {
  met: "green",
  partially_met: "yellow",
  not_met: "red",
  ongoing: "blue",
};

function monthKey(date?: string | null) {
  return (date ?? "").slice(0, 7);
}

function monthLabel(key: string) {
  if (!key) return "Undated";
  const [year, month] = key.split("-");
  const d = new Date(Date.UTC(Number(year), Number(month) - 1, 1));
  return d.toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

type TimelineEvent = {
  id: string;
  date?: string | null;
  type: string;
  tone: keyof typeof TONE_CLASSES;
  icon: LucideIcon;
  title?: string | null;
  detail?: string;
  tab: keyof typeof TABS;
};

type PatientTimelineProps = {
  patientId: string;
  records: PatientRecords;
};

export default function PatientTimeline({
  patientId,
  records,
}: PatientTimelineProps) {
  const appointmentsQuery = useQuery({
    queryKey: ["timeline-appointments", patientId],
    queryFn: async () =>
      asArray(
        await api.entities.Appointment.filter({ patient_id: patientId }),
      ) as Appointment[],
  });
  const carePlansQuery = useQuery({
    queryKey: ["timeline-care-plans", patientId],
    queryFn: async () =>
      asArray(
        await api.entities.CarePlan.filter({ patient_id: patientId }),
      ) as CarePlan[],
  });
  const dietaryQuery = useQuery({
    queryKey: ["timeline-dietary", patientId],
    queryFn: async () =>
      asArray(
        await api.entities.DietaryAssessment.filter({ patient_id: patientId }),
      ) as Array<{
        id: string;
        recall_date?: string | null;
        method?: string | null;
        notes?: string | null;
      }>,
  });

  const appointments = appointmentsQuery.data ?? [];
  const carePlans = carePlansQuery.data ?? [];
  const dietaryAssessments = dietaryQuery.data ?? [];

  const events = useMemo(() => {
    const list: TimelineEvent[] = [
      ...records.assessments.map((a) => ({
        id: `a-${a.id}`,
        date: a.assessment_date,
        type: a.status === "draft" ? "Assessment draft" : "Assessment",
        tone: "green" as const,
        icon: ClipboardList,
        title: a.weight_kg
          ? `${fmtNumber(a.weight_kg)} kg${a.bmi ? ` · BMI ${fmtNumber(a.bmi)}` : ""}${a.muac_cm ? ` · MUAC ${fmtNumber(a.muac_cm)} cm` : ""}`
          : a.reason_for_visit || "Clinical assessment recorded",
        detail: [a.reason_for_visit, a.clinical_findings, a.dietary_recall]
          .filter(Boolean)
          .join(" · "),
        tab: "assessment" as const,
      })),
      ...dietaryAssessments.map((d) => ({
        id: `diet-${d.id}`,
        date: d.recall_date,
        type: "Dietary intake",
        tone: "blue" as const,
        icon: Utensils,
        title: d.method
          ? d.method.replace(/_/g, " ")
          : "Dietary assessment recorded",
        detail: d.notes ?? undefined,
        tab: "dietary" as const,
      })),
      ...records.diagnoses.map((d) => ({
        id: `d-${d.id}`,
        date: d.diagnosed_on,
        type:
          d.status === "resolved"
            ? "Diagnosis resolved"
            : "Nutrition diagnosis",
        tone: (d.status === "active" ? "red" : "green") as keyof typeof TONE_CLASSES,
        icon: Stethoscope,
        title: d.problem,
        detail: d.statement ?? undefined,
        tab: "diagnosis" as const,
      })),
      ...records.interventions.map((i) => ({
        id: `i-${i.id}`,
        date: i.intervention_date,
        type: "Intervention",
        tone: "blue" as const,
        icon: Target,
        title: i.goals || "Nutrition intervention recorded",
        detail: [
          i.energy_kcal ? `${fmtNumber(i.energy_kcal, 0)} kcal` : null,
          i.protein_g ? `${fmtNumber(i.protein_g)} g protein` : null,
          i.review_date ? `review ${fmtDate(i.review_date)}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        tab: "intervention" as const,
      })),
      ...records.monitoring.map((m) => ({
        id: `m-${m.id}`,
        date: m.observation_date,
        type: "Monitoring",
        tone: "gray" as const,
        icon: Activity,
        title: m.weight_kg
          ? `Weight ${fmtNumber(m.weight_kg)} kg`
          : "Observation recorded",
        detail: [
          m.bmi ? `BMI ${fmtNumber(m.bmi)}` : null,
          m.energy_adequacy_percent != null
            ? `energy ${Math.round(m.energy_adequacy_percent)}%`
            : null,
          m.protein_adequacy_percent != null
            ? `protein ${Math.round(m.protein_adequacy_percent)}%`
            : null,
          m.clinical_note,
        ]
          .filter(Boolean)
          .join(" · "),
        tab: "monitoring" as const,
      })),
      ...(records.evaluations ?? []).map((e) => ({
        id: `e-${e.id}`,
        date: e.evaluation_date,
        type: `Evaluation · ${OUTCOME_LABEL[e.outcome ?? ""] ?? e.outcome}`,
        tone: (OUTCOME_TONE[e.outcome ?? ""] ?? "gray") as keyof typeof TONE_CLASSES,
        icon: CheckCircle2,
        title: e.summary,
        detail: [
          e.next_review_date
            ? `next review ${fmtDate(e.next_review_date)}`
            : null,
          e.next_steps,
        ]
          .filter(Boolean)
          .join(" · "),
        tab: "monitoring" as const,
      })),
      ...appointments.map((ap) => ({
        id: `ap-${ap.id}`,
        date: ap.scheduled_for,
        type: `Appointment · ${ap.status}`,
        tone: "yellow" as const,
        icon: CalendarClock,
        title: ap.title,
        detail: [ap.mode?.replace("_", " "), ap.notes]
          .filter(Boolean)
          .join(" · "),
        tab: "timeline" as const,
      })),
      ...carePlans
        .filter((cp) => cp.shared)
        .map((cp) => ({
          id: `cp-${cp.id}`,
          date: (cp.shared_at ?? cp.created_date ?? "").slice(0, 10),
          type: "Care plan shared",
          tone: "green" as const,
          icon: Share2,
          title: cp.title,
          detail: cp.instructions ?? undefined,
          tab: "timeline" as const,
        })),
    ];
    return list.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  }, [records, appointments, carePlans, dietaryAssessments]);

  const followUps = useMemo(() => {
    const today = todayISO();
    return [
      ...records.interventions
        .filter((i) => i.status === "active" && i.review_date)
        .map((i) => ({
          date: i.review_date!,
          label: "Intervention review",
          detail: i.goals,
        })),
      ...(records.evaluations ?? [])
        .filter((e) => e.next_review_date)
        .map((e) => ({
          date: e.next_review_date!,
          label: "Evaluation follow-up",
          detail: e.next_steps,
        })),
      ...appointments
        .filter((ap) => ap.status === "scheduled")
        .map((ap) => ({
          date: ap.scheduled_for,
          label: ap.title,
          detail: ap.mode?.replace("_", " "),
        })),
    ]
      .filter((f) => f.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [records, appointments]);

  const groups = useMemo(() => {
    const map = new Map<string, TimelineEvent[]>();
    events.forEach((event) => {
      const key = monthKey(event.date);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(event);
    });
    return Array.from(map.entries());
  }, [events]);

  const next = followUps[0];

  return (
    <div className="space-y-4">
      <section className="surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="label-xs">Next follow-up</p>
            {next ? (
              <>
                <p className="mt-1 font-display text-[22px] font-semibold">
                  {fmtDate(next.date)}
                </p>
                <p className="text-[12px] text-muted-foreground">
                  {next.label}
                  {next.detail ? ` · ${next.detail}` : ""}
                </p>
                {followUps.length > 1 ? (
                  <p className="mt-1 text-[11.5px] text-muted-foreground">
                    {followUps.length - 1} more scheduled:{" "}
                    {followUps
                      .slice(1, 3)
                      .map((f) => fmtDate(f.date))
                      .join(", ")}
                  </p>
                ) : null}
              </>
            ) : (
              <p className="mt-1 text-[13px] text-muted-foreground">
                No follow-up date set. Add a review date to the intervention or
                evaluation, or schedule an appointment.
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            <Counter label="Assessments" value={records.assessments.length} />
            <Counter label="Diagnoses" value={records.diagnoses.length} />
            <Counter
              label="Interventions"
              value={records.interventions.length}
            />
            <Counter label="Observations" value={records.monitoring.length} />
          </div>
        </div>
      </section>

      <section className="surface p-5">
        <h2 className="text-[16px] font-semibold">
          Care record timeline ({events.length})
        </h2>
        <p className="text-[11.5px] text-muted-foreground">
          Every visit in order, including diagnoses, plans and follow-up dates.
        </p>

        {groups.length === 0 ? (
          <p className="mt-4 rounded-xl bg-muted/60 px-3.5 py-4 text-[12.5px] text-muted-foreground">
            Nothing recorded yet. Start with the assessment tab.
          </p>
        ) : null}

        <div className="mt-4 space-y-6">
          {groups.map(([key, items]) => (
            <div key={key}>
              <p className="label-xs">{monthLabel(key)}</p>
              <ol className="mt-2 space-y-3 border-l border-border/80 pl-4">
                {items.map((event) => {
                  const Icon = event.icon;
                  return (
                    <li key={event.id} className="relative">
                      <span className="absolute -left-[25px] mt-1 grid h-4 w-4 place-items-center rounded-full bg-white ring-1 ring-border">
                        <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[12px] font-semibold tabular-nums">
                          {fmtDate(event.date)}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1",
                            TONE_CLASSES[event.tone],
                          )}
                        >
                          <Icon className="h-3 w-3" /> {event.type}
                        </span>
                        <Link
                          href={`/patients/${patientId}${TABS[event.tab]}`}
                          className="text-[11px] font-semibold text-primary underline-offset-2 hover:underline"
                        >
                          Open
                        </Link>
                      </div>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-foreground">
                        {event.title}
                      </p>
                      {event.detail ? (
                        <p className="mt-0.5 line-clamp-2 text-[11.5px] text-muted-foreground">
                          {event.detail}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>

        {events.length > 0 ? (
          <div className="mt-5 flex justify-end">
            <Button asChild variant="outline" className="rounded-xl bg-white">
              <Link href={`/patients/${patientId}/report`}>
                Printable summary
              </Link>
            </Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function Counter({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-muted px-3 py-2">
      <p className="font-display text-[18px] font-semibold leading-none">
        {value}
      </p>
      <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
    </div>
  );
}
