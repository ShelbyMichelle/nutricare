import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import {
  buildChallengePayload,
  createChallenge,
} from "@/lib/mfa.server";
import { comparePassword } from "@/lib/password";
import { users } from "@/lib/schema";
import { LoginSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const payload = LoginSchema.parse(await request.json());
    const email = payload.email.toLowerCase().trim();

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user?.hashedPassword) {
      return NextResponse.json(
        { detail: "Invalid email or password" },
        { status: 401 },
      );
    }

    const valid = await comparePassword(payload.password, user.hashedPassword);
    if (!valid) {
      return NextResponse.json(
        { detail: "Invalid email or password" },
        { status: 401 },
      );
    }

    // Always manage purpose: MfaFlow enrolls if no factors, then elevates grant.
    const { rawToken } = await createChallenge(user.id, "manage");
    const body = await buildChallengePayload(user.id, rawToken, "manage");
    return NextResponse.json(body);
  } catch (error) {
    return jsonError(error);
  }
}
