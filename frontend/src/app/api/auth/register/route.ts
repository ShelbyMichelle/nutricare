import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { sendVerificationCode } from "@/lib/email-verification";
import { users } from "@/lib/schema";
import { RegisterSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const payload = RegisterSchema.parse(body);
    const email = payload.email.toLowerCase().trim();

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { detail: "An account with this email already exists" },
        { status: 409 },
      );
    }

    const [user] = await db
      .insert(users)
      .values({
        email,
        hashedPassword: await hashPassword(payload.password),
        emailVerified: false,
      })
      .returning();
    const delivery = await sendVerificationCode(user.id, user.email);
    const sendFailureDetail =
      "reason" in delivery && delivery.reason === "missing_config"
        ? "Your account was created, but email is not configured on the server (RESEND_API_KEY / EMAIL_FROM). Ask the administrator to set these in Vercel, then resend the code."
        : "Your account was created, but the email could not be sent. Check Resend (API key, verified from-address/domain), then try resending the code.";
    return NextResponse.json({
      verification_required: true,
      email_sent: delivery.sent,
      detail: delivery.sent
        ? "Enter the verification code sent to your email."
        : sendFailureDetail,
    }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
