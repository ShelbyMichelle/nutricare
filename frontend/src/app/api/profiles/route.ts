import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { requireUserRoute, isUnauthorizedResponse } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { serializeProfile } from "@/lib/patient-serialize";
import { userProfiles } from "@/lib/schema";

const CreateSchema = z.object({
  user_id: z.union([z.number(), z.string()]),
  user_email: z.string().email(),
  full_name: z.string().nullable().optional(),
  role_selected: z.string().optional(),
  phone: z.string().nullable().optional(),
  clinic_name: z.string().nullable().optional(),
  district: z.string().nullable().optional(),
  professional_title: z.string().nullable().optional(),
  license_number: z.string().nullable().optional(),
  supervisor_name: z.string().nullable().optional(),
  consent_privacy: z.boolean().optional(),
  consent_date: z.string().nullable().optional(),
  consent_version: z.string().nullable().optional(),
  onboarded: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;

    const userIdRaw = request.nextUrl.searchParams.get("user_id");
    const userId = userIdRaw ? Number(userIdRaw) : NaN;

    const rows = Number.isFinite(userId)
      ? await db
          .select()
          .from(userProfiles)
          .where(eq(userProfiles.userId, userId))
          .orderBy(desc(userProfiles.createdAt))
          .limit(20)
      : await db
          .select()
          .from(userProfiles)
          .orderBy(desc(userProfiles.createdAt))
          .limit(500);

    return NextResponse.json({ items: rows.map(serializeProfile) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;

    const payload = CreateSchema.parse(await request.json());
    const userId = Number(payload.user_id);
    if (!Number.isFinite(userId)) {
      return NextResponse.json({ detail: "Invalid user_id" }, { status: 400 });
    }

    const [row] = await db
      .insert(userProfiles)
      .values({
        id: crypto.randomUUID(),
        userId,
        userEmail: payload.user_email,
        fullName: payload.full_name ?? null,
        roleSelected: payload.role_selected ?? "professional",
        phone: payload.phone ?? null,
        clinicName: payload.clinic_name ?? null,
        district: payload.district ?? null,
        professionalTitle: payload.professional_title ?? null,
        licenseNumber: payload.license_number ?? null,
        supervisorName: payload.supervisor_name ?? null,
        consentPrivacy: payload.consent_privacy ?? false,
        consentDate: payload.consent_date ?? null,
        consentVersion: payload.consent_version ?? null,
        onboarded: payload.onboarded ?? false,
      })
      .returning();

    return NextResponse.json(serializeProfile(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
