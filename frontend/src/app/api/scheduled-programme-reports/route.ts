import { and, asc, inArray, or, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { REPORT_TYPES } from "@/lib/programme-metrics";
import { canAccessProgrammes } from "@/lib/programme-kpis.server";
import {
  getViewableClinicIds,
  getWorkspaceProfile,
  isAdminUser,
} from "@/lib/patient-access";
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

const CreateSchema = z.object({
  name: z.string().min(1),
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

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const profile = await getWorkspaceProfile(auth.userId);
    if (!canAccessProgrammes(profile?.roleSelected, admin)) {
      return NextResponse.json({ detail: "Programme access required" }, { status: 403 });
    }

    const filters = [];
    if (!admin) {
      const clinicIds = await getViewableClinicIds(auth.userId);
      const own = sql`lower(coalesce(${scheduledProgrammeReports.createdByEmail}, '')) = ${auth.email.toLowerCase()}`;
      filters.push(
        clinicIds.length
          ? or(inArray(scheduledProgrammeReports.clinicId, clinicIds), own)
          : own,
      );
    }

    const rows = await db
      .select()
      .from(scheduledProgrammeReports)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(asc(scheduledProgrammeReports.name));
    return NextResponse.json({ items: rows.map(serializeSchedule) });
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
    const frequency = (payload.frequency ?? "monthly") as ScheduleFrequency;
    const [row] = await db
      .insert(scheduledProgrammeReports)
      .values({
        id: crypto.randomUUID(),
        name: payload.name.trim(),
        programmeId: payload.programme_id || null,
        clinicId: payload.clinic_id || profile?.clinicId || null,
        district: payload.district || null,
        reportType: payload.report_type ?? "donor_pack",
        frequency,
        periodMode: (payload.period_mode ?? "previous_month") as PeriodMode,
        format: payload.format ?? "both",
        recipients: payload.recipients ?? [auth.email.toLowerCase()],
        active: payload.active ?? true,
        nextRunAt: nextRunAt(frequency),
        createdByEmail: auth.email.toLowerCase(),
      })
      .returning();
    return NextResponse.json(serializeSchedule(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
