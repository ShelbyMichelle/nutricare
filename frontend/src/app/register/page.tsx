"use client";

import { FormEvent, Suspense, useState } from "react";
import {
  AuthField,
  AuthShell,
} from "@/components/auth/AuthShell";
import {
  AuthError,
  AuthLink,
  GoogleButton,
  OrDivider,
  SubmitButton,
} from "@/components/auth/parts";
import { LockIcon, MailIcon, UserPlusIcon } from "@/components/auth/icons";
import { register } from "@/lib/api";
import { saveAuth } from "@/lib/auth";
import { safeReturnTo } from "@/lib/authReturnTo";

/**
 * /register — create account, then hard-redirect with the new session.
 *
 * Base44's original flow was register → email OTP → verifyOtp (no session until
 * verified). NutriCare's `/api/auth/register` creates the user and returns a
 * session immediately, so the OTP / already_verified steps are not ported.
 */
function RegisterForm() {
  const returnTo = safeReturnTo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      const result = await register({
        email,
        password,
        confirm_password: confirm,
      });
      saveAuth(result);
      window.location.href = returnTo;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
      setBusy(false);
    }
  }

  return (
    <AuthShell
      icon={<UserPlusIcon className="h-7 w-7 text-primary-foreground" />}
      title="Create your account"
      subtitle="Sign up to get started"
    >
      <GoogleButton returnTo={returnTo} onError={setError} disabled={busy} />
      <OrDivider />
      <AuthError>{error}</AuthError>
      <form onSubmit={onRegister} className="space-y-4">
        <AuthField
          id="register-email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={setEmail}
          icon={
            <MailIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          }
        />
        <AuthField
          id="register-password"
          label="Password"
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
          id="register-confirm"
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
        <SubmitButton busy={busy} busyLabel="Creating account...">
          Create account
        </SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <AuthLink to="/login" returnTo={returnTo}>
          Log in
        </AuthLink>
      </p>
    </AuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
          Loading…
        </main>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
