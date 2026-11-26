import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { passwordResetTokens, users } from "@/lib/schema";

const RESET_TOKEN_TTL_MS = 1000 * 60 * 60; // 1 hour

export function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createRawResetToken() {
  return randomBytes(32).toString("hex");
}

export function getResetTokenExpiry(from = new Date()) {
  return new Date(from.getTime() + RESET_TOKEN_TTL_MS);
}

export function getAppOrigin() {
  return (
    process.env.APP_ORIGIN ||
    process.env.NEXT_PUBLIC_APP_ORIGIN ||
    "http://localhost:3000"
  );
}

export async function issuePasswordResetToken(userId: number) {
  const rawToken = createRawResetToken();
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = getResetTokenExpiry();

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

  if (process.env.NODE_ENV !== "production") {
    console.info(`[password-reset] Reset link for user ${userId}: ${resetUrl}`);
  }

  // Email delivery can be wired later. For now the token is stored securely
  // and the link is logged in development.
  return { rawToken, resetUrl, expiresAt };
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
    .set({ hashedPassword: await hashPassword(newPassword) })
    .where(eq(users.id, tokenRow.userId));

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
