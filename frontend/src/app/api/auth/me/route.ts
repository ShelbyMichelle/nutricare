import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { generateToken } from "@/lib/jwt";
import { readRequestUser } from "@/lib/request-user";
import { users } from "@/lib/schema";
import { attachSessionCookie } from "@/lib/session-cookie";
import { toPublicUser } from "@/lib/users";

export async function GET(request: NextRequest) {
  try {
    const claims = await readRequestUser(request);
    if (!claims) {
      return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, claims.userId))
      .limit(1);

    if (!user) {
      return NextResponse.json({ detail: "User not found" }, { status: 401 });
    }

    const accessToken = await generateToken({
      userId: user.id,
      email: user.email,
      sessionVersion: user.sessionVersion ?? 0,
    });

    const publicUser = toPublicUser(user);
    const response = NextResponse.json({
      access_token: accessToken,
      token_type: "bearer",
      user: publicUser,
    });
    response.headers.set("Cache-Control", "private, no-store");
    return attachSessionCookie(response, accessToken);
  } catch (error) {
    console.error("[auth/me] failed:", error);
    return NextResponse.json({ detail: "Failed to fetch session" }, { status: 500 });
  }
}
