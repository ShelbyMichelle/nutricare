import { saveAuth, type AuthResponse } from "@/lib/auth";
import type { MfaChallenge } from "@/lib/authMfa";
import { loginHref, sanitizeReturnTo } from "@/lib/authReturnTo";

/**
 * Client MFA flow — talks to `/api/auth/mfa/*`.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api";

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

  get mustSignInAgain() {
    return this.status === 401;
  }
}

export type MfaSignInResult = {
  access_token?: string;
  mfa_management_token?: string;
  token_type?: string;
  user?: AuthResponse["user"];
};

export type MfaStatus = {
  methods: string[];
  phone_hint?: string | null;
};

export type MfaAuthenticatorSetup = {
  qr_code?: string;
  secret?: string;
  secret_formatted?: string;
};

export type MfaResumeResult =
  | { access_token: string; mfa_required?: false; user?: AuthResponse["user"] }
  | MfaChallenge;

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

async function mfaFetch<T>(
  path: string,
  init: RequestInit & { sessionToken?: string } = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (init.sessionToken) {
    headers.set("X-MFA-Session", init.sessionToken);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  let data: T & { detail?: string } = {} as T & { detail?: string };
  try {
    data = (await response.json()) as T & { detail?: string };
  } catch {
    // empty body
  }

  if (!response.ok) {
    throw new MfaError(
      typeof data.detail === "string"
        ? data.detail
        : `Request failed (${response.status})`,
      response.status,
    );
  }

  return data;
}

function persistIfSession(result: MfaSignInResult) {
  if (result.access_token && result.user) {
    saveAuth({
      access_token: result.access_token,
      token_type: result.token_type ?? "bearer",
      user: result.user,
    });
  }
  return result;
}

export function mfaSession(challenge: {
  mfa_session_token?: string;
}): MfaSession {
  const token = challenge.mfa_session_token ?? "";

  return {
    verify: async (code, method, rememberDevice) =>
      persistIfSession(
        await mfaFetch<MfaSignInResult>("/auth/mfa/verify", {
          method: "POST",
          sessionToken: token,
          body: JSON.stringify({
            code,
            method,
            remember_device: Boolean(rememberDevice),
            mfa_session_token: token,
          }),
        }),
      ),

    sendSignInCode: () =>
      mfaFetch("/auth/mfa/send-sms", {
        method: "POST",
        sessionToken: token,
        body: JSON.stringify({ mfa_session_token: token }),
      }),

    setupAuthenticator: () =>
      mfaFetch<MfaAuthenticatorSetup>("/auth/mfa/setup/totp", {
        method: "POST",
        sessionToken: token,
        body: JSON.stringify({ mfa_session_token: token }),
      }),

    confirmAuthenticator: async (code, rememberDevice) =>
      persistIfSession(
        await mfaFetch<MfaSignInResult>("/auth/mfa/confirm/totp", {
          method: "POST",
          sessionToken: token,
          body: JSON.stringify({
            code,
            remember_device: Boolean(rememberDevice),
            mfa_session_token: token,
          }),
        }),
      ),

    sendPhoneCode: (phoneNumber) =>
      mfaFetch("/auth/mfa/setup/sms", {
        method: "POST",
        sessionToken: token,
        body: JSON.stringify({
          phone: phoneNumber,
          mfa_session_token: token,
        }),
      }),

    confirmPhone: async (code, rememberDevice) =>
      persistIfSession(
        await mfaFetch<MfaSignInResult>("/auth/mfa/confirm/sms", {
          method: "POST",
          sessionToken: token,
          body: JSON.stringify({
            code,
            remember_device: Boolean(rememberDevice),
            mfa_session_token: token,
          }),
        }),
      ),

    status: () =>
      mfaFetch<MfaStatus>("/auth/mfa/status", {
        method: "GET",
        sessionToken: token,
      }),

    sendProofCode: () =>
      mfaFetch("/auth/mfa/proof/send", {
        method: "POST",
        sessionToken: token,
        body: JSON.stringify({ mfa_session_token: token }),
      }),

    removeMethod: (method, code, proofMethod) =>
      mfaFetch("/auth/mfa/method/remove", {
        method: "POST",
        sessionToken: token,
        body: JSON.stringify({
          method,
          code,
          proof_method: proofMethod,
          mfa_session_token: token,
        }),
      }),

    forgetDevices: (code, proofMethod) =>
      mfaFetch("/auth/mfa/devices/forget", {
        method: "POST",
        sessionToken: token,
        body: JSON.stringify({
          code,
          proof_method: proofMethod,
          mfa_session_token: token,
        }),
      }),
  };
}

export async function signInToManageMfa(
  email: string,
  password: string,
): Promise<MfaChallenge> {
  const data = await mfaFetch<MfaChallenge>("/auth/mfa/manage/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (!data.mfa_required) {
    throw new MfaError("Could not start MFA management sign-in.", 500);
  }
  return data;
}

export async function resumeMfa(): Promise<MfaResumeResult | null> {
  const params = new URLSearchParams(window.location.search);
  const fromQuery =
    params.get("mfa_session_token") || params.get("mfa_code") || "";
  const path = fromQuery
    ? `/auth/mfa/resume?mfa_session_token=${encodeURIComponent(fromQuery)}`
    : "/auth/mfa/resume";

  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    cache: "no-store",
    headers: fromQuery ? { "X-MFA-Session": fromQuery } : undefined,
  });

  if (response.status === 204) return null;

  let data: MfaResumeResult | null = null;
  try {
    data = (await response.json()) as MfaResumeResult | null;
  } catch {
    return null;
  }

  if (!response.ok) {
    const errBody = data as unknown as { detail?: unknown } | null;
    const detail =
      typeof errBody?.detail === "string"
        ? errBody.detail
        : `Request failed (${response.status})`;
    throw new MfaError(detail, response.status);
  }

  if (
    data &&
    typeof data === "object" &&
    "access_token" in data &&
    typeof data.access_token === "string" &&
    "user" in data &&
    data.user &&
    typeof data.user === "object"
  ) {
    saveAuth({
      access_token: data.access_token,
      token_type: "bearer",
      user: data.user as AuthResponse["user"],
    });
  }

  return data;
}

export async function loadSignInOptions() {
  const googleConfigured = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);
  const policy = (process.env.NEXT_PUBLIC_MFA_POLICY ||
    "optional") as "off" | "optional" | "required";
  return {
    name: process.env.NEXT_PUBLIC_APP_NAME ?? "NutriCare",
    auth_config: {
      mfa_policy: policy,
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
  options: { manage?: boolean } = {},
) {
  void options;
  if (provider !== "google") {
    throw new MfaError(
      `${provider} sign-in is not available. Use Google or email/password.`,
      501,
    );
  }
  // Hard navigation preserves returnTo across a full auth restart.
  window.location.href = loginHref(sanitizeReturnTo(returnTo));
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
