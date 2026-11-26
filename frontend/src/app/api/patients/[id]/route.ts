import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { serializePatient } from "@/lib/patient-serialize";
import { patients } from "@/lib/schema";

const UpdateSchema = z.object({
  mrn: z.string().min(1).optional(),
  full_name: z.string().min(1).optional(),
  sex: z.string().nullable().optional(),
  dob: z.string().nullable().optional(),
  age_years: z.number().nullable().optional(),
  phone: z.string().nullable().optional(),
  guardian: z.string().nullable().optional(),
  district: z.string().nullable().optional(),
  clinic_name: z.string().nullable().optional(),
  patient_user_email: z.string().nullable().optional(),
  baseline_weight_kg: z.number().nullable().optional(),
  baseline_height_cm: z.number().nullable().optional(),
  conditions: z.array(z.string()).optional(),
  notes: z.string().nullable().optional(),
  status: z.string().optional(),
  consent_shared: z.boolean().optional(),
  consent_date: z.string().nullable().optional(),
  dietitian_name: z.string().nullable().optional(),
  dietitian_email: z.string().nullable().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const [row] = await db
    .select()
    .from(patients)
    .where(eq(patients.id, id))
    .limit(1);
  if (!row) {
    return NextResponse.json({ detail: "Not found" }, { status: 404 });
  }
  return NextResponse.json(serializePatient(row));
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const payload = UpdateSchema.parse(await request.json());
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
          : {}),
        ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
        ...(payload.guardian !== undefined
          ? { guardian: payload.guardian }
          : {}),
        ...(payload.district !== undefined
          ? { district: payload.district }
          : {}),
        ...(payload.clinic_name !== undefined
          ? { clinicName: payload.clinic_name }
          : {}),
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
        ...(payload.dietitian_email !== undefined
          ? { dietitianEmail: payload.dietitian_email }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(patients.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return NextResponse.json(serializePatient(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  await db.delete(patients).where(eq(patients.id, id));
  return new NextResponse(null, { status: 204 });
}
