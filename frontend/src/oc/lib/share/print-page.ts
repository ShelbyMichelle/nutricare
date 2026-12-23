/**
 * Opens the browser's print screen (on phones this is also "Save as PDF").
 * Menus, buttons and forms are hidden by the print styles, so only the
 * results print.
 */
export function printPage(): void {
  window.print();
}
