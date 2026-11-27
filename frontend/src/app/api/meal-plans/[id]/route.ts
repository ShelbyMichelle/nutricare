import { and, eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { canAccessPatient, isAdminUser } from "@/lib/patient-access";
import { mealPlans, patients } from "@/lib/schema";

function serialize(row: typeof mealPlans.$inferSelect) {
  return {
    id: row.id,
    title: row.title,
    patient_id: row.patientId,
    patient_name: row.patientName,
    purpose: row.purpose,
    target_energy_kcal: row.targetEnergyKcal,
    target_protein_g: row.targetProteinG,
    status: row.status,
    notes: row.notes,
    meals: row.meals,
    created_at: row.createdAt,
    created_date: row.createdAt.toISOString(),
    updated_at: row.updatedAt,
  };
}

const UpdateSchema = z.object({
  title: z.string().min(1).optional(),
  patient_id: z.string().nullable().optional(),
  patient_name: z.string().nullable().optional(),
  purpose: z.string().nullable().optional(),
  target_energy_kcal: z.number().nullable().optional(),
  target_protein_g: z.number().nullable().optional(),
  status: z.string().optional(),
  notes: z.string().nullable().optional(),
  meals: z.array(z.record(z.string(), z.unknown())).optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const { id } = await params;
    const [row] = await db
      .select()
      .from(mealPlans)
      .where(admin
        ? eq(mealPlans.id, id)
        : and(eq(mealPlans.id, id), sql`lower(${mealPlans.createdByEmail}) = ${auth.email.toLowerCase()}`))
      .limit(1);
    if (!row) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    return NextResponse.json(serialize(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const [existing] = await db.select({ patientId: mealPlans.patientId })
      .from(mealPlans)
      .where(admin
        ? eq(mealPlans.id, id)
        : and(eq(mealPlans.id, id), sql`lower(${mealPlans.createdByEmail}) = ${auth.email.toLowerCase()}`))
      .limit(1);
    if (!existing) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    const payload = UpdateSchema.parse(await request.json());
    let patientName = payload.patient_name;
    if (payload.patient_id) {
      if (!await canAccessPatient(auth.userId, auth.email, payload.patient_id)) {
        return NextResponse.json({ detail: "Patient not found" }, { status: 404 });
      }
      const [patient] = await db.select({ fullName: patients.fullName })
        .from(patients).where(eq(patients.id, payload.patient_id)).limit(1);
      if (!patient) return NextResponse.json({ detail: "Patient not found" }, { status: 404 });
      patientName = patient.fullName;
    } else if (payload.patient_id === null) {
      patientName = null;
    }
    const [row] = await db
      .update(mealPlans)
      .set({
        ...(payload.title !== undefined ? { title: payload.title } : {}),
        ...(payload.patient_id !== undefined
          ? { patientId: payload.patient_id }
          : {}),
        ...(payload.patient_id !== undefined
          ? { patientName }
          : admin && payload.patient_name !== undefined
            ? { patientName: payload.patient_name }
            : {}),
        ...(payload.purpose !== undefined ? { purpose: payload.purpose } : {}),
        ...(payload.target_energy_kcal !== undefined
          ? { targetEnergyKcal: payload.target_energy_kcal }
          : {}),
        ...(payload.target_protein_g !== undefined
          ? { targetProteinG: payload.target_protein_g }
          : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        ...(payload.meals !== undefined ? { meals: payload.meals } : {}),
        updatedAt: new Date(),
      })
      .where(eq(mealPlans.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return NextResponse.json(serialize(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const { id } = await params;
    const [deleted] = await db
      .delete(mealPlans)
      .where(admin
        ? eq(mealPlans.id, id)
        : and(eq(mealPlans.id, id), sql`lower(${mealPlans.createdByEmail}) = ${auth.email.toLowerCase()}`))
      .returning({ id: mealPlans.id });
    if (!deleted) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
