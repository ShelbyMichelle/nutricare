import { todayISO } from "@/lib/format";
import type { ProgrammeKpiSnapshot } from "@/lib/programme-metrics";
import { sendEmail } from "@/lib/email";
import { getAppOrigin } from "@/lib/password-reset";
import { buildProgrammeExcelXml } from "@/lib/programme-export";
import type { ReportType } from "@/lib/programme-metrics";

export type ScheduleFrequency = "weekly" | "monthly";
export type PeriodMode = "previous_week" | "previous_month" | "rolling_30";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function toISODate(date: Date) {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function resolveReportPeriod(mode: PeriodMode, asOf = todayISO()) {
  const end = new Date(`${asOf}T00:00:00.000Z`);
  const start = new Date(end);
  if (mode === "previous_week") {
    // Last complete Mon–Sun before asOf
    const day = end.getUTCDay(); // 0 Sun
    const daysSinceMonday = (day + 6) % 7;
    end.setUTCDate(end.getUTCDate() - daysSinceMonday - 1); // previous Sunday
    start.setTime(end.getTime());
    start.setUTCDate(end.getUTCDate() - 6);
  } else if (mode === "rolling_30") {
    start.setUTCDate(end.getUTCDate() - 29);
  } else {
    // previous calendar month
    const y = end.getUTCFullYear();
    const m = end.getUTCMonth();
    const firstThisMonth = new Date(Date.UTC(y, m, 1));
    const lastPrev = new Date(firstThisMonth.getTime() - 86_400_000);
    const firstPrev = new Date(Date.UTC(lastPrev.getUTCFullYear(), lastPrev.getUTCMonth(), 1));
    return { from: toISODate(firstPrev), to: toISODate(lastPrev) };
  }
  return { from: toISODate(start), to: toISODate(end) };
}

export function nextRunAt(
  frequency: ScheduleFrequency,
  from = new Date(),
): Date {
  const next = new Date(from);
  if (frequency === "weekly") {
    next.setUTCDate(next.getUTCDate() + 7);
  } else {
    next.setUTCMonth(next.getUTCMonth() + 1);
  }
  return next;
}

export function serializeSchedule(row: {
  id: string;
  name: string;
  programmeId: string | null;
  clinicId: string | null;
  district: string | null;
  reportType: string;
  frequency: string;
  periodMode: string;
  format: string;
  recipients: string[];
  active: boolean;
  nextRunAt: Date | null;
  lastRunAt: Date | null;
  lastStatus: string | null;
  lastError: string | null;
  lastSnapshot: Record<string, unknown> | null;
  createdByEmail: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: row.id,
    name: row.name,
    programme_id: row.programmeId,
    clinic_id: row.clinicId,
    district: row.district,
    report_type: row.reportType,
    frequency: row.frequency,
    period_mode: row.periodMode,
    format: row.format,
    recipients: row.recipients ?? [],
    active: row.active,
    next_run_at: row.nextRunAt?.toISOString() ?? null,
    last_run_at: row.lastRunAt?.toISOString() ?? null,
    last_status: row.lastStatus,
    last_error: row.lastError,
    last_snapshot: row.lastSnapshot,
    created_by_email: row.createdByEmail,
    created_date: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

export async function emailProgrammeReport(args: {
  recipients: string[];
  scheduleName: string;
  snapshot: ProgrammeKpiSnapshot;
  reportType: ReportType;
  scheduleId: string;
}) {
  if (!args.recipients.length) {
    return { sent: 0, failed: 0, skipped: true as const };
  }
  const origin = getAppOrigin();
  const kpiLines = args.snapshot.kpis
    .slice(0, 8)
    .map((kpi) => {
      const target =
        kpi.target != null ? ` / target ${kpi.target}` : "";
      const pct =
        kpi.achievement_percent != null
          ? ` (${kpi.achievement_percent}%)`
          : "";
      return `• ${kpi.label}: ${kpi.actual}${target}${pct}`;
    })
    .join("\n");
  const excel = buildProgrammeExcelXml(args.snapshot, args.reportType);
  const filename = `nutricare-report-${args.snapshot.as_of}.xls`;
  const subject = `NutriCare scheduled report: ${args.scheduleName}`;
  const text = [
    `Scheduled programme report: ${args.scheduleName}`,
    `Period: ${args.snapshot.period.from ?? "start"} → ${args.snapshot.period.to ?? args.snapshot.as_of}`,
    `Programme: ${args.snapshot.programme?.name ?? "Caseload overview"}`,
    "",
    "Key indicators:",
    kpiLines || "• No KPI rows",
    "",
    `Open Programme intelligence: ${origin}/intelligence/reports`,
    `Schedule id: ${args.scheduleId}`,
    "",
    "An Excel attachment is included when email delivery is configured.",
  ].join("\n");

  let sent = 0;
  let failed = 0;
  for (const to of args.recipients) {
    const result = await sendEmail({
      to,
      subject,
      text,
      html: `<pre style="font-family:ui-sans-serif,system-ui,sans-serif;white-space:pre-wrap">${text
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")}</pre>`,
      attachments: [
        {
          filename,
          content: Buffer.from(excel, "utf8").toString("base64"),
          contentType: "application/vnd.ms-excel",
        },
      ],
    });
    if (result.sent) sent += 1;
    else failed += 1;
  }
  return { sent, failed, skipped: false as const };
}
