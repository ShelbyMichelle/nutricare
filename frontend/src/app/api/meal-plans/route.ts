import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import {
  getClinicAdminClinicName,
  canAccessPatient,
  canViewPatient,
  isAdminUser,
} from "@/lib/patient-access";
import { mealPlans, patients } from "@/lib/schema";

function serialize(row: typeof mealPlans.$inferSelect) {
  return {
    id: row.id,
    title: row.title,
    patient_id: row.patientId,
    patient_name: row.patientName,
    purpose: row.purpose,
    pathway_id: row.pathwayId,
    day_count: row.dayCount,
    target_energy_kcal: row.targetEnergyKcal,
    target_protein_g: row.targetProteinG,
    status: row.status,
    reviewed_by: row.reviewedBy,
    reviewed_at: row.reviewedAt,
    review_note: row.reviewNote,
    notes: row.notes,
    meals: row.meals,
    created_by_email: row.createdByEmail,
    created_at: row.createdAt,
    created_date: row.createdAt.toISOString(),
    updated_at: row.updatedAt,
  };
}

const CreateSchema = z.object({
  title: z.string().min(1),
  patient_id: z.string().optional(),
  patient_name: z.string().optional(),
  purpose: z.string().optional(),
  pathway_id: z.string().nullable().optional(),
  day_count: z.number().int().min(1).max(7).optional(),
  target_energy_kcal: z.number().optional(),
  target_protein_g: z.number().optional(),
  status: z.string().optional(),
  notes: z.string().optional(),
  meals: z.array(z.record(z.string(), z.unknown())).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const patientId = request.nextUrl.searchParams.get("patient_id");
    const status = request.nextUrl.searchParams.get("status");
    const sort = request.nextUrl.searchParams.get("sort") ?? "-created_at";
    const order = sort.startsWith("-")
      ? desc(mealPlans.createdAt)
      : asc(mealPlans.createdAt);

    if (
      patientId &&
      !admin &&
      !(await canViewPatient(auth.userId, auth.email, patientId))
    ) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }

    const owned = sql`lower(${mealPlans.createdByEmail}) = ${auth.email.toLowerCase()}`;
    const clinic = await getClinicAdminClinicName(auth.userId);
    const clinicPending =
      clinic != null
        ? and(
            eq(mealPlans.status, "pending_review"),
            inArray(
              mealPlans.patientId,
              db
                .select({ id: patients.id })
                .from(patients)
                .where(
                  sql`lower(trim(both from coalesce(${patients.clinicName}, ''))) = ${clinic}`,
                ),
            ),
          )
        : null;

    const scope = admin
      ? patientId
        ? eq(mealPlans.patientId, patientId)
        : undefined
      : patientId
        ? and(eq(mealPlans.patientId, patientId), owned)
        : clinicPending
          ? or(owned, clinicPending)
          : owned;

    let rows = await db.select().from(mealPlans).where(scope).orderBy(order);
    if (status) {
      rows = rows.filter((row) => row.status === status);
    }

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
    let patientName = payload.patient_name;
    if (payload.patient_id) {
      if (
        !(await canAccessPatient(auth.userId, auth.email, payload.patient_id))
      ) {
        return NextResponse.json(
          { detail: "Patient not found" },
          { status: 404 },
        );
      }
      const [patient] = await db
        .select({ fullName: patients.fullName })
        .from(patients)
        .where(eq(patients.id, payload.patient_id))
        .limit(1);
      if (!patient) {
        return NextResponse.json(
          { detail: "Patient not found" },
          { status: 404 },
        );
      }
      patientName = patient.fullName;
    }
    const status =
      payload.status === "archived" ? "archived" : "draft";
    const [row] = await db
      .insert(mealPlans)
      .values({
        id: crypto.randomUUID(),
        createdByEmail: auth.email.toLowerCase(),
        title: payload.title,
        patientId: payload.patient_id,
        patientName,
        purpose: payload.purpose,
        pathwayId: payload.pathway_id ?? null,
        dayCount: payload.day_count ?? 1,
        targetEnergyKcal: payload.target_energy_kcal,
        targetProteinG: payload.target_protein_g,
        status,
        notes: payload.notes,
        meals: payload.meals ?? [],
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
