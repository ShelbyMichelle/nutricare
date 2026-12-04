import { and, asc, count, eq, gte, lt, lte, type SQL } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { appointmentVisibilityFilter } from "@/lib/appointment-access";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { todayISO } from "@/lib/format";
import { isAdminUser } from "@/lib/patient-access";
import { appointments } from "@/lib/schema";
import { requirePremiumRoute } from "@/lib/subscription-access";

function addDaysISO(base: string, days: number) {
  const date = new Date(`${base}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function serializeSummaryItem(row: typeof appointments.$inferSelect) {
  return {
    id: row.id,
    patient_id: row.patientId,
    patient_name: row.patientName,
    title: row.title,
    scheduled_for: row.scheduledFor,
    mode: row.mode,
    status: row.status,
  };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const visibility = appointmentVisibilityFilter(auth.email, admin);

    const today = todayISO();
    const horizon = addDaysISO(today, 14);

    const baseScheduled: SQL[] = [eq(appointments.status, "scheduled")];
    if (visibility) baseScheduled.push(visibility);

    const overdueWhere = and(...baseScheduled, lt(appointments.scheduledFor, today));
    const upcomingWhere = and(
      ...baseScheduled,
      gte(appointments.scheduledFor, today),
      lte(appointments.scheduledFor, horizon),
    );

    const [[overdueCountRow], [upcomingCountRow], overdueRows, upcomingRows] =
      await Promise.all([
        db.select({ value: count() }).from(appointments).where(overdueWhere),
        db.select({ value: count() }).from(appointments).where(upcomingWhere),
        db
          .select()
          .from(appointments)
          .where(overdueWhere)
          .orderBy(asc(appointments.scheduledFor))
          .limit(8),
        db
          .select()
          .from(appointments)
          .where(upcomingWhere)
          .orderBy(asc(appointments.scheduledFor))
          .limit(8),
      ]);

    return NextResponse.json({
      overdue_count: Number(overdueCountRow?.value ?? 0),
      upcoming_count: Number(upcomingCountRow?.value ?? 0),
      overdue: overdueRows.map(serializeSummaryItem),
      upcoming: upcomingRows.map(serializeSummaryItem),
      as_of: today,
    });
  } catch (error) {
    return jsonError(error);
  }
}
