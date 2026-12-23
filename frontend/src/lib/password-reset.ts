import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { bumpSessionVersion } from "@/lib/jwt";
import { hashPassword } from "@/lib/password";
import { passwordResetTokens, users } from "@/lib/schema";

const RESET_TOKEN_TTL_MS = 1000 * 60 * 60; // 1 hour
const INVITE_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export type PasswordLinkPurpose = "reset" | "invite" | "set";

export function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createRawResetToken() {
  return randomBytes(32).toString("hex");
}

export function getResetTokenExpiry(from = new Date(), ttlMs = RESET_TOKEN_TTL_MS) {
  return new Date(from.getTime() + ttlMs);
}

export function getAppOrigin() {
  return (
    process.env.APP_ORIGIN ||
    process.env.NEXT_PUBLIC_APP_ORIGIN ||
    "http://localhost:3000"
  );
}

function emailCopy(purpose: PasswordLinkPurpose, resetUrl: string) {
  if (purpose === "invite") {
    return {
      subject: "You're invited to OfficialCare",
      text: [
        "You have been invited to OfficialCare.",
        "",
        "Open this link to set your password and activate your account (expires in 7 days):",
        resetUrl,
        "",
        "If you did not expect this invitation, you can ignore this email.",
      ].join("\n"),
      html: `
        <p>You have been invited to OfficialCare.</p>
        <p><a href="${resetUrl}" style="display:inline-block;padding:12px 20px;background:#166534;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">Set your password</a></p>
        <p style="color:#666;font-size:14px">Or copy this link into your browser:<br/><a href="${resetUrl}">${resetUrl}</a></p>
        <p style="color:#666;font-size:14px">This link expires in 7 days. If you did not expect this invitation, you can ignore this email.</p>
      `.trim(),
    };
  }
  if (purpose === "set") {
    return {
      subject: "Set your OfficialCare password",
      text: [
        "Set a password for your OfficialCare account.",
        "",
        `Open this link to choose a password (expires in 1 hour):`,
        resetUrl,
        "",
        "If you did not request this, you can ignore this email.",
      ].join("\n"),
      html: `
        <p>Set a password for your OfficialCare account.</p>
        <p><a href="${resetUrl}" style="display:inline-block;padding:12px 20px;background:#166534;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">Set password</a></p>
        <p style="color:#666;font-size:14px">Or copy this link into your browser:<br/><a href="${resetUrl}">${resetUrl}</a></p>
        <p style="color:#666;font-size:14px">This link expires in 1 hour. If you did not request this, you can ignore this email.</p>
      `.trim(),
    };
  }
  return {
    subject: "Reset your OfficialCare password",
    text: [
      "We received a request to reset your OfficialCare password.",
      "",
      `Open this link to choose a new password (expires in 1 hour):`,
      resetUrl,
      "",
      "If you did not request this, you can ignore this email.",
    ].join("\n"),
    html: `
      <p>We received a request to reset your OfficialCare password.</p>
      <p><a href="${resetUrl}" style="display:inline-block;padding:12px 20px;background:#166534;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">Reset password</a></p>
      <p style="color:#666;font-size:14px">Or copy this link into your browser:<br/><a href="${resetUrl}">${resetUrl}</a></p>
      <p style="color:#666;font-size:14px">This link expires in 1 hour. If you did not request this, you can ignore this email.</p>
    `.trim(),
  };
}

export async function issuePasswordResetToken(
  userId: number,
  email: string,
  options?: { purpose?: PasswordLinkPurpose; ttlMs?: number },
) {
  const purpose = options?.purpose ?? "reset";
  const ttlMs =
    options?.ttlMs ??
    (purpose === "invite" ? INVITE_TOKEN_TTL_MS : RESET_TOKEN_TTL_MS);
  const rawToken = createRawResetToken();
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = getResetTokenExpiry(new Date(), ttlMs);

  // Invalidate any unused tokens for this user.
  await db
    .update(passwordResetTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(passwordResetTokens.userId, userId),
        isNull(passwordResetTokens.usedAt),
      ),
    );

  await db.insert(passwordResetTokens).values({
    userId,
    tokenHash,
    expiresAt,
  });

  const resetUrl = `${getAppOrigin()}/reset-password?token=${rawToken}`;
  const copy = emailCopy(purpose, resetUrl);

  const emailResult = await sendEmail({
    to: email,
    subject: copy.subject,
    text: copy.text,
    html: copy.html,
  });

  if (!emailResult.sent) {
    console.error(`[password-reset] Failed to email ${purpose} link for user ${userId}`);
  } else if (emailResult.development) {
    console.info(`[password-reset] Dev ${purpose} link for user ${userId}: ${resetUrl}`);
  }

  return { rawToken, resetUrl, expiresAt, emailed: emailResult.sent, purpose };
}

export async function resetPasswordWithToken(rawToken: string, newPassword: string) {
  const tokenHash = hashResetToken(rawToken);
  const now = new Date();

  const [tokenRow] = await db
    .select()
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.tokenHash, tokenHash),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, now),
      ),
    )
    .limit(1);

  if (!tokenRow) {
    throw new Error("This reset link is invalid or has expired");
  }

  await db
    .update(users)
    .set({
      hashedPassword: await hashPassword(newPassword),
      emailVerified: true,
    })
    .where(eq(users.id, tokenRow.userId));

  // Drop outstanding sessions after a password reset/set.
  await bumpSessionVersion(tokenRow.userId);

  await db
    .update(passwordResetTokens)
    .set({ usedAt: now })
    .where(eq(passwordResetTokens.id, tokenRow.id));

  // Invalidate any other unused tokens for this user.
  await db
    .update(passwordResetTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(passwordResetTokens.userId, tokenRow.userId),
        isNull(passwordResetTokens.usedAt),
      ),
    );

  return { userId: tokenRow.userId };
}
