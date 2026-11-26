import { asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { serializeCarePlan } from "@/lib/patient-serialize";
import { carePlans } from "@/lib/schema";

const CreateSchema = z.object({
  patient_id: z.string().min(1),
  patient_user_email: z.string().optional(),
  title: z.string().min(1),
  dietitian_name: z.string().optional(),
  condition: z.string().optional(),
  energy_target_kcal: z.number().optional(),
  protein_target_g: z.number().optional(),
  fluid_target_ml: z.number().optional(),
  meal_plan: z.string().optional(),
  instructions: z.string().optional(),
  next_review_date: z.string().optional(),
  shared: z.boolean().optional(),
  shared_at: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const patientId = request.nextUrl.searchParams.get("patient_id");
  const patientUserEmail = request.nextUrl.searchParams.get(
    "patient_user_email",
  );
  const sort = request.nextUrl.searchParams.get("sort") ?? "-created_at";
  const order = sort.startsWith("-")
    ? desc(carePlans.createdAt)
    : asc(carePlans.createdAt);

  const rows = patientId
    ? await db
        .select()
        .from(carePlans)
        .where(eq(carePlans.patientId, patientId))
        .orderBy(order)
    : patientUserEmail
      ? await db
          .select()
          .from(carePlans)
          .where(eq(carePlans.patientUserEmail, patientUserEmail))
          .orderBy(order)
      : await db.select().from(carePlans).orderBy(order);

  return NextResponse.json({ items: rows.map(serializeCarePlan) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(carePlans)
      .values({
        id: crypto.randomUUID(),
        patientId: payload.patient_id,
        patientUserEmail: payload.patient_user_email,
        title: payload.title,
        dietitianName: payload.dietitian_name,
        condition: payload.condition,
        energyTargetKcal: payload.energy_target_kcal,
        proteinTargetG: payload.protein_target_g,
        fluidTargetMl: payload.fluid_target_ml,
        mealPlan: payload.meal_plan,
        instructions: payload.instructions,
        nextReviewDate: payload.next_review_date,
        shared: payload.shared ?? false,
        sharedAt: payload.shared_at ? new Date(payload.shared_at) : null,
      })
      .returning();
    return NextResponse.json(serializeCarePlan(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
