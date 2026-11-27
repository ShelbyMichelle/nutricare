import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import {
  getMfaStatus,
  readMfaSessionToken,
  resolveChallenge,
} from "@/lib/mfa.server";

export async function GET(request: NextRequest) {
  try {
    const challenge = await resolveChallenge(readMfaSessionToken(request), {
      requireManageGrant: true,
    });
    return NextResponse.json(await getMfaStatus(challenge.userId));
  } catch (error) {
    return jsonError(error);
  }
}
