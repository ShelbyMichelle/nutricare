import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { generateToken } from "@/lib/jwt";
import { hashPassword } from "@/lib/password";
import { users } from "@/lib/schema";
import { attachSessionCookie } from "@/lib/session-cookie";
import { toPublicUser } from "@/lib/users";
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
      })
      .returning();

    const accessToken = await generateToken({
      userId: user.id,
      email: user.email,
    });

    const response = NextResponse.json(
      {
        access_token: accessToken,
        token_type: "bearer",
        user: toPublicUser(user),
      },
      { status: 201 },
    );

    return attachSessionCookie(response, accessToken);
  } catch (error) {
    return jsonError(error);
  }
}
