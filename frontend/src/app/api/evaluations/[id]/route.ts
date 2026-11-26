import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeEvaluation } from "@/lib/adime-serialize";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { evaluations } from "@/lib/schema";

const UpdateSchema = z.object({
  patient_id: z.string().min(1).optional(),
  intervention_id: z.string().nullable().optional(),
  evaluation_date: z.string().min(1).optional(),
  outcome: z.string().nullable().optional(),
  summary: z.string().nullable().optional(),
  barriers: z.string().nullable().optional(),
  next_steps: z.string().nullable().optional(),
  next_review_date: z.string().nullable().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const payload = UpdateSchema.parse(await request.json());
    const [row] = await db
      .update(evaluations)
      .set({
        ...(payload.patient_id !== undefined
          ? { patientId: payload.patient_id }
          : {}),
        ...(payload.intervention_id !== undefined
          ? { interventionId: payload.intervention_id }
          : {}),
        ...(payload.evaluation_date !== undefined
          ? { evaluationDate: payload.evaluation_date }
          : {}),
        ...(payload.outcome !== undefined ? { outcome: payload.outcome } : {}),
        ...(payload.summary !== undefined ? { summary: payload.summary } : {}),
        ...(payload.barriers !== undefined
          ? { barriers: payload.barriers }
          : {}),
        ...(payload.next_steps !== undefined
          ? { nextSteps: payload.next_steps }
          : {}),
        ...(payload.next_review_date !== undefined
          ? { nextReviewDate: payload.next_review_date }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(evaluations.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return NextResponse.json(serializeEvaluation(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  await db.delete(evaluations).where(eq(evaluations.id, id));
  return new NextResponse(null, { status: 204 });
}
