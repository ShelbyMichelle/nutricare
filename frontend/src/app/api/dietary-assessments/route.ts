import { asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { dietaryAssessments } from "@/lib/schema";

const CreateSchema = z.object({
  patient_id: z.string().min(1),
  method: z.string().min(1),
  recall_date: z.string().min(1),
  entries: z.array(z.record(z.string(), z.unknown())).default([]),
  frequency_notes: z.string().optional(),
  reference_standard_id: z.string().optional(),
  reference_name: z.string().optional(),
  reference_source: z.string().optional(),
  assumptions: z.string().optional(),
  notes: z.string().optional(),
  recorded_by: z.string().optional(),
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

export async function GET(request: NextRequest) {
  const patientId = request.nextUrl.searchParams.get("patient_id");
  const sort = request.nextUrl.searchParams.get("sort") ?? "-recall_date";

  const rows = patientId
    ? await db
        .select()
        .from(dietaryAssessments)
        .where(eq(dietaryAssessments.patientId, patientId))
        .orderBy(
          sort.startsWith("-")
            ? desc(dietaryAssessments.recallDate)
            : asc(dietaryAssessments.recallDate),
        )
    : await db
        .select()
        .from(dietaryAssessments)
        .orderBy(desc(dietaryAssessments.recallDate));

  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(dietaryAssessments)
      .values({
        id: crypto.randomUUID(),
        patientId: payload.patient_id,
        method: payload.method,
        recallDate: payload.recall_date,
        entries: payload.entries,
        frequencyNotes: payload.frequency_notes,
        referenceStandardId: payload.reference_standard_id,
        referenceName: payload.reference_name,
        referenceSource: payload.reference_source,
        assumptions: payload.assumptions,
        notes: payload.notes,
        recordedBy: payload.recorded_by,
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
