/**
 * Children with burns: Galveston energy formulas, burn protein range and the
 * Malawi supplemental-nutrition threshold.
 *
 * Sources (checked 22 Dec 2026):
 * - Clark A, Imran J, Madni T, Wolf SE. Nutrition and metabolism in burn
 *   patients. Burns Trauma 2017;5:11 (CC BY 4.0). Table 1 gives the Galveston
 *   formulas by age band; the text gives 2.5-4.0 g/kg/day protein for burned
 *   children (citing the ISBI Practice Guidelines for Burn Care, Burns 2016)
 *   and enteral feeding within 24 h of injury.
 * - Malawi Standard Treatment Guidelines 6th ed. (2023), 20.4 Burns, printed
 *   p. 438: children with burns over 10% TBSA need supplemental nutrition.
 * - Mosteller RD. Simplified calculation of body-surface area. N Engl J Med
 *   1987;317:1098.
 */

export const BURN_REFS = {
  clark: "Clark A, Imran J, Madni T, Wolf SE. Nutrition and metabolism in burn patients. Burns Trauma 2017;5:11. doi:10.1186/s41038-017-0076-x (Table 1: Galveston formulas; protein 2.5-4.0 g/kg/day for children, citing ISBI Practice Guidelines for Burn Care, Burns 2016;42:953-1021).",
  mstg: "Malawi Standard Treatment Guidelines (MSTG), 6th edition. Ministry of Health, Malawi, 2023. 20.4 Burns, emergency management of burns in children, p. 438.",
  mosteller: "Mosteller RD. Simplified calculation of body-surface area. N Engl J Med 1987;317(17):1098.",
} as const;

/** Galveston formulas (kcal/day) = base x BSA + burn x BSA burned. Age bands in years, upper bound exclusive. */
export const GALVESTON: readonly { band: string; maxYears: number; base: number; burn: number }[] = [
  { band: "0-1 year", maxYears: 1, base: 2100, burn: 1000 },
  { band: "1-11 years", maxYears: 12, base: 1800, burn: 1300 },
  { band: "12-18 years", maxYears: 19, base: 1500, burn: 1500 },
];
export const BURN_PROTEIN_G_PER_KG = [2.5, 4.0] as const;
export const MSTG_SUPPLEMENT_TBSA = 10;

const r2 = (n: number) => Math.round(n * 100) / 100;
const r1 = (n: number) => Math.round(n * 10) / 10;

export const mostellerBsa = (heightCm: number, weightKg: number) => Math.sqrt((heightCm * weightKg) / 3600);

export interface BurnResult {
  ok: boolean;
  error?: string;
  bsa?: number;
  burnedBsa?: number;
  band?: string;
  kcal?: number;
  proteinG?: readonly [number, number];
  steps: string[];
  notes: string[];
  refs: string[];
}

export function burnRequirements(ageYears: number, weightKg: number, heightCm: number | null | undefined, tbsaPct: number): BurnResult {
  const refs = [BURN_REFS.clark, BURN_REFS.mosteller, BURN_REFS.mstg];
  if (!(tbsaPct > 0 && tbsaPct <= 100)) return { ok: false, error: "Burn size must be between 1 and 100% of body surface area.", steps: [], notes: [], refs };
  if (heightCm == null || !(heightCm > 30)) return { ok: false, error: "Enter length or height: the Galveston formula uses body surface area.", steps: [], notes: [], refs };
  const row = GALVESTON.find((g) => ageYears < g.maxYears);
  if (!row) return { ok: false, error: "The Galveston formulas cover children up to 18 years: use the adult assessment.", steps: [], notes: [], refs };
  const bsa = mostellerBsa(heightCm, weightKg), burned = (bsa * tbsaPct) / 100;
  const kcal = Math.round(row.base * bsa + row.burn * burned);
  const pL = r1(BURN_PROTEIN_G_PER_KG[0] * weightKg), pH = r1(BURN_PROTEIN_G_PER_KG[1] * weightKg);
  const steps = [
    `Body surface area (Mosteller) = √(${heightCm} cm x ${weightKg} kg ÷ 3600) = ${r2(bsa)} m²`,
    `Burned area = ${r2(bsa)} m² x ${tbsaPct}% = ${r2(burned)} m²`,
    `Galveston formula, ${row.band}: ${row.base} x ${r2(bsa)} + ${row.burn} x ${r2(burned)} = ${kcal} kcal/day (${r1(kcal / weightKg)} kcal/kg)`,
  ];
  const notes = [
    "Energy formulas for burns can overestimate needs; review weight and intake regularly (Clark 2017).",
    "Start nutrition support by the enteral route within 24 hours of injury where possible (Clark 2017).",
  ];
  if (tbsaPct > MSTG_SUPPLEMENT_TBSA) notes.unshift(`Burns over ${MSTG_SUPPLEMENT_TBSA}% TBSA: the child needs supplemental nutrition to aid recovery (MSTG 2023, p. 438).`);
  return { ok: true, bsa, burnedBsa: burned, band: row.band, kcal, proteinG: [pL, pH], steps, notes, refs };
}
