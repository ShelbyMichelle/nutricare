import { useSyncExternalStore } from "react";

/**
 * In-memory router for the preview. The page runs inside a sandboxed frame
 * where only plain #names reach the address bar, so routes are kept here.
 */
export const ROUTES = ["/login", "/register", "/forgot-password", "/about-officialcare", "/privacy", "/impact", "/", "/assessment/adult", "/assessment/child", "/growth",
  "/child-formulas", "/formulas", "/foods", "/meal-plan", "/meal-plans", "/knowledge-hub", "/labs", "/education",
  "/learn", "/support", "/about", "/settings", "/clinic", "/admin", "/food-database", "/billing", "/subscription", "/payment"];
/** A plain #name (e.g. #assessment-adult) opens that page, so a link to the preview can point at a screen. */
const fromHash = (h: string) => {
  const name = h.replace(/^#/, "");
  if (name === "home") return "/";
  return ROUTES.find((p) => p !== "/" && p.slice(1).replace(/\//g, "-") === name) ?? "/login";
};

let current = typeof location === "undefined" ? "/login" : fromHash(location.hash);
const listeners = new Set<() => void>();

export function navigate(to: string): void {
  current = to || "/";
  listeners.forEach((l) => l());
  window.scrollTo(0, 0);
}

if (typeof window !== "undefined") {
  (window as unknown as { __ocPreviewGo: typeof navigate }).__ocPreviewGo = navigate;
  window.addEventListener("hashchange", () => navigate(fromHash(location.hash)));
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useRoute(): { path: string; params: URLSearchParams } {
  const raw = useSyncExternalStore(subscribe, () => current, () => current);
  const [path = "/", q = ""] = raw.split("?");
  return { path, params: new URLSearchParams(q) };
}
