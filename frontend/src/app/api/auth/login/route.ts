import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { generateToken } from "@/lib/jwt";
import { comparePassword } from "@/lib/password";
import { users } from "@/lib/schema";
import { attachSessionCookie } from "@/lib/session-cookie";
import { toPublicUser } from "@/lib/users";
import { LoginSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const payload = LoginSchema.parse(body);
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

    const accessToken = await generateToken({
      userId: user.id,
      email: user.email,
    });

    const response = NextResponse.json({
      access_token: accessToken,
      token_type: "bearer",
      user: toPublicUser(user),
    });

    return attachSessionCookie(response, accessToken);
  } catch (error) {
    return jsonError(error);
  }
}
