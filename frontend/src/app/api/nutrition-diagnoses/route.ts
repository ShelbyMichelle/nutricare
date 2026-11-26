import { asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeDiagnosis } from "@/lib/adime-serialize";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { nutritionDiagnoses } from "@/lib/schema";

const CreateSchema = z.object({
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
  const patientId = request.nextUrl.searchParams.get("patient_id");
  const sort = request.nextUrl.searchParams.get("sort") ?? "-diagnosed_on";
  const order = sort.startsWith("-")
    ? desc(nutritionDiagnoses.diagnosedOn)
    : asc(nutritionDiagnoses.diagnosedOn);

  const rows = patientId
    ? await db
        .select()
        .from(nutritionDiagnoses)
        .where(eq(nutritionDiagnoses.patientId, patientId))
        .orderBy(order)
    : await db.select().from(nutritionDiagnoses).orderBy(order);

  return NextResponse.json({ items: rows.map(serializeDiagnosis) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(nutritionDiagnoses)
      .values({
        id: crypto.randomUUID(),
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
    return NextResponse.json(serializeDiagnosis(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
