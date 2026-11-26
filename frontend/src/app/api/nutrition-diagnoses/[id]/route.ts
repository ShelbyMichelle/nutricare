import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeDiagnosis } from "@/lib/adime-serialize";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { nutritionDiagnoses } from "@/lib/schema";

const UpdateSchema = z.object({
  patient_id: z.string().min(1).optional(),
  assessment_id: z.string().nullable().optional(),
  domain: z.string().nullable().optional(),
  problem: z.string().nullable().optional(),
  etiology: z.string().nullable().optional(),
  signs: z.string().nullable().optional(),
  statement: z.string().nullable().optional(),
  status: z.string().optional(),
  diagnosed_on: z.string().nullable().optional(),
  resolved_on: z.string().nullable().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const payload = UpdateSchema.parse(await request.json());
    const [row] = await db
      .update(nutritionDiagnoses)
      .set({
        ...(payload.patient_id !== undefined
          ? { patientId: payload.patient_id }
          : {}),
        ...(payload.assessment_id !== undefined
          ? { assessmentId: payload.assessment_id }
          : {}),
        ...(payload.domain !== undefined ? { domain: payload.domain } : {}),
        ...(payload.problem !== undefined ? { problem: payload.problem } : {}),
        ...(payload.etiology !== undefined
          ? { etiology: payload.etiology }
          : {}),
        ...(payload.signs !== undefined ? { signs: payload.signs } : {}),
        ...(payload.statement !== undefined
          ? { statement: payload.statement }
          : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
        ...(payload.diagnosed_on !== undefined
          ? { diagnosedOn: payload.diagnosed_on }
          : {}),
        ...(payload.resolved_on !== undefined
          ? { resolvedOn: payload.resolved_on }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(nutritionDiagnoses.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return NextResponse.json(serializeDiagnosis(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  await db.delete(nutritionDiagnoses).where(eq(nutritionDiagnoses.id, id));
  return new NextResponse(null, { status: 204 });
}
