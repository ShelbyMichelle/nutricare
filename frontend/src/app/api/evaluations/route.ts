import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeEvaluation } from "@/lib/adime-serialize";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { canAccessPatient, canViewPatient, isAdminUser } from "@/lib/patient-access";
import { evaluations, interventions, patients } from "@/lib/schema";
import {
  clientOpIdFromRequest,
  replayOrRun,
} from "@/lib/sync-idempotency.server";

const CreateSchema = z.object({
  id: z.string().uuid().optional(),
  client_op_id: z.string().optional(),
  patient_id: z.string().min(1),
  intervention_id: z.string().optional(),
  evaluation_date: z.string().min(1),
  outcome: z.string().optional(),
  goal_outcomes: z
    .array(
      z.object({
        goal_id: z.string(),
        status: z.string(),
        note: z.string().nullable().optional(),
      }),
    )
    .optional(),
  summary: z.string().optional(),
  barriers: z.string().optional(),
  intervention_changes: z.string().optional(),
  next_steps: z.string().optional(),
  next_review_date: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const patientId = request.nextUrl.searchParams.get("patient_id");
    const admin = await isAdminUser(auth.userId);
    if (patientId && !await canViewPatient(auth.userId, auth.email, patientId)) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const sort = request.nextUrl.searchParams.get("sort") ?? "-evaluation_date";
    const order = sort.startsWith("-")
      ? desc(evaluations.evaluationDate)
      : asc(evaluations.evaluationDate);
    const rows = await db
      .select()
      .from(evaluations)
      .where(
        patientId
          ? eq(evaluations.patientId, patientId)
          : admin
            ? undefined
            : inArray(
                evaluations.patientId,
                db.select({ id: patients.id }).from(patients).where(
                  sql`lower(${patients.dietitianEmail}) = ${auth.email.toLowerCase()}`,
                ),
              ),
      )
      .orderBy(order);
    return NextResponse.json({ items: rows.map(serializeEvaluation) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const payload = CreateSchema.parse(await request.json());
    const clientOpId = clientOpIdFromRequest(request, payload);
    if (!await canAccessPatient(auth.userId, auth.email, payload.patient_id)) {
      return NextResponse.json({ detail: "Patient not found" }, { status: 404 });
    }
    if (payload.intervention_id) {
      const [intervention] = await db
        .select({ patientId: interventions.patientId })
        .from(interventions)
        .where(eq(interventions.id, payload.intervention_id))
        .limit(1);
      if (!intervention || intervention.patientId !== payload.patient_id) {
        return NextResponse.json({ detail: "Intervention not found" }, { status: 404 });
      }
    }
    return replayOrRun(request, {
      userEmail: auth.email,
      method: "POST",
      path: "/api/evaluations",
      clientOpId,
      run: async () => {
        const [row] = await db
          .insert(evaluations)
          .values({
            id: payload.id ?? crypto.randomUUID(),
            patientId: payload.patient_id,
            interventionId: payload.intervention_id,
            evaluationDate: payload.evaluation_date,
            outcome: payload.outcome,
            goalOutcomes: payload.goal_outcomes ?? [],
            summary: payload.summary,
            barriers: payload.barriers,
            interventionChanges: payload.intervention_changes,
            nextSteps: payload.next_steps,
            nextReviewDate: payload.next_review_date,
          })
          .returning();
        return { status: 201, body: serializeEvaluation(row) };
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
