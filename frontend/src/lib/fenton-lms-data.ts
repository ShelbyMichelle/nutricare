/**
 * Fenton 2013 preterm LMS tables are licence-gated and are NOT redistributed
 * with NutriCare. Place licensed CSV files under tools/fenton-lms-raw/ and run:
 *   node tools/build-fenton-lms.mjs
 * to regenerate this file with FENTON_LMS_AVAILABLE = true.
 *
 * Cite: Fenton TR, Kim JH. BMC Pediatrics. 2013;13:59.
 * Licence enquiries: Innovate Calgary / Dr Tanis Fenton.
 */
export type FentonLmsRow = readonly [
  week: number,
  L: number,
  M: number,
  S: number,
];
export type FentonLmsTable = {
  readonly male: readonly FentonLmsRow[];
  readonly female: readonly FentonLmsRow[];
};

export const FENTON_LMS_AVAILABLE = false;

export const FENTON_LMS_SOURCE =
  "Fenton 2013 preterm growth charts — LMS not bundled (licence required). https://ucalgary.ca/fenton";

export const FENTON_LMS = {
  weight: { male: [], female: [] } as unknown as FentonLmsTable,
  length: { male: [], female: [] } as unknown as FentonLmsTable,
  hc: { male: [], female: [] } as unknown as FentonLmsTable,
} as const;
