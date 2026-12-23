import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { AuthUser } from "@/lib/auth";
import { navigate } from "./router";

/**
 * Preview stand-in for @/components/auth/AuthContext. There is no server, so
 * the app screens show a preview account; signing out returns to the sign-in screen.
 */
export type AuthErrorState = { type: string; message: string } | null;
export type AuthSession = { user: AuthUser | null; error: AuthErrorState };

const PREVIEW_USER: AuthUser = { id: 1, email: "preview@officialcare.mw", full_name: "Preview", avatar_url: null, role: "user", has_password: true, created_at: "2026-12-22T00:00:00.000Z" };

type Value = {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoadingAuth: boolean;
  authError: AuthErrorState;
  refresh: () => Promise<AuthSession>;
  logout: () => Promise<void>;
  navigateToLogin: () => void;
};
const Ctx = createContext<Value | null>(null);

export const authQuery = { queryKey: ["auth", "me"] as const };

export function AuthProvider({ children }: { children: ReactNode }) {
  const value = useMemo<Value>(() => ({
    user: PREVIEW_USER,
    isAuthenticated: true,
    isLoadingAuth: false,
    authError: null,
    refresh: async () => ({ user: PREVIEW_USER, error: null }),
    logout: async () => navigate("/login"),
    navigateToLogin: () => navigate("/login"),
  }), []);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within <AuthProvider>");
  return v;
}
