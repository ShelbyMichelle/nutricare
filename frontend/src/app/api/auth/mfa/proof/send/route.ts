import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import {
  issueSmsCode,
  readMfaSessionToken,
  resolveChallenge,
} from "@/lib/mfa.server";

const Schema = z.object({
  mfa_session_token: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = Schema.parse(await request.json().catch(() => ({})));
    const challenge = await resolveChallenge(
      readMfaSessionToken(request, body.mfa_session_token),
      { requireManageGrant: true },
    );
    const result = await issueSmsCode(challenge, "proof");
    return NextResponse.json(result);
  } catch (error) {
    return jsonError(error);
  }
}
