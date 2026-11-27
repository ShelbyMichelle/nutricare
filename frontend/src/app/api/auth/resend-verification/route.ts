import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { sendVerificationCode } from "@/lib/email-verification";
import { users } from "@/lib/schema";

const ResendSchema = z.object({ email: z.email().max(320) });

export async function POST(request: NextRequest) {
  try {
    const { email: input } = ResendSchema.parse(await request.json());
    const email = input.toLowerCase().trim();
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (user && !user.emailVerified) await sendVerificationCode(user.id, user.email);
    return NextResponse.json({ detail: "If the account needs verification, a code has been sent." });
  } catch (error) {
    return jsonError(error);
  }
}
