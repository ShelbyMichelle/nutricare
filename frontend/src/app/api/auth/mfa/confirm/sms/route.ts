import { NextResponse } from "next/server";

/** SMS MFA is not supported — authenticator app (TOTP) only. */
export async function POST() {
  return NextResponse.json(
    {
      detail:
        "SMS multi-factor authentication is not available. Use an authenticator app.",
    },
    { status: 501 },
  );
}
