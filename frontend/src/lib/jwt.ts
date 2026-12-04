import { eq } from "drizzle-orm";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";

const JWT_SECRET = process.env.JWT_SECRET || "dev-nutricare-jwt-secret-change-in-production";
const secretKey = new TextEncoder().encode(JWT_SECRET);

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface TokenPayload extends JWTPayload {
  userId: number;
  email: string;
  /** Must match users.session_version or the token is rejected. */
  sessionVersion: number;
}

export type SessionClaims = {
  userId: number;
  email: string;
  sessionVersion: number;
};

export async function generateToken(payload: SessionClaims) {
  return new SignJWT({
    userId: payload.userId,
    email: payload.email,
    sessionVersion: payload.sessionVersion,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(secretKey);
}

export async function verifyToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey);
    if (
      typeof payload.userId !== "number" ||
      typeof payload.email !== "string"
    ) {
      return null;
    }
    const sessionVersion =
      typeof payload.sessionVersion === "number" ? payload.sessionVersion : 0;

    const [row] = await db
      .select({ sessionVersion: users.sessionVersion })
      .from(users)
      .where(eq(users.id, payload.userId))
      .limit(1);
    if (!row || row.sessionVersion !== sessionVersion) {
      return null;
    }

    return {
      ...(payload as TokenPayload),
      sessionVersion,
    };
  } catch {
    return null;
  }
}

/** Bump so all outstanding JWTs for this user fail verification. */
export async function bumpSessionVersion(userId: number) {
  const [row] = await db
    .select({ sessionVersion: users.sessionVersion })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const next = (row?.sessionVersion ?? 0) + 1;
  await db
    .update(users)
    .set({ sessionVersion: next })
    .where(eq(users.id, userId));
  return next;
}
