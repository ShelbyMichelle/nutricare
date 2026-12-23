import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import * as OTPAuth from "otpauth";
import QRCode from "qrcode";
import { writeAuditLog } from "@/lib/audit.server";
import { db } from "@/lib/db";
import { generateToken } from "@/lib/jwt";
import {
  mfaChallenges,
  mfaFactors,
  mfaOtpCodes,
  mfaTrustedDevices,
  users,
  type MfaChallenge,
  type User,
} from "@/lib/schema";
import {
  attachSessionCookie,
  AUTH_COOKIE,
} from "@/lib/session-cookie";
import { toPublicUser } from "@/lib/users";

export const MFA_DEVICE_COOKIE = "mfa_device";
export const MFA_SESSION_HEADER = "x-mfa-session";

const CHALLENGE_TTL_MS = 1000 * 60 * 10; // 10 minutes
const OTP_TTL_MS = 1000 * 60 * 5; // 5 minutes
const DEVICE_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export type MfaPurpose = "sign_in" | "manage" | "enroll";
/** Authenticator app only — SMS MFA is not supported. */
export type MfaMethod = "totp";
export type MfaOtpPurpose = "sign_in" | "setup" | "proof";

export class MfaServerError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "MfaServerError";
    this.status = status;
  }
}

export function getMfaPolicy(): "off" | "optional" | "required" {
  const raw = (process.env.MFA_POLICY || "optional").toLowerCase();
  if (raw === "off" || raw === "required" || raw === "optional") return raw;
  return "optional";
}

