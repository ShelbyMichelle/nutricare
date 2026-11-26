"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { LockIcon } from "@/components/auth/icons";
import { loginHref, safeReturnTo } from "@/lib/authReturnTo";
import { resumeMfa } from "@/lib/authMfaFlow";

/**
 * Route target for `/mfa`. Base44 MFA challenges are not enabled in NutriCare;
 * this page resumes a challenge if one exists, otherwise sends the visitor
 * back to sign-in.
 *
 * Paste the full source `MfaPage.jsx` later if you want the TOTP/SMS UI.
 */
export function MfaPage() {
  const [message, setMessage] = useState("Checking multi-factor session…");
  const returnTo =
    typeof window === "undefined"
      ? "/"
      : safeReturnTo(new URLSearchParams(window.location.search).get("returnTo"));

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const challenge = await resumeMfa();
        if (cancelled) return;
        if (!challenge) {
          setMessage(
            "Multi-factor authentication is not required for NutriCare. Continue with email/password or Google.",
          );
          return;
        }
        setMessage("An MFA challenge was found, but MFA is not configured yet.");
      } catch (err) {
        if (cancelled) return;
        setMessage(
          err instanceof Error
            ? err.message
            : "Could not continue multi-factor sign-in.",
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AuthShell
      icon={<LockIcon className="h-7 w-7 text-primary-foreground" />}
      title="Verify it’s you"
      subtitle={message}
    >
      <Link
        href={loginHref(returnTo)}
        className="inline-flex h-12 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90"
      >
        Back to sign in
      </Link>
    </AuthShell>
  );
}

export default MfaPage;
