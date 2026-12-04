import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit.server";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { issuePasswordResetToken } from "@/lib/password-reset";
import {
  checkRateLimit,
  clientKey,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { users } from "@/lib/schema";

const ForgotPasswordSchema = z.object({
  email: z.email().max(320),
});

const GENERIC_RESPONSE = {
  detail:
    "If an account exists with that email, you'll receive a password reset link shortly.",
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const payload = ForgotPasswordSchema.parse(body);
    const email = payload.email.toLowerCase().trim();

    const limited = checkRateLimit(clientKey(request, `forgot:${email}`), {
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!limited.ok) return rateLimitResponse(limited.retryAfterSec);

    const [user] = await db
      .select({
        id: users.id,
        hashedPassword: users.hashedPassword,
      })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    // Only issue a reset token for accounts that can use email/password login.
    // Always return the same generic response either way.
    if (user?.hashedPassword) {
      await issuePasswordResetToken(user.id, email);
    }

    await writeAuditLog({
      actorEmail: email,
      action: "auth.password_reset_request",
      targetType: "User",
      targetLabel: email,
      details: user?.hashedPassword ? "token_issued" : "no_password_account",
    });

    return NextResponse.json(GENERIC_RESPONSE);
  } catch (error) {
    return jsonError(error);
  }
}