export function hashToken(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

function createRawToken() {
  return randomBytes(32).toString("hex");
}

function safeEqualHex(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function maskPhone(e164: string) {
  const digits = e164.replace(/\D/g, "");
  if (digits.length < 4) return "***";
  const last = digits.slice(-2);
  const prefix = e164.startsWith("+")
    ? `+${digits.slice(0, Math.max(1, digits.length - 6))}`
    : digits.slice(0, 3);
  return `${prefix} *** **${last}`.replace(/\s+/g, " ").trim();
}

/** Length-only E.164 check (7–15 digits). */
export function isPlausiblePhoneLocal(fullPhone: string) {
  const digits = fullPhone.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export async function listEnabledFactors(userId: number) {
  return db
    .select()
    .from(mfaFactors)
    .where(and(eq(mfaFactors.userId, userId), eq(mfaFactors.enabled, true)));
}

export async function getFactorMethods(userId: number): Promise<MfaMethod[]> {
  const factors = await listEnabledFactors(userId);
  return factors
    .map((f) => f.method)
    .filter((m): m is MfaMethod => m === "totp");
}

/** @deprecated SMS MFA removed — always null. */
export async function getPhoneHint(_userId: number) {
  return null;
}

export async function createChallenge(
  userId: number,
  purpose: MfaPurpose,
): Promise<{ rawToken: string; challenge: MfaChallenge }> {
  const rawToken = createRawToken();
  const [challenge] = await db
    .insert(mfaChallenges)
    .values({
      tokenHash: hashToken(rawToken),
      userId,
      purpose,
      expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
    })
    .returning();
  return { rawToken, challenge };
}

export async function resolveChallenge(
  rawToken: string | null | undefined,
  opts: { allowConsumed?: boolean; requireManageGrant?: boolean } = {},
): Promise<MfaChallenge> {
  if (!rawToken) {
    throw new MfaServerError("MFA session is missing. Sign in again.", 401);
  }
  const [challenge] = await db
    .select()
    .from(mfaChallenges)
    .where(eq(mfaChallenges.tokenHash, hashToken(rawToken)))
    .limit(1);

  if (!challenge) {
    throw new MfaServerError("Your sign-in expired. Sign in again.", 401);
  }
  if (challenge.expiresAt.getTime() <= Date.now()) {
    throw new MfaServerError("Your sign-in expired. Sign in again.", 401);
  }
  if (challenge.consumedAt && !opts.allowConsumed) {
    throw new MfaServerError("Your sign-in expired. Sign in again.", 401);
  }
  if (opts.requireManageGrant && !challenge.managementGranted) {
    throw new MfaServerError("Your sign-in expired. Sign in again.", 401);
  }
  return challenge;
}

export function readMfaSessionToken(request: NextRequest, bodyToken?: string | null) {
  return (
    request.headers.get(MFA_SESSION_HEADER) ||
    bodyToken ||
    request.nextUrl.searchParams.get("mfa_session_token") ||
    null
  );
}

export async function buildChallengePayload(userId: number, rawToken: string, purpose: MfaPurpose) {
  const methods = await getFactorMethods(userId);
  const phoneHint = await getPhoneHint(userId);
  const nextStep =
    purpose === "enroll" || methods.length === 0 ? "enroll" : "verify";

  return {
    mfa_required: true as const,
    mfa_session_token: rawToken,
    next_step: nextStep,
    mfa_methods: methods.length ? methods : undefined,
    methods: methods.length ? methods : undefined,
    phone_hint: phoneHint,
  };
}

/**
 * After password/Google succeeds: trusted device → full session;
 * factors → MFA challenge; required policy + no factors → enroll; else session.
 */
export async function maybeBeginMfa(
  request: NextRequest,
  user: User,
): Promise<
  | { kind: "session"; response: NextResponse }
  | { kind: "challenge"; response: NextResponse }
> {
  const policy = getMfaPolicy();
  if (policy === "off") {
    return { kind: "session", response: await issueFullSession(user) };
  }

  if (await isTrustedDevice(request, user.id)) {
    return { kind: "session", response: await issueFullSession(user) };
  }

  const methods = await getFactorMethods(user.id);
  if (methods.length > 0) {
    const { rawToken } = await createChallenge(user.id, "sign_in");
    const payload = await buildChallengePayload(user.id, rawToken, "sign_in");
    return {
      kind: "challenge",
      response: NextResponse.json(payload),
    };
  }

  if (policy === "required") {
    const { rawToken } = await createChallenge(user.id, "enroll");
    const payload = await buildChallengePayload(user.id, rawToken, "enroll");
    return {
      kind: "challenge",
      response: NextResponse.json(payload),
    };
  }

  return { kind: "session", response: await issueFullSession(user) };
}

export async function issueFullSession(
  user: User,
  options: { rememberDevice?: boolean } = {},
) {
  const accessToken = await generateToken({
    userId: user.id,
    email: user.email,
    sessionVersion: user.sessionVersion ?? 0,
  });
  const response = NextResponse.json({
    access_token: accessToken,
    token_type: "bearer",
    user: toPublicUser(user),
  });

  attachSessionCookie(response, accessToken);

  if (options.rememberDevice) {
    await attachTrustedDeviceCookie(response, user.id);
  }

  await writeAuditLog({
    actorEmail: user.email,
    action: "auth.login",
    targetType: "User",
    targetLabel: user.email,
  });

  return response;
}

export async function completeSignInFromChallenge(
  challenge: MfaChallenge,
  rememberDevice: boolean,
) {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, challenge.userId))
    .limit(1);
  if (!user) {
    throw new MfaServerError("Your sign-in expired. Sign in again.", 401);
  }

  await db
    .update(mfaChallenges)
    .set({ consumedAt: new Date() })
    .where(eq(mfaChallenges.id, challenge.id));

  const accessToken = await generateToken({
    userId: user.id,
    email: user.email,
    sessionVersion: user.sessionVersion ?? 0,
  });
  const response = NextResponse.json({
    access_token: accessToken,
    token_type: "bearer",
    user: toPublicUser(user),
  });
  attachSessionCookie(response, accessToken);
  if (rememberDevice) {
    await attachTrustedDeviceCookie(response, user.id);
  }
  return response;
}

export async function grantManagement(challenge: MfaChallenge) {
  const [updated] = await db
    .update(mfaChallenges)
    .set({
      managementGranted: true,
      purpose: "manage",
      expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
    })
    .where(eq(mfaChallenges.id, challenge.id))
    .returning();

  return NextResponse.json({
    mfa_management_token: "granted",
    management_granted: true,
    challenge_id: updated.id,
  });
}

export async function setupTotp(challenge: MfaChallenge, userEmail: string) {
  const secret = new OTPAuth.Secret({ size: 20 });
  const totp = new OTPAuth.TOTP({
    issuer: process.env.NEXT_PUBLIC_APP_NAME ?? "OfficialCare",
    label: userEmail,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret,
  });

  await db
    .update(mfaChallenges)
    .set({ pendingTotpSecret: secret.base32 })
    .where(eq(mfaChallenges.id, challenge.id));

  const uri = totp.toString();
  const qrCode = await QRCode.toDataURL(uri, { margin: 1, width: 180 });
  const formatted = secret.base32.replace(/(.{4})/g, "$1 ").trim();

  return {
    qr_code: qrCode,
    secret: secret.base32,
    secret_formatted: formatted,
  };
}

export function verifyTotpCode(secretBase32: string, code: string) {
  const totp = new OTPAuth.TOTP({
    issuer: process.env.NEXT_PUBLIC_APP_NAME ?? "OfficialCare",
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });
  const delta = totp.validate({ token: code, window: 1 });
  return delta !== null;
}

export async function confirmTotp(
  challenge: MfaChallenge,
  code: string,
  rememberDevice: boolean,
) {
  const secret = challenge.pendingTotpSecret;
  if (!secret) {
    throw new MfaServerError("Authenticator setup has not been started.");
  }
  if (!verifyTotpCode(secret, code)) {
    throw new MfaServerError("Invalid code");
  }

  await upsertFactor(challenge.userId, "totp", { secret });
  await db
    .update(mfaChallenges)
    .set({ pendingTotpSecret: null })
    .where(eq(mfaChallenges.id, challenge.id));

  const [account] = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, challenge.userId))
    .limit(1);
  await writeAuditLog({
    actorEmail: account?.email,
    action: "mfa.enroll",
    targetType: "MfaFactor",
    targetLabel: "totp",
  });

  if (challenge.purpose === "manage" || challenge.managementGranted) {
    return grantManagement(challenge);
  }
  return completeSignInFromChallenge(challenge, rememberDevice);
}

