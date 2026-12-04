"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import {
  CalendarClock,
  Check,
  Mail,
  X,
} from "lucide-react";
import { toast } from "sonner";
import PremiumGate from "@/components/PremiumGate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { asArray } from "@/hooks/usePatientRecords";
import { api } from "@/lib/entities";
import { fmtDate, todayISO } from "@/lib/format";
import type { Appointment } from "@/lib/patient-types";
import { cn } from "@/lib/utils";

type Tab = "overdue" | "upcoming" | "scheduled";

function modeLabel(mode?: string | null) {
  if (!mode) return "In clinic";
  return mode.replaceAll("_", " ");
}

export default function AppointmentsPage() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as Tab | null) ?? "upcoming";
  const [tab, setTab] = useState<Tab>(
    initialTab === "overdue" || initialTab === "upcoming" || initialTab === "scheduled"
      ? initialTab
      : "upcoming",
  );
  const queryClient = useQueryClient();
  const today = todayISO();

  const listQuery = useQuery({
    queryKey: ["appointments-ops", tab],
    queryFn: async () => {
      if (tab === "overdue") {
        return asArray(
          await api.entities.Appointment.filter(
            { window: "overdue", status: "scheduled" },
            { sort: "scheduled_for" },
          ),
        ) as Appointment[];
      }
      if (tab === "upcoming") {
        return asArray(
          await api.entities.Appointment.filter(
            { window: "upcoming", status: "scheduled" },
            { sort: "scheduled_for" },
          ),
        ) as Appointment[];
      }
      return asArray(
        await api.entities.Appointment.filter(
          { status: "scheduled" },
          { sort: "scheduled_for" },
        ),
      ) as Appointment[];
    },
  });

  const items = useMemo(() => {
    const rows = listQuery.data ?? [];
    if (tab !== "scheduled") return rows;
    return [...rows].sort((a, b) =>
      a.scheduled_for.localeCompare(b.scheduled_for),
    );
  }, [listQuery.data, tab]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["appointments-ops"] });
    await queryClient.invalidateQueries({ queryKey: ["appointments-summary"] });
    await queryClient.invalidateQueries({ queryKey: ["appointments"] });
    await queryClient.invalidateQueries({ queryKey: ["timeline-appointments"] });
  };

  const statusMutation = useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: "completed" | "cancelled";
    }) => api.entities.Appointment.update(id, { status }),
    onSuccess: async (_data, vars) => {
      toast.success(
        vars.status === "completed"
          ? "Appointment marked complete"
          : "Appointment cancelled",
      );
      await invalidate();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Update failed");
    },
  });

  const remindMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/appointments/${id}/remind`, {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) {
        let detail = "Could not send reminder";
        try {
          const data = (await response.json()) as { detail?: string };
          if (data.detail) detail = data.detail;
        } catch {
          // ignore
        }
        throw new Error(detail);
      }
      return response.json();
    },
    onSuccess: async () => {
      toast.success("Reminder email sent");
      await invalidate();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Reminder failed");
    },
  });

  const tabs: { id: Tab; label: string }[] = [
    { id: "overdue", label: "Overdue" },
    { id: "upcoming", label: "Upcoming" },
    { id: "scheduled", label: "All scheduled" },
  ];

  return (
    <PremiumGate title="Premium appointments">
      <div className="space-y-5">
        <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="label-xs">Caseload</p>
            <h1 className="mt-1 text-[26px] font-semibold leading-tight text-foreground">
              Appointments
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Overdue and upcoming reviews, with email reminders to linked portal
              accounts.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl bg-accent px-3 py-2 text-[12px] font-medium text-primary">
            <CalendarClock className="h-4 w-4" />
            Today {fmtDate(today)}
          </div>
        </header>

        <div className="flex flex-wrap gap-2">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "rounded-xl px-3.5 py-2 text-[12.5px] font-semibold transition",
                tab === item.id
                  ? "bg-primary text-primary-foreground"
                  : "border border-border/70 bg-white text-foreground hover:bg-accent/50",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <section className="surface overflow-hidden">
          {listQuery.isLoading ? (
            <p className="p-6 text-[13px] text-muted-foreground">Loading…</p>
          ) : items.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-[13px] font-semibold">No appointments here</p>
              <p className="mt-1 text-[12px] text-muted-foreground">
                Schedule a review from a patient record to see it in this list.
              </p>
              <Link
                href="/patients"
                className="mt-3 inline-flex text-[12.5px] font-semibold text-primary underline-offset-2 hover:underline"
              >
                Open patients
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border/70">
              {items.map((appt) => {
                const overdue = appt.scheduled_for < today;
                const busy =
                  statusMutation.isPending || remindMutation.isPending;
                return (
                  <li
                    key={appt.id}
                    className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {appt.patient_id ? (
                          <Link
                            href={`/patients/${appt.patient_id}`}
                            className="truncate text-[14px] font-semibold text-foreground hover:text-primary"
                          >
                            {appt.patient_name || "Patient"}
                          </Link>
                        ) : (
                          <p className="truncate text-[14px] font-semibold">
                            {appt.patient_name || "Patient"}
                          </p>
                        )}
                        {overdue ? (
                          <Badge className="border-rose-200 bg-rose-50 text-rose-800">
                            Overdue
                          </Badge>
                        ) : null}
                        {appt.confirmation_sent_at ? (
                          <Badge variant="secondary">Confirmed</Badge>
                        ) : null}
                        {appt.reminder_sent_at ? (
                          <Badge variant="secondary">Reminded</Badge>
                        ) : null}
                      </div>
                      <p className="text-[12.5px] text-muted-foreground">
                        {appt.title} · {modeLabel(appt.mode)} ·{" "}
                        {fmtDate(appt.scheduled_for)}
                        {appt.clinician_name
                          ? ` · ${appt.clinician_name}`
                          : ""}
                      </p>
                      {!appt.patient_user_email ? (
                        <p className="text-[11.5px] text-amber-800">
                          No portal email — reminders skipped
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {appt.patient_user_email && !appt.reminder_sent_at ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="rounded-xl"
                          disabled={busy}
                          onClick={() => remindMutation.mutate(appt.id)}
                        >
                          <Mail className="mr-1.5 h-3.5 w-3.5" />
                          Send reminder
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="rounded-xl"
                        disabled={busy}
                        onClick={() =>
                          statusMutation.mutate({
                            id: appt.id,
                            status: "completed",
                          })
                        }
                      >
                        <Check className="mr-1.5 h-3.5 w-3.5" />
                        Complete
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="rounded-xl text-rose-700 hover:text-rose-800"
                        disabled={busy}
                        onClick={() =>
                          statusMutation.mutate({
                            id: appt.id,
                            status: "cancelled",
                          })
                        }
                      >
                        <X className="mr-1.5 h-3.5 w-3.5" />
                        Cancel
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </PremiumGate>
  );
}
