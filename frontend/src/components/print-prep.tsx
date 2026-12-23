"use client";

import { useEffect } from "react";

/**
 * When a page is printed (Print button or the browser's own menu), opens every
 * folded section so the whole handout or result prints, then folds them back.
 */
export function PrintPrep() {
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const before = () => {
      // Added to, not replaced: the browser can fire beforeprint twice before afterprint.
      for (const d of document.querySelectorAll<HTMLDetailsElement>("main details:not([open])")) {
        d.open = true;
        opened.push(d);
      }
    };
    const after = () => {
      for (const d of opened) d.open = false;
      opened = [];
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  return null;
}
