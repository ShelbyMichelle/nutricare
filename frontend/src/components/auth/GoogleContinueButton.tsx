"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { GoogleIcon } from "@/components/auth/icons";

type GoogleContinueButtonProps = {
  onAccessToken: (accessToken: string) => void | Promise<void>;
  onError: (message: string) => void;
  disabled?: boolean;
};

export function GoogleContinueButton({
  onAccessToken,
  onError,
  disabled = false,
}: GoogleContinueButtonProps) {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
  const [mounted, setMounted] = useState(false);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !clientId) return;
    if (window.google?.accounts?.oauth2) {
      setScriptReady(true);
    }
  }, [mounted, clientId]);

  const handleClick = () => {
    if (!clientId) {
      onError(
        "Google sign-in is not configured. Add NEXT_PUBLIC_GOOGLE_CLIENT_ID to the frontend env.",
      );
      return;
    }

    if (!scriptReady || !window.google?.accounts?.oauth2) {
      onError("Google sign-in is still loading. Try again in a moment.");
      return;
    }

    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "openid email profile",
      callback: (response) => {
        if (response.error) {
          onError(response.error_description || response.error);
          return;
        }
        if (!response.access_token) {
          onError("Google did not return an access token.");
          return;
        }
        void onAccessToken(response.access_token);
      },
      error_callback: (error) => {
        if (error.type === "popup_closed") {
          onError("Google sign-in was cancelled.");
          return;
        }
        onError(error.message || "Google sign-in failed.");
      },
    });

    client.requestAccessToken({ prompt: "select_account" });
  };

  return (
    <>
      {mounted && clientId ? (
        <Script
          src="https://accounts.google.com/gsi/client"
          strategy="afterInteractive"
          onLoad={() => setScriptReady(true)}
        />
      ) : null}

      <button
        type="button"
        disabled={disabled}
        onClick={handleClick}
        className="mb-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-md border border-input bg-transparent px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
      >
        <GoogleIcon className="mr-2 h-5 w-5" />
        Continue with Google
      </button>
    </>
  );
}
