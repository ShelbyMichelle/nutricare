import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { canAccessProgrammes } from "@/lib/programme-kpis.server";
import {
  getViewableClinicIds,
  getWorkspaceProfile,
  isAdminUser,
} from "@/lib/patient-access";
import { programmes } from "@/lib/schema";
import { requirePremiumRoute } from "@/lib/subscription-access";

const CreateSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  organization_name: z.string().optional().nullable(),
  clinic_id: z.string().optional().nullable(),
  district: z.string().optional().nullable(),
  start_date: z.string().optional().nullable(),
  end_date: z.string().optional().nullable(),
  status: z.string().optional(),
  challenges: z.string().optional().nullable(),
  recommendations: z.string().optional().nullable(),
});

function serialize(row: typeof programmes.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    organization_name: row.organizationName,
    clinic_id: row.clinicId,
    district: row.district,
    start_date: row.startDate,
    end_date: row.endDate,
    status: row.status,
    challenges: row.challenges,
    recommendations: row.recommendations,
    created_by_email: row.createdByEmail,
    created_date: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const profile = await getWorkspaceProfile(auth.userId);
    if (!canAccessProgrammes(profile?.roleSelected, admin)) {
      return NextResponse.json({ detail: "Programme access required" }, { status: 403 });
    }

    const status = request.nextUrl.searchParams.get("status");
    const filters = [];
    if (status) filters.push(eq(programmes.status, status));
    if (!admin) {
      const clinicIds = await getViewableClinicIds(auth.userId);
      const own = sql`lower(coalesce(${programmes.createdByEmail}, '')) = ${auth.email.toLowerCase()}`;
      filters.push(
        clinicIds.length
          ? or(inArray(programmes.clinicId, clinicIds), own)
          : own,
      );
    }

    const rows = await db
      .select()
      .from(programmes)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(asc(programmes.name));
    return NextResponse.json({ items: rows.map(serialize) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const profile = await getWorkspaceProfile(auth.userId);
    if (!canAccessProgrammes(profile?.roleSelected, admin)) {
      return NextResponse.json({ detail: "Programme access required" }, { status: 403 });
    }
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(programmes)
      .values({
        id: crypto.randomUUID(),
        name: payload.name.trim(),
        description: payload.description ?? null,
        organizationName: payload.organization_name ?? null,
        clinicId: payload.clinic_id || profile?.clinicId || null,
        district: payload.district ?? null,
        startDate: payload.start_date ?? null,
        endDate: payload.end_date ?? null,
        status: payload.status ?? "active",
        challenges: payload.challenges ?? null,
        recommendations: payload.recommendations ?? null,
        createdByEmail: auth.email.toLowerCase(),
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
