import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeEvaluation } from "@/lib/adime-serialize";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { canAccessPatient } from "@/lib/patient-access";
import { evaluations, interventions } from "@/lib/schema";

const UpdateSchema = z.object({
  patient_id: z.string().min(1).optional(),
  intervention_id: z.string().nullable().optional(),
  evaluation_date: z.string().min(1).optional(),
  outcome: z.string().nullable().optional(),
  goal_outcomes: z
    .array(
      z.object({
        goal_id: z.string(),
        status: z.string(),
        note: z.string().nullable().optional(),
      }),
    )
    .optional(),
  summary: z.string().nullable().optional(),
  barriers: z.string().nullable().optional(),
  intervention_changes: z.string().nullable().optional(),
  next_steps: z.string().nullable().optional(),
  next_review_date: z.string().nullable().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const [existing] = await db
      .select({ patientId: evaluations.patientId, interventionId: evaluations.interventionId })
      .from(evaluations)
      .where(eq(evaluations.id, id))
      .limit(1);
    if (!existing || !await canAccessPatient(auth.userId, auth.email, existing.patientId)) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const payload = UpdateSchema.parse(await request.json());
    const patientId = payload.patient_id ?? existing.patientId;
    if (
      payload.patient_id !== undefined &&
      !await canAccessPatient(auth.userId, auth.email, payload.patient_id)
    ) {
      return NextResponse.json({ detail: "Patient not found" }, { status: 404 });
    }
    const interventionId = payload.intervention_id !== undefined
      ? payload.intervention_id
      : existing.interventionId;
    if (
      interventionId &&
      (payload.patient_id !== undefined || payload.intervention_id !== undefined)
    ) {
      const [intervention] = await db
        .select({ patientId: interventions.patientId })
        .from(interventions)
        .where(eq(interventions.id, interventionId))
        .limit(1);
      if (!intervention || intervention.patientId !== patientId) {
        return NextResponse.json({ detail: "Intervention not found" }, { status: 404 });
      }
    }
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
        ...(payload.goal_outcomes !== undefined
          ? { goalOutcomes: payload.goal_outcomes }
          : {}),
        ...(payload.summary !== undefined ? { summary: payload.summary } : {}),
        ...(payload.barriers !== undefined
          ? { barriers: payload.barriers }
          : {}),
        ...(payload.intervention_changes !== undefined
          ? { interventionChanges: payload.intervention_changes }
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

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const [existing] = await db
      .select({ patientId: evaluations.patientId })
      .from(evaluations)
      .where(eq(evaluations.id, id))
      .limit(1);
    if (!existing || !await canAccessPatient(auth.userId, auth.email, existing.patientId)) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const [deleted] = await db
      .delete(evaluations)
      .where(eq(evaluations.id, id))
      .returning({ id: evaluations.id });
    if (!deleted) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
