"use client";

import { useState } from "react";
import { copyText } from "@/oc/lib/share/copy-text";

/** Copies a number to the clipboard. Nothing is stored or sent. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState<"copied" | "failed" | null>(null);
  async function copy() {
    setDone((await copyText(value)) ? "copied" : "failed");
    setTimeout(() => setDone(null), 2500);
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${label}`}
      className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line-strong bg-white px-4 text-sm font-medium text-brand-900 hover:bg-brand-50 focus:outline-none focus:shadow-focus"
    >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {done === "copied" ? <path d="m5 12.5 4.5 4.5L19 7.5" /> : <><rect x="8" y="8" width="11" height="12" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h8" /></>}
      </svg>
      <span aria-live="polite">{done === "copied" ? "Copied" : done === "failed" ? "Select and copy" : "Copy"}</span>
    </button>
  );
}
