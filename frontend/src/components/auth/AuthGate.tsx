"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import {
  useAuth,
  type AuthErrorState,
} from "@/components/auth/AuthContext";
import { AuthShell } from "@/components/auth/AuthShell";
import { LogInIcon } from "@/components/auth/icons";

/**
 * Next.js stand-in for TanStack `beforeLoad: requireSignedIn`.
 * Redirects anonymous visitors to `/login?returnTo=…` and surfaces
 * session-load failures via `AuthGateError`.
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
  const message =
    error?.type === "user_not_registered"
      ? "This account is not registered for NutriCare yet."
      : error?.message || "We could not verify your session.";

  return (
    <AuthShell
      icon={<LogInIcon className="h-7 w-7 text-primary-foreground" />}
      title="Sign-in required"
      subtitle={message}
    >
      <div className="space-y-3">
        <Link
          href="/login"
          className="inline-flex h-12 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90"
        >
          Go to sign in
        </Link>
        <p className="text-center text-sm text-muted-foreground">
          New here?{" "}
          <Link
            href="/register"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
