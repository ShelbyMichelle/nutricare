"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { clearAllPatientData } from "@/oc/lib/privacy/temporary";

/** After this long without a tap, key press or scroll, typed details are cleared and the person is signed out. */
export const IDLE_MINUTES = 60;

/** Clears every open tool and signs out after 60 minutes of inactivity on this device. Stores nothing. */
export function IdleGuard() {
  const { logout } = useAuth();
  useEffect(() => {
    let last = Date.now();
    const touch = () => { last = Date.now(); };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    for (const e of events) window.addEventListener(e, touch, { passive: true });
    const timer = window.setInterval(() => {
      if (Date.now() - last >= IDLE_MINUTES * 60_000) {
        window.clearInterval(timer);
        clearAllPatientData();
        void logout();
      }
    }, 30_000);
    return () => {
      window.clearInterval(timer);
      for (const e of events) window.removeEventListener(e, touch);
    };
  }, [logout]);
  return null;
}
