import { asc, desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { serializePatient } from "@/lib/patient-serialize";
import { patients } from "@/lib/schema";

const CreateSchema = z.object({
  mrn: z.string().min(1),
  full_name: z.string().min(1),
  sex: z.string().optional(),
  dob: z.string().optional(),
  age_years: z.number().optional(),
  phone: z.string().optional(),
  guardian: z.string().optional(),
  district: z.string().optional(),
  clinic_name: z.string().optional(),
  patient_user_email: z.string().optional(),
  baseline_weight_kg: z.number().optional(),
  baseline_height_cm: z.number().optional(),
  conditions: z.array(z.string()).optional(),
  notes: z.string().optional(),
  status: z.string().optional(),
  consent_shared: z.boolean().optional(),
  consent_date: z.string().optional(),
  dietitian_name: z.string().optional(),
  dietitian_email: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const sort = request.nextUrl.searchParams.get("sort") ?? "-created_at";
  const dietitianEmail = request.nextUrl.searchParams.get("dietitian_email");
  const status = request.nextUrl.searchParams.get("status");
  const order = sort.startsWith("-")
    ? desc(patients.createdAt)
    : asc(patients.createdAt);

  let rows = await db.select().from(patients).orderBy(order);
  if (dietitianEmail) {
    rows = rows.filter((row) => row.dietitianEmail === dietitianEmail);
  }
  if (status) {
    rows = rows.filter((row) => row.status === status);
  }

  return NextResponse.json({ items: rows.map(serializePatient) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(patients)
      .values({
        id: crypto.randomUUID(),
        mrn: payload.mrn,
        fullName: payload.full_name,
        sex: payload.sex,
        dob: payload.dob,
        ageYears: payload.age_years,
        phone: payload.phone,
        guardian: payload.guardian,
        district: payload.district,
        clinicName: payload.clinic_name,
        patientUserEmail: payload.patient_user_email,
        baselineWeightKg: payload.baseline_weight_kg,
        baselineHeightCm: payload.baseline_height_cm,
        conditions: payload.conditions ?? [],
        notes: payload.notes,
        status: payload.status ?? "active",
        consentShared: payload.consent_shared ?? false,
        consentDate: payload.consent_date,
        dietitianName: payload.dietitian_name,
        dietitianEmail: payload.dietitian_email,
      })
      .returning();
    return NextResponse.json(serializePatient(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
