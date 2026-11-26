"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import {
  AuthDivider,
  AuthError,
  AuthField,
  AuthShell,
  AuthSubmitButton,
} from "@/components/auth/AuthShell";
import { GoogleContinueButton } from "@/components/auth/GoogleContinueButton";
import { LockIcon, LogInIcon, MailIcon } from "@/components/auth/icons";
import { login, loginWithGoogleAccessToken } from "@/lib/api";
import { saveAuth } from "@/lib/auth";
import { sanitizeReturnTo } from "@/lib/authReturnTo";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = sanitizeReturnTo(searchParams.get("returnTo"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function completeAuth(
    action: () => Promise<Awaited<ReturnType<typeof login>>>,
  ) {
    setError(null);
    setLoading(true);
    try {
      const result = await action();
      saveAuth(result);
      router.replace(returnTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void completeAuth(() => login({ email, password }));
  }

  return (
    <AuthShell
      icon={<LogInIcon className="h-7 w-7 text-primary-foreground" />}
      title="Welcome back"
      subtitle="Log in to your account"
    >
      <AuthError message={error} />

      <GoogleContinueButton
        disabled={loading}
        onError={setError}
        onAccessToken={(accessToken) =>
          completeAuth(() => loginWithGoogleAccessToken(accessToken))
        }
      />

      <AuthDivider />

      <form className="space-y-4" onSubmit={onSubmit}>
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
            <Link
              href="/forgot-password"
              className="text-xs text-primary hover:underline"
            >
              Forgot password?
            </Link>
          }
          icon={
            <LockIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          }
        />

        <AuthSubmitButton loading={loading}>Log in</AuthSubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">
          Create one
        </Link>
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
