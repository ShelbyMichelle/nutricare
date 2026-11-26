"use client";

import Link from "next/link";
import { FormEvent, Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AuthField,
  AuthShell,
} from "@/components/auth/AuthShell";
import {
  AuthError,
  SubmitButton,
} from "@/components/auth/parts";
import { AlertTriangleIcon, LockIcon } from "@/components/auth/icons";
import { resetPassword } from "@/lib/api";

/**
 * /reset-password — reset email links here with `?token=`.
 * Token is read as a string (do not coerce all-digit tokens to numbers).
 */
function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!token) {
      setError("This reset link is missing or invalid");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      await resetPassword({
        reset_token: token,
        new_password: password,
      });
      window.location.href = "/login";
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reset password",
      );
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <AuthShell
        icon={
          <AlertTriangleIcon className="h-7 w-7 text-primary-foreground" />
        }
        title="Invalid reset link"
        subtitle="This password reset link is missing or invalid"
        footer={
          <Link
            href="/forgot-password"
            className="font-medium text-primary hover:underline"
          >
            Request a new link
          </Link>
        }
      >
        <p className="text-center text-sm text-foreground">
          The link you used appears to be incomplete. Please request a new
          password reset email.
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      icon={<LockIcon className="h-7 w-7 text-primary-foreground" />}
      title="New password"
      subtitle="Enter your new password below"
    >
      <AuthError>{error}</AuthError>
      <form onSubmit={submit} className="space-y-4">
        <AuthField
          id="reset-password"
          label="New password"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          value={password}
          onChange={setPassword}
          icon={
            <LockIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          }
        />
        <AuthField
          id="reset-confirm"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          value={confirm}
          onChange={setConfirm}
          icon={
            <LockIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          }
        />
        <SubmitButton busy={busy} busyLabel="Resetting...">
          Reset password
        </SubmitButton>
      </form>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
          Loading…
        </main>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