export async function issueSmsCode(
  _challenge: MfaChallenge,
  _purpose: MfaOtpPurpose,
  _phoneOverride?: string | null,
): Promise<never> {
  throw new MfaServerError(
    "SMS multi-factor authentication is not available. Use an authenticator app.",
    501,
  );
}

export async function consumeSmsCode(
  challenge: MfaChallenge,
  purpose: MfaOtpPurpose,
  code: string,
) {
  const [row] = await db
    .select()
    .from(mfaOtpCodes)
    .where(
      and(
        eq(mfaOtpCodes.challengeId, challenge.id),
        eq(mfaOtpCodes.purpose, purpose),
        isNull(mfaOtpCodes.consumedAt),
        gt(mfaOtpCodes.expiresAt, new Date()),
      ),
    )
    .limit(1);

  if (!row || !safeEqualHex(row.codeHash, hashToken(code))) {
    throw new MfaServerError("Invalid code");
  }

  await db
    .update(mfaOtpCodes)
    .set({ consumedAt: new Date() })
    .where(eq(mfaOtpCodes.id, row.id));
}

export async function confirmSms(
  _challenge: MfaChallenge,
  _code: string,
  _rememberDevice: boolean,
): Promise<never> {
  throw new MfaServerError(
    "SMS multi-factor authentication is not available. Use an authenticator app.",
    501,
  );
}

export async function verifySignInFactor(
  challenge: MfaChallenge,
  method: MfaMethod,
  code: string,
  rememberDevice: boolean,
) {
  if (challenge.purpose === "enroll") {
    throw new MfaServerError("Complete enrollment before verifying.");
  }

  if (method !== "totp") {
    throw new MfaServerError(
      "SMS multi-factor authentication is not available. Use an authenticator app.",
      501,
    );
  }

  const [factor] = await db
    .select()
    .from(mfaFactors)
    .where(
      and(
        eq(mfaFactors.userId, challenge.userId),
        eq(mfaFactors.method, "totp"),
        eq(mfaFactors.enabled, true),
      ),
    )
    .limit(1);
  if (!factor?.secret || !verifyTotpCode(factor.secret, code)) {
    throw new MfaServerError("Invalid code");
  }

  if (challenge.purpose === "manage") {
    return grantManagement(challenge);
  }
  return completeSignInFromChallenge(challenge, rememberDevice);
}

async function upsertFactor(
  userId: number,
  method: MfaMethod,
  data: { secret?: string; phoneE164?: string; phoneHint?: string },
) {
  const [existing] = await db
    .select()
    .from(mfaFactors)
    .where(and(eq(mfaFactors.userId, userId), eq(mfaFactors.method, method)))
    .limit(1);

  if (existing) {
    await db
      .update(mfaFactors)
      .set({
        secret: data.secret ?? existing.secret,
        phoneE164: data.phoneE164 ?? existing.phoneE164,
        phoneHint: data.phoneHint ?? existing.phoneHint,
        enabled: true,
        updatedAt: new Date(),
      })
      .where(eq(mfaFactors.id, existing.id));
    return;
  }

  await db.insert(mfaFactors).values({
    userId,
    method,
    secret: data.secret ?? null,
    phoneE164: data.phoneE164 ?? null,
    phoneHint: data.phoneHint ?? null,
    enabled: true,
  });
}

