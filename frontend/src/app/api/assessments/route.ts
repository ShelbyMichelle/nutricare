import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeAssessment } from "@/lib/adime-serialize";
import { writeAuditLog } from "@/lib/audit.server";
import { jsonError } from "@/lib/api-error";
import { AthleteSessionSchema } from "@/lib/athlete-profile";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { canAccessPatient, canViewPatient, isAdminUser } from "@/lib/patient-access";
import { assessments, patients } from "@/lib/schema";
import {
  clientOpIdFromRequest,
  replayOrRun,
} from "@/lib/sync-idempotency.server";

const CreateSchema = z.object({
  id: z.string().uuid().optional(),
  client_op_id: z.string().optional(),
  patient_id: z.string().min(1),
  assessment_date: z.string().min(1),
  weight_kg: z.number().optional(),
  height_cm: z.number().optional(),
  length_cm: z.number().optional(),
  bmi: z.number().optional(),
  muac_cm: z.number().optional(),
  head_circumference_cm: z.number().optional(),
  waist_cm: z.number().optional(),
  hip_cm: z.number().optional(),
  triceps_skinfold_mm: z.number().optional(),
  subscapular_skinfold_mm: z.number().optional(),
  usual_weight_kg: z.number().optional(),
  previous_weight_kg: z.number().optional(),
  percent_weight_change: z.number().optional(),
  weight_history: z.string().optional(),
  reason_for_visit: z.string().optional(),
  medical_history: z.string().optional(),
  medical_diagnosis: z.string().optional(),
  symptoms: z.string().optional(),
  clinical_findings: z.string().optional(),
  medications: z.string().optional(),
  labs: z.array(z.record(z.string(), z.unknown())).optional(),
  appetite: z.string().optional(),
  allergies: z.string().optional(),
  preferences: z.string().optional(),
  food_availability: z.string().optional(),
  dietary_recall: z.string().optional(),
  usual_intake: z.string().optional(),
  food_frequency: z.string().optional(),
  dietary_restrictions: z.string().optional(),
  feeding_difficulties: z.string().optional(),
  nfpe_findings: z.string().optional(),
  social_context: z.string().optional(),
  supplements: z.string().optional(),
  athlete_session: AthleteSessionSchema.optional(),
  notes: z.string().optional(),
  status: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const patientId = request.nextUrl.searchParams.get("patient_id");
    const admin = await isAdminUser(auth.userId);
    if (patientId && !await canViewPatient(auth.userId, auth.email, patientId)) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }

    const sort = request.nextUrl.searchParams.get("sort") ?? "-assessment_date";
    const order = sort.startsWith("-")
      ? desc(assessments.assessmentDate)
      : asc(assessments.assessmentDate);
    const rows = await db
      .select()
      .from(assessments)
      .where(
        patientId
          ? eq(assessments.patientId, patientId)
          : admin
            ? undefined
            : inArray(
                assessments.patientId,
                db.select({ id: patients.id }).from(patients).where(
                  sql`lower(${patients.dietitianEmail}) = ${auth.email.toLowerCase()}`,
                ),
              ),
      )
      .orderBy(order);
    return NextResponse.json({ items: rows.map(serializeAssessment) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const payload = CreateSchema.parse(await request.json());
    const clientOpId = clientOpIdFromRequest(request, payload);
    if (!await canAccessPatient(auth.userId, auth.email, payload.patient_id)) {
      return NextResponse.json({ detail: "Patient not found" }, { status: 404 });
    }
    return replayOrRun(request, {
      userEmail: auth.email,
      method: "POST",
      path: "/api/assessments",
      clientOpId,
      run: async () => {
        const [row] = await db
          .insert(assessments)
          .values({
            id: payload.id ?? crypto.randomUUID(),
            patientId: payload.patient_id,
            assessmentDate: payload.assessment_date,
            weightKg: payload.weight_kg,
            heightCm: payload.height_cm,
            lengthCm: payload.length_cm,
            bmi: payload.bmi,
            muacCm: payload.muac_cm,
            headCircumferenceCm: payload.head_circumference_cm,
            waistCm: payload.waist_cm,
            hipCm: payload.hip_cm,
            tricepsSkinfoldMm: payload.triceps_skinfold_mm,
            subscapularSkinfoldMm: payload.subscapular_skinfold_mm,
            usualWeightKg: payload.usual_weight_kg,
            previousWeightKg: payload.previous_weight_kg,
            percentWeightChange: payload.percent_weight_change,
            weightHistory: payload.weight_history,
            reasonForVisit: payload.reason_for_visit,
            medicalHistory: payload.medical_history,
            medicalDiagnosis: payload.medical_diagnosis,
            symptoms: payload.symptoms,
            clinicalFindings: payload.clinical_findings,
            medications: payload.medications,
            labs: payload.labs ?? [],
            appetite: payload.appetite,
            allergies: payload.allergies,
            preferences: payload.preferences,
            foodAvailability: payload.food_availability,
            dietaryRecall: payload.dietary_recall,
            usualIntake: payload.usual_intake,
            foodFrequency: payload.food_frequency,
            dietaryRestrictions: payload.dietary_restrictions,
            feedingDifficulties: payload.feeding_difficulties,
            nfpeFindings: payload.nfpe_findings,
            socialContext: payload.social_context,
            supplements: payload.supplements,
            athleteSession: payload.athlete_session ?? {},
            notes: payload.notes,
            status: payload.status ?? "completed",
          })
          .returning();
        await writeAuditLog({
          actorEmail: auth.email,
          action: "assessment.create",
          targetType: "Assessment",
          targetLabel: row.id,
          details: row.patientId,
        });
        return { status: 201, body: serializeAssessment(row) };
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
