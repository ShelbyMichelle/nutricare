"use client";

import { useEffect, useState } from "react";
import { CloudOff, RefreshCw, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  flushOutbox,
  startOfflineSyncListeners,
  subscribeOfflineSync,
} from "@/lib/offline/sync";

export default function OfflineBanner() {
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    const stop = startOfflineSyncListeners();
    const unsub = subscribeOfflineSync((state) => {
      setOnline(state.online);
      setPending(state.pending);
      setSyncing(state.syncing);
      setLastError(state.lastError ?? null);
    });
    return () => {
      stop();
      unsub();
    };
  }, []);

  if (online && pending === 0) return null;

  return (
    <div
      className={`border-b px-4 py-2 text-[12.5px] ${
        online
          ? "border-amber-200 bg-amber-50 text-amber-950"
          : "border-rose-200 bg-rose-50 text-rose-950"
      }`}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2">
          {online ? (
            <Wifi className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <CloudOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          <div>
            <p className="font-semibold">
              {online
                ? pending
                  ? `${pending} change${pending === 1 ? "" : "s"} waiting to sync`
                  : "Online"
                : "Offline — ADIME saves are queued on this device"}
            </p>
            <p className="text-[11.5px] opacity-90">
              {online
                ? lastError
                  ? `Last sync issue: ${lastError}`
                  : "Queued assessments, monitoring, diagnoses, interventions and evaluations will upload when the connection is stable."
                : "Open a patient while online first so the record is cached. New ADIME entries sync automatically when you reconnect."}
            </p>
          </div>
        </div>
        {online && pending > 0 ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 rounded-lg bg-white"
            disabled={syncing}
            onClick={() => void flushOutbox()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing…" : "Sync now"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
