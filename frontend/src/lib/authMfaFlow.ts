import { loginHref, sanitizeReturnTo } from "@/lib/authReturnTo";

/**
 * Base44 app MFA flow (challenge, enrollment, factor management).
 *
 * NutriCare has no `/api/apps/<id>/auth/mfa/*` backend yet. These exports keep
 * the Base44 call-site surface so the MFA UI can run; runtime calls throw 501
 * until a real MFA API is wired.
 */

export class MfaError extends Error {
  status: number;
  retryAfter: number | null;

  constructor(
    message: string,
    status: number,
    retryAfter: number | null = null,
  ) {
    super(message);
    this.name = "MfaError";
    this.status = status;
    this.retryAfter = retryAfter;
  }

  /** Challenge/grant gone — sign in again. 409 is concurrent/last-method (no link). */
  get mustSignInAgain() {
    return this.status === 401;
  }
}

function notConfigured(): never {
  throw new MfaError(
    "MFA is not configured for NutriCare. Use email/password or Google sign-in.",
    501,
  );
}

export type MfaSignInResult = {
  access_token?: string;
  mfa_management_token?: string;
};

export type MfaStatus = {
  methods: string[];
  phone_hint?: string | null;
};

export type MfaAuthenticatorSetup = {
  qr_code?: string;
  secret?: string;
  secret_formatted?: string;
  [key: string]: unknown;
};

export type MfaResumeResult =
  | { access_token: string; mfa_required?: false }
  | {
      mfa_required: true;
      access_token?: undefined;
      mfa_session_token?: string;
      next_step?: string;
      mfa_methods?: string[];
      phone_hint?: string | null;
    };

export type MfaSession = {
  verify: (
    code: string,
    method: "totp" | "sms",
    rememberDevice?: boolean,
  ) => Promise<MfaSignInResult>;
  sendSignInCode: () => Promise<unknown>;
  setupAuthenticator: () => Promise<MfaAuthenticatorSetup>;
  confirmAuthenticator: (
    code: string,
    rememberDevice?: boolean,
  ) => Promise<MfaSignInResult>;
  sendPhoneCode: (phoneNumber: string) => Promise<unknown>;
  confirmPhone: (
    code: string,
    rememberDevice?: boolean,
  ) => Promise<MfaSignInResult>;
  status: () => Promise<MfaStatus>;
  sendProofCode: () => Promise<unknown>;
  removeMethod: (
    method: string,
    code: string,
    proofMethod: string,
  ) => Promise<unknown>;
  forgetDevices: (code: string, proofMethod: string) => Promise<unknown>;
};

export function mfaSession(_challenge: {
  mfa_session_token?: string;
}): MfaSession {
  return {
    verify: () => notConfigured(),
    sendSignInCode: () => notConfigured(),
    setupAuthenticator: () => notConfigured(),
    confirmAuthenticator: () => notConfigured(),
    sendPhoneCode: () => notConfigured(),
    confirmPhone: () => notConfigured(),
    status: () => notConfigured(),
    sendProofCode: () => notConfigured(),
    removeMethod: () => notConfigured(),
    forgetDevices: () => notConfigured(),
  };
}

export async function signInToManageMfa(
  _email: string,
  _password: string,
): Promise<MfaResumeResult & { mfa_required: true }> {
  return notConfigured();
}

/**
 * Resume an in-flight MFA challenge (e.g. after Google redirect with
 * `?mfa_code=`). Returns a completed access token, an MFA challenge, or null
 * when there is nothing to resume (settings entry point).
 */
export async function resumeMfa(): Promise<MfaResumeResult | null> {
  return null;
}

export async function loadSignInOptions() {
  const googleConfigured = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);
  return {
    name: process.env.NEXT_PUBLIC_APP_NAME ?? "NutriCare",
    auth_config: {
      mfa_policy: "off" as const,
      use_workspace_sso: false,
      enable_google_login: googleConfigured,
      enable_username_password: true,
      enable_microsoft_login: false,
      enable_facebook_login: false,
      enable_apple_login: false,
      enable_sso_login: false,
    },
    organization_id: null as string | null,
    methods: ["password", "google"] as const,
  };
}

export async function signInWithProvider(
  provider: "google" | "microsoft" | "facebook" | "apple" | "sso",
  returnTo: string,
  _options: { manage?: boolean } = {},
) {
  if (provider !== "google") {
    throw new MfaError(
      `${provider} sign-in is not available. Use Google or email/password.`,
      501,
    );
  }
  window.location.assign(loginHref(sanitizeReturnTo(returnTo)));
}

export function finishSignIn(accessToken: string, returnTo: string) {
  if (
    new URLSearchParams(window.location.search).get("popup") === "1" &&
    window.opener
  ) {
    window.opener.postMessage(
      { access_token: accessToken },
      window.location.origin,
    );
    window.close();
    return;
  }
  window.location.href = sanitizeReturnTo(returnTo);
}
