import { desc, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { isAdminUser } from "@/lib/patient-access";
import { formulaCalculations } from "@/lib/schema";

const CreateSchema = z.object({
  patient_id: z.string().optional().nullable(),
  formula_id: z.string().min(1),
  equation_name: z.string().min(1),
  reference: z.string().optional().nullable(),
  reference_year: z.union([z.string(), z.number()]).optional().nullable(),
  source_label: z.string().optional().nullable(),
  age_band: z.string().optional().nullable(),
  sex: z.string().optional().nullable(),
  weight_kg: z.number().optional().nullable(),
  height_cm: z.number().optional().nullable(),
  factor: z.string().optional().nullable(),
  units: z.string().optional().nullable(),
  calculated_value: z.number(),
  final_value: z.number(),
  overridden: z.boolean().optional(),
  override_reason: z.string().optional().nullable(),
  inputs: z.record(z.string(), z.unknown()).optional(),
  detail: z
    .array(z.object({ label: z.string(), value: z.string() }))
    .nullable()
    .optional(),
  calculated_at: z.string().optional().nullable(),
});

function serialize(row: typeof formulaCalculations.$inferSelect) {
  return {
    id: row.id,
    user_email: row.userEmail,
    patient_id: row.patientId,
    formula_id: row.formulaId,
    equation_name: row.equationName,
    reference: row.referenceText,
    reference_year: row.referenceYear,
    source_label: row.sourceLabel,
    age_band: row.ageBand,
    sex: row.sex,
    weight_kg: row.weightKg,
    height_cm: row.heightCm,
    factor: row.factor,
    units: row.units,
    calculated_value: row.calculatedValue,
    final_value: row.finalValue,
    overridden: row.overridden,
    override_reason: row.overrideReason,
    inputs: row.inputs,
    detail: row.detail,
    calculated_at: row.calculatedAt.toISOString(),
    created_date: row.createdAt.toISOString(),
  };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const formulaId = request.nextUrl.searchParams.get("formula_id");
    const rows = await db
      .select()
      .from(formulaCalculations)
      .where(
        admin
          ? formulaId
            ? sql`${formulaCalculations.formulaId} = ${formulaId}`
            : undefined
          : formulaId
            ? sql`lower(${formulaCalculations.userEmail}) = ${auth.email.toLowerCase()} and ${formulaCalculations.formulaId} = ${formulaId}`
            : sql`lower(${formulaCalculations.userEmail}) = ${auth.email.toLowerCase()}`,
      )
      .orderBy(desc(formulaCalculations.calculatedAt))
      .limit(100);
    return NextResponse.json({ items: rows.map(serialize) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const payload = CreateSchema.parse(await request.json());
    if (payload.overridden && !String(payload.override_reason ?? "").trim()) {
      return NextResponse.json(
        { error: "An override reason is required when changing the calculated value." },
        { status: 400 },
      );
    }
    const calculatedAt = payload.calculated_at
      ? new Date(payload.calculated_at)
      : new Date();
    const [row] = await db
      .insert(formulaCalculations)
      .values({
        id: crypto.randomUUID(),
        userEmail: auth.email.toLowerCase(),
        patientId: payload.patient_id || null,
        formulaId: payload.formula_id,
        equationName: payload.equation_name,
        referenceText: payload.reference ?? null,
        referenceYear:
          payload.reference_year != null ? String(payload.reference_year) : null,
        sourceLabel: payload.source_label ?? null,
        ageBand: payload.age_band ?? null,
        sex: payload.sex ?? null,
        weightKg: payload.weight_kg ?? null,
        heightCm: payload.height_cm ?? null,
        factor: payload.factor ?? null,
        units: payload.units ?? null,
        calculatedValue: payload.calculated_value,
        finalValue: payload.final_value,
        overridden: !!payload.overridden,
        overrideReason: payload.override_reason ?? null,
        inputs: payload.inputs ?? {},
        detail: payload.detail ?? null,
        calculatedAt,
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
