import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeAssessment } from "@/lib/adime-serialize";
import { writeAuditLog } from "@/lib/audit.server";
import { jsonError } from "@/lib/api-error";
import { AthleteSessionSchema } from "@/lib/athlete-profile";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { canAccessPatient } from "@/lib/patient-access";
import { assessments } from "@/lib/schema";

const UpdateSchema = z.object({
  patient_id: z.string().min(1).optional(),
  assessment_date: z.string().min(1).optional(),
  weight_kg: z.number().nullable().optional(),
  height_cm: z.number().nullable().optional(),
  length_cm: z.number().nullable().optional(),
  bmi: z.number().nullable().optional(),
  muac_cm: z.number().nullable().optional(),
  head_circumference_cm: z.number().nullable().optional(),
  waist_cm: z.number().nullable().optional(),
  hip_cm: z.number().nullable().optional(),
  triceps_skinfold_mm: z.number().nullable().optional(),
  subscapular_skinfold_mm: z.number().nullable().optional(),
  usual_weight_kg: z.number().nullable().optional(),
  previous_weight_kg: z.number().nullable().optional(),
  percent_weight_change: z.number().nullable().optional(),
  weight_history: z.string().nullable().optional(),
  reason_for_visit: z.string().nullable().optional(),
  medical_history: z.string().nullable().optional(),
  medical_diagnosis: z.string().nullable().optional(),
  symptoms: z.string().nullable().optional(),
  clinical_findings: z.string().nullable().optional(),
  medications: z.string().nullable().optional(),
  labs: z.array(z.record(z.string(), z.unknown())).optional(),
  appetite: z.string().nullable().optional(),
  allergies: z.string().nullable().optional(),
  preferences: z.string().nullable().optional(),
  food_availability: z.string().nullable().optional(),
  dietary_recall: z.string().nullable().optional(),
  usual_intake: z.string().nullable().optional(),
  food_frequency: z.string().nullable().optional(),
  dietary_restrictions: z.string().nullable().optional(),
  feeding_difficulties: z.string().nullable().optional(),
  nfpe_findings: z.string().nullable().optional(),
  social_context: z.string().nullable().optional(),
  supplements: z.string().nullable().optional(),
  athlete_session: AthleteSessionSchema.optional(),
  notes: z.string().nullable().optional(),
  status: z.string().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const [existing] = await db
      .select({ patientId: assessments.patientId })
      .from(assessments)
      .where(eq(assessments.id, id))
      .limit(1);
    if (!existing || !await canAccessPatient(auth.userId, auth.email, existing.patientId)) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const payload = UpdateSchema.parse(await request.json());
    if (
      payload.patient_id !== undefined &&
      !await canAccessPatient(auth.userId, auth.email, payload.patient_id)
    ) {
      return NextResponse.json({ detail: "Patient not found" }, { status: 404 });
    }
    const [row] = await db
      .update(assessments)
      .set({
        ...(payload.patient_id !== undefined
          ? { patientId: payload.patient_id }
          : {}),
        ...(payload.assessment_date !== undefined
          ? { assessmentDate: payload.assessment_date }
          : {}),
        ...(payload.weight_kg !== undefined
          ? { weightKg: payload.weight_kg }
          : {}),
        ...(payload.height_cm !== undefined
          ? { heightCm: payload.height_cm }
          : {}),
        ...(payload.length_cm !== undefined
          ? { lengthCm: payload.length_cm }
          : {}),
        ...(payload.bmi !== undefined ? { bmi: payload.bmi } : {}),
        ...(payload.muac_cm !== undefined ? { muacCm: payload.muac_cm } : {}),
        ...(payload.head_circumference_cm !== undefined
          ? { headCircumferenceCm: payload.head_circumference_cm }
          : {}),
        ...(payload.waist_cm !== undefined
          ? { waistCm: payload.waist_cm }
          : {}),
        ...(payload.hip_cm !== undefined ? { hipCm: payload.hip_cm } : {}),
        ...(payload.triceps_skinfold_mm !== undefined
          ? { tricepsSkinfoldMm: payload.triceps_skinfold_mm }
          : {}),
        ...(payload.subscapular_skinfold_mm !== undefined
          ? { subscapularSkinfoldMm: payload.subscapular_skinfold_mm }
          : {}),
        ...(payload.usual_weight_kg !== undefined
          ? { usualWeightKg: payload.usual_weight_kg }
          : {}),
        ...(payload.previous_weight_kg !== undefined
          ? { previousWeightKg: payload.previous_weight_kg }
          : {}),
        ...(payload.percent_weight_change !== undefined
          ? { percentWeightChange: payload.percent_weight_change }
          : {}),
        ...(payload.weight_history !== undefined
          ? { weightHistory: payload.weight_history }
          : {}),
        ...(payload.reason_for_visit !== undefined
          ? { reasonForVisit: payload.reason_for_visit }
          : {}),
        ...(payload.medical_history !== undefined
          ? { medicalHistory: payload.medical_history }
          : {}),
        ...(payload.medical_diagnosis !== undefined
          ? { medicalDiagnosis: payload.medical_diagnosis }
          : {}),
        ...(payload.symptoms !== undefined
          ? { symptoms: payload.symptoms }
          : {}),
        ...(payload.clinical_findings !== undefined
          ? { clinicalFindings: payload.clinical_findings }
          : {}),
        ...(payload.medications !== undefined
          ? { medications: payload.medications }
          : {}),
        ...(payload.labs !== undefined ? { labs: payload.labs } : {}),
        ...(payload.appetite !== undefined
          ? { appetite: payload.appetite }
          : {}),
        ...(payload.allergies !== undefined
          ? { allergies: payload.allergies }
          : {}),
        ...(payload.preferences !== undefined
          ? { preferences: payload.preferences }
          : {}),
        ...(payload.food_availability !== undefined
          ? { foodAvailability: payload.food_availability }
          : {}),
        ...(payload.dietary_recall !== undefined
          ? { dietaryRecall: payload.dietary_recall }
          : {}),
        ...(payload.usual_intake !== undefined
          ? { usualIntake: payload.usual_intake }
          : {}),
        ...(payload.food_frequency !== undefined
          ? { foodFrequency: payload.food_frequency }
          : {}),
        ...(payload.dietary_restrictions !== undefined
          ? { dietaryRestrictions: payload.dietary_restrictions }
          : {}),
        ...(payload.feeding_difficulties !== undefined
          ? { feedingDifficulties: payload.feeding_difficulties }
          : {}),
        ...(payload.nfpe_findings !== undefined
          ? { nfpeFindings: payload.nfpe_findings }
          : {}),
        ...(payload.social_context !== undefined
          ? { socialContext: payload.social_context }
          : {}),
        ...(payload.supplements !== undefined
          ? { supplements: payload.supplements }
          : {}),
        ...(payload.athlete_session !== undefined
          ? { athleteSession: payload.athlete_session }
          : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(assessments.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    await writeAuditLog({
      actorEmail: auth.email,
      action: "assessment.update",
      targetType: "Assessment",
      targetLabel: row.id,
      details: row.patientId,
    });
    return NextResponse.json(serializeAssessment(row));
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
      .select({ patientId: assessments.patientId })
      .from(assessments)
      .where(eq(assessments.id, id))
      .limit(1);
    if (!existing || !await canAccessPatient(auth.userId, auth.email, existing.patientId)) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const [deleted] = await db
      .delete(assessments)
      .where(eq(assessments.id, id))
      .returning({ id: assessments.id });
    if (!deleted) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    await writeAuditLog({
      actorEmail: auth.email,
      action: "assessment.delete",
      targetType: "Assessment",
      targetLabel: deleted.id,
      details: existing.patientId,
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
