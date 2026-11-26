"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import {
  AuthDivider,
  AuthError,
  AuthField,
  AuthShell,
  AuthSubmitButton,
} from "@/components/auth/AuthShell";
import { GoogleContinueButton } from "@/components/auth/GoogleContinueButton";
import { LockIcon, MailIcon, UserPlusIcon } from "@/components/auth/icons";
import { loginWithGoogleAccessToken, register } from "@/lib/api";
import { saveAuth } from "@/lib/auth";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function completeAuth(
    action: () => Promise<Awaited<ReturnType<typeof register>>>,
  ) {
    setError(null);
    setLoading(true);
    try {
      const result = await action();
      saveAuth(result);
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    void completeAuth(() =>
      register({
        email,
        password,
        confirm_password: confirmPassword,
      }),
    );
  }

  return (
    <AuthShell
      icon={<UserPlusIcon className="h-7 w-7 text-primary-foreground" />}
      title="Create your account"
      subtitle="Sign up to get started"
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
          value={confirmPassword}
          onChange={setConfirmPassword}
          icon={
            <LockIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          }
        />

        <AuthSubmitButton loading={loading}>Create account</AuthSubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
