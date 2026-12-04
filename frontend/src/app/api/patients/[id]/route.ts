import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit.server";
import { jsonError } from "@/lib/api-error";
import { AthleteProfileSchema } from "@/lib/athlete-profile";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import {
  ensureClinicFromName,
  getClinicById,
} from "@/lib/clinic-tenancy";
import { db } from "@/lib/db";
import { canManagePatient, canViewPatient } from "@/lib/patient-access";
import { ageFromDob } from "@/lib/format";
import { serializePatient } from "@/lib/patient-serialize";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { patients } from "@/lib/schema";

const UpdateSchema = z.object({
  mrn: z.string().min(1).optional(),
  full_name: z.string().min(1).optional(),
  sex: z.string().nullable().optional(),
  dob: z.string().nullable().optional(),
  age_years: z.number().nullable().optional(),
  gestational_age_weeks: z.number().nullable().optional(),
  phone: z.string().nullable().optional(),
  guardian: z.string().nullable().optional(),
  district: z.string().nullable().optional(),
  clinic_id: z.string().nullable().optional(),
  clinic_name: z.string().nullable().optional(),
  patient_user_email: z.string().nullable().optional(),
  baseline_weight_kg: z.number().nullable().optional(),
  baseline_height_cm: z.number().nullable().optional(),
  conditions: z.array(z.string()).optional(),
  athlete_profile: AthleteProfileSchema.optional(),
  notes: z.string().nullable().optional(),
  status: z.string().optional(),
  consent_shared: z.boolean().optional(),
  consent_date: z.string().nullable().optional(),
  dietitian_name: z.string().nullable().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    if (!(await canViewPatient(auth.userId, auth.email, id))) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const [row] = await db
      .select()
      .from(patients)
      .where(eq(patients.id, id))
      .limit(1);
    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return NextResponse.json(serializePatient(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    if (!(await canManagePatient(auth.userId, auth.email, id))) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const payload = UpdateSchema.parse(await request.json());

    let clinicPatch: { clinicId?: string | null; clinicName?: string | null } =
      {};
    if (payload.clinic_id !== undefined) {
      if (payload.clinic_id) {
        const clinic = await getClinicById(payload.clinic_id);
        clinicPatch = clinic
          ? { clinicId: clinic.id, clinicName: clinic.name }
          : { clinicId: null, clinicName: null };
      } else {
        clinicPatch = { clinicId: null, clinicName: payload.clinic_name ?? null };
      }
    } else if (payload.clinic_name !== undefined) {
      if (payload.clinic_name) {
        const clinic = await ensureClinicFromName({ name: payload.clinic_name });
        clinicPatch = clinic
          ? { clinicId: clinic.id, clinicName: clinic.name }
          : { clinicId: null, clinicName: payload.clinic_name };
      } else {
        clinicPatch = { clinicId: null, clinicName: null };
      }
    }

    const [row] = await db
      .update(patients)
      .set({
        ...(payload.mrn !== undefined ? { mrn: payload.mrn } : {}),
        ...(payload.full_name !== undefined
          ? { fullName: payload.full_name }
          : {}),
        ...(payload.sex !== undefined ? { sex: payload.sex } : {}),
        ...(payload.dob !== undefined ? { dob: payload.dob } : {}),
        ...(payload.age_years !== undefined
          ? { ageYears: payload.age_years }
          : payload.dob !== undefined
            ? { ageYears: ageFromDob(payload.dob) }
            : {}),
        ...(payload.gestational_age_weeks !== undefined
          ? { gestationalAgeWeeks: payload.gestational_age_weeks }
          : {}),
        ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
        ...(payload.guardian !== undefined
          ? { guardian: payload.guardian }
          : {}),
        ...(payload.district !== undefined
          ? { district: payload.district }
          : {}),
        ...clinicPatch,
        ...(payload.patient_user_email !== undefined
          ? { patientUserEmail: payload.patient_user_email }
          : {}),
        ...(payload.baseline_weight_kg !== undefined
          ? { baselineWeightKg: payload.baseline_weight_kg }
          : {}),
        ...(payload.baseline_height_cm !== undefined
          ? { baselineHeightCm: payload.baseline_height_cm }
          : {}),
        ...(payload.conditions !== undefined
          ? { conditions: payload.conditions }
          : {}),
        ...(payload.athlete_profile !== undefined
          ? { athleteProfile: payload.athlete_profile }
          : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
        ...(payload.consent_shared !== undefined
          ? { consentShared: payload.consent_shared }
          : {}),
        ...(payload.consent_date !== undefined
          ? { consentDate: payload.consent_date }
          : {}),
        ...(payload.dietitian_name !== undefined
          ? { dietitianName: payload.dietitian_name }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(patients.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    await writeAuditLog({
      actorEmail: auth.email,
      action: "patient.update",
      targetType: "Patient",
      targetLabel: row.mrn,
      details: row.id,
    });
    return NextResponse.json(serializePatient(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    if (!(await canManagePatient(auth.userId, auth.email, id))) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const [row] = await db
      .delete(patients)
      .where(eq(patients.id, id))
      .returning({ id: patients.id, mrn: patients.mrn });
    if (!row) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    await writeAuditLog({
      actorEmail: auth.email,
      action: "patient.delete",
      targetType: "Patient",
      targetLabel: row.mrn,
      details: row.id,
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
