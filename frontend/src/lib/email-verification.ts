import { createHmac, randomInt } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { emailVerificationCodes, users } from "@/lib/schema";

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_WAIT_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

function hashCode(userId: number, code: string) {
  const secret = process.env.JWT_SECRET || "dev-nutricare-jwt-secret-change-in-production";
  return createHmac("sha256", secret).update(`${userId}:${code}`).digest("hex");
}

export async function sendVerificationCode(userId: number, email: string) {
  const [latest] = await db.select().from(emailVerificationCodes)
    .where(and(eq(emailVerificationCodes.userId, userId), isNull(emailVerificationCodes.consumedAt)))
    .orderBy(emailVerificationCodes.createdAt).limit(1);
  if (latest && Date.now() - latest.createdAt.getTime() < RESEND_WAIT_MS) {
    return { sent: false, throttled: true };
  }

  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const now = new Date();
  await db.update(emailVerificationCodes).set({ consumedAt: now })
    .where(and(eq(emailVerificationCodes.userId, userId), isNull(emailVerificationCodes.consumedAt)));
  await db.insert(emailVerificationCodes).values({
    userId,
    codeHash: hashCode(userId, code),
    expiresAt: new Date(now.getTime() + CODE_TTL_MS),
  });

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[email-verification] Code for ${email}: ${code}`);
      return { sent: true, development: true };
    }
    console.error("[email-verification] RESEND_API_KEY and EMAIL_FROM must be configured");
    return { sent: false, throttled: false };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Verify your NutriCare email",
        text: `Your NutriCare verification code is ${code}. It expires in 10 minutes.`,
        html: `<p>Your NutriCare verification code is:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${code}</p><p>It expires in 10 minutes.</p>`,
      }),
    });
    if (!response.ok) {
      console.error("[email-verification] Email provider rejected the message:", response.status);
      return { sent: false, throttled: false };
    }
    return { sent: true, development: false };
  } catch (error) {
    console.error("[email-verification] Email provider request failed:", error);
    return { sent: false, throttled: false };
  }
}

export async function verifyEmailCode(userId: number, code: string) {
  const now = new Date();
  const [record] = await db.select().from(emailVerificationCodes)
    .where(and(
      eq(emailVerificationCodes.userId, userId),
      isNull(emailVerificationCodes.consumedAt),
      gt(emailVerificationCodes.expiresAt, now),
    )).orderBy(emailVerificationCodes.createdAt).limit(1);
  if (!record || record.attempts >= MAX_ATTEMPTS) return false;

  if (record.codeHash !== hashCode(userId, code)) {
    await db.update(emailVerificationCodes).set({ attempts: record.attempts + 1 })
      .where(eq(emailVerificationCodes.id, record.id));
    return false;
  }

  await db.update(emailVerificationCodes).set({ consumedAt: now })
    .where(eq(emailVerificationCodes.id, record.id));
  await db.update(users).set({ emailVerified: true }).where(eq(users.id, userId));
  return true;
}
