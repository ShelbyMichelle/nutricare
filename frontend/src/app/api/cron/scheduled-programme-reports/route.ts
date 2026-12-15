import { and, eq, lte } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { scheduledProgrammeReports } from "@/lib/schema";
import { runScheduledProgrammeReport } from "@/lib/run-scheduled-report.server";

function authorizeCron(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[cron/scheduled-programme-reports] CRON_SECRET is not configured");
    return false;
  }
  const header = request.headers.get("authorization");
  return header === `Bearer ${secret}`;
}

export async function GET(request: NextRequest) {
  if (!authorizeCron(request)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const due = await db
    .select({ id: scheduledProgrammeReports.id })
    .from(scheduledProgrammeReports)
    .where(
      and(
        eq(scheduledProgrammeReports.active, true),
        lte(scheduledProgrammeReports.nextRunAt, now),
      ),
    )
    .limit(50);

  let ran = 0;
  let failed = 0;
  const errors: Array<{ id: string; error: string }> = [];

  for (const item of due) {
    try {
      await runScheduledProgrammeReport({
        scheduleId: item.id,
        force: true,
        isAdmin: true,
      });
      ran += 1;
    } catch (error) {
      failed += 1;
      errors.push({
        id: item.id,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return NextResponse.json({
    due: due.length,
    ran,
    failed,
    errors,
    as_of: now.toISOString(),
  });
}
