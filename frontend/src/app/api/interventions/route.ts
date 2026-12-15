import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeIntervention } from "@/lib/adime-serialize";
import { writeAuditLog } from "@/lib/audit.server";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { canAccessPatient, canViewPatient, isAdminUser } from "@/lib/patient-access";
import { interventions, nutritionDiagnoses, patients } from "@/lib/schema";
import {
  clientOpIdFromRequest,
  replayOrRun,
} from "@/lib/sync-idempotency.server";

const CreateSchema = z.object({
  id: z.string().uuid().optional(),
  client_op_id: z.string().optional(),
  patient_id: z.string().min(1),
  diagnosis_id: z.string().optional(),
  intervention_date: z.string().min(1),
  goals: z.string().optional(),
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
  energy_kcal: z.number().optional(),
  protein_g: z.number().optional(),
  carb_g: z.number().optional(),
  fat_g: z.number().optional(),
  fluid_ml: z.number().optional(),
  calculation_notes: z.string().optional(),
  counselling_notes: z.string().optional(),
  meal_plan: z.string().optional(),
  exchanges: z.string().optional(),
  education_topics: z.string().optional(),
  feeding_plan: z.string().optional(),
  referral: z.string().optional(),
  responsible: z.string().optional(),
  follow_up_plan: z.string().optional(),
  review_date: z.string().optional(),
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
    const sort = request.nextUrl.searchParams.get("sort") ?? "-intervention_date";
    const order = sort.startsWith("-")
      ? desc(interventions.interventionDate)
      : asc(interventions.interventionDate);
    const rows = await db
      .select()
      .from(interventions)
      .where(
        patientId
          ? eq(interventions.patientId, patientId)
          : admin
            ? undefined
            : inArray(
                interventions.patientId,
                db.select({ id: patients.id }).from(patients).where(
                  sql`lower(${patients.dietitianEmail}) = ${auth.email.toLowerCase()}`,
                ),
              ),
      )
      .orderBy(order);
    return NextResponse.json({ items: rows.map(serializeIntervention) });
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
    if (payload.diagnosis_id) {
      const [diagnosis] = await db
        .select({ patientId: nutritionDiagnoses.patientId })
        .from(nutritionDiagnoses)
        .where(eq(nutritionDiagnoses.id, payload.diagnosis_id))
        .limit(1);
      if (!diagnosis || diagnosis.patientId !== payload.patient_id) {
        return NextResponse.json({ detail: "Diagnosis not found" }, { status: 404 });
      }
    }
    return replayOrRun(request, {
      userEmail: auth.email,
      method: "POST",
      path: "/api/interventions",
      clientOpId,
      run: async () => {
        const [row] = await db
          .insert(interventions)
          .values({
            id: payload.id ?? crypto.randomUUID(),
            patientId: payload.patient_id,
            diagnosisId: payload.diagnosis_id,
            interventionDate: payload.intervention_date,
            goals: payload.goals,
            goalsStructured: payload.goals_structured ?? [],
            energyKcal: payload.energy_kcal,
            proteinG: payload.protein_g,
            carbG: payload.carb_g,
            fatG: payload.fat_g,
            fluidMl: payload.fluid_ml,
            calculationNotes: payload.calculation_notes,
            counsellingNotes: payload.counselling_notes,
            mealPlan: payload.meal_plan,
            exchanges: payload.exchanges,
            educationTopics: payload.education_topics,
            feedingPlan: payload.feeding_plan,
            referral: payload.referral,
            responsible: payload.responsible,
            followUpPlan: payload.follow_up_plan,
            reviewDate: payload.review_date,
            status: payload.status ?? "active",
          })
          .returning();
        await writeAuditLog({
          actorEmail: auth.email,
          action: "intervention.create",
          targetType: "Intervention",
          targetLabel: row.id,
          details: row.patientId,
        });
        return { status: 201, body: serializeIntervention(row) };
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
