import { asc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import {
  normalizeClinicName,
  serializeClinic,
} from "@/lib/clinic-tenancy";
import { db } from "@/lib/db";
import { isAdminUser } from "@/lib/patient-access";
import { clinics } from "@/lib/schema";

const CreateSchema = z.object({
  name: z.string().min(1),
  district: z.string().nullable().optional(),
  active: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const activeOnly = request.nextUrl.searchParams.get("active") !== "0";

    if (admin) {
      let rows = await db.select().from(clinics).orderBy(asc(clinics.name));
      if (activeOnly) rows = rows.filter((row) => row.active);
      return NextResponse.json({ items: rows.map(serializeClinic) });
    }

    // Authenticated users can list active clinics for onboarding picker
    const rows = await db
      .select()
      .from(clinics)
      .where(eq(clinics.active, true))
      .orderBy(asc(clinics.name));
    return NextResponse.json({ items: rows.map(serializeClinic) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    if (!(await isAdminUser(auth.userId))) {
      return NextResponse.json({ detail: "Administrator access only" }, { status: 403 });
    }
    const payload = CreateSchema.parse(await request.json());
    const name = payload.name.trim().replace(/\s+/g, " ");
    const normalized = normalizeClinicName(name);
    if (!normalized) {
      return NextResponse.json({ detail: "Clinic name is required" }, { status: 400 });
    }
    const [row] = await db
      .insert(clinics)
      .values({
        id: crypto.randomUUID(),
        name,
        normalizedName: normalized,
        district: payload.district ?? null,
        active: payload.active ?? true,
      })
      .returning();
    return NextResponse.json(serializeClinic(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
