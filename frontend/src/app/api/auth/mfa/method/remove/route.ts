import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import {
  readMfaSessionToken,
  removeMethod,
  resolveChallenge,
} from "@/lib/mfa.server";

const Schema = z.object({
  method: z.enum(["totp"]).default("totp"),
  code: z.string().min(6).max(8),
  proof_method: z.enum(["totp"]).default("totp"),
  mfa_session_token: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = Schema.parse(await request.json());
    const challenge = await resolveChallenge(
      readMfaSessionToken(request, body.mfa_session_token),
      { requireManageGrant: true },
    );
    const result = await removeMethod(
      challenge,
      body.method,
      body.code.replace(/\s/g, ""),
      body.proof_method,
    );
    return NextResponse.json(result);
  } catch (error) {
    return jsonError(error);
  }
}
