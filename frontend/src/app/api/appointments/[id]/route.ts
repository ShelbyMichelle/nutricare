import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { canAccessPatient, isAdminUser } from "@/lib/patient-access";
import { serializeAppointment } from "@/lib/patient-serialize";
import { appointments, patients } from "@/lib/schema";

const UpdateSchema = z.object({
  patient_id: z.string().nullable().optional(),
  patient_user_email: z.string().nullable().optional(),
  patient_name: z.string().nullable().optional(),
  clinician_name: z.string().nullable().optional(),
  scheduled_for: z.string().min(1).optional(),
  title: z.string().min(1).optional(),
  mode: z.string().nullable().optional(),
  status: z.string().optional(),
  notes: z.string().nullable().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const [existing] = await db
      .select({ patientId: appointments.patientId })
      .from(appointments)
      .where(eq(appointments.id, id))
      .limit(1);
    if (
      !existing ||
      (!admin && (!existing.patientId || !await canAccessPatient(auth.userId, auth.email, existing.patientId)))
    ) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const payload = UpdateSchema.parse(await request.json());
    if (payload.patient_id === null && !admin) {
      return NextResponse.json({ detail: "A patient must remain assigned" }, { status: 400 });
    }
    const patientId = payload.patient_id !== undefined
      ? payload.patient_id
      : existing.patientId;
    if (
      patientId &&
      payload.patient_id !== undefined &&
      !await canAccessPatient(auth.userId, auth.email, patientId)
    ) {
      return NextResponse.json({ detail: "Patient not found" }, { status: 404 });
    }
    let linkedPatient: { patientUserEmail: string | null; fullName: string } | undefined;
    if (patientId && payload.patient_id !== undefined) {
      [linkedPatient] = await db
        .select({ patientUserEmail: patients.patientUserEmail, fullName: patients.fullName })
        .from(patients)
        .where(eq(patients.id, patientId))
        .limit(1);
      if (!linkedPatient) return NextResponse.json({ detail: "Patient not found" }, { status: 404 });
    }
    const [row] = await db
      .update(appointments)
      .set({
        ...(payload.patient_id !== undefined
          ? { patientId: payload.patient_id }
          : {}),
        ...(linkedPatient
          ? {
              patientUserEmail: linkedPatient.patientUserEmail,
              patientName: linkedPatient.fullName,
            }
          : admin && payload.patient_user_email !== undefined
            ? { patientUserEmail: payload.patient_user_email }
            : {}),
        ...(!linkedPatient && admin && payload.patient_name !== undefined
          ? { patientName: payload.patient_name }
          : {}),
        ...(payload.clinician_name !== undefined
          ? { clinicianName: payload.clinician_name }
          : {}),
        ...(payload.scheduled_for !== undefined
          ? { scheduledFor: payload.scheduled_for }
          : {}),
        ...(payload.title !== undefined ? { title: payload.title } : {}),
        ...(payload.mode !== undefined ? { mode: payload.mode } : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        updatedAt: new Date(),
      })
      .where(eq(appointments.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return NextResponse.json(serializeAppointment(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const admin = await isAdminUser(auth.userId);
    const [existing] = await db
      .select({ patientId: appointments.patientId })
      .from(appointments)
      .where(eq(appointments.id, id))
      .limit(1);
    if (
      !existing ||
      (!admin && (!existing.patientId || !await canAccessPatient(auth.userId, auth.email, existing.patientId)))
    ) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const [deleted] = await db
      .delete(appointments)
      .where(eq(appointments.id, id))
      .returning({ id: appointments.id });
    if (!deleted) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
