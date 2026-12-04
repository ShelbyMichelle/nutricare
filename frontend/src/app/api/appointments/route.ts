import { and, asc, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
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

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const patientId = request.nextUrl.searchParams.get("patient_id");
    const requestedEmail = request.nextUrl.searchParams.get("patient_user_email");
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
    // Patient-scoped reads are gated by canViewPatient (clinic_admin oversight).
    if (!admin && !patientId) {
      const clinicianOwnsPatient = inArray(
        appointments.patientId,
        db.select({ id: patients.id }).from(patients).where(
          sql`lower(${patients.dietitianEmail}) = ${auth.email.toLowerCase()}`,
        ),
      );
      const appointmentForPatient = sql`lower(${appointments.patientUserEmail}) = ${auth.email.toLowerCase()}`;
      filters.push(or(clinicianOwnsPatient, appointmentForPatient)!);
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
    const [row] = await db
      .insert(appointments)
      .values({
        id: crypto.randomUUID(),
        patientId: payload.patient_id,
        patientUserEmail: linkedPatient?.patientUserEmail ?? (admin ? payload.patient_user_email : null),
        patientName: linkedPatient?.fullName ?? (admin ? payload.patient_name : null),
        clinicianName: linkedPatient ? payload.clinician_name : (admin ? payload.clinician_name : null),
        scheduledFor: payload.scheduled_for,
        title: payload.title,
        mode: payload.mode,
        status: payload.status ?? "scheduled",
        notes: payload.notes,
      })
      .returning();
    return NextResponse.json(serializeAppointment(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
