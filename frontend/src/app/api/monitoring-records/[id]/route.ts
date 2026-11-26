import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeMonitoring } from "@/lib/adime-serialize";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { monitoringRecords } from "@/lib/schema";

const UpdateSchema = z.object({
  patient_id: z.string().min(1).optional(),
  observation_date: z.string().min(1).optional(),
  weight_kg: z.number().nullable().optional(),
  height_cm: z.number().nullable().optional(),
  bmi: z.number().nullable().optional(),
  muac_cm: z.number().nullable().optional(),
  energy_intake_kcal: z.number().nullable().optional(),
  protein_intake_g: z.number().nullable().optional(),
  energy_adequacy_percent: z.number().nullable().optional(),
  protein_adequacy_percent: z.number().nullable().optional(),
  clinical_note: z.string().nullable().optional(),
  adverse_events: z.string().nullable().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const payload = UpdateSchema.parse(await request.json());
    const [row] = await db
      .update(monitoringRecords)
      .set({
        ...(payload.patient_id !== undefined
          ? { patientId: payload.patient_id }
          : {}),
        ...(payload.observation_date !== undefined
          ? { observationDate: payload.observation_date }
          : {}),
        ...(payload.weight_kg !== undefined
          ? { weightKg: payload.weight_kg }
          : {}),
        ...(payload.height_cm !== undefined
          ? { heightCm: payload.height_cm }
          : {}),
        ...(payload.bmi !== undefined ? { bmi: payload.bmi } : {}),
        ...(payload.muac_cm !== undefined ? { muacCm: payload.muac_cm } : {}),
        ...(payload.energy_intake_kcal !== undefined
          ? { energyIntakeKcal: payload.energy_intake_kcal }
          : {}),
        ...(payload.protein_intake_g !== undefined
          ? { proteinIntakeG: payload.protein_intake_g }
          : {}),
        ...(payload.energy_adequacy_percent !== undefined
          ? { energyAdequacyPercent: payload.energy_adequacy_percent }
          : {}),
        ...(payload.protein_adequacy_percent !== undefined
          ? { proteinAdequacyPercent: payload.protein_adequacy_percent }
          : {}),
        ...(payload.clinical_note !== undefined
          ? { clinicalNote: payload.clinical_note }
          : {}),
        ...(payload.adverse_events !== undefined
          ? { adverseEvents: payload.adverse_events }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(monitoringRecords.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return NextResponse.json(serializeMonitoring(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  await db.delete(monitoringRecords).where(eq(monitoringRecords.id, id));
  return new NextResponse(null, { status: 204 });
}
