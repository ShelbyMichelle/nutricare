/**
 * MUAC classification for children, from the Malawi CMAM Guidelines 2016
 * (2nd edition): Table 4 "MUAC cut-offs" (printed p. 14) for 6-59 months and
 * 5-9 years, and the OTP/SFP admission criteria (printed p. 17) for
 * 10-15 years. Bilateral pitting oedema means SAM at any MUAC (p. 17).
 * No other cut-offs are used; outside these ages no class is given.
 */
export const MUAC_REF = "Malawi CMAM Guidelines 2016, Table 4 (p. 14) and admission criteria (p. 17)";

export type MuacClass = "sam" | "mam" | "none";
export type MuacResult =
  | { ok: false; reason: string }
  | { ok: true; cls: MuacClass; label: string; band: string; cutoffs: string; oedema: boolean; source: string };

/** Age bands and cut-offs (cm) from the CMAM 2016 tables cited above. */
export const MUAC_BANDS = [
  { min: 6, max: 60, band: "6-59 months", sam: 11.5, mam: 12.5, src: "Table 4 (p. 14)" },
  { min: 60, max: 120, band: "5-9 years", sam: 13.0, mam: 14.5, src: "Table 4 (p. 14)" },
  { min: 120, max: 192, band: "10-15 years", sam: 16.0, mam: 18.5, src: "OTP and SFP admission criteria (p. 17)" },
] as const;

/** ageMonths: completed months (days / 30.4375). */
export function classifyMuac(muacCm: number | null, ageMonths: number | null, oedema: boolean): MuacResult {
  if (ageMonths == null || !Number.isFinite(ageMonths)) return { ok: false, reason: "Age is needed to classify MUAC." };
  const b = MUAC_BANDS.find((x) => ageMonths >= x.min && ageMonths < x.max);
  if (!b) return { ok: false, reason: ageMonths < 6 ? "MUAC cut-offs in the CMAM guideline start at 6 months. For infants under 6 months, use the infant criteria (visible wasting, oedema, feeding problems)." : "The CMAM guideline gives child MUAC cut-offs up to 15 years. Use the adolescent and adult assessment." };
  const cutoffs = `SAM below ${b.sam.toFixed(1)} cm; MAM ${b.sam.toFixed(1)} to below ${b.mam.toFixed(1)} cm (${b.band})`;
  const source = `CMAM 2016, ${b.src}`;
  if (oedema) return { ok: true, cls: "sam", label: "Severe acute malnutrition (bilateral pitting oedema)", band: b.band, cutoffs, oedema: true, source };
  if (muacCm == null || !Number.isFinite(muacCm)) return { ok: false, reason: "Enter MUAC to classify." };
  if (muacCm < 5 || muacCm > 40) return { ok: false, reason: "MUAC must be between 5 and 40 cm. Check the measurement." };
  if (muacCm < b.sam) return { ok: true, cls: "sam", label: "Severe acute malnutrition by MUAC", band: b.band, cutoffs, oedema: false, source };
  if (muacCm < b.mam) return { ok: true, cls: "mam", label: "Moderate acute malnutrition by MUAC", band: b.band, cutoffs, oedema: false, source };
  return { ok: true, cls: "none", label: "No acute malnutrition by MUAC", band: b.band, cutoffs, oedema: false, source };
}
