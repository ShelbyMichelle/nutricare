import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { maybeBeginMfa } from "@/lib/mfa.server";
import { sendVerificationCode } from "@/lib/email-verification";
import { comparePassword } from "@/lib/password";
import {
  checkRateLimit,
  clientKey,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { users } from "@/lib/schema";
import { LoginSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const payload = LoginSchema.parse(body);
    const email = payload.email.toLowerCase().trim();

    const limited = checkRateLimit(clientKey(request, `login:${email}`), {
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!limited.ok) return rateLimitResponse(limited.retryAfterSec);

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

    if (!user.emailVerified) {
      const delivery = await sendVerificationCode(user.id, user.email);
      return NextResponse.json(
        {
          detail: delivery.sent
            ? "Verify your email before signing in. A code has been sent."
            : "Verify your email before signing in. The code could not be sent; try resending shortly.",
          email_verification_required: true,
        },
        { status: 403 },
      );
    }

    const result = await maybeBeginMfa(request, user);
    return result.response;
  } catch (error) {
    return jsonError(error);
  }
}
