"use client";

import { useEffect, useState } from "react";
import { Loader2, MessageSquare, Smartphone } from "lucide-react";
import { MfaMethodSetup } from "@/components/auth/MfaMethodSetup";
import {
  CodeField,
  MfaHeader,
  MfaNotice,
  ResendLine,
  useCooldown,
} from "@/components/auth/MfaParts";
import { Button } from "@/components/ui/button";
import type { MfaSession, MfaStatus } from "@/lib/authMfaFlow";
import { sanitizeReturnTo } from "@/lib/authReturnTo";

const METHODS = [
  {
    id: "totp" as const,
    name: "Authenticator app",
    icon: Smartphone,
    description:
      "Use an app like Google Authenticator or Duo to generate secure sign-in codes.",
  },
  {
    id: "sms" as const,
    name: "Text messages",
    icon: MessageSquare,
    description: "Get sign-in codes sent to your phone by text message.",
  },
];

const SMS_RESEND_SECONDS = 30;

type View =
  | { name: "list" }
  | { name: "setup"; method: "totp" | "sms" }
  | { name: "disable"; method: "totp" | "sms" };

/**
 * Two-factor authentication settings: enable, replace or disable a method.
 * Card content — show with `<MfaScreen>`. `session` is the mfaSession from a
 * management sign-in; an expired grant sends the user back through `/mfa`.
 */
export function MfaManage({
  session,
  returnTo,
}: {
  session: MfaSession;
  returnTo: string;
}) {
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [view, setView] = useState<View>({ name: "list" });
  const [error, setError] = useState<Error | null>(null);

  const load = async () => {
    setError(null);
    try {
      setStatus(await session.status());
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  useEffect(() => {
    void load();
    // Reload when the management session identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  const back = () => {
    setView({ name: "list" });
    void load();
  };

  return (
    <div className="session-record-block">
      <MfaHeader
        title="Two-factor authentication"
        description="Add an extra layer of protection when signing in. You'll be asked for a code each time you sign in."
      />
      {view.name === "setup" ? (
        <MfaMethodSetup
          session={session}
          method={view.method}
          signInPath="/mfa"
          onDone={back}
          onBack={() => setView({ name: "list" })}
        />
      ) : null}
      {view.name === "disable" ? (
        <Disable
          session={session}
          method={view.method}
          onDone={back}
          onBack={() => setView({ name: "list" })}
        />
      ) : null}
      {view.name === "list" ? (
        <div className="space-y-4">
          <MfaNotice error={error} signInPath="/mfa" />
          {!status && !error ? (
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
          ) : null}
          {status
            ? METHODS.map(({ id, name, icon: Icon, description }) => {
                const enrolled = status.methods.includes(id);
                return (
                  <div
                    key={id}
                    className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-4"
                  >
                    <Icon
                      className="h-5 w-5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <div className="min-w-[10rem] flex-1">
                      <p className="font-medium">{name}</p>
                      <p className="text-sm text-muted-foreground">
                        {enrolled
                          ? id === "sms" && status.phone_hint
                            ? `Enabled · ${status.phone_hint}`
                            : "Enabled"
                          : description}
                      </p>
                    </div>
                    <div className="ml-auto flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setView({ name: "setup", method: id })}
                      >
                        {enrolled ? "Replace" : "Enable"}
                      </Button>
                      {enrolled ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setView({ name: "disable", method: id })
                          }
                        >
                          Disable
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })
            : null}
          <Button
            className="h-12 w-full font-medium"
            onClick={() => {
              window.location.href = sanitizeReturnTo(returnTo);
            }}
          >
            Done
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function Disable({
  session,
  method,
  onDone,
  onBack,
}: {
  session: MfaSession;
  method: "totp" | "sms";
  onDone: () => void;
  onBack: () => void;
}) {
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(method === "totp");
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useCooldown();

  const run = async <T,>(task: () => Promise<T>): Promise<T | null> => {
    setError(null);
    setBusy(true);
    try {
      return await task();
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async () => {
    if (await run(() => session.sendProofCode())) {
      setCodeSent(true);
      setCooldown(SMS_RESEND_SECONDS);
    }
  };

  const confirm = async (value = code) => {
    if (busy || value.length < 6) return;
    if (await run(() => session.removeMethod(method, value, method))) {
      onDone();
    } else {
      setCode("");
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-center text-lg font-semibold">
        {method === "totp"
          ? "Enter a code from your authenticator app"
          : "Verify with a code sent to your phone"}
      </h2>
      <MfaNotice error={error} signInPath="/mfa" />
      {codeSent ? (
        <>
          <CodeField
            id="mfa-disable-code"
            value={code}
            onChange={setCode}
            onComplete={(value) => void confirm(value)}
          />
          {method === "sms" ? (
            <ResendLine
              cooldown={cooldown}
              disabled={busy}
              onResend={() => void sendCode()}
            />
          ) : null}
        </>
      ) : (
        <Button
          className="h-11 w-full"
          disabled={busy}
          onClick={() => void sendCode()}
        >
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Send Code
        </Button>
      )}
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Button
          variant="outline"
          className="h-11"
          disabled={busy}
          onClick={onBack}
        >
          Cancel
        </Button>
        <Button
          className="h-11"
          disabled={busy || !codeSent || code.length < 6}
          onClick={() => void confirm()}
        >
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Verify & Disable
        </Button>
      </div>
    </div>
  );
}

export default MfaManage;
