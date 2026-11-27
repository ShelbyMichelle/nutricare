import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import {
  readMfaSessionToken,
  resolveChallenge,
  verifySignInFactor,
} from "@/lib/mfa.server";

const Schema = z.object({
  code: z.string().min(6).max(8),
  method: z.enum(["totp"]).default("totp"),
  remember_device: z.boolean().optional(),
  mfa_session_token: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = Schema.parse(await request.json());
    const challenge = await resolveChallenge(
      readMfaSessionToken(request, body.mfa_session_token),
    );
    return await verifySignInFactor(
      challenge,
      body.method,
      body.code.replace(/\s/g, ""),
      Boolean(body.remember_device),
    );
  } catch (error) {
    return jsonError(error);
  }
}
