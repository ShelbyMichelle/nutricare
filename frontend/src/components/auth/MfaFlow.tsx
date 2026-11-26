"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { MfaMethodSetup } from "@/components/auth/MfaMethodSetup";
import {
  CodeField,
  MfaHeader,
  MfaNotice,
  RememberDevice,
  ResendLine,
  useAppInfo,
  useCooldown,
} from "@/components/auth/MfaParts";
import { Button } from "@/components/ui/button";
import type { MfaChallenge } from "@/lib/authMfa";
import {
  finishSignIn,
  mfaSession,
  type MfaSession,
  type MfaSignInResult,
} from "@/lib/authMfaFlow";
import { loginHref, sanitizeReturnTo } from "@/lib/authReturnTo";

const SMS_RESEND_SECONDS = 60;

type MfaMethod = "totp" | "sms";

/**
 * Second sign-in step for a login that returned `mfa_required`.
 * Card content — show with `<MfaScreen><MfaFlow … /></MfaScreen>`.
 * `session-record-block` keeps QR / setup key / codes out of session recordings.
 * `onManage(session)` is called instead of finishing when the sign-in was for managing factors.
 */
export function MfaFlow({
  challenge,
  returnTo,
  onManage,
}: {
  challenge: MfaChallenge;
  returnTo: string;
  onManage?: (session: MfaSession) => void;
}) {
  const session = useMemo(() => mfaSession(challenge), [challenge]);
  const finish = (result: MfaSignInResult) => {
    if (result.mfa_management_token && onManage) {
      onManage(session);
      return;
    }
    if (result.access_token) {
      finishSignIn(result.access_token, returnTo);
    }
  };

  return (
    <div className="session-record-block">
      {challenge.next_step === "enroll" ? (
        <Enroll session={session} onDone={finish} />
      ) : (
        <Verify
          session={session}
          challenge={challenge}
          returnTo={returnTo}
          onDone={finish}
        />
      )}
    </div>
  );
}

function Enroll({
  session,
  onDone,
}: {
  session: MfaSession;
  onDone: (result: MfaSignInResult) => void;
}) {
  const [method, setMethod] = useState<MfaMethod | null>(null);
  const info = useAppInfo();

  return (
    <>
      <MfaHeader
        title={
          info
            ? `${info.name || "This app"} requires multi-factor authentication`
            : undefined
        }
        description={
          method
            ? null
            : "Add a second sign-in step to keep your account secure. Choose how you want to get your codes."
        }
      />
      {method ? (
        <MfaMethodSetup
          session={session}
          method={method}
          onDone={(result) => {
            if (result) onDone(result);
          }}
          onBack={() => setMethod(null)}
        />
      ) : (
        <div className="space-y-3">
          <Button
            className="h-12 w-full font-medium"
            onClick={() => setMethod("totp")}
          >
            Set up your authenticator app
          </Button>
          <Button
            variant="outline"
            className="h-12 w-full font-medium"
            onClick={() => setMethod("sms")}
          >
            Enter your phone number
          </Button>
        </div>
      )}
    </>
  );
}

function Verify({
  session,
  challenge,
  returnTo,
  onDone,
}: {
  session: MfaSession;
  challenge: MfaChallenge;
  returnTo: string;
  onDone: (result: MfaSignInResult) => void;
}) {
  const methods = (challenge.mfa_methods ??
    challenge.methods ??
    ["totp"]) as MfaMethod[];
  const [method, setMethod] = useState<MfaMethod>(
    methods.includes("totp") ? "totp" : "sms",
  );
  const [code, setCode] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useCooldown();
  const sent = useRef(false);
  const phone =
    (typeof challenge.phone_hint === "string" && challenge.phone_hint) ||
    "your phone";

  const sendCode = async () => {
    setError(null);
    setSending(true);
    try {
      await session.sendSignInCode();
      setCooldown(SMS_RESEND_SECONDS);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (method !== "sms" || sent.current) return;
    sent.current = true;
    void sendCode();
    // Intentionally once per SMS method selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send once on mount/method
  }, [method]);

  const verify = async (value = code) => {
    if (busy || value.length < 6) return;
    setError(null);
    setBusy(true);
    try {
      onDone(await session.verify(value, method, remember));
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      setCode("");
      setBusy(false);
    }
  };

  const other = methods.find((value) => value !== method);
  const loginBack =
    returnTo && returnTo !== "/"
      ? loginHref(sanitizeReturnTo(returnTo))
      : "/login";

  return (
    <>
      <MfaHeader title="Verify your identity" />
      <div className="space-y-4">
        <MfaNotice error={error} />
        <p className="text-center text-sm text-muted-foreground">
          {method === "totp"
            ? "Enter the code from your authenticator app"
            : sending && !cooldown
              ? `Sending code to ${phone}…`
              : `Enter the code sent to ${phone}`}
        </p>
        <CodeField
          id="mfa-code"
          value={code}
          onChange={setCode}
          onComplete={(value) => void verify(value)}
        />
        <RememberDevice checked={remember} onChange={setRemember} />
        <Button
          className="h-12 w-full font-medium"
          disabled={busy || code.length < 6}
          onClick={() => void verify()}
        >
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          {busy ? "Verifying..." : "Verify"}
        </Button>
        {method === "sms" ? (
          <ResendLine
            cooldown={cooldown}
            disabled={sending}
            onResend={() => void sendCode()}
          />
        ) : null}
        {other ? (
          <Button
            variant="outline"
            className="w-full"
            onClick={() => {
              setMethod(other);
              setCode("");
              setError(null);
            }}
          >
            {other === "sms"
              ? "Verify via Text Message"
              : "Verify via Authenticator App"}
          </Button>
        ) : null}
        <div className="text-center">
          <a
            href={loginBack}
            className="text-sm text-muted-foreground hover:underline"
          >
            Back to Login
          </a>
        </div>
      </div>
    </>
  );
}

export default MfaFlow;
