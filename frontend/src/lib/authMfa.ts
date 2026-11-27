import { login } from "@/lib/api";
import { saveAuth, type AuthResponse } from "@/lib/auth";
import { loginHref, sanitizeReturnTo } from "@/lib/authReturnTo";
import {
  finishSignIn,
  MfaError,
  signInWithProvider,
} from "@/lib/authMfaFlow";

/**
 * MFA / social handoff helpers for auth pages.
 */

export type MfaChallenge = {
  mfa_required: true;
  mfa_session_token?: string;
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

/** Continue after an MFA challenge was stored (e.g. Google redirect). */
export async function continueMfa(
  result: { mfa_session_token?: string },
  returnTo: string,
) {
  if (!result.mfa_session_token) {
    throw new MfaError("MFA session is missing. Sign in again.", 401);
  }
  const target = `/mfa?mfa_session_token=${encodeURIComponent(result.mfa_session_token)}&returnTo=${encodeURIComponent(sanitizeReturnTo(returnTo))}`;
  // Full navigation so /mfa resumes with a clean auth bootstrap.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional hard redirect
  window.location.href = target;
}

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

/**
 * Complete Google OAuth after the GIS access-token popup.
 * May return an MFA challenge instead of a full session.
 */
export async function completeGoogleAccessToken(
  accessToken: string,
): Promise<LoginWithMfaResult> {
  const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api";
  const response = await fetch(`${API_URL}/auth/google`, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ access_token: accessToken }),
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
        : "Unable to sign in with Google",
    );
  }

  if (isMfaChallenge(data)) {
    return data;
  }

  saveAuth(data);
  return data;
}

/** Finish Google sign-in: MFA challenge → /mfa, else hard redirect. */
export async function completeGoogleAccessTokenAndRedirect(
  accessToken: string,
  returnTo: string,
) {
  const result = await completeGoogleAccessToken(accessToken);
  if (isMfaChallenge(result)) {
    await continueMfa(result, returnTo);
    return;
  }
  finishSignIn(result.access_token, returnTo);
}

export { login };
