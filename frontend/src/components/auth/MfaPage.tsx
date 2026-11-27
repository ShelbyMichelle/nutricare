"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { AuthField } from "@/components/auth/AuthShell";
import { GoogleIcon, LockIcon, MailIcon } from "@/components/auth/icons";
import { MfaFlow } from "@/components/auth/MfaFlow";
import { MfaManage } from "@/components/auth/MfaManage";
import {
  MfaHeader,
  MfaNotice,
  MfaScreen,
  useAppInfo,
} from "@/components/auth/MfaParts";
import { Button } from "@/components/ui/button";
import type { MfaChallenge } from "@/lib/authMfa";
import {
  finishSignIn,
  resumeMfa,
  signInToManageMfa,
  signInWithProvider,
  type MfaSession,
} from "@/lib/authMfaFlow";
import { safeReturnTo } from "@/lib/authReturnTo";

const PROVIDERS = [
  { id: "google" as const, flag: "enable_google_login", name: "Google" },
  {
    id: "microsoft" as const,
    flag: "enable_microsoft_login",
    name: "Microsoft",
  },
  { id: "facebook" as const, flag: "enable_facebook_login", name: "Facebook" },
  { id: "apple" as const, flag: "enable_apple_login", name: "Apple" },
];

/**
 * /mfa — finishes a social sign-in that needs a second step (`?mfa_code=…`),
 * and when opened directly is the two-factor authentication settings page.
 */
export function MfaPage() {
  const returnTo = safeReturnTo();
  const [challenge, setChallenge] = useState<MfaChallenge | null>(null);
  const [managing, setManaging] = useState<MfaSession | null>(null);
  const [resuming, setResuming] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    void resumeMfa()
      .then((result) => {
        if (result && typeof result.access_token === "string") {
          finishSignIn(result.access_token, returnTo);
          return;
        }
        if (result && result.mfa_required === true) {
          setChallenge(result as MfaChallenge);
        }
        setResuming(false);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err : new Error(String(err)));
        setResuming(false);
      });
    // Resume once on mount with the current returnTo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (resuming) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <MfaScreen>
      {managing ? (
        <MfaManage session={managing} returnTo={returnTo} />
      ) : challenge ? (
        <MfaFlow
          challenge={challenge}
          returnTo={returnTo}
          onManage={setManaging}
        />
      ) : (
        <ConfirmIdentity
          returnTo={returnTo}
          onChallenge={setChallenge}
          initialError={error}
        />
      )}
    </MfaScreen>
  );
}

function ConfirmIdentity({
  returnTo,
  onChallenge,
  initialError,
}: {
  returnTo: string;
  onChallenge: (challenge: MfaChallenge) => void;
  initialError: Error | null;
}) {
  const info = useAppInfo();
  const options = info ? info.auth_config || {} : null;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<Error | null>(initialError);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      onChallenge(await signInToManageMfa(email, password));
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      setBusy(false);
    }
  };

  const withProvider = (provider: (typeof PROVIDERS)[number]["id"] | "sso") =>
    signInWithProvider(provider, returnTo, { manage: true }).catch((err) =>
      setError(err instanceof Error ? err : new Error(String(err))),
    );

  const providers = options
    ? PROVIDERS.filter(
        (provider) =>
          (options[provider.flag] as boolean | undefined) ??
          provider.id === "google",
      )
    : [];

  return (
    <>
      <MfaHeader
        title={info ? `Welcome to ${info.name || "the app"}` : undefined}
        description="Sign in to continue"
      />
      <MfaNotice error={error} />
      {!options && !error ? (
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
      ) : null}
      {options ? (
        <div className="space-y-4">
          {providers.map((provider) => (
            <Button
              key={provider.id}
              variant="outline"
              className="h-12 w-full text-sm font-medium"
              onClick={() => void withProvider(provider.id)}
            >
              {provider.id === "google" ? (
                <GoogleIcon className="mr-2 h-5 w-5" />
              ) : null}
              Continue with {provider.name}
            </Button>
          ))}
          {options.enable_sso_login || options.use_workspace_sso ? (
            <Button
              variant="outline"
              className="h-12 w-full text-sm font-medium"
              onClick={() => void withProvider("sso")}
            >
              Continue with SSO
            </Button>
          ) : null}
          {options.enable_username_password ? (
            <form onSubmit={(event) => void submit(event)} className="space-y-4">
              <AuthField
                id="mfa-email"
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
                id="mfa-password"
                label="Password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={setPassword}
                icon={
                  <LockIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                }
              />
              <Button
                type="submit"
                className="h-12 w-full font-medium"
                disabled={busy}
              >
                {busy ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Continue
              </Button>
            </form>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

export default MfaPage;
