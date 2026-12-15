import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { REPORT_TYPES } from "@/lib/programme-metrics";
import { canAccessProgrammes } from "@/lib/programme-kpis.server";
import { getWorkspaceProfile, isAdminUser } from "@/lib/patient-access";
import { scheduledProgrammeReports } from "@/lib/schema";
import {
  nextRunAt,
  serializeSchedule,
  type PeriodMode,
  type ScheduleFrequency,
} from "@/lib/scheduled-reports.server";
import { requirePremiumRoute } from "@/lib/subscription-access";

const reportTypeValues = REPORT_TYPES.map((item) => item.value) as [
  string,
  ...string[],
];

const UpdateSchema = z.object({
  name: z.string().min(1).optional(),
  programme_id: z.string().optional().nullable(),
  clinic_id: z.string().optional().nullable(),
  district: z.string().optional().nullable(),
  report_type: z.enum(reportTypeValues).optional(),
  frequency: z.enum(["weekly", "monthly"]).optional(),
  period_mode: z
    .enum(["previous_week", "previous_month", "rolling_30"])
    .optional(),
  format: z.enum(["excel", "email", "both"]).optional(),
  recipients: z.array(z.string().email()).optional(),
  active: z.boolean().optional(),
});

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
    const [row] = await db
      .select()
      .from(scheduledProgrammeReports)
      .where(eq(scheduledProgrammeReports.id, id))
      .limit(1);
    if (!row) {
      return NextResponse.json({ detail: "Schedule not found" }, { status: 404 });
    }
    return NextResponse.json(serializeSchedule(row));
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
    const frequency = payload.frequency as ScheduleFrequency | undefined;
    const [row] = await db
      .update(scheduledProgrammeReports)
      .set({
        ...(payload.name != null ? { name: payload.name.trim() } : {}),
        ...(payload.programme_id !== undefined
          ? { programmeId: payload.programme_id }
          : {}),
        ...(payload.clinic_id !== undefined ? { clinicId: payload.clinic_id } : {}),
        ...(payload.district !== undefined ? { district: payload.district } : {}),
        ...(payload.report_type ? { reportType: payload.report_type } : {}),
        ...(frequency ? { frequency, nextRunAt: nextRunAt(frequency) } : {}),
        ...(payload.period_mode
          ? { periodMode: payload.period_mode as PeriodMode }
          : {}),
        ...(payload.format ? { format: payload.format } : {}),
        ...(payload.recipients ? { recipients: payload.recipients } : {}),
        ...(payload.active != null ? { active: payload.active } : {}),
        updatedAt: new Date(),
      })
      .where(eq(scheduledProgrammeReports.id, id))
      .returning();
    if (!row) {
      return NextResponse.json({ detail: "Schedule not found" }, { status: 404 });
    }
    return NextResponse.json(serializeSchedule(row));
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
    await db
      .delete(scheduledProgrammeReports)
      .where(eq(scheduledProgrammeReports.id, id));
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
