"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  CodeField,
  CopyKeyButton,
  INVALID_PHONE,
  MfaNotice,
  PhoneField,
  ResendLine,
  defaultDialCode,
  isPlausiblePhone,
  isTouchDevice,
  useCooldown,
} from "@/components/auth/MfaParts";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  MfaError,
  type MfaAuthenticatorSetup,
  type MfaSession,
  type MfaSignInResult,
} from "@/lib/authMfaFlow";

const SMS_RESEND_SECONDS = 30;
const FULL_CODE = "Enter the full 6-digit code";

/**
 * Sets up one method: `totp` (authenticator app) or `sms` (text messages).
 * `onDone` receives the server's result once the code is confirmed;
 * `onBack` leaves the setup.
 */
export function MfaMethodSetup({
  session,
  method,
  onDone,
  onBack,
  signInPath,
}: {
  session: MfaSession;
  method: "totp" | "sms" | string;
  onDone: (result?: MfaSignInResult) => void;
  onBack: () => void;
  signInPath?: string;
}) {
  const [setup, setSetup] = useState<MfaAuthenticatorSetup | null>(null);
  const [step, setStep] = useState<"start" | "code">("start");
  const [countryCode, setCountryCode] = useState(() => defaultDialCode());
  const [phoneNumber, setPhoneNumber] = useState("");
  const [code, setCode] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<Error | MfaError | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useCooldown();
  const started = useRef(false);
  const fullPhone = `${countryCode}${phoneNumber}`;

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
    if (method !== "totp" || started.current) return;
    started.current = true;
    void run(() => session.setupAuthenticator(), setError).then((result) => {
      if (result) setSetup(result);
    });
    // Start authenticator setup once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [method, session]);

  const sendCode = async () => {
    setFieldError(null);
    setError(null);
    setResendError(null);
    if (!isPlausiblePhone(fullPhone)) {
      setFieldError(INVALID_PHONE);
      return;
    }
    const sent = await run(
      () => session.sendPhoneCode(fullPhone),
      (err) => {
        if (err.message?.toLowerCase().includes("phone")) {
          setFieldError(INVALID_PHONE);
        } else {
          setError(err);
        }
      },
    );
    if (sent) {
      setStep("code");
      setCode("");
      setCooldown(SMS_RESEND_SECONDS);
    }
  };

  const resend = async () => {
    if (cooldown > 0) return;
    setResendError(null);
    try {
      await session.sendPhoneCode(fullPhone);
      setCooldown(SMS_RESEND_SECONDS);
    } catch (err) {
      setResendError(
        err instanceof Error ? err.message || "Failed to resend" : "Failed to resend",
      );
    }
  };

  const confirm = async (value = code) => {
    if (busy) return;
    if (value.length !== 6) {
      setFieldError(FULL_CODE);
      return;
    }
    setFieldError(null);
    setError(null);
    const result = await run(
      () =>
        method === "totp"
          ? session.confirmAuthenticator(value)
          : session.confirmPhone(value),
      (err) => {
        if (err instanceof MfaError && err.mustSignInAgain) setError(err);
        else setFieldError(err.message || "Invalid code");
      },
    );
    if (result) onDone(result);
  };

  const backToStart = () => {
    setStep("start");
    setCode("");
    setFieldError(null);
    setError(null);
    setResendError(null);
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
      <Button
        className="h-11"
        disabled={busy || disabled}
        onClick={onPrimary}
      >
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        {primary}
      </Button>
    </div>
  );

  if (method === "totp" && step === "start") {
    const secret =
      setup?.secret_formatted || setup?.secret || "";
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

  if (method === "sms" && step === "start") {
    const phoneError =
      fieldError ??
      (error && !(error instanceof MfaError && error.mustSignInAgain)
        ? error.message
        : null);
    return (
      <div className="space-y-4">
        <h2 className="text-center text-lg font-semibold">
          Enter your phone number
        </h2>
        <p className="text-center text-sm text-muted-foreground">
          A verification code will be sent to this number to confirm it&apos;s
          yours.
        </p>
        <div className="space-y-1.5">
          <Label htmlFor="mfa-phone">Phone number</Label>
          <PhoneField
            countryCode={countryCode}
            onCountryCodeChange={setCountryCode}
            phoneNumber={phoneNumber}
            onPhoneNumberChange={(value) => {
              setPhoneNumber(value);
              setFieldError(null);
            }}
            error={phoneError}
            onSubmit={
              !busy && phoneNumber.length >= 4
                ? () => void sendCode()
                : undefined
            }
          />
        </div>
        {error instanceof MfaError && error.mustSignInAgain ? (
          <MfaNotice error={error} signInPath={signInPath} />
        ) : null}
        {actions(
          "Cancel",
          onBack,
          "Send Code",
          () => void sendCode(),
          phoneNumber.length < 4,
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-center text-lg font-semibold">
        {method === "totp"
          ? "Enter a code from your authenticator app"
          : "Verify your phone number"}
      </h2>
      {method === "sms" ? (
        <p className="text-center text-sm text-muted-foreground">
          A 6-digit code sent to {countryCode} {phoneNumber}
        </p>
      ) : null}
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
        {method === "totp" ? (
          <p className="text-xs text-muted-foreground">
            Codes refresh every 30 seconds.
          </p>
        ) : (
          <ResendLine
            cooldown={cooldown}
            onResend={() => void resend()}
            error={resendError}
          />
        )}
      </div>
      <MfaNotice error={error} signInPath={signInPath} />
      {actions("Back", backToStart, "Verify", () => void confirm())}
    </div>
  );
}

export default MfaMethodSetup;
