import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeMonitoring } from "@/lib/adime-serialize";
import { writeAuditLog } from "@/lib/audit.server";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { canAccessPatient, canViewPatient, isAdminUser } from "@/lib/patient-access";
import { monitoringRecords, patients } from "@/lib/schema";
import {
  clientOpIdFromRequest,
  replayOrRun,
} from "@/lib/sync-idempotency.server";

const CreateSchema = z.object({
  id: z.string().uuid().optional(),
  client_op_id: z.string().optional(),
  patient_id: z.string().min(1),
  intervention_id: z.string().optional(),
  observation_date: z.string().min(1),
  weight_kg: z.number().optional(),
  height_cm: z.number().optional(),
  bmi: z.number().optional(),
  muac_cm: z.number().optional(),
  energy_intake_kcal: z.number().optional(),
  protein_intake_g: z.number().optional(),
  energy_adequacy_percent: z.number().optional(),
  protein_adequacy_percent: z.number().optional(),
  clinical_note: z.string().optional(),
  adverse_events: z.string().optional(),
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
    const sort = request.nextUrl.searchParams.get("sort") ?? "observation_date";
    const order = sort.startsWith("-")
      ? desc(monitoringRecords.observationDate)
      : asc(monitoringRecords.observationDate);
    const rows = await db
      .select()
      .from(monitoringRecords)
      .where(
        patientId
          ? eq(monitoringRecords.patientId, patientId)
          : admin
            ? undefined
            : inArray(
                monitoringRecords.patientId,
                db.select({ id: patients.id }).from(patients).where(
                  sql`lower(${patients.dietitianEmail}) = ${auth.email.toLowerCase()}`,
                ),
              ),
      )
      .orderBy(order);
    return NextResponse.json({ items: rows.map(serializeMonitoring) });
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
    return replayOrRun(request, {
      userEmail: auth.email,
      method: "POST",
      path: "/api/monitoring-records",
      clientOpId,
      run: async () => {
        const [row] = await db
          .insert(monitoringRecords)
          .values({
            id: payload.id ?? crypto.randomUUID(),
            patientId: payload.patient_id,
            interventionId: payload.intervention_id,
            observationDate: payload.observation_date,
            weightKg: payload.weight_kg,
            heightCm: payload.height_cm,
            bmi: payload.bmi,
            muacCm: payload.muac_cm,
            energyIntakeKcal: payload.energy_intake_kcal,
            proteinIntakeG: payload.protein_intake_g,
            energyAdequacyPercent: payload.energy_adequacy_percent,
            proteinAdequacyPercent: payload.protein_adequacy_percent,
            clinicalNote: payload.clinical_note,
            adverseEvents: payload.adverse_events,
          })
          .returning();
        await writeAuditLog({
          actorEmail: auth.email,
          action: "monitoring.create",
          targetType: "MonitoringRecord",
          targetLabel: row.id,
          details: row.patientId,
        });
        return { status: 201, body: serializeMonitoring(row) };
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
