"use client";

import { useEffect, useRef } from "react";
import type { UsageTool } from "./tools";

/**
 * Adds one to the anonymous usage count for a tool. Only the tool's name is
 * sent: never a value, a result or anything about a patient. If the device is
 * offline the count is simply skipped.
 */
export function countUse(tool: UsageTool): void {
  if (typeof navigator === "undefined" || !navigator.onLine) return;
  try {
    void fetch("/api/usage", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tool }), keepalive: true }).catch(() => undefined);
  } catch {
    /* counting must never get in the way of the tool */
  }
}

/** Counts once each time `ready` becomes true (a result appears); after a Reset it can count again. */
export function useCountWhenReady(tool: UsageTool, ready: boolean): void {
  const was = useRef(false);
  useEffect(() => {
    if (ready && !was.current) countUse(tool);
    was.current = ready;
  }, [tool, ready]);
}
