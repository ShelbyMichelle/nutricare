import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import {
  canAccessProgrammes,
  computeProgrammeKpis,
} from "@/lib/programme-kpis.server";
import {
  getViewableClinicIds,
  getWorkspaceProfile,
  isAdminUser,
} from "@/lib/patient-access";
import { requirePremiumRoute } from "@/lib/subscription-access";

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const profile = await getWorkspaceProfile(auth.userId);
    if (!canAccessProgrammes(profile?.roleSelected, admin)) {
      return NextResponse.json({ detail: "Programme access required" }, { status: 403 });
    }

    const params = request.nextUrl.searchParams;
    const snapshot = await computeProgrammeKpis({
      programmeId: params.get("programme_id"),
      clinicId: params.get("clinic_id"),
      district: params.get("district"),
      from: params.get("from"),
      to: params.get("to"),
      viewableClinicIds: admin ? null : await getViewableClinicIds(auth.userId),
      userEmail: auth.email,
      isAdmin: admin,
    });
    return NextResponse.json(snapshot);
  } catch (error) {
    return jsonError(error);
  }
}
