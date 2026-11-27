import { NextResponse } from "next/server";

/** SMS proof codes are not used — authenticator app (TOTP) only. */
export async function POST() {
  return NextResponse.json(
    {
      detail:
        "SMS multi-factor authentication is not available. Use an authenticator app.",
    },
    { status: 501 },
  );
}
