import { navigate, useRoute } from "./router";

/** Preview stand-in for next/navigation, backed by the in-memory router. */
export function usePathname(): string {
  return useRoute().path;
}
export function useSearchParams(): URLSearchParams {
  return useRoute().params;
}
export function useParams(): Record<string, string> {
  return {};
}
export function useRouter() {
  return { push: navigate, replace: navigate, refresh: () => {}, back: () => navigate("/"), prefetch: () => {} };
}
export function redirect(to: string): never {
  navigate(to);
  throw new Error("redirect");
}
export function notFound(): never {
  throw new Error("not found");
}
