import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit.server";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { issuePasswordResetToken } from "@/lib/password-reset";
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

/** Invite a colleague: create/ensure account and email a set-password link. */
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
    let created = false;

    if (user) {
      // Resend invite only — do not silently downgrade an existing admin.
      if (payload.role === "admin" && user.role !== "admin") {
        const [updated] = await db
          .update(users)
          .set({ role: "admin" })
          .where(eq(users.id, user.id))
          .returning();
        user = updated;
      }
    } else {
      const [createdUser] = await db
        .insert(users)
        .values({
          email,
          role: payload.role,
          hashedPassword: null,
          emailVerified: true,
        })
        .returning();
      user = createdUser;
      created = true;

      await db.insert(userProfiles).values({
        id: crypto.randomUUID(),
        userId: user.id,
        userEmail: email,
        roleSelected: "professional",
        fullName: null,
        onboarded: false,
      });
    }

    const issued = await issuePasswordResetToken(user.id, email, {
      purpose: "invite",
    });

    await writeAuditLog({
      actorEmail: auth.email,
      actorRole: "admin",
      action: created ? "user.invite" : "user.invite_resend",
      targetType: "User",
      targetLabel: email,
      details: issued.emailed ? "email_sent" : "email_failed",
    });

    return NextResponse.json(
      {
        ...toPublicUser(user),
        id: String(user.id),
        invited: true,
        email_sent: issued.emailed,
        detail: issued.emailed
          ? "Invitation email sent. The person can set a password from the link."
          : "Account prepared, but the invitation email could not be sent. Check Resend configuration.",
      },
      { status: created ? 201 : 200 },
    );
  } catch (error) {
    return jsonError(error);
  }
}
