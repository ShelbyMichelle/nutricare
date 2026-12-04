import { and, asc, desc, eq, lt, lte, gte, sql, type SQL } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { appointmentVisibilityFilter } from "@/lib/appointment-access";
import { jsonError } from "@/lib/api-error";
import { sendAppointmentConfirmation } from "@/lib/appointment-email";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { todayISO } from "@/lib/format";
import { canAccessPatient, canViewPatient, isAdminUser } from "@/lib/patient-access";
import { serializeAppointment } from "@/lib/patient-serialize";
import { appointments, patients } from "@/lib/schema";

const CreateSchema = z.object({
  patient_id: z.string().optional(),
  patient_user_email: z.string().optional(),
  patient_name: z.string().optional(),
  clinician_name: z.string().optional(),
  scheduled_for: z.string().min(1),
  title: z.string().min(1),
  mode: z.string().optional(),
  status: z.string().optional(),
  notes: z.string().optional(),
});

function addDaysISO(base: string, days: number) {
  const date = new Date(`${base}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const patientId = request.nextUrl.searchParams.get("patient_id");
    const requestedEmail = request.nextUrl.searchParams.get("patient_user_email");
    const status = request.nextUrl.searchParams.get("status");
    const window = request.nextUrl.searchParams.get("window");
    const sort = request.nextUrl.searchParams.get("sort") ?? "-scheduled_for";
    if (
      !admin && requestedEmail &&
      requestedEmail.toLowerCase() !== auth.email.toLowerCase()
    ) {
      return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
    }

    if (patientId && !(await canViewPatient(auth.userId, auth.email, patientId))) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }

    const filters: SQL[] = [];
    if (patientId) filters.push(eq(appointments.patientId, patientId));
    if (requestedEmail) {
      filters.push(sql`lower(${appointments.patientUserEmail}) = ${requestedEmail.toLowerCase()}`);
    }
    if (status) {
      filters.push(eq(appointments.status, status));
    } else if (window === "overdue" || window === "upcoming") {
      filters.push(eq(appointments.status, "scheduled"));
    }
    // Patient-scoped reads are gated by canViewPatient (clinic_admin oversight).
    if (!admin && !patientId) {
      const visibility = appointmentVisibilityFilter(auth.email, admin);
      if (visibility) filters.push(visibility);
    }

    const today = todayISO();
    if (window === "overdue") {
      filters.push(lt(appointments.scheduledFor, today));
    } else if (window === "upcoming") {
      filters.push(gte(appointments.scheduledFor, today));
      filters.push(lte(appointments.scheduledFor, addDaysISO(today, 14)));
    }

    const order = sort.startsWith("-")
      ? desc(appointments.scheduledFor)
      : asc(appointments.scheduledFor);
    const rows = await db
      .select()
      .from(appointments)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(order);
    return NextResponse.json({ items: rows.map(serializeAppointment) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const payload = CreateSchema.parse(await request.json());
    let linkedPatient: { patientUserEmail: string | null; fullName: string } | undefined;
    if (payload.patient_id) {
      if (!await canAccessPatient(auth.userId, auth.email, payload.patient_id)) {
        return NextResponse.json({ detail: "Patient not found" }, { status: 404 });
      }
      [linkedPatient] = await db
        .select({ patientUserEmail: patients.patientUserEmail, fullName: patients.fullName })
        .from(patients)
        .where(eq(patients.id, payload.patient_id))
        .limit(1);
    } else if (!admin) {
      return NextResponse.json({ detail: "A patient must be selected" }, { status: 400 });
    }

    const patientUserEmail =
      linkedPatient?.patientUserEmail ?? (admin ? payload.patient_user_email : null) ?? null;
    const patientName =
      linkedPatient?.fullName ?? (admin ? payload.patient_name : null) ?? null;
    const clinicianName = linkedPatient
      ? payload.clinician_name
      : admin
        ? payload.clinician_name
        : null;

    let [row] = await db
      .insert(appointments)
      .values({
        id: crypto.randomUUID(),
        patientId: payload.patient_id,
        patientUserEmail,
        patientName,
        clinicianName,
        scheduledFor: payload.scheduled_for,
        title: payload.title,
        mode: payload.mode,
        status: payload.status ?? "scheduled",
        notes: payload.notes,
      })
      .returning();

    const email = patientUserEmail?.trim();
    if (email) {
      const sent = await sendAppointmentConfirmation({
        patientUserEmail: email,
        patientName,
        clinicianName,
        scheduledFor: payload.scheduled_for,
        title: payload.title,
        mode: payload.mode,
      });
      if (sent.sent) {
        const [updated] = await db
          .update(appointments)
          .set({ confirmationSentAt: new Date(), updatedAt: new Date() })
          .where(eq(appointments.id, row.id))
          .returning();
        if (updated) row = updated;
      }
    }

    return NextResponse.json(serializeAppointment(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
