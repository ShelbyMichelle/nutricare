import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit.server";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { bumpSessionVersion, generateToken } from "@/lib/jwt";
import { comparePassword, hashPassword } from "@/lib/password";
import { users } from "@/lib/schema";
import { attachSessionCookie } from "@/lib/session-cookie";
import { toPublicUser } from "@/lib/users";

const Schema = z.object({
  new_password: z.string().min(8).max(128),
  current_password: z.string().min(1).max(128).optional(),
});

/**
 * Authenticated set/change password.
 * Google/invite accounts (no password yet) may set one without a current password.
 * Accounts that already have a password must prove the current one.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;

    const payload = Schema.parse(await request.json());
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, auth.userId))
      .limit(1);
    if (!user) {
      return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
    }

    if (user.hashedPassword) {
      if (!payload.current_password) {
        return NextResponse.json(
          { detail: "Current password is required" },
          { status: 400 },
        );
      }
      const valid = await comparePassword(
        payload.current_password,
        user.hashedPassword,
      );
      if (!valid) {
        return NextResponse.json(
          { detail: "Current password is incorrect" },
          { status: 400 },
        );
      }
    }

    const hashedPassword = await hashPassword(payload.new_password);
    const [updated] = await db
      .update(users)
      .set({ hashedPassword, emailVerified: true })
      .where(eq(users.id, user.id))
      .returning();

    const sessionVersion = await bumpSessionVersion(user.id);
    const accessToken = await generateToken({
      userId: updated.id,
      email: updated.email,
      sessionVersion,
    });

    await writeAuditLog({
      actorEmail: user.email,
      action: user.hashedPassword ? "auth.password_change" : "auth.password_set",
      targetType: "User",
      targetLabel: user.email,
    });

    const response = NextResponse.json({
      access_token: accessToken,
      token_type: "bearer",
      user: {
        ...toPublicUser(updated),
        has_password: true,
      },
      detail: user.hashedPassword
        ? "Password updated"
        : "Password set — you can now sign in with email and password",
    });
    return attachSessionCookie(response, accessToken);
  } catch (error) {
    return jsonError(error);
  }
}
