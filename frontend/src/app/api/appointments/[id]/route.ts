import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { serializeAppointment } from "@/lib/patient-serialize";
import { appointments } from "@/lib/schema";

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
    const payload = UpdateSchema.parse(await request.json());
    const [row] = await db
      .update(appointments)
      .set({
        ...(payload.patient_id !== undefined
          ? { patientId: payload.patient_id }
          : {}),
        ...(payload.patient_user_email !== undefined
          ? { patientUserEmail: payload.patient_user_email }
          : {}),
        ...(payload.patient_name !== undefined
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

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  await db.delete(appointments).where(eq(appointments.id, id));
  return new NextResponse(null, { status: 204 });
}
