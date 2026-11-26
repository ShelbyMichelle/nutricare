import { login, loginWithGoogleAccessToken } from "@/lib/api";
import { saveAuth, type AuthResponse } from "@/lib/auth";
import { loginHref, sanitizeReturnTo } from "@/lib/authReturnTo";
import { MfaError, signInWithProvider } from "@/lib/authMfaFlow";

/**
 * Base44 MFA / social handoff helpers.
 *
 * NutriCare does not yet expose `/api/apps/:id/auth/mfa/*`. Email/password and
 * Google OAuth go through `/api/auth/*`. `loginWithMfa` still understands an
 * `mfa_required` response shape so the login page can hand off to `MfaFlow`.
 */

export type MfaChallenge = {
  mfa_required: true;
  mfa_session_token?: string;
  /** enroll = forced setup; otherwise verify existing factors */
  next_step?: "enroll" | "verify" | string;
  mfa_methods?: Array<"totp" | "sms" | string>;
  methods?: Array<"totp" | "sms" | string>;
  phone_hint?: string | null;
  [key: string]: unknown;
};

export type LoginWithMfaResult = AuthResponse | MfaChallenge;

export function isMfaChallenge(
  result: LoginWithMfaResult,
): result is MfaChallenge {
  return (
    typeof result === "object" &&
    result !== null &&
    "mfa_required" in result &&
    (result as MfaChallenge).mfa_required === true
  );
}

export async function loginWithMfa(
  email: string,
  password: string,
): Promise<LoginWithMfaResult> {
  const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api";
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  let data: LoginWithMfaResult & { detail?: string };
  try {
    data = (await response.json()) as LoginWithMfaResult & { detail?: string };
  } catch {
    throw new Error(`Request failed (${response.status})`);
  }

  if (!response.ok) {
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : "Invalid email or password",
    );
  }

  if (isMfaChallenge(data)) {
    return data;
  }

  saveAuth(data);
  return data;
}

export async function continueMfa(
  _result: { mfa_session_token?: string },
  _returnTo: string,
): Promise<never> {
  throw new MfaError(
    "MFA is not configured for NutriCare. Use email/password or Google sign-in.",
    501,
  );
}

/** provider: "google" | "microsoft" | "facebook" | "apple" */
export async function loginWithSocial(
  provider: "google" | "microsoft" | "facebook" | "apple",
  returnTo: string,
) {
  if (provider === "google") {
    window.location.assign(loginHref(sanitizeReturnTo(returnTo)));
    return;
  }
  return signInWithProvider(provider, returnTo);
}

export function loginWithGoogle(returnTo: string) {
  return loginWithSocial("google", returnTo);
}

/** Complete Google OAuth after the GIS access-token popup. */
export async function completeGoogleAccessToken(accessToken: string) {
  const result = await loginWithGoogleAccessToken(accessToken);
  saveAuth(result);
  return result;
}

/** Kept for call sites that still import the plain login helper. */
export { login };
