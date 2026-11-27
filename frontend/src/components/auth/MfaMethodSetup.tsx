"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  CodeField,
  CopyKeyButton,
  MfaNotice,
  isTouchDevice,
} from "@/components/auth/MfaParts";
import { Button } from "@/components/ui/button";
import {
  MfaError,
  type MfaAuthenticatorSetup,
  type MfaSession,
  type MfaSignInResult,
} from "@/lib/authMfaFlow";

const FULL_CODE = "Enter the full 6-digit code";

/**
 * Sets up authenticator-app (TOTP) MFA. SMS is not supported.
 */
export function MfaMethodSetup({
  session,
  onDone,
  onBack,
  signInPath,
  method: _method = "totp",
}: {
  session: MfaSession;
  onDone: (result?: MfaSignInResult) => void;
  onBack: () => void;
  signInPath?: string;
  /** Kept for call-site compatibility; only totp is supported. */
  method?: "totp" | string;
}) {
  void _method;
  const [setup, setSetup] = useState<MfaAuthenticatorSetup | null>(null);
  const [step, setStep] = useState<"start" | "code">("start");
  const [code, setCode] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<Error | MfaError | null>(null);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  const run = async <T,>(
    action: () => Promise<T>,
    onError: (err: Error | MfaError) => void,
  ): Promise<T | null> => {
    setBusy(true);
    try {
      return await action();
    } catch (err) {
      onError(err instanceof Error ? err : new Error(String(err)));
      return null;
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run(() => session.setupAuthenticator(), setError).then((result) => {
      if (result) setSetup(result);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  const confirm = async (value = code) => {
    if (busy) return;
    if (value.length !== 6) {
      setFieldError(FULL_CODE);
      return;
    }
    setFieldError(null);
    setError(null);
    const result = await run(
      () => session.confirmAuthenticator(value),
      (err) => {
        if (err instanceof MfaError && err.mustSignInAgain) setError(err);
        else setFieldError(err.message || "Invalid code");
      },
    );
    if (result) onDone(result);
  };

  const actions = (
    secondary: string,
    onSecondary: () => void,
    primary: string,
    onPrimary: () => void,
    disabled = false,
  ) => (
    <div className="grid grid-cols-2 gap-3 pt-2">
      <Button
        variant="outline"
        className="h-11"
        disabled={busy}
        onClick={onSecondary}
      >
        {secondary}
      </Button>
      <Button className="h-11" disabled={busy || disabled} onClick={onPrimary}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        {primary}
      </Button>
    </div>
  );

  if (step === "start") {
    const secret = setup?.secret_formatted || setup?.secret || "";
    return (
      <div className="space-y-4">
        <h2 className="text-center text-lg font-semibold">
          Set up your authenticator app
        </h2>
        <MfaNotice error={error} signInPath={signInPath} />
        {!setup && !error ? (
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
        ) : null}
        {setup ? (
          isTouchDevice() ? (
            <div className="space-y-3 text-sm">
              <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
                <li>Copy the key below.</li>
                <li>
                  In your authenticator app, add an account and paste the key.
                </li>
                <li>Come back here and enter the code the app shows.</li>
              </ol>
              <code className="block break-all rounded-lg border border-border px-3 py-3 text-center font-mono font-medium tracking-wider">
                {secret}
              </code>
              <CopyKeyButton text={secret} wide />
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-sm">
              <p className="font-medium">
                Scan the QR code with your authenticator app
              </p>
              {setup.qr_code ? (
                // eslint-disable-next-line @next/next/no-img-element -- dynamic data-URI from MFA API
                <img
                  src={setup.qr_code}
                  alt="QR code for authenticator app setup"
                  className="h-36 w-36 rounded-lg border border-border bg-white p-1"
                />
              ) : null}
              <p className="mt-3 text-muted-foreground">
                Can&apos;t scan the code? Enter it manually:
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1">
                <code className="break-all font-mono font-medium tracking-wider">
                  {secret}
                </code>
                <CopyKeyButton text={secret} />
              </div>
            </div>
          )
        ) : null}
        {actions("Cancel", onBack, "Continue", () => setStep("code"), !setup)}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-center text-lg font-semibold">
        Enter a code from your authenticator app
      </h2>
      <div className="flex flex-col items-center gap-2">
        <CodeField
          id="mfa-setup-code"
          value={code}
          onChange={(value) => {
            setCode(value);
            setFieldError(null);
          }}
          onComplete={(value) => void confirm(value)}
          hasError={Boolean(fieldError)}
        />
        {fieldError ? (
          <p className="text-sm text-destructive">{fieldError}</p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Codes refresh every 30 seconds.
        </p>
      </div>
      <MfaNotice error={error} signInPath={signInPath} />
      {actions(
        "Back",
        () => {
          setStep("start");
          setCode("");
          setFieldError(null);
          setError(null);
        },
        "Verify",
        () => void confirm(),
      )}
    </div>
  );
}

export default MfaMethodSetup;