export async function getMfaStatus(userId: number) {
  const methods = await getFactorMethods(userId);
  return {
    methods,
    phone_hint: await getPhoneHint(userId),
  };
}

export async function removeMethod(
  challenge: MfaChallenge,
  method: MfaMethod | string,
  code: string,
  proofMethod: MfaMethod | string,
) {
  if (!challenge.managementGranted && challenge.purpose !== "manage") {
    throw new MfaServerError("Your sign-in expired. Sign in again.", 401);
  }

  if (method !== "totp" || proofMethod !== "totp") {
    throw new MfaServerError(
      "SMS multi-factor authentication is not available. Use an authenticator app.",
      501,
    );
  }

  const [factor] = await db
    .select()
    .from(mfaFactors)
    .where(
      and(
        eq(mfaFactors.userId, challenge.userId),
        eq(mfaFactors.method, "totp"),
        eq(mfaFactors.enabled, true),
      ),
    )
    .limit(1);
  if (!factor?.secret || !verifyTotpCode(factor.secret, code)) {
    throw new MfaServerError("Invalid code");
  }

  const enabled = await getFactorMethods(challenge.userId);
  if (enabled.length <= 1 && getMfaPolicy() === "required") {
    throw new MfaServerError(
      "At least one multi-factor method is required.",
      409,
    );
  }

  await db
    .update(mfaFactors)
    .set({ enabled: false, updatedAt: new Date() })
    .where(
      and(
        eq(mfaFactors.userId, challenge.userId),
        eq(mfaFactors.method, method),
      ),
    );

  const [account] = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, challenge.userId))
    .limit(1);
  await writeAuditLog({
    actorEmail: account?.email,
    action: "mfa.remove",
    targetType: "MfaFactor",
    targetLabel: method,
  });

  return { ok: true };
}

export async function forgetDevices(
  challenge: MfaChallenge,
  code: string,
  proofMethod: MfaMethod | string = "totp",
) {
  if (!challenge.managementGranted && challenge.purpose !== "manage") {
    throw new MfaServerError("Your sign-in expired. Sign in again.", 401);
  }

  if (proofMethod !== "totp") {
    throw new MfaServerError(
      "SMS multi-factor authentication is not available. Use an authenticator app.",
      501,
    );
  }

  const [factor] = await db
    .select()
    .from(mfaFactors)
    .where(
      and(
        eq(mfaFactors.userId, challenge.userId),
        eq(mfaFactors.method, "totp"),
        eq(mfaFactors.enabled, true),
      ),
    )
    .limit(1);
  if (!factor?.secret || !verifyTotpCode(factor.secret, code)) {
    throw new MfaServerError("Invalid code");
  }

  await db
    .delete(mfaTrustedDevices)
    .where(eq(mfaTrustedDevices.userId, challenge.userId));

  return { ok: true };
}

export async function isTrustedDevice(request: NextRequest, userId: number) {
  const raw = request.cookies.get(MFA_DEVICE_COOKIE)?.value;
  if (!raw) return false;
  const [row] = await db
    .select()
    .from(mfaTrustedDevices)
    .where(
      and(
        eq(mfaTrustedDevices.userId, userId),
        eq(mfaTrustedDevices.tokenHash, hashToken(raw)),
        gt(mfaTrustedDevices.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return Boolean(row);
}

async function attachTrustedDeviceCookie(response: NextResponse, userId: number) {
  const raw = createRawToken();
  await db.insert(mfaTrustedDevices).values({
    userId,
    tokenHash: hashToken(raw),
    expiresAt: new Date(Date.now() + DEVICE_TTL_MS),
  });
  response.cookies.set(MFA_DEVICE_COOKIE, raw, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(DEVICE_TTL_MS / 1000),
  });
}

export async function getUserById(userId: number) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return user ?? null;
}

export function clearAuthCookieOnChallenge(response: NextResponse) {
  // Ensure MFA challenge responses do not leave a half-open session.
  response.cookies.set(AUTH_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
