/**
 * Post-auth destination, shared by auth pages (and any future consent page).
 * Keep the check in one place — it is security-sensitive.
 *
 * Reads ?returnTo= (our pages) or ?from_url= (legacy platform redirects).
 * A same-origin check alone is not enough: values like "/.//evil.com" or
 * "/\evil.com" can normalize to a protocol-relative "//evil.com" when assigned
 * to location.href, so the resolved path must start with exactly one "/" and
 * contain no backslash.
 *
 * Auth pages are never destinations: coming back to /reset-password?token=…
 * would carry a live one-time credential through the login round-trip.
 */

const AUTH_PAGES = new Set([
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/mfa",
]);

const BOOTSTRAP_PARAMS = [
  "access_token",
  "clear_access_token",
  "app_id",
  "app_base_url",
  "functions_version",
  "from_url",
  "returnTo",
] as const;

export function sanitizeReturnTo(raw: string | null | undefined) {
  if (!raw || typeof window === "undefined") return "/";
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return "/";

    for (const param of BOOTSTRAP_PARAMS) {
      url.searchParams.delete(param);
    }

    if (AUTH_PAGES.has(url.pathname.replace(/\/+$/, "") || "/")) return "/";

    const path = `${url.pathname}${url.search}`;
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
      return "/";
    }
    return path;
  } catch {
    return "/";
  }
}

/** Resolve returnTo / from_url from a query string (defaults to the current page). */
export function safeReturnTo(search?: string | null) {
  if (typeof window === "undefined") return "/";
  const params = new URLSearchParams(search ?? window.location.search);
  return sanitizeReturnTo(params.get("returnTo") || params.get("from_url"));
}

/** Current page as a returnTo value (never an auth page or bootstrap param). */
export function currentPath() {
  if (typeof window === "undefined") return "/";
  return sanitizeReturnTo(
    `${window.location.pathname}${window.location.search}`,
  );
}

/** Absolute URL form of the current safe path (legacy from_url shape). */
export function currentUrl() {
  if (typeof window === "undefined") return "/";
  return `${window.location.origin}${currentPath()}`;
}

/** Search object for a Next.js <Link> that should come back to `returnTo`. */
export function returnToSearch(returnTo: string | null | undefined) {
  return returnTo && returnTo !== "/" ? { returnTo } : {};
}

/** Build `/login` or `/login?returnTo=…` from a path or absolute same-origin URL. */
export function loginHref(returnTo?: string | null) {
  const target = sanitizeReturnTo(returnTo);
  if (!target || target === "/") return "/login";
  return `/login?returnTo=${encodeURIComponent(target)}`;
}
