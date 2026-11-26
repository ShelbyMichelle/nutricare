import { loginHref, sanitizeReturnTo } from "@/lib/authReturnTo";

/**
 * Base44 app MFA flow (challenge, enrollment, factor management).
 *
 * NutriCare has no `/api/apps/<id>/auth/mfa/*` backend. These exports keep the
 * Base44 call-site surface so MFA UI can be ported later; runtime calls throw
 * or redirect to normal Google/email sign-in.
 */

export class MfaError extends Error {
  status: number;
  retryAfter: number | null;

  constructor(message: string, status: number, retryAfter: number | null = null) {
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

export type MfaSession = {
  verify: (
    code: string,
    method: "totp" | "sms",
    rememberDevice?: boolean,
  ) => Promise<never>;
  sendSignInCode: () => Promise<never>;
  setupAuthenticator: () => Promise<never>;
  confirmAuthenticator: (
    code: string,
    rememberDevice?: boolean,
  ) => Promise<never>;
  sendPhoneCode: (phoneNumber: string) => Promise<never>;
  confirmPhone: (code: string, rememberDevice?: boolean) => Promise<never>;
  status: () => Promise<never>;
  sendProofCode: () => Promise<never>;
  removeMethod: (
    method: string,
    code: string,
    proofMethod: string,
  ) => Promise<never>;
  forgetDevices: (code: string, proofMethod: string) => Promise<never>;
};

export function mfaSession(_challenge: { mfa_session_token?: string }): MfaSession {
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

export function signInToManageMfa(_email: string, _password: string) {
  return notConfigured();
}

export function resumeMfa(): Promise<null> {
  return Promise.resolve(null);
}

export async function loadSignInOptions() {
  return {
    auth_config: {
      mfa_policy: "off" as const,
      use_workspace_sso: false,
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
