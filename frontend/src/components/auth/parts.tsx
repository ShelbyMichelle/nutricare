"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { GoogleContinueButton } from "@/components/auth/GoogleContinueButton";
import { Button } from "@/components/ui/button";
import { completeGoogleAccessToken } from "@/lib/authMfa";
import { returnToSearch, sanitizeReturnTo } from "@/lib/authReturnTo";

/** Small pieces the auth pages share. */

export function AuthError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <div
      role="alert"
      className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
    >
      {children}
    </div>
  );
}

export function SubmitButton({
  busy,
  busyLabel,
  children,
  loading,
  ...props
}: ComponentProps<typeof Button> & {
  busy?: boolean;
  busyLabel?: string;
  /** Alias used by AuthShell call sites. */
  loading?: boolean;
}) {
  const isBusy = busy ?? loading ?? false;
  return (
    <Button
      type="submit"
      className="h-12 w-full font-medium"
      disabled={isBusy}
      {...props}
    >
      {isBusy ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          {busyLabel}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

/**
 * Google sign-in for NutriCare.
 *
 * Original Base44 `GoogleButton` called `signInWithProvider("google")` (platform
 * OAuth redirect). NutriCare uses the GIS access-token popup + `/api/auth/google`.
 */
export function GoogleButton({
  returnTo,
  onError,
  disabled,
}: {
  returnTo: string;
  onError: (message: string) => void;
  disabled?: boolean;
}) {
  return (
    <GoogleContinueButton
      disabled={disabled}
      onError={onError}
      onAccessToken={async (accessToken) => {
        try {
          await completeGoogleAccessToken(accessToken);
          window.location.href = sanitizeReturnTo(returnTo);
        } catch (err) {
          onError(
            err instanceof Error
              ? err.message
              : "Unable to sign in with Google",
          );
        }
      }}
    />
  );
}

export function OrDivider() {
  return (
    <div className="relative mb-6">
      <div className="absolute inset-0 flex items-center">
        <div className="w-full border-t border-border" />
      </div>
      <div className="relative flex justify-center text-xs uppercase">
        <span className="bg-card px-3 text-muted-foreground">or</span>
      </div>
    </div>
  );
}

/** A link between auth screens that carries `?returnTo=` along. */
export function AuthLink({
  to,
  returnTo,
  className = "font-medium text-primary hover:underline",
  children,
}: {
  to: string;
  returnTo?: string | null;
  className?: string;
  children: ReactNode;
}) {
  const search = returnToSearch(returnTo);
  const href =
    "returnTo" in search && search.returnTo
      ? `${to}?returnTo=${encodeURIComponent(search.returnTo)}`
      : to;

  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
