import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { computeProgrammeKpis } from "@/lib/programme-kpis.server";
import type { ProgrammeKpiSnapshot, ReportType } from "@/lib/programme-metrics";
import { scheduledProgrammeReports } from "@/lib/schema";
import {
  emailProgrammeReport,
  nextRunAt,
  resolveReportPeriod,
  type PeriodMode,
  type ScheduleFrequency,
} from "@/lib/scheduled-reports.server";

export async function runScheduledProgrammeReport(args: {
  scheduleId: string;
  /** When true, ignore next_run_at and run immediately. */
  force?: boolean;
  viewableClinicIds?: string[] | null;
  userEmail?: string | null;
  isAdmin?: boolean;
}) {
  const [schedule] = await db
    .select()
    .from(scheduledProgrammeReports)
    .where(eq(scheduledProgrammeReports.id, args.scheduleId))
    .limit(1);
  if (!schedule) {
    throw new Error("Schedule not found");
  }
  if (!schedule.active && !args.force) {
    throw new Error("Schedule is inactive");
  }

  const period = resolveReportPeriod(
    (schedule.periodMode || "previous_month") as PeriodMode,
  );
  const snapshot = await computeProgrammeKpis({
    programmeId: schedule.programmeId,
    clinicId: schedule.clinicId,
    district: schedule.district,
    from: period.from,
    to: period.to,
    viewableClinicIds: args.viewableClinicIds ?? null,
    userEmail: args.userEmail ?? schedule.createdByEmail,
    isAdmin: !!args.isAdmin,
  });

  let emailResult: { sent: number; failed: number; skipped: boolean } | null =
    null;
  if (schedule.format === "email" || schedule.format === "both") {
    emailResult = await emailProgrammeReport({
      recipients: schedule.recipients ?? [],
      scheduleName: schedule.name,
      snapshot,
      reportType: (schedule.reportType || "donor_pack") as ReportType,
      scheduleId: schedule.id,
    });
  }

  const now = new Date();
  const [updated] = await db
    .update(scheduledProgrammeReports)
    .set({
      lastRunAt: now,
      lastStatus:
        emailResult && emailResult.failed > 0 && emailResult.sent === 0
          ? "email_failed"
          : "ok",
      lastError:
        emailResult && emailResult.failed > 0
          ? `Email delivery failed for ${emailResult.failed} recipient(s)`
          : null,
      lastSnapshot: snapshot as unknown as Record<string, unknown>,
      nextRunAt: nextRunAt(
        (schedule.frequency || "monthly") as ScheduleFrequency,
        now,
      ),
      updatedAt: now,
    })
    .where(eq(scheduledProgrammeReports.id, schedule.id))
    .returning();

  return {
    schedule: updated,
    snapshot: snapshot as ProgrammeKpiSnapshot,
    email: emailResult,
    period,
  };
}
