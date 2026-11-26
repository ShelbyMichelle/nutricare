import { asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeMonitoring } from "@/lib/adime-serialize";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { monitoringRecords } from "@/lib/schema";

const CreateSchema = z.object({
  patient_id: z.string().min(1),
  observation_date: z.string().min(1),
  weight_kg: z.number().optional(),
  height_cm: z.number().optional(),
  bmi: z.number().optional(),
  muac_cm: z.number().optional(),
  energy_intake_kcal: z.number().optional(),
  protein_intake_g: z.number().optional(),
  energy_adequacy_percent: z.number().optional(),
  protein_adequacy_percent: z.number().optional(),
  clinical_note: z.string().optional(),
  adverse_events: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const patientId = request.nextUrl.searchParams.get("patient_id");
  const sort = request.nextUrl.searchParams.get("sort") ?? "observation_date";
  const order = sort.startsWith("-")
    ? desc(monitoringRecords.observationDate)
    : asc(monitoringRecords.observationDate);

  const rows = patientId
    ? await db
        .select()
        .from(monitoringRecords)
        .where(eq(monitoringRecords.patientId, patientId))
        .orderBy(order)
    : await db.select().from(monitoringRecords).orderBy(order);

  return NextResponse.json({ items: rows.map(serializeMonitoring) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(monitoringRecords)
      .values({
        id: crypto.randomUUID(),
        patientId: payload.patient_id,
        observationDate: payload.observation_date,
        weightKg: payload.weight_kg,
        heightCm: payload.height_cm,
        bmi: payload.bmi,
        muacCm: payload.muac_cm,
        energyIntakeKcal: payload.energy_intake_kcal,
        proteinIntakeG: payload.protein_intake_g,
        energyAdequacyPercent: payload.energy_adequacy_percent,
        proteinAdequacyPercent: payload.protein_adequacy_percent,
        clinicalNote: payload.clinical_note,
        adverseEvents: payload.adverse_events,
      })
      .returning();
    return NextResponse.json(serializeMonitoring(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
