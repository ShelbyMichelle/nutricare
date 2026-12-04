"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarClock, HeartPulse, StickyNote } from "lucide-react";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate, fmtNumber, todayISO } from "@/lib/format";
import type { Appointment, CarePlan } from "@/lib/patient-types";

export default function CarePlanSection() {
  const { user } = useWorkspace();
  const plansQuery = useQuery({
    queryKey: ["care-plans", user?.email],
    enabled: !!user,
    queryFn: async () =>
      asArray(
        await api.entities.CarePlan.filter({
          patient_user_email: user!.email,
        }),
      ) as CarePlan[],
  });
  const appointmentsQuery = useQuery({
    queryKey: ["appointments", user?.email],
    enabled: !!user,
    queryFn: async () =>
      asArray(
        await api.entities.Appointment.filter({
          patient_user_email: user!.email,
        }),
      ) as Appointment[],
  });

  const plans = (plansQuery.data ?? []).filter((p) => p.shared !== false);
  const today = todayISO();
  const upcoming = (appointmentsQuery.data ?? [])
    .filter((a) => a.status === "scheduled" && a.scheduled_for >= today)
    .sort(
      (a, b) =>
        new Date(a.scheduled_for).getTime() -
        new Date(b.scheduled_for).getTime(),
    )
    .slice(0, 4);

  return (
    <div className="space-y-4">
      <section>
        <h2 className="flex items-center gap-2 text-[17px] font-semibold">
          <HeartPulse className="h-4 w-4 text-primary" /> My care plan
        </h2>
        {plans.length === 0 ? (
          <div className="surface mt-2 p-6 text-center">
            <p className="text-[13px] font-semibold">No plan shared yet</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              When your dietitian shares your plan, it appears here with your
              targets and meal ideas.
            </p>
          </div>
        ) : (
          <div className="mt-2 space-y-3">
            {plans.map((p) => (
              <article key={p.id} className="surface p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[15px] font-semibold">{p.title}</h3>
                    <p className="text-[11.5px] text-muted-foreground">
                      {p.dietitian_name
                        ? `Shared by ${p.dietitian_name}`
                        : "Shared by your dietitian"}
                      {p.shared_at ? ` · ${fmtDate(p.shared_at)}` : ""}
                    </p>
                  </div>
                  {p.next_review_date ? (
                    <span className="rounded-full bg-accent px-2.5 py-1 text-[10.5px] font-semibold text-primary">
                      Review {fmtDate(p.next_review_date)}
                    </span>
                  ) : null}
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <Target
                    label="Energy"
                    value={
                      p.energy_target_kcal
                        ? `${fmtNumber(p.energy_target_kcal, 0)} kcal`
                        : "—"
                    }
                  />
                  <Target
                    label="Protein"
                    value={
                      p.protein_target_g
                        ? `${fmtNumber(p.protein_target_g)} g`
                        : "—"
                    }
                  />
                  <Target
                    label="Fluid"
                    value={
                      p.fluid_target_ml
                        ? `${fmtNumber(p.fluid_target_ml, 0)} mL`
                        : "—"
                    }
                  />
                </div>
                {p.instructions ? (
                  <div className="mt-3 rounded-xl bg-accent/40 p-3">
                    <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-primary/80">
                      <StickyNote className="h-3 w-3" /> What to do
                    </p>
                    <p className="mt-1 whitespace-pre-line text-[12.5px] leading-relaxed">
                      {p.instructions}
                    </p>
                  </div>
                ) : null}
                {p.meal_plan ? (
                  <div className="mt-2.5">
                    <p className="label-xs">Meal ideas</p>
                    <p className="mt-1 whitespace-pre-line text-[12.5px] leading-relaxed text-foreground">
                      {p.meal_plan}
                    </p>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="surface p-5">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold">
          <CalendarClock className="h-4 w-4 text-primary" /> Appointments
        </h2>
        {upcoming.length === 0 ? (
          <p className="mt-2 text-[12.5px] text-muted-foreground">
            No upcoming appointments. Contact your clinic if you need a review.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-border/70">
            {upcoming.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div>
                  <p className="text-[13px] font-semibold">{a.title}</p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {a.clinician_name || "Your care team"} ·{" "}
                    {a.mode?.replace("_", " ")}
                  </p>
                </div>
                <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold">
                  {fmtDate(a.scheduled_for)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Target({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/70 px-2.5 py-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="text-[12.5px] font-semibold">{value}</p>
    </div>
  );
}
