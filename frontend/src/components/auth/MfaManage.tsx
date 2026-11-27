"use client";

import { useEffect, useState } from "react";
import { Loader2, Smartphone } from "lucide-react";
import { MfaMethodSetup } from "@/components/auth/MfaMethodSetup";
import {
  CodeField,
  MfaHeader,
  MfaNotice,
} from "@/components/auth/MfaParts";
import { Button } from "@/components/ui/button";
import type { MfaSession, MfaStatus } from "@/lib/authMfaFlow";
import { sanitizeReturnTo } from "@/lib/authReturnTo";

type View = { name: "list" } | { name: "setup" } | { name: "disable" };

/**
 * Two-factor authentication settings (authenticator app only).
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  const back = () => {
    setView({ name: "list" });
    void load();
  };

  const enrolled = Boolean(status?.methods.includes("totp"));

  return (
    <div className="session-record-block">
      <MfaHeader
        title="Two-factor authentication"
        description="Add an authenticator app for an extra layer of protection when signing in."
      />
      {view.name === "setup" ? (
        <MfaMethodSetup
          session={session}
          signInPath="/mfa"
          onDone={back}
          onBack={() => setView({ name: "list" })}
        />
      ) : null}
      {view.name === "disable" ? (
        <Disable
          session={session}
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
          {status ? (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-4">
              <Smartphone
                className="h-5 w-5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="min-w-[10rem] flex-1">
                <p className="font-medium">Authenticator app</p>
                <p className="text-sm text-muted-foreground">
                  {enrolled
                    ? "Enabled"
                    : "Use an app like Google Authenticator or Duo to generate secure sign-in codes."}
                </p>
              </div>
              <div className="ml-auto flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setView({ name: "setup" })}
                >
                  {enrolled ? "Replace" : "Enable"}
                </Button>
                {enrolled ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setView({ name: "disable" })}
                  >
                    Disable
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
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
  onDone,
  onBack,
}: {
  session: MfaSession;
  onDone: () => void;
  onBack: () => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  const confirm = async (value = code) => {
    if (busy || value.length < 6) return;
    setError(null);
    setBusy(true);
    try {
      await session.removeMethod("totp", value, "totp");
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      setCode("");
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-center text-lg font-semibold">
        Enter a code from your authenticator app
      </h2>
      <MfaNotice error={error} signInPath="/mfa" />
      <CodeField
        id="mfa-disable-code"
        value={code}
        onChange={setCode}
        onComplete={(value) => void confirm(value)}
      />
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
          disabled={busy || code.length < 6}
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
