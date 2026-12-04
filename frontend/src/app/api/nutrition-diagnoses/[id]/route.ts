import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeDiagnosis } from "@/lib/adime-serialize";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { canAccessPatient } from "@/lib/patient-access";
import { assessments, nutritionDiagnoses } from "@/lib/schema";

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
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const [existing] = await db
      .select({
        patientId: nutritionDiagnoses.patientId,
        assessmentId: nutritionDiagnoses.assessmentId,
      })
      .from(nutritionDiagnoses)
      .where(eq(nutritionDiagnoses.id, id))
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
    const assessmentId = payload.assessment_id !== undefined
      ? payload.assessment_id
      : existing.assessmentId;
    if (assessmentId) {
      const [linkedAssessment] = await db
        .select({ patientId: assessments.patientId })
        .from(assessments)
        .where(eq(assessments.id, assessmentId))
        .limit(1);
      if (!linkedAssessment || linkedAssessment.patientId !== patientId) {
        return NextResponse.json({ detail: "Assessment not found" }, { status: 404 });
      }
    }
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

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const [existing] = await db
      .select({ patientId: nutritionDiagnoses.patientId })
      .from(nutritionDiagnoses)
      .where(eq(nutritionDiagnoses.id, id))
      .limit(1);
    if (!existing || !await canAccessPatient(auth.userId, auth.email, existing.patientId)) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const [deleted] = await db
      .delete(nutritionDiagnoses)
      .where(eq(nutritionDiagnoses.id, id))
      .returning({ id: nutritionDiagnoses.id });
    if (!deleted) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
