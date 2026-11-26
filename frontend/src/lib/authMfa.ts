import { login, loginWithGoogleAccessToken } from "@/lib/api";
import { saveAuth, type AuthResponse } from "@/lib/auth";
import { loginHref, sanitizeReturnTo } from "@/lib/authReturnTo";
import { MfaError, signInWithProvider } from "@/lib/authMfaFlow";

/**
 * Base44 MFA / social handoff helpers.
 *
 * NutriCare does not use Base44 MFA (`/api/apps/:id/auth/mfa/*`). Email/password
 * and Google OAuth go through `/api/auth/*`. These exports keep call-site names
 * working while MFA remains unimplemented.
 */

export async function loginWithMfa(
  email: string,
  password: string,
): Promise<AuthResponse> {
  const result = await login({ email, password });
  saveAuth(result);
  return result;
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
