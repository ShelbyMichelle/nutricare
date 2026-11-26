"use client";

import { FormEvent, Suspense, useState } from "react";
import {
  AuthField,
  AuthShell,
  AuthSubmitButton,
} from "@/components/auth/AuthShell";
import { MfaFlow } from "@/components/auth/MfaFlow";
import { MfaScreen } from "@/components/auth/MfaParts";
import {
  AuthError,
  AuthLink,
  GoogleButton,
  OrDivider,
} from "@/components/auth/parts";
import { LockIcon, LogInIcon, MailIcon } from "@/components/auth/icons";
import {
  isMfaChallenge,
  loginWithMfa,
  type MfaChallenge,
} from "@/lib/authMfa";
import { safeReturnTo } from "@/lib/authReturnTo";

/**
 * /login — `?returnTo=` (or legacy `?from_url=`) is where the visitor goes
 * after signing in. MFA challenges replace the whole page with MfaFlow.
 */
function LoginForm() {
  const returnTo = safeReturnTo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallenge | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await loginWithMfa(email, password);
      if (isMfaChallenge(result)) {
        setMfaChallenge(result);
        return;
      }
      // Hard redirect so the app re-initializes with the new session.
      window.location.href = returnTo;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Invalid email or password",
      );
      setBusy(false);
    }
  }

  if (mfaChallenge) {
    return (
      <MfaScreen>
        <MfaFlow challenge={mfaChallenge} returnTo={returnTo} />
      </MfaScreen>
    );
  }

  return (
    <AuthShell
      icon={<LogInIcon className="h-7 w-7 text-primary-foreground" />}
      title="Welcome back"
      subtitle="Log in to your account"
    >
      <GoogleButton returnTo={returnTo} onError={setError} disabled={busy} />
      <OrDivider />
      <AuthError>{error}</AuthError>

      <form onSubmit={submit} className="space-y-4">
        <AuthField
          id="login-email"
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
          id="login-password"
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          onChange={setPassword}
          trailing={
            <AuthLink
              to="/forgot-password"
              returnTo={returnTo}
              className="text-xs text-primary hover:underline"
            >
              Forgot password?
            </AuthLink>
          }
          icon={
            <LockIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          }
        />

        <AuthSubmitButton loading={busy} busyLabel="Logging in...">
          Log in
        </AuthSubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <AuthLink to="/register" returnTo={returnTo}>
          Create one
        </AuthLink>
      </p>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
          Loading…
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
