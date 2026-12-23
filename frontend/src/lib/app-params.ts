import { clearAuth } from "@/lib/auth";

const isBrowser = typeof window !== "undefined";

function isClearAccessTokenRequested() {
  return (
    isBrowser &&
    new URLSearchParams(window.location.search).get("clear_access_token") ===
      "true"
  );
}

function clearStoredAccessToken() {
  clearAuth();
  // Legacy Base44 / Vite keys — clear if an old session left them behind.
  window.localStorage.removeItem("base44_access_token");
  window.localStorage.removeItem("token");
  window.localStorage.removeItem("nutricare_access_token");
}

/**
 * Public runtime params for the OfficialCare web app.
 *
 * Replaces Base44's `getAppParams()` (VITE_BASE44_* + `@base44/sdk` token).
 * Auth is cookie/JWT based now, so no client-readable access token is returned.
 */
export function getAppParams() {
  if (isClearAccessTokenRequested()) clearStoredAccessToken();

  return {
    appId: process.env.NEXT_PUBLIC_APP_ID ?? "nutricare",
    apiBaseUrl: process.env.NEXT_PUBLIC_API_URL ?? "/api",
    googleClientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "",
    token: null as string | null,
  };
}
