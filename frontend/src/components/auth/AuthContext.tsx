"use client";

import {
  queryOptions,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { API_URL, logout as logoutRequest } from "@/lib/api";
import {
  clearAuth,
  saveAuth,
  type AuthResponse,
  type AuthUser,
} from "@/lib/auth";
import { currentPath, loginHref } from "@/lib/authReturnTo";

export type AuthErrorState = {
  type: "user_not_registered" | "unknown";
  message: string;
} | null;

export type AuthSession = {
  user: AuthUser | null;
  error: AuthErrorState;
};

/**
 * Visitor session, resolved once per page load and cached in QueryClient.
 * Anonymous (no cookie / 401 / 403) → `{ user: null, error: null }`.
 * Outages reject so they are not cached as signed-out.
 */
export const authQuery = queryOptions({
  queryKey: ["auth", "me"],
  queryFn: async (): Promise<AuthSession> => {
    const response = await fetch(`${API_URL}/auth/me`, {
      credentials: "include",
      cache: "no-store",
    });

    if (response.status === 401 || response.status === 403) {
      clearAuth();
      return { user: null, error: null };
    }

    if (!response.ok) {
      const message = await response.text().catch(() => "");
      throw new Error(message || `Failed to load session (${response.status})`);
    }

    const data = (await response.json()) as AuthResponse;
    saveAuth(data);
    return { user: data.user, error: null };
  },
  staleTime: Infinity,
  retry: false,
});

type AuthContextValue = {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoadingAuth: boolean;
  authError: AuthErrorState;
  refresh: () => Promise<AuthSession>;
  logout: () => Promise<void>;
  navigateToLogin: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Client-side session state. Server renders anonymously; the query runs after
 * hydration so the first client render matches SSR. Gate user UI on
 * `isLoadingAuth`.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data, error, isPending } = useQuery(authQuery);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: data?.user ?? null,
      isAuthenticated: !!data?.user,
      isLoadingAuth: isPending,
      authError:
        data?.error ??
        (error
          ? {
              type: "unknown",
              message: error.message || "Failed to load session",
            }
          : null),
      refresh: () =>
        queryClient.fetchQuery({ ...authQuery, staleTime: 0 }),
      logout: async () => {
        queryClient.setQueryData(authQuery.queryKey, {
          user: null,
          error: null,
        });
        await logoutRequest();
        window.location.assign("/login");
      },
      navigateToLogin: () => {
        window.location.assign(loginHref(currentPath()));
      },
    }),
    [data, error, isPending, queryClient],
  );

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
