"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import {
  AuthField,
  AuthShell,
  AuthSubmitButton,
} from "@/components/auth/AuthShell";
import { MailIcon } from "@/components/auth/icons";
import { requestPasswordReset } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      await requestPasswordReset(email);
    } catch {
      // Same outcome either way — do not reveal whether the email exists.
    } finally {
      setBusy(false);
      setSent(true);
    }
  }

  return (
    <AuthShell
      icon={<MailIcon className="h-7 w-7 text-primary-foreground" />}
      title="Reset password"
      subtitle="We'll send you a link to reset it"
    >
      {sent ? (
        <p className="text-center text-sm text-foreground">
          If an account exists with that email, you&apos;ll receive a password
          reset link shortly.
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <AuthField
            id="forgot-email"
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={setEmail}
            icon={
              <MailIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            }
          />
          <AuthSubmitButton loading={busy} busyLabel="Sending...">
            Send reset link
          </AuthSubmitButton>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-muted-foreground">
        <Link
          href="/login"
          className="inline-flex items-center font-medium text-primary hover:underline"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="mr-1"
            aria-hidden="true"
          >
            <path d="m12 19-7-7 7-7" />
            <path d="M19 12H5" />
          </svg>
          Back to log in
        </Link>
      </p>
    </AuthShell>
  );
}
