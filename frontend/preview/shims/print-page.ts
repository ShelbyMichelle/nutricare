/**
 * Preview stand-in for @/lib/share/print-page. The claude.ai frame blocks the
 * browser's print screen, so the preview explains this in a small dialog
 * (preview/main.tsx listens for the event) instead of doing nothing.
 */
export function printPage(): void {
  window.dispatchEvent(new Event("oc-preview-print"));
}
