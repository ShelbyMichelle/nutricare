import { asc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { canAccessProgrammes } from "@/lib/programme-kpis.server";
import { PROGRAMME_METRIC_KEYS } from "@/lib/programme-metrics";
import { getWorkspaceProfile, isAdminUser } from "@/lib/patient-access";
import { programmeTargets, programmes } from "@/lib/schema";
import { requirePremiumRoute } from "@/lib/subscription-access";

const CreateSchema = z.object({
  programme_id: z.string().min(1),
  metric_key: z.enum(PROGRAMME_METRIC_KEYS),
  label: z.string().min(1),
  target_value: z.number().positive(),
  unit: z.string().optional().nullable(),
  period_start: z.string().optional().nullable(),
  period_end: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

function serialize(row: typeof programmeTargets.$inferSelect) {
  return {
    id: row.id,
    programme_id: row.programmeId,
    metric_key: row.metricKey,
    label: row.label,
    target_value: row.targetValue,
    unit: row.unit,
    period_start: row.periodStart,
    period_end: row.periodEnd,
    notes: row.notes,
    created_date: row.createdAt.toISOString(),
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
    const programmeId = request.nextUrl.searchParams.get("programme_id");
    if (!programmeId) {
      return NextResponse.json({ detail: "programme_id is required" }, { status: 400 });
    }
    const rows = await db
      .select()
      .from(programmeTargets)
      .where(eq(programmeTargets.programmeId, programmeId))
      .orderBy(asc(programmeTargets.label));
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
    const [programme] = await db
      .select({ id: programmes.id })
      .from(programmes)
      .where(eq(programmes.id, payload.programme_id))
      .limit(1);
    if (!programme) {
      return NextResponse.json({ detail: "Programme not found" }, { status: 404 });
    }
    const [row] = await db
      .insert(programmeTargets)
      .values({
        id: crypto.randomUUID(),
        programmeId: payload.programme_id,
        metricKey: payload.metric_key,
        label: payload.label.trim(),
        targetValue: payload.target_value,
        unit: payload.unit ?? "count",
        periodStart: payload.period_start ?? null,
        periodEnd: payload.period_end ?? null,
        notes: payload.notes ?? null,
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
