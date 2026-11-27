import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import {
  issueSmsCode,
  isPlausiblePhoneLocal,
  readMfaSessionToken,
  resolveChallenge,
} from "@/lib/mfa.server";

const Schema = z.object({
  phone: z.string().min(7).max(20),
  mfa_session_token: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = Schema.parse(await request.json());
    const phone = body.phone.replace(/[^\d+]/g, "");
    if (!isPlausiblePhoneLocal(phone)) {
      return NextResponse.json(
        { detail: "Invalid phone number. Please check the number and try again." },
        { status: 400 },
      );
    }
    const challenge = await resolveChallenge(
      readMfaSessionToken(request, body.mfa_session_token),
    );
    const result = await issueSmsCode(challenge, "setup", phone);
    return NextResponse.json(result);
  } catch (error) {
    return jsonError(error);
  }
}
