import {
  type AuthResponse,
  type AuthUser,
  clearAuth,
  saveAuth,
} from "@/lib/auth";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api";

async function parseError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as {
      detail?: string | { msg: string }[];
      error?: string;
    };
    if (typeof data.detail === "string") return data.detail;
    if (typeof data.error === "string") return data.error;
    if (Array.isArray(data.detail) && data.detail[0]?.msg) {
      return data.detail[0].msg;
    }
  } catch {
    // ignore JSON parse errors
  }
  return `Request failed (${response.status})`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!headers.has("Content-Type") && init?.body) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function getHealth(): Promise<{ status: string; database: string }> {
  return request("/health");
}

export async function register(input: {
  email: string;
  password: string;
  confirm_password: string;
}): Promise<{ verification_required: true; email_sent: boolean; detail: string }> {
  return request("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function verifyEmail(input: { email: string; code: string }): Promise<AuthResponse> {
  return request("/auth/verify-email", { method: "POST", body: JSON.stringify(input) });
}

export async function resendVerification(email: string): Promise<{ detail: string }> {
  return request("/auth/resend-verification", { method: "POST", body: JSON.stringify({ email }) });
}

export async function login(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return request("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function loginWithGoogle(idToken: string): Promise<AuthResponse> {
  return request("/auth/google", {
    method: "POST",
    body: JSON.stringify({ id_token: idToken }),
  });
}

export async function loginWithGoogleAccessToken(
  accessToken: string,
): Promise<AuthResponse> {
  return request("/auth/google", {
    method: "POST",
    body: JSON.stringify({ access_token: accessToken }),
  });
}

export async function requestPasswordReset(email: string): Promise<{ detail: string }> {
  return request("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(input: {
  reset_token: string;
  new_password: string;
}): Promise<{ detail: string }> {
  return request("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function setPassword(input: {
  new_password: string;
  current_password?: string;
}): Promise<AuthResponse & { detail?: string }> {
  const data = await request<AuthResponse & { detail?: string }>(
    "/auth/set-password",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
  saveAuth(data);
  return data;
}

export async function getMe(): Promise<AuthUser> {
  const data = await request<AuthResponse>("/auth/me");
  saveAuth(data);
  return data.user;
}

export async function logout(): Promise<void> {
  try {
    await request("/auth/logout", { method: "POST" });
  } finally {
    clearAuth();
  }
}

export { API_URL };
