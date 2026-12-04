import { and, asc, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { canAccessPatient, canViewPatient, isAdminUser } from "@/lib/patient-access";
import { serializeCarePlan } from "@/lib/patient-serialize";
import { carePlans, patients } from "@/lib/schema";

const CreateSchema = z.object({
  patient_id: z.string().min(1),
  patient_user_email: z.string().optional(),
  title: z.string().min(1),
  dietitian_name: z.string().optional(),
  condition: z.string().optional(),
  energy_target_kcal: z.number().optional(),
  protein_target_g: z.number().optional(),
  fluid_target_ml: z.number().optional(),
  meal_plan: z.string().optional(),
  instructions: z.string().optional(),
  next_review_date: z.string().optional(),
  shared: z.boolean().optional(),
  shared_at: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const patientId = request.nextUrl.searchParams.get("patient_id");
    const requestedPatientEmail = request.nextUrl.searchParams.get("patient_user_email");
    const sort = request.nextUrl.searchParams.get("sort") ?? "-created_at";
    if (
      !admin && requestedPatientEmail &&
      requestedPatientEmail.toLowerCase() !== auth.email.toLowerCase()
    ) {
      return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
    }

    if (patientId && !(await canViewPatient(auth.userId, auth.email, patientId))) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }

    const filters: SQL[] = [];
    if (patientId) filters.push(eq(carePlans.patientId, patientId));
    if (requestedPatientEmail) {
      filters.push(eq(carePlans.patientUserEmail, requestedPatientEmail));
    }
    // When a specific patient is requested, canViewPatient already gated access
    // (clinic_admin same-clinic read). Otherwise restrict to owned/shared plans.
    if (!admin && !patientId) {
      const clinicianOwnsPatient = inArray(
        carePlans.patientId,
        db.select({ id: patients.id }).from(patients).where(
          sql`lower(${patients.dietitianEmail}) = ${auth.email.toLowerCase()}`,
        ),
      );
      const sharedWithPatient = and(
        eq(carePlans.patientUserEmail, auth.email),
        eq(carePlans.shared, true),
      );
      filters.push(or(clinicianOwnsPatient, sharedWithPatient)!);
    }

    const order = sort.startsWith("-")
      ? desc(carePlans.createdAt)
      : asc(carePlans.createdAt);
    const rows = await db
      .select()
      .from(carePlans)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(order);
    return NextResponse.json({ items: rows.map(serializeCarePlan) });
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
    const [patient] = await db
      .select({ patientUserEmail: patients.patientUserEmail })
      .from(patients)
      .where(eq(patients.id, payload.patient_id))
      .limit(1);
    if (!patient) return NextResponse.json({ detail: "Patient not found" }, { status: 404 });
    const [row] = await db
      .insert(carePlans)
      .values({
        id: crypto.randomUUID(),
        patientId: payload.patient_id,
        patientUserEmail: patient.patientUserEmail,
        title: payload.title,
        dietitianName: payload.dietitian_name,
        condition: payload.condition,
        energyTargetKcal: payload.energy_target_kcal,
        proteinTargetG: payload.protein_target_g,
        fluidTargetMl: payload.fluid_target_ml,
        mealPlan: payload.meal_plan,
        instructions: payload.instructions,
        nextReviewDate: payload.next_review_date,
        shared: payload.shared ?? false,
        sharedAt: payload.shared_at ? new Date(payload.shared_at) : null,
      })
      .returning();
    return NextResponse.json(serializeCarePlan(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
