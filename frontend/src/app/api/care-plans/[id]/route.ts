import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { canAccessPatient } from "@/lib/patient-access";
import { serializeCarePlan } from "@/lib/patient-serialize";
import { carePlans, patients } from "@/lib/schema";

const UpdateSchema = z.object({
  patient_id: z.string().min(1).optional(),
  patient_user_email: z.string().nullable().optional(),
  title: z.string().min(1).optional(),
  dietitian_name: z.string().nullable().optional(),
  condition: z.string().nullable().optional(),
  energy_target_kcal: z.number().nullable().optional(),
  protein_target_g: z.number().nullable().optional(),
  fluid_target_ml: z.number().nullable().optional(),
  meal_plan: z.string().nullable().optional(),
  instructions: z.string().nullable().optional(),
  next_review_date: z.string().nullable().optional(),
  shared: z.boolean().optional(),
  shared_at: z.string().nullable().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const [existing] = await db
      .select({ patientId: carePlans.patientId })
      .from(carePlans)
      .where(eq(carePlans.id, id))
      .limit(1);
    if (!existing || !await canAccessPatient(auth.userId, auth.email, existing.patientId)) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const payload = UpdateSchema.parse(await request.json());
    const patientId = payload.patient_id ?? existing.patientId;
    if (
      payload.patient_id !== undefined &&
      !await canAccessPatient(auth.userId, auth.email, payload.patient_id)
    ) {
      return NextResponse.json({ detail: "Patient not found" }, { status: 404 });
    }
    const [patient] = await db
      .select({ patientUserEmail: patients.patientUserEmail })
      .from(patients)
      .where(eq(patients.id, patientId))
      .limit(1);
    if (!patient) return NextResponse.json({ detail: "Patient not found" }, { status: 404 });
    const [row] = await db
      .update(carePlans)
      .set({
        ...(payload.patient_id !== undefined
          ? { patientId: payload.patient_id }
          : {}),
        ...(payload.patient_id !== undefined
          ? { patientUserEmail: patient.patientUserEmail }
          : {}),
        ...(payload.title !== undefined ? { title: payload.title } : {}),
        ...(payload.dietitian_name !== undefined
          ? { dietitianName: payload.dietitian_name }
          : {}),
        ...(payload.condition !== undefined
          ? { condition: payload.condition }
          : {}),
        ...(payload.energy_target_kcal !== undefined
          ? { energyTargetKcal: payload.energy_target_kcal }
          : {}),
        ...(payload.protein_target_g !== undefined
          ? { proteinTargetG: payload.protein_target_g }
          : {}),
        ...(payload.fluid_target_ml !== undefined
          ? { fluidTargetMl: payload.fluid_target_ml }
          : {}),
        ...(payload.meal_plan !== undefined
          ? { mealPlan: payload.meal_plan }
          : {}),
        ...(payload.instructions !== undefined
          ? { instructions: payload.instructions }
          : {}),
        ...(payload.next_review_date !== undefined
          ? { nextReviewDate: payload.next_review_date }
          : {}),
        ...(payload.shared !== undefined ? { shared: payload.shared } : {}),
        ...(payload.shared_at !== undefined
          ? {
              sharedAt: payload.shared_at
                ? new Date(payload.shared_at)
                : null,
            }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(carePlans.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return NextResponse.json(serializeCarePlan(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const [existing] = await db
      .select({ patientId: carePlans.patientId })
      .from(carePlans)
      .where(eq(carePlans.id, id))
      .limit(1);
    if (!existing || !await canAccessPatient(auth.userId, auth.email, existing.patientId)) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const [deleted] = await db
      .delete(carePlans)
      .where(eq(carePlans.id, id))
      .returning({ id: carePlans.id });
    if (!deleted) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
