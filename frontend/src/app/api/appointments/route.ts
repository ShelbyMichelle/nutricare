import { asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { serializeAppointment } from "@/lib/patient-serialize";
import { appointments } from "@/lib/schema";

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
  const patientId = request.nextUrl.searchParams.get("patient_id");
  const patientUserEmail = request.nextUrl.searchParams.get(
    "patient_user_email",
  );
  const sort = request.nextUrl.searchParams.get("sort") ?? "-scheduled_for";
  const order = sort.startsWith("-")
    ? desc(appointments.scheduledFor)
    : asc(appointments.scheduledFor);

  const rows = patientId
    ? await db
        .select()
        .from(appointments)
        .where(eq(appointments.patientId, patientId))
        .orderBy(order)
    : patientUserEmail
      ? await db
          .select()
          .from(appointments)
          .where(eq(appointments.patientUserEmail, patientUserEmail))
          .orderBy(order)
      : await db.select().from(appointments).orderBy(order);

  return NextResponse.json({ items: rows.map(serializeAppointment) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(appointments)
      .values({
        id: crypto.randomUUID(),
        patientId: payload.patient_id,
        patientUserEmail: payload.patient_user_email,
        patientName: payload.patient_name,
        clinicianName: payload.clinician_name,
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
