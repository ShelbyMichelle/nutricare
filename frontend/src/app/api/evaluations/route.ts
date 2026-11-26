import { asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeEvaluation } from "@/lib/adime-serialize";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { evaluations } from "@/lib/schema";

const CreateSchema = z.object({
  patient_id: z.string().min(1),
  intervention_id: z.string().optional(),
  evaluation_date: z.string().min(1),
  outcome: z.string().optional(),
  summary: z.string().optional(),
  barriers: z.string().optional(),
  next_steps: z.string().optional(),
  next_review_date: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const patientId = request.nextUrl.searchParams.get("patient_id");
  const sort = request.nextUrl.searchParams.get("sort") ?? "-evaluation_date";
  const order = sort.startsWith("-")
    ? desc(evaluations.evaluationDate)
    : asc(evaluations.evaluationDate);

  const rows = patientId
    ? await db
        .select()
        .from(evaluations)
        .where(eq(evaluations.patientId, patientId))
        .orderBy(order)
    : await db.select().from(evaluations).orderBy(order);

  return NextResponse.json({ items: rows.map(serializeEvaluation) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(evaluations)
      .values({
        id: crypto.randomUUID(),
        patientId: payload.patient_id,
        interventionId: payload.intervention_id,
        evaluationDate: payload.evaluation_date,
        outcome: payload.outcome,
        summary: payload.summary,
        barriers: payload.barriers,
        nextSteps: payload.next_steps,
        nextReviewDate: payload.next_review_date,
      })
      .returning();
    return NextResponse.json(serializeEvaluation(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
