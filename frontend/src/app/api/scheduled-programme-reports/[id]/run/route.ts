import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { canAccessProgrammes } from "@/lib/programme-kpis.server";
import {
  getViewableClinicIds,
  getWorkspaceProfile,
  isAdminUser,
} from "@/lib/patient-access";
import { runScheduledProgrammeReport } from "@/lib/run-scheduled-report.server";
import { serializeSchedule } from "@/lib/scheduled-reports.server";
import { requirePremiumRoute } from "@/lib/subscription-access";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const profile = await getWorkspaceProfile(auth.userId);
    if (!canAccessProgrammes(profile?.roleSelected, admin)) {
      return NextResponse.json({ detail: "Programme access required" }, { status: 403 });
    }
    const { id } = await params;
    const result = await runScheduledProgrammeReport({
      scheduleId: id,
      force: true,
      viewableClinicIds: admin ? null : await getViewableClinicIds(auth.userId),
      userEmail: auth.email,
      isAdmin: admin,
    });
    return NextResponse.json({
      schedule: serializeSchedule(result.schedule),
      snapshot: result.snapshot,
      email: result.email,
      period: result.period,
    });
  } catch (error) {
    return jsonError(error);
  }
}
