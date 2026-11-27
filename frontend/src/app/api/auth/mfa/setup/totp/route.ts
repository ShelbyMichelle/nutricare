import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import {
  getUserById,
  readMfaSessionToken,
  resolveChallenge,
  setupTotp,
} from "@/lib/mfa.server";

const Schema = z.object({
  mfa_session_token: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = Schema.parse(await request.json().catch(() => ({})));
    const challenge = await resolveChallenge(
      readMfaSessionToken(request, body.mfa_session_token),
    );
    const user = await getUserById(challenge.userId);
    if (!user) {
      return NextResponse.json(
        { detail: "Your sign-in expired. Sign in again." },
        { status: 401 },
      );
    }
    const setup = await setupTotp(challenge, user.email);
    return NextResponse.json(setup);
  } catch (error) {
    return jsonError(error);
  }
}
