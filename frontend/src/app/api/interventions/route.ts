import { asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeIntervention } from "@/lib/adime-serialize";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { interventions } from "@/lib/schema";

const CreateSchema = z.object({
  patient_id: z.string().min(1),
  diagnosis_id: z.string().optional(),
  intervention_date: z.string().min(1),
  goals: z.string().optional(),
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
  follow_up_plan: z.string().optional(),
  review_date: z.string().optional(),
  status: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const patientId = request.nextUrl.searchParams.get("patient_id");
  const sort = request.nextUrl.searchParams.get("sort") ?? "-intervention_date";
  const order = sort.startsWith("-")
    ? desc(interventions.interventionDate)
    : asc(interventions.interventionDate);

  const rows = patientId
    ? await db
        .select()
        .from(interventions)
        .where(eq(interventions.patientId, patientId))
        .orderBy(order)
    : await db.select().from(interventions).orderBy(order);

  return NextResponse.json({ items: rows.map(serializeIntervention) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(interventions)
      .values({
        id: crypto.randomUUID(),
        patientId: payload.patient_id,
        diagnosisId: payload.diagnosis_id,
        interventionDate: payload.intervention_date,
        goals: payload.goals,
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
        followUpPlan: payload.follow_up_plan,
        reviewDate: payload.review_date,
        status: payload.status ?? "active",
      })
      .returning();
    return NextResponse.json(serializeIntervention(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
