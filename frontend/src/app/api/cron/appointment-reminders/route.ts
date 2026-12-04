import { and, eq, isNull, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { sendAppointmentReminder } from "@/lib/appointment-email";
import { db } from "@/lib/db";
import { todayISO } from "@/lib/format";
import { appointments } from "@/lib/schema";

function tomorrowISO() {
  const today = todayISO();
  const date = new Date(`${today}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function authorizeCron(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[cron/appointment-reminders] CRON_SECRET is not configured");
    return false;
  }
  const header = request.headers.get("authorization");
  return header === `Bearer ${secret}`;
}

export async function GET(request: NextRequest) {
  if (!authorizeCron(request)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  const dueDate = tomorrowISO();
  const rows = await db
    .select()
    .from(appointments)
    .where(
      and(
        eq(appointments.status, "scheduled"),
        eq(appointments.scheduledFor, dueDate),
        isNull(appointments.reminderSentAt),
        sql`coalesce(trim(${appointments.patientUserEmail}), '') <> ''`,
      ),
    );

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const row of rows) {
    const email = row.patientUserEmail?.trim();
    if (!email) {
      skipped += 1;
      continue;
    }

    const result = await sendAppointmentReminder({
      patientUserEmail: email,
      patientName: row.patientName,
      clinicianName: row.clinicianName,
      scheduledFor: row.scheduledFor,
      title: row.title,
      mode: row.mode,
    });

    if (!result.sent) {
      failed += 1;
      continue;
    }

    await db
      .update(appointments)
      .set({ reminderSentAt: new Date(), updatedAt: new Date() })
      .where(eq(appointments.id, row.id));
    sent += 1;
  }

  return NextResponse.json({
    due_date: dueDate,
    scanned: rows.length,
    sent,
    skipped,
    failed,
  });
}
