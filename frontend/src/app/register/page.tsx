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
import { register, resendVerification, verifyEmail } from "@/lib/api";
import { saveAuth } from "@/lib/auth";
import { safeReturnTo } from "@/lib/authReturnTo";

/**
 * /register — create an account and verify its email before starting a session.
 */
function RegisterForm() {
  const returnTo = safeReturnTo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [awaitingVerification, setAwaitingVerification] = useState(false);
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");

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
      setAwaitingVerification(true);
      setNotice(result.detail);
      setBusy(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
      setBusy(false);
    }
  }

  async function onVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await verifyEmail({ email, code });
      saveAuth(result);
      window.location.href = returnTo;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
      setBusy(false);
    }
  }

  async function onResend() {
    setError("");
    setNotice("");
    try {
      const result = await resendVerification(email);
      setNotice(result.detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend the code");
    }
  }

  return (
    <AuthShell
      icon={<UserPlusIcon className="h-7 w-7 text-primary-foreground" />}
      title={awaitingVerification ? "Verify your email" : "Create your account"}
      subtitle={awaitingVerification ? `Enter the 6-digit code sent to ${email}` : "Sign up to get started"}
    >
      {awaitingVerification ? (
        <>
          <AuthError>{error}</AuthError>
          {notice ? <p className="mb-4 text-sm text-muted-foreground">{notice}</p> : null}
          <form onSubmit={onVerify} className="space-y-4">
            <label htmlFor="verification-code" className="block text-sm font-medium">Verification code</label>
            <input
              id="verification-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
              className="h-12 w-full rounded-md border border-input bg-transparent px-3 text-center text-xl tracking-[0.4em]"
            />
            <SubmitButton busy={busy} busyLabel="Verifying...">Verify email</SubmitButton>
          </form>
          <button type="button" onClick={onResend} className="mt-4 w-full text-sm text-primary hover:underline">
            Resend code
          </button>
        </>
      ) : <>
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
      </>}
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
