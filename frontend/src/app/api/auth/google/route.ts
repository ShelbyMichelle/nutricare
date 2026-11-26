import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { verifyGoogleCredential } from "@/lib/google";
import { generateToken } from "@/lib/jwt";
import { users } from "@/lib/schema";
import { attachSessionCookie } from "@/lib/session-cookie";
import { toPublicUser } from "@/lib/users";
import { GoogleAuthSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const payload = GoogleAuthSchema.parse(body);
    const profile = await verifyGoogleCredential(payload);

    const email = profile.email.toLowerCase().trim();
    const googleSub = profile.sub;

    let [user] = await db
      .select()
      .from(users)
      .where(eq(users.googleId, googleSub))
      .limit(1);

    if (!user) {
      [user] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
    }

    if (!user) {
      [user] = await db
        .insert(users)
        .values({
          email,
          googleId: googleSub,
          fullName: profile.name,
          avatarUrl: profile.picture,
        })
        .returning();
    } else {
      const [updated] = await db
        .update(users)
        .set({
          googleId: user.googleId ?? googleSub,
          fullName: user.fullName || profile.name || null,
          avatarUrl: user.avatarUrl || profile.picture || null,
        })
        .where(eq(users.id, user.id))
        .returning();
      user = updated;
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
    const message =
      error instanceof Error ? error.message : "Invalid Google credential";
    const status = message.includes("not configured") ? 503 : 401;
    return NextResponse.json({ detail: message }, { status });
  }
}
