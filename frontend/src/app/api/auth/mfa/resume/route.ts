import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import {
  buildChallengePayload,
  getUserById,
  isTrustedDevice,
  issueFullSession,
  readMfaSessionToken,
  resolveChallenge,
} from "@/lib/mfa.server";
import { readRequestUser } from "@/lib/request-user";

/**
 * Resume an in-flight MFA challenge (`?mfa_session_token=` / header),
 * or return null when `/mfa` is opened as the settings entry point.
 */
export async function GET(request: NextRequest) {
  try {
    const raw = readMfaSessionToken(request);
    if (raw) {
      const challenge = await resolveChallenge(raw);
      const user = await getUserById(challenge.userId);
      if (!user) {
        return NextResponse.json(
          { detail: "Your sign-in expired. Sign in again." },
          { status: 401 },
        );
      }
      if (await isTrustedDevice(request, user.id)) {
        return issueFullSession(user);
      }
      const payload = await buildChallengePayload(
        user.id,
        raw,
        challenge.purpose as "sign_in" | "manage" | "enroll",
      );
      return NextResponse.json(payload);
    }

    // Already signed in with a normal session — settings entry (no challenge).
    const claims = await readRequestUser(request);
    if (claims) {
      return NextResponse.json(null);
    }

    return NextResponse.json(null);
  } catch (error) {
    return jsonError(error);
  }
}
