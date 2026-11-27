"use client";

import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { MfaMethodSetup } from "@/components/auth/MfaMethodSetup";
import {
  CodeField,
  MfaHeader,
  MfaNotice,
  RememberDevice,
  useAppInfo,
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

/**
 * Second sign-in step for a login that returned `mfa_required`.
 * Authenticator app (TOTP) only — SMS MFA is not supported.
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
        <Verify session={session} returnTo={returnTo} onDone={finish} />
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
  const [started, setStarted] = useState(false);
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
          started
            ? null
            : "Add an authenticator app as a second sign-in step to keep your account secure."
        }
      />
      {started ? (
        <MfaMethodSetup
          session={session}
          onDone={(result) => {
            if (result) onDone(result);
          }}
          onBack={() => setStarted(false)}
        />
      ) : (
        <Button
          className="h-12 w-full font-medium"
          onClick={() => setStarted(true)}
        >
          Set up your authenticator app
        </Button>
      )}
    </>
  );
}

function Verify({
  session,
  returnTo,
  onDone,
}: {
  session: MfaSession;
  returnTo: string;
  onDone: (result: MfaSignInResult) => void;
}) {
  const [code, setCode] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  const verify = async (value = code) => {
    if (busy || value.length < 6) return;
    setError(null);
    setBusy(true);
    try {
      onDone(await session.verify(value, "totp", remember));
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      setCode("");
      setBusy(false);
    }
  };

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
          Enter the code from your authenticator app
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
