"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate } from "@/lib/format";
import {
  buildProgrammeExcelXml,
  downloadTextFile,
} from "@/lib/programme-export";
import {
  REPORT_TYPES,
  type ProgrammeKpiSnapshot,
  type ReportType,
} from "@/lib/programme-metrics";

type ProgrammeOption = { id: string; name: string };
type ClinicOption = { id: string; name: string; district?: string | null };

type ScheduleEntity = {
  id: string;
  name: string;
  programme_id?: string | null;
  clinic_id?: string | null;
  district?: string | null;
  report_type?: string;
  frequency?: string;
  period_mode?: string;
  format?: string;
  recipients?: string[];
  active?: boolean;
  next_run_at?: string | null;
  last_run_at?: string | null;
  last_status?: string | null;
  last_error?: string | null;
  last_snapshot?: ProgrammeKpiSnapshot | null;
};

export default function ScheduledReportsPanel({
  programmes,
  clinics,
  districts,
  defaultFilters,
}: {
  programmes: ProgrammeOption[];
  clinics: ClinicOption[];
  districts: string[];
  defaultFilters: {
    programmeId: string;
    clinicId: string;
    district: string;
    reportType: ReportType;
  };
}) {
  const queryClient = useQueryClient();
  const { user } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: "",
    programme_id: defaultFilters.programmeId,
    clinic_id: defaultFilters.clinicId,
    district: defaultFilters.district,
    report_type: defaultFilters.reportType,
    frequency: "monthly",
    period_mode: "previous_month",
    format: "both",
    recipients: user?.email ?? "",
  });

  useEffect(() => {
    setForm((current) => ({
      ...current,
      programme_id: defaultFilters.programmeId,
      clinic_id: defaultFilters.clinicId,
      district: defaultFilters.district,
      report_type: defaultFilters.reportType,
      recipients: current.recipients || user?.email || "",
    }));
  }, [
    defaultFilters.programmeId,
    defaultFilters.clinicId,
    defaultFilters.district,
    defaultFilters.reportType,
    user?.email,
  ]);

  const schedules = useQuery({
    queryKey: ["scheduled-programme-reports"],
    queryFn: async () =>
      asArray(
        await api.entities.ScheduledProgrammeReport.list("name"),
      ) as ScheduleEntity[],
  });

  async function createSchedule() {
    if (!form.name.trim()) {
      toast.error("Give the schedule a name.");
      return;
    }
    const recipients = form.recipients
      .split(/[,;\s]+/)
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean);
    if (!recipients.length) {
      toast.error("Add at least one recipient email.");
      return;
    }
    setBusy(true);
    try {
      await api.entities.ScheduledProgrammeReport.create({
        name: form.name.trim(),
        programme_id: form.programme_id || null,
        clinic_id: form.clinic_id || null,
        district: form.district || null,
        report_type: form.report_type,
        frequency: form.frequency,
        period_mode: form.period_mode,
        format: form.format,
        recipients,
        active: true,
      });
      await queryClient.invalidateQueries({
        queryKey: ["scheduled-programme-reports"],
      });
      setForm((current) => ({ ...current, name: "" }));
      toast.success("Scheduled report created");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not create schedule",
      );
    } finally {
      setBusy(false);
    }
  }

  async function runNow(schedule: ScheduleEntity) {
    setBusy(true);
    try {
      const { offlineAwareRequest } = await import("@/lib/offline/sync");
      const result = await offlineAwareRequest<{
        snapshot: ProgrammeKpiSnapshot;
        email?: { sent: number; failed: number; skipped: boolean } | null;
      }>(`/api/scheduled-programme-reports/${schedule.id}/run`, {
        method: "POST",
      });
      await queryClient.invalidateQueries({
        queryKey: ["scheduled-programme-reports"],
      });
      if (result.snapshot) {
        const xml = buildProgrammeExcelXml(
          result.snapshot,
          (schedule.report_type as ReportType) || "donor_pack",
        );
        downloadTextFile(
          `nutricare-scheduled-${result.snapshot.as_of}.xls`,
          xml,
          "application/vnd.ms-excel",
        );
      }
      const emailNote = result.email
        ? result.email.skipped
          ? " Snapshot saved (no email recipients)."
          : ` Emails sent: ${result.email.sent}, failed: ${result.email.failed}.`
        : "";
      toast.success(`Report run complete.${emailNote}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not run schedule",
      );
    } finally {
      setBusy(false);
    }
  }

  async function removeSchedule(id: string) {
    if (!window.confirm("Delete this scheduled report?")) return;
    setBusy(true);
    try {
      await api.entities.ScheduledProgrammeReport.delete(id);
      await queryClient.invalidateQueries({
        queryKey: ["scheduled-programme-reports"],
      });
      toast.success("Schedule deleted");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete schedule",
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(schedule: ScheduleEntity) {
    setBusy(true);
    try {
      await api.entities.ScheduledProgrammeReport.update(schedule.id, {
        active: !schedule.active,
      });
      await queryClient.invalidateQueries({
        queryKey: ["scheduled-programme-reports"],
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update schedule",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="surface space-y-3 p-4 print:hidden">
      <div>
        <h2 className="flex items-center gap-1.5 text-[14px] font-semibold">
          <CalendarClock className="h-4 w-4" /> Scheduled reports
        </h2>
        <p className="mt-0.5 text-[11.5px] text-muted-foreground">
          CommCare-style schedules. Cron endpoint:{" "}
          <code className="text-[10.5px]">
            GET /api/cron/scheduled-programme-reports
          </code>{" "}
          with <code className="text-[10.5px]">Authorization: Bearer CRON_SECRET</code>.
          “Run now” also stores a snapshot and can email Excel when Resend is
          configured.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1 sm:col-span-2 lg:col-span-3">
          <Label>Schedule name</Label>
          <Input
            className="soft-input"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="e.g. Monthly Lilongwe donor pack"
          />
        </div>
        <div className="space-y-1">
          <Label>Programme</Label>
          <Select
            value={form.programme_id || "none"}
            onValueChange={(value) =>
              setForm((f) => ({
                ...f,
                programme_id: value === "none" ? "" : value,
              }))
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">All caseload</SelectItem>
              {programmes.map((programme) => (
                <SelectItem key={programme.id} value={programme.id}>
                  {programme.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Facility</Label>
          <Select
            value={form.clinic_id || "none"}
            onValueChange={(value) =>
              setForm((f) => ({
                ...f,
                clinic_id: value === "none" ? "" : value,
              }))
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">All facilities</SelectItem>
              {clinics.map((clinic) => (
                <SelectItem key={clinic.id} value={clinic.id}>
                  {clinic.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>District</Label>
          <Select
            value={form.district || "none"}
            onValueChange={(value) =>
              setForm((f) => ({
                ...f,
                district: value === "none" ? "" : value,
              }))
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">All districts</SelectItem>
              {districts.map((district) => (
                <SelectItem key={district} value={district}>
                  {district}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Report type</Label>
          <Select
            value={form.report_type}
            onValueChange={(value) =>
              setForm((f) => ({ ...f, report_type: value as ReportType }))
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {REPORT_TYPES.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  {type.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Frequency</Label>
          <Select
            value={form.frequency}
            onValueChange={(value) =>
              setForm((f) => ({ ...f, frequency: value }))
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="weekly">Weekly</SelectItem>
              <SelectItem value="monthly">Monthly</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Period covered</Label>
          <Select
            value={form.period_mode}
            onValueChange={(value) =>
              setForm((f) => ({ ...f, period_mode: value }))
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="previous_week">Previous week</SelectItem>
              <SelectItem value="previous_month">Previous month</SelectItem>
              <SelectItem value="rolling_30">Last 30 days</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Delivery</Label>
          <Select
            value={form.format}
            onValueChange={(value) => setForm((f) => ({ ...f, format: value }))}
          >
            <SelectTrigger className="soft-input">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="excel">Store snapshot only</SelectItem>
              <SelectItem value="email">Email Excel</SelectItem>
              <SelectItem value="both">Store + email Excel</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1 sm:col-span-2 lg:col-span-3">
          <Label>Recipient emails (comma-separated)</Label>
          <Input
            className="soft-input"
            value={form.recipients}
            onChange={(e) =>
              setForm((f) => ({ ...f, recipients: e.target.value }))
            }
            placeholder="you@ngo.org, donor@partner.org"
          />
        </div>
      </div>
      <Button disabled={busy} onClick={() => void createSchedule()}>
        Save schedule
      </Button>

      {schedules.isLoading ? (
        <div className="h-16 animate-pulse rounded-xl bg-muted/50" />
      ) : schedules.data?.length ? (
        <ul className="space-y-2">
          {schedules.data.map((schedule) => (
            <li
              key={schedule.id}
              className="rounded-xl border border-border/70 p-3 text-[12px]"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{schedule.name}</p>
                  <p className="text-muted-foreground">
                    {(schedule.frequency || "monthly").replaceAll("_", " ")} ·{" "}
                    {(schedule.period_mode || "previous_month").replaceAll(
                      "_",
                      " ",
                    )}{" "}
                    · {schedule.active ? "active" : "paused"}
                    {schedule.next_run_at
                      ? ` · next ${fmtDate(schedule.next_run_at)}`
                      : ""}
                    {schedule.last_run_at
                      ? ` · last ${fmtDate(schedule.last_run_at)} (${schedule.last_status ?? "n/a"})`
                      : ""}
                  </p>
                  {schedule.last_error ? (
                    <p className="mt-1 text-rose-700">{schedule.last_error}</p>
                  ) : null}
                  {schedule.recipients?.length ? (
                    <p className="mt-1 text-muted-foreground">
                      To: {schedule.recipients.join(", ")}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void runNow(schedule)}
                  >
                    <Play className="h-3.5 w-3.5" /> Run now
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void toggleActive(schedule)}
                  >
                    {schedule.active ? "Pause" : "Resume"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void removeSchedule(schedule.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[12px] text-muted-foreground">
          No schedules yet. Create one to automate donor packs.
        </p>
      )}
    </section>
  );
}
