import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { canAccessProgrammes } from "@/lib/programme-kpis.server";
import { getWorkspaceProfile, isAdminUser } from "@/lib/patient-access";
import { programmeTargets, programmes } from "@/lib/schema";
import { requirePremiumRoute } from "@/lib/subscription-access";

const UpdateSchema = z.object({
  name: z.string().min(1).optional(),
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

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const profile = await getWorkspaceProfile(auth.userId);
    if (!canAccessProgrammes(profile?.roleSelected, admin)) {
      return NextResponse.json({ detail: "Programme access required" }, { status: 403 });
    }
    const { id } = await params;
    const [row] = await db.select().from(programmes).where(eq(programmes.id, id)).limit(1);
    if (!row) {
      return NextResponse.json({ detail: "Programme not found" }, { status: 404 });
    }
    const targets = await db
      .select()
      .from(programmeTargets)
      .where(eq(programmeTargets.programmeId, id));
    return NextResponse.json({
      ...serialize(row),
      targets: targets.map((target) => ({
        id: target.id,
        programme_id: target.programmeId,
        metric_key: target.metricKey,
        label: target.label,
        target_value: target.targetValue,
        unit: target.unit,
        period_start: target.periodStart,
        period_end: target.periodEnd,
        notes: target.notes,
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const profile = await getWorkspaceProfile(auth.userId);
    if (!canAccessProgrammes(profile?.roleSelected, admin)) {
      return NextResponse.json({ detail: "Programme access required" }, { status: 403 });
    }
    const { id } = await params;
    const payload = UpdateSchema.parse(await request.json());
    const [row] = await db
      .update(programmes)
      .set({
        ...(payload.name != null ? { name: payload.name.trim() } : {}),
        ...(payload.description !== undefined
          ? { description: payload.description }
          : {}),
        ...(payload.organization_name !== undefined
          ? { organizationName: payload.organization_name }
          : {}),
        ...(payload.clinic_id !== undefined ? { clinicId: payload.clinic_id } : {}),
        ...(payload.district !== undefined ? { district: payload.district } : {}),
        ...(payload.start_date !== undefined ? { startDate: payload.start_date } : {}),
        ...(payload.end_date !== undefined ? { endDate: payload.end_date } : {}),
        ...(payload.status != null ? { status: payload.status } : {}),
        ...(payload.challenges !== undefined ? { challenges: payload.challenges } : {}),
        ...(payload.recommendations !== undefined
          ? { recommendations: payload.recommendations }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(programmes.id, id))
      .returning();
    if (!row) {
      return NextResponse.json({ detail: "Programme not found" }, { status: 404 });
    }
    return NextResponse.json(serialize(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const profile = await getWorkspaceProfile(auth.userId);
    if (!canAccessProgrammes(profile?.roleSelected, admin)) {
      return NextResponse.json({ detail: "Programme access required" }, { status: 403 });
    }
    const { id } = await params;
    await db.delete(programmeTargets).where(eq(programmeTargets.programmeId, id));
    await db.delete(programmes).where(eq(programmes.id, id));
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
