import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { canAccessPatient } from "@/lib/patient-access";
import { dietaryAssessments } from "@/lib/schema";

const UpdateSchema = z.object({
  patient_id: z.string().min(1).optional(),
  method: z.string().min(1).optional(),
  recall_date: z.string().min(1).optional(),
  entries: z.array(z.record(z.string(), z.unknown())).optional(),
  original_entries: z.array(z.record(z.string(), z.unknown())).optional(),
  corrected: z.boolean().optional(),
  energy_target_kcal: z.number().nullable().optional(),
  protein_target_g: z.number().nullable().optional(),
  fluid_target_ml: z.number().nullable().optional(),
  fluid_target_method: z.string().nullable().optional(),
  frequency_notes: z.string().optional().nullable(),
  reference_standard_id: z.string().optional().nullable(),
  reference_name: z.string().optional().nullable(),
  reference_source: z.string().optional().nullable(),
  assumptions: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  recorded_by: z.string().optional().nullable(),
});

function serialize(row: typeof dietaryAssessments.$inferSelect) {
  return {
    id: row.id,
    patient_id: row.patientId,
    method: row.method,
    recall_date: row.recallDate,
    entries: row.entries,
    original_entries: row.originalEntries ?? [],
    corrected: row.corrected ?? false,
    energy_target_kcal: row.energyTargetKcal,
    protein_target_g: row.proteinTargetG,
    fluid_target_ml: row.fluidTargetMl,
    fluid_target_method: row.fluidTargetMethod ?? "none",
    frequency_notes: row.frequencyNotes,
    reference_standard_id: row.referenceStandardId,
    reference_name: row.referenceName,
    reference_source: row.referenceSource,
    assumptions: row.assumptions,
    notes: row.notes,
    recorded_by: row.recordedBy,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const [existing] = await db
      .select()
      .from(dietaryAssessments)
      .where(eq(dietaryAssessments.id, id))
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
    // Preserve the first-saved recall as original when a correction is saved.
    let originalEntries = existing.originalEntries ?? [];
    let corrected = existing.corrected ?? false;
    if (payload.entries !== undefined) {
      if (!originalEntries.length && existing.entries?.length) {
        originalEntries = existing.entries;
      }
      if (
        originalEntries.length &&
        JSON.stringify(payload.entries) !== JSON.stringify(originalEntries)
      ) {
        corrected = true;
      }
    }
    if (payload.original_entries !== undefined) {
      originalEntries = payload.original_entries;
    }
    if (payload.corrected !== undefined) corrected = payload.corrected;

    const [row] = await db
      .update(dietaryAssessments)
      .set({
        ...(payload.patient_id !== undefined
          ? { patientId: payload.patient_id }
          : {}),
        ...(payload.method !== undefined ? { method: payload.method } : {}),
        ...(payload.recall_date !== undefined
          ? { recallDate: payload.recall_date }
          : {}),
        ...(payload.entries !== undefined ? { entries: payload.entries } : {}),
        originalEntries,
        corrected,
        ...(payload.energy_target_kcal !== undefined
          ? { energyTargetKcal: payload.energy_target_kcal }
          : {}),
        ...(payload.protein_target_g !== undefined
          ? { proteinTargetG: payload.protein_target_g }
          : {}),
        ...(payload.fluid_target_ml !== undefined
          ? { fluidTargetMl: payload.fluid_target_ml }
          : {}),
        ...(payload.fluid_target_method !== undefined
          ? { fluidTargetMethod: payload.fluid_target_method }
          : {}),
        ...(payload.frequency_notes !== undefined
          ? { frequencyNotes: payload.frequency_notes }
          : {}),
        ...(payload.reference_standard_id !== undefined
          ? { referenceStandardId: payload.reference_standard_id }
          : {}),
        ...(payload.reference_name !== undefined
          ? { referenceName: payload.reference_name }
          : {}),
        ...(payload.reference_source !== undefined
          ? { referenceSource: payload.reference_source }
          : {}),
        ...(payload.assumptions !== undefined
          ? { assumptions: payload.assumptions }
          : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        ...(payload.recorded_by !== undefined
          ? { recordedBy: payload.recorded_by }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(dietaryAssessments.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return NextResponse.json(serialize(row));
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
      .select({ patientId: dietaryAssessments.patientId })
      .from(dietaryAssessments)
      .where(eq(dietaryAssessments.id, id))
      .limit(1);
    if (!existing || !await canAccessPatient(auth.userId, auth.email, existing.patientId)) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const [deleted] = await db
      .delete(dietaryAssessments)
      .where(eq(dietaryAssessments.id, id))
      .returning({ id: dietaryAssessments.id });
    if (!deleted) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
