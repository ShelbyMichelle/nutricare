import { SignJWT, jwtVerify, type JWTPayload } from "jose";

const JWT_SECRET = process.env.JWT_SECRET || "dev-nutricare-jwt-secret-change-in-production";
const secretKey = new TextEncoder().encode(JWT_SECRET);

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface TokenPayload extends JWTPayload {
  userId: number;
  email: string;
}

export async function generateToken(payload: Omit<TokenPayload, keyof JWTPayload>) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(secretKey);
}

export async function verifyToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey);
    if (typeof payload.userId !== "number" || typeof payload.email !== "string") {
      return null;
    }
    return payload as TokenPayload;
  } catch {
    return null;
  }
}
