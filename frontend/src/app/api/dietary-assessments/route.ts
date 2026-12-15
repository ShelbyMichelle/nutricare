import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { canAccessPatient, canViewPatient, isAdminUser } from "@/lib/patient-access";
import { dietaryAssessments, patients } from "@/lib/schema";

const CreateSchema = z.object({
  patient_id: z.string().min(1),
  method: z.string().min(1),
  recall_date: z.string().min(1),
  entries: z.array(z.record(z.string(), z.unknown())).default([]),
  original_entries: z.array(z.record(z.string(), z.unknown())).optional(),
  corrected: z.boolean().optional(),
  energy_target_kcal: z.number().nullable().optional(),
  protein_target_g: z.number().nullable().optional(),
  fluid_target_ml: z.number().nullable().optional(),
  fluid_target_method: z.string().optional(),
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
    original_entries: row.originalEntries ?? [],
    corrected: row.corrected ?? false,
    energy_target_kcal: row.energyTargetKcal,
    protein_target_g: row.proteinTargetG,
    fluid_target_ml: row.fluidTargetMl,
    fluid_target_method: row.fluidTargetMethod ?? "none",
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
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const patientId = request.nextUrl.searchParams.get("patient_id");
    const admin = await isAdminUser(auth.userId);
    if (patientId && !await canViewPatient(auth.userId, auth.email, patientId)) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const sort = request.nextUrl.searchParams.get("sort") ?? "-recall_date";
    const order = sort.startsWith("-")
      ? desc(dietaryAssessments.recallDate)
      : asc(dietaryAssessments.recallDate);
    const rows = await db
      .select()
      .from(dietaryAssessments)
      .where(
        patientId
          ? eq(dietaryAssessments.patientId, patientId)
          : admin
            ? undefined
            : inArray(
                dietaryAssessments.patientId,
                db.select({ id: patients.id }).from(patients).where(
                  sql`lower(${patients.dietitianEmail}) = ${auth.email.toLowerCase()}`,
                ),
              ),
      )
      .orderBy(order);
    return NextResponse.json({ items: rows.map(serialize) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const payload = CreateSchema.parse(await request.json());
    if (!await canAccessPatient(auth.userId, auth.email, payload.patient_id)) {
      return NextResponse.json({ detail: "Patient not found" }, { status: 404 });
    }
    const [row] = await db
      .insert(dietaryAssessments)
      .values({
        id: crypto.randomUUID(),
        patientId: payload.patient_id,
        method: payload.method,
        recallDate: payload.recall_date,
        entries: payload.entries,
        originalEntries: payload.original_entries?.length
          ? payload.original_entries
          : payload.entries,
        corrected: payload.corrected ?? false,
        energyTargetKcal: payload.energy_target_kcal ?? null,
        proteinTargetG: payload.protein_target_g ?? null,
        fluidTargetMl: payload.fluid_target_ml ?? null,
        fluidTargetMethod: payload.fluid_target_method ?? "none",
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
