import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { verifyEmailCode } from "@/lib/email-verification";
import { generateToken } from "@/lib/jwt";
import { users } from "@/lib/schema";
import { attachSessionCookie } from "@/lib/session-cookie";
import { toPublicUser } from "@/lib/users";

const VerifySchema = z.object({ email: z.email().max(320), code: z.string().regex(/^\d{6}$/) });

export async function POST(request: NextRequest) {
  try {
    const payload = VerifySchema.parse(await request.json());
    const email = payload.email.toLowerCase().trim();
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user || user.emailVerified || !(await verifyEmailCode(user.id, payload.code))) {
      return NextResponse.json({ detail: "Invalid or expired verification code" }, { status: 400 });
    }
    const token = await generateToken({
      userId: user.id,
      email: user.email,
      sessionVersion: user.sessionVersion ?? 0,
    });
    const response = NextResponse.json({
      access_token: token,
      token_type: "bearer",
      user: toPublicUser({ ...user, emailVerified: true }),
    });
    return attachSessionCookie(response, token);
  } catch (error) {
    return jsonError(error);
  }
}
