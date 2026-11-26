"use client";

import { FormEvent, useState } from "react";
import {
  AuthField,
  AuthShell,
  AuthSubmitButton,
} from "@/components/auth/AuthShell";
import { AuthLink } from "@/components/auth/parts";
import { ArrowLeftIcon, MailIcon } from "@/components/auth/icons";
import { requestPasswordReset } from "@/lib/api";
import { safeReturnTo } from "@/lib/authReturnTo";

/**
 * /forgot-password — always ends in the generic "if an account exists"
 * message: the API does not reveal whether the email is registered.
 */
export default function ForgotPasswordPage() {
  const returnTo = safeReturnTo();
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
      footer={
        <AuthLink to="/login" returnTo={returnTo}>
          <ArrowLeftIcon className="mr-1 inline h-3 w-3" />
          Back to log in
        </AuthLink>
      }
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
    </AuthShell>
  );
}
