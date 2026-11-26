import { asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { mealPlans } from "@/lib/schema";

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

const CreateSchema = z.object({
  title: z.string().min(1),
  patient_id: z.string().optional(),
  patient_name: z.string().optional(),
  purpose: z.string().optional(),
  target_energy_kcal: z.number().optional(),
  target_protein_g: z.number().optional(),
  status: z.string().optional(),
  notes: z.string().optional(),
  meals: z.array(z.record(z.string(), z.unknown())).optional(),
});

export async function GET(request: NextRequest) {
  const patientId = request.nextUrl.searchParams.get("patient_id");
  const sort = request.nextUrl.searchParams.get("sort") ?? "-created_at";
  const order = sort.startsWith("-")
    ? desc(mealPlans.createdAt)
    : asc(mealPlans.createdAt);

  const rows = patientId
    ? await db
        .select()
        .from(mealPlans)
        .where(eq(mealPlans.patientId, patientId))
        .orderBy(order)
    : await db.select().from(mealPlans).orderBy(order);

  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(mealPlans)
      .values({
        id: crypto.randomUUID(),
        title: payload.title,
        patientId: payload.patient_id,
        patientName: payload.patient_name,
        purpose: payload.purpose,
        targetEnergyKcal: payload.target_energy_kcal,
        targetProteinG: payload.target_protein_g,
        status: payload.status ?? "draft",
        notes: payload.notes,
        meals: payload.meals ?? [],
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
