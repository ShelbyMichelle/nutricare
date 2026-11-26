"use client";

import { useEffect, type ReactNode } from "react";
import {
  useAuth,
  type AuthErrorState,
} from "@/components/auth/AuthContext";
import { UserNotRegistered } from "@/components/auth/UserNotRegistered";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";

/**
 * Next.js stand-in for TanStack `beforeLoad: requireSignedIn`.
 *
 * Original behaviour (AuthGate.jsx):
 * - signed out → `/login` with return path
 * - signed in but `user_not_registered` → UserNotRegistered screen
 * - /me outage → error boundary with Try again (not treated as sign-out)
 */
export function RequireSignedIn({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isLoadingAuth, authError, navigateToLogin } =
    useAuth();

  useEffect(() => {
    if (!isLoadingAuth && !isAuthenticated && !authError) {
      navigateToLogin();
    }
  }, [isLoadingAuth, isAuthenticated, authError, navigateToLogin]);

  if (isLoadingAuth) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Checking session…
      </main>
    );
  }

  if (authError) {
    return <AuthGateError error={authError} />;
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Redirecting to sign in…
      </main>
    );
  }

  return <>{children}</>;
}

/** Alias matching the source `requireSignedIn` naming. */
export const requireSignedIn = RequireSignedIn;

export function AuthGateError({ error }: { error: AuthErrorState }) {
  const { refresh } = useAuth();

  if (error?.type === "user_not_registered") {
    return <UserNotRegistered message={error.message} />;
  }

  return (
    <DefaultCatchBoundary
      error={
        new Error(error?.message || "We could not verify your session.")
      }
      reset={() => {
        void refresh();
      }}
    />
  );
}
