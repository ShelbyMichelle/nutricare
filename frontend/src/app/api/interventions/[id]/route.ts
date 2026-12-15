import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeIntervention } from "@/lib/adime-serialize";
import { writeAuditLog } from "@/lib/audit.server";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { canAccessPatient } from "@/lib/patient-access";
import { interventions, nutritionDiagnoses } from "@/lib/schema";

const UpdateSchema = z.object({
  patient_id: z.string().min(1).optional(),
  diagnosis_id: z.string().nullable().optional(),
  intervention_date: z.string().min(1).optional(),
  goals: z.string().nullable().optional(),
  goals_structured: z
    .array(
      z.object({
        id: z.string(),
        text: z.string(),
        metric: z.string().nullable().optional(),
        target: z.string().nullable().optional(),
        timeframe: z.string().nullable().optional(),
      }),
    )
    .optional(),
  energy_kcal: z.number().nullable().optional(),
  protein_g: z.number().nullable().optional(),
  carb_g: z.number().nullable().optional(),
  fat_g: z.number().nullable().optional(),
  fluid_ml: z.number().nullable().optional(),
  calculation_notes: z.string().nullable().optional(),
  counselling_notes: z.string().nullable().optional(),
  meal_plan: z.string().nullable().optional(),
  exchanges: z.string().nullable().optional(),
  education_topics: z.string().nullable().optional(),
  feeding_plan: z.string().nullable().optional(),
  referral: z.string().nullable().optional(),
  responsible: z.string().nullable().optional(),
  follow_up_plan: z.string().nullable().optional(),
  review_date: z.string().nullable().optional(),
  status: z.string().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const [existing] = await db
      .select({ patientId: interventions.patientId, diagnosisId: interventions.diagnosisId })
      .from(interventions)
      .where(eq(interventions.id, id))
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
    const diagnosisId = payload.diagnosis_id !== undefined
      ? payload.diagnosis_id
      : existing.diagnosisId;
    if (
      diagnosisId &&
      (payload.patient_id !== undefined || payload.diagnosis_id !== undefined)
    ) {
      const [diagnosis] = await db
        .select({ patientId: nutritionDiagnoses.patientId })
        .from(nutritionDiagnoses)
        .where(eq(nutritionDiagnoses.id, diagnosisId))
        .limit(1);
      if (!diagnosis || diagnosis.patientId !== patientId) {
        return NextResponse.json({ detail: "Diagnosis not found" }, { status: 404 });
      }
    }
    const [row] = await db
      .update(interventions)
      .set({
        ...(payload.patient_id !== undefined
          ? { patientId: payload.patient_id }
          : {}),
        ...(payload.diagnosis_id !== undefined
          ? { diagnosisId: payload.diagnosis_id }
          : {}),
        ...(payload.intervention_date !== undefined
          ? { interventionDate: payload.intervention_date }
          : {}),
        ...(payload.goals !== undefined ? { goals: payload.goals } : {}),
        ...(payload.goals_structured !== undefined
          ? { goalsStructured: payload.goals_structured }
          : {}),
        ...(payload.energy_kcal !== undefined
          ? { energyKcal: payload.energy_kcal }
          : {}),
        ...(payload.protein_g !== undefined
          ? { proteinG: payload.protein_g }
          : {}),
        ...(payload.carb_g !== undefined ? { carbG: payload.carb_g } : {}),
        ...(payload.fat_g !== undefined ? { fatG: payload.fat_g } : {}),
        ...(payload.fluid_ml !== undefined
          ? { fluidMl: payload.fluid_ml }
          : {}),
        ...(payload.calculation_notes !== undefined
          ? { calculationNotes: payload.calculation_notes }
          : {}),
        ...(payload.counselling_notes !== undefined
          ? { counsellingNotes: payload.counselling_notes }
          : {}),
        ...(payload.meal_plan !== undefined
          ? { mealPlan: payload.meal_plan }
          : {}),
        ...(payload.exchanges !== undefined
          ? { exchanges: payload.exchanges }
          : {}),
        ...(payload.education_topics !== undefined
          ? { educationTopics: payload.education_topics }
          : {}),
        ...(payload.feeding_plan !== undefined
          ? { feedingPlan: payload.feeding_plan }
          : {}),
        ...(payload.referral !== undefined
          ? { referral: payload.referral }
          : {}),
        ...(payload.responsible !== undefined
          ? { responsible: payload.responsible }
          : {}),
        ...(payload.follow_up_plan !== undefined
          ? { followUpPlan: payload.follow_up_plan }
          : {}),
        ...(payload.review_date !== undefined
          ? { reviewDate: payload.review_date }
          : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(interventions.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    await writeAuditLog({
      actorEmail: auth.email,
      action: "intervention.update",
      targetType: "Intervention",
      targetLabel: row.id,
      details: row.patientId,
    });
    return NextResponse.json(serializeIntervention(row));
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
      .select({ patientId: interventions.patientId })
      .from(interventions)
      .where(eq(interventions.id, id))
      .limit(1);
    if (!existing || !await canAccessPatient(auth.userId, auth.email, existing.patientId)) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const [deleted] = await db
      .delete(interventions)
      .where(eq(interventions.id, id))
      .returning({ id: interventions.id });
    if (!deleted) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    await writeAuditLog({
      actorEmail: auth.email,
      action: "intervention.delete",
      targetType: "Intervention",
      targetLabel: deleted.id,
      details: existing.patientId,
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
