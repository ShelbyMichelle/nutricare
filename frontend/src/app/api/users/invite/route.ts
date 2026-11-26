import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { userProfiles, users } from "@/lib/schema";
import { toPublicUser } from "@/lib/users";

const InviteSchema = z.object({
  email: z.string().email().max(320),
  role: z.enum(["user", "admin"]).default("user"),
});

async function assertAdmin(userId: number) {
  const [account] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (account?.role === "admin") return;

  const [profile] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);
  if (profile?.roleSelected !== "admin") {
    return NextResponse.json({ detail: "Administrator access only" }, { status: 403 });
  }
}

/**
 * Invite stand-in: creates (or updates) the account with the requested platform
 * role. Email delivery is not wired yet — the invitee can register/sign in with
 * the same email (or use Google / password reset) to activate the account.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const denied = await assertAdmin(auth.userId);
    if (denied) return denied;

    const payload = InviteSchema.parse(await request.json());
    const email = payload.email.trim().toLowerCase();

    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    let user = existing;
    if (user) {
      const [updated] = await db
        .update(users)
        .set({ role: payload.role })
        .where(eq(users.id, user.id))
        .returning();
      user = updated;
    } else {
      const [created] = await db
        .insert(users)
        .values({
          email,
          role: payload.role,
          hashedPassword: null,
        })
        .returning();
      user = created;

      await db.insert(userProfiles).values({
        id: crypto.randomUUID(),
        userId: user.id,
        userEmail: email,
        roleSelected: "professional",
        fullName: null,
      });
    }

    return NextResponse.json(
      {
        ...toPublicUser(user),
        id: String(user.id),
        invited: true,
        detail:
          "Account prepared. Email invitation delivery is not connected yet — the person can sign in or reset their password with this email.",
      },
      { status: existing ? 200 : 201 },
    );
  } catch (error) {
    return jsonError(error);
  }
}
