"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Patient information lives only in React state on the open page.
 * It is never written to the database, browser storage, the URL, cookies,
 * analytics or logs. It is cleared when the user presses Reset, leaves the
 * page, signs out, or the screen locks after inactivity.
 */
export const CLEAR_EVENT = "officialcare:clear-patient-data";

/** Ask every open assessment on this page to forget what was entered. */
export function clearAllPatientData() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CLEAR_EVENT));
}

/** State for patient inputs that is cleared on Reset, idle lock and sign-out. */
export function useTemporaryAssessment<T>(initial: () => T) {
  const [value, setValue] = useState<T>(initial);
  const reset = useCallback(() => setValue(initial()), [initial]);
  useEffect(() => {
    window.addEventListener(CLEAR_EVENT, reset);
    return () => window.removeEventListener(CLEAR_EVENT, reset);
  }, [reset]);
  return [value, setValue, reset] as const;
}
