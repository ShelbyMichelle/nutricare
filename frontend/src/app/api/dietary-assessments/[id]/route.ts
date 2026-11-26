import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { dietaryAssessments } from "@/lib/schema";

const UpdateSchema = z.object({
  patient_id: z.string().min(1).optional(),
  method: z.string().min(1).optional(),
  recall_date: z.string().min(1).optional(),
  entries: z.array(z.record(z.string(), z.unknown())).optional(),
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
    const payload = UpdateSchema.parse(await request.json());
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

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  await db.delete(dietaryAssessments).where(eq(dietaryAssessments.id, id));
  return new NextResponse(null, { status: 204 });
}
