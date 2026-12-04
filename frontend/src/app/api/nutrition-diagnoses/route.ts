import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeDiagnosis } from "@/lib/adime-serialize";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { canAccessPatient, canViewPatient, isAdminUser } from "@/lib/patient-access";
import { assessments, nutritionDiagnoses, patients } from "@/lib/schema";
import {
  clientOpIdFromRequest,
  replayOrRun,
} from "@/lib/sync-idempotency.server";

const CreateSchema = z.object({
  id: z.string().uuid().optional(),
  client_op_id: z.string().optional(),
  patient_id: z.string().min(1),
  assessment_id: z.string().optional(),
  domain: z.string().optional(),
  problem: z.string().optional(),
  etiology: z.string().optional(),
  signs: z.string().optional(),
  statement: z.string().optional(),
  status: z.string().optional(),
  diagnosed_on: z.string().optional(),
  resolved_on: z.string().optional(),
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
    const sort = request.nextUrl.searchParams.get("sort") ?? "-diagnosed_on";
    const order = sort.startsWith("-")
      ? desc(nutritionDiagnoses.diagnosedOn)
      : asc(nutritionDiagnoses.diagnosedOn);
    const rows = await db
      .select()
      .from(nutritionDiagnoses)
      .where(
        patientId
          ? eq(nutritionDiagnoses.patientId, patientId)
          : admin
            ? undefined
            : inArray(
                nutritionDiagnoses.patientId,
                db.select({ id: patients.id }).from(patients).where(
                  sql`lower(${patients.dietitianEmail}) = ${auth.email.toLowerCase()}`,
                ),
              ),
      )
      .orderBy(order);
    return NextResponse.json({ items: rows.map(serializeDiagnosis) });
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
    if (payload.assessment_id) {
      const [linkedAssessment] = await db
        .select({ patientId: assessments.patientId })
        .from(assessments)
        .where(eq(assessments.id, payload.assessment_id))
        .limit(1);
      if (!linkedAssessment || linkedAssessment.patientId !== payload.patient_id) {
        return NextResponse.json({ detail: "Assessment not found" }, { status: 404 });
      }
    }
    return replayOrRun(request, {
      userEmail: auth.email,
      method: "POST",
      path: "/api/nutrition-diagnoses",
      clientOpId,
      run: async () => {
        const [row] = await db
          .insert(nutritionDiagnoses)
          .values({
            id: payload.id ?? crypto.randomUUID(),
            patientId: payload.patient_id,
            assessmentId: payload.assessment_id,
            domain: payload.domain,
            problem: payload.problem,
            etiology: payload.etiology,
            signs: payload.signs,
            statement: payload.statement,
            status: payload.status ?? "active",
            diagnosedOn: payload.diagnosed_on,
            resolvedOn: payload.resolved_on,
          })
          .returning();
        return { status: 201, body: serializeDiagnosis(row) };
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
