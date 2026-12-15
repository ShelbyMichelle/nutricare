import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { canAccessProgrammes } from "@/lib/programme-kpis.server";
import { PROGRAMME_METRIC_KEYS } from "@/lib/programme-metrics";
import { getWorkspaceProfile, isAdminUser } from "@/lib/patient-access";
import { programmeTargets } from "@/lib/schema";
import { requirePremiumRoute } from "@/lib/subscription-access";

const UpdateSchema = z.object({
  metric_key: z.enum(PROGRAMME_METRIC_KEYS).optional(),
  label: z.string().min(1).optional(),
  target_value: z.number().positive().optional(),
  unit: z.string().optional().nullable(),
  period_start: z.string().optional().nullable(),
  period_end: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

type Params = { params: Promise<{ id: string }> };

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
    await db.delete(programmeTargets).where(eq(programmeTargets.id, id));
    return new NextResponse(null, { status: 204 });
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
      .update(programmeTargets)
      .set({
        ...(payload.metric_key ? { metricKey: payload.metric_key } : {}),
        ...(payload.label ? { label: payload.label.trim() } : {}),
        ...(payload.target_value != null
          ? { targetValue: payload.target_value }
          : {}),
        ...(payload.unit !== undefined ? { unit: payload.unit } : {}),
        ...(payload.period_start !== undefined
          ? { periodStart: payload.period_start }
          : {}),
        ...(payload.period_end !== undefined
          ? { periodEnd: payload.period_end }
          : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        updatedAt: new Date(),
      })
      .where(eq(programmeTargets.id, id))
      .returning();
    if (!row) {
      return NextResponse.json({ detail: "Target not found" }, { status: 404 });
    }
    return NextResponse.json({
      id: row.id,
      programme_id: row.programmeId,
      metric_key: row.metricKey,
      label: row.label,
      target_value: row.targetValue,
      unit: row.unit,
      period_start: row.periodStart,
      period_end: row.periodEnd,
      notes: row.notes,
    });
  } catch (error) {
    return jsonError(error);
  }
}
