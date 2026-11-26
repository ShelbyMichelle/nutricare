import { asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeAssessment } from "@/lib/adime-serialize";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { assessments } from "@/lib/schema";

const CreateSchema = z.object({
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
  clinical_findings: z.string().optional(),
  medications: z.string().optional(),
  labs: z.array(z.record(z.string(), z.unknown())).optional(),
  appetite: z.string().optional(),
  allergies: z.string().optional(),
  preferences: z.string().optional(),
  food_availability: z.string().optional(),
  dietary_recall: z.string().optional(),
  food_frequency: z.string().optional(),
  supplements: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const patientId = request.nextUrl.searchParams.get("patient_id");
  const sort = request.nextUrl.searchParams.get("sort") ?? "-assessment_date";
  const order = sort.startsWith("-")
    ? desc(assessments.assessmentDate)
    : asc(assessments.assessmentDate);

  const rows = patientId
    ? await db
        .select()
        .from(assessments)
        .where(eq(assessments.patientId, patientId))
        .orderBy(order)
    : await db.select().from(assessments).orderBy(order);

  return NextResponse.json({ items: rows.map(serializeAssessment) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(assessments)
      .values({
        id: crypto.randomUUID(),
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
        clinicalFindings: payload.clinical_findings,
        medications: payload.medications,
        labs: payload.labs ?? [],
        appetite: payload.appetite,
        allergies: payload.allergies,
        preferences: payload.preferences,
        foodAvailability: payload.food_availability,
        dietaryRecall: payload.dietary_recall,
        foodFrequency: payload.food_frequency,
        supplements: payload.supplements,
        notes: payload.notes,
      })
      .returning();
    return NextResponse.json(serializeAssessment(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
