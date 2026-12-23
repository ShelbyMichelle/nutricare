/**
 * ENTERAL nutrition for preterm infants: ESPGHAN Committee on Nutrition 2022
 * position paper (Embleton et al., JPGN 2023;76:248-268).
 *
 * Every number below was copied from the authors' accepted manuscript
 * (University of Glasgow repository, eprints.gla.ac.uk/284736) on 22 Dec 2026.
 * Recommendations are cited by section and number (R1, R2...) with the grade
 * of recommendation (GOR) as printed. The paper covers preterm infants with a
 * birth weight under 1800 g.
 *
 * Term-child equations (Schofield, WHO 1985) and stress factors must never be
 * used for these infants; the app's Prematurity education topic says the same.
 */

export const EMBLETON_REF =
  "Embleton ND, et al. Enteral nutrition in preterm infants (2022): a position paper from the ESPGHAN Committee on Nutrition and invited experts. J Pediatr Gastroenterol Nutr 2023;76(2):248-268. doi:10.1097/MPG.0000000000003642";

type Range = readonly [number, number];

/** Energy section: R1 115-140 kcal/kg/d (GOR A); R2 above 140 only when growth is slow, never above 160 (GOR B); R3 protein:energy 2.8-3.6 g/100 kcal (GOR B). */
export const PRETERM_ENERGY = { range: [115, 140] as Range, slowGrowthMax: 160, proteinPer100kcal: [2.8, 3.6] as Range };
/** Protein section: R1 at least 3.5-4.0 g/kg/d (strong); up to 4.5 g/kg/d where growth is slow. */
export const PRETERM_PROTEIN = { range: [3.5, 4.0] as Range, slowGrowthMax: 4.5 };
/** Fluid section: R1 150-180 mL/kg/d (GOR B); R2 as low as 135 (GPP); R3 up to 200 (GPP). */
export const PRETERM_FLUID = { range: [150, 180] as Range, low: 135, high: 200 };
/** Feed advancement: routine daily increment 18-30 mL/kg/day (R1). */
export const PRETERM_ADVANCE: Range = [18, 30];
/** Growth conclusion C2: fetal weight gain falls from just above 20 g/kg/d at 23-25 weeks to about 10 g/kg/d at term. A reference, not a target. */
export const FETAL_GAIN = { early: 20, term: 10 };
/** Micronutrients: iron 2-3 mg/kg/d from 2 weeks for very low birth weight infants; Ca 120-200 mg/kg/d, P 70-115 mg/kg/d (R2); vitamin D 400-700 IU/kg/d (R1). */
export const PRETERM_MICRO = { ironMgPerKg: [2, 3] as Range, caMgPerKg: [120, 200] as Range, pMgPerKg: [70, 115] as Range, vitDIuPerKg: [400, 700] as Range };

const BW_LIMIT_KG = 1.8;
const TERM_WEEKS = 40;

/** Postmenstrual age in completed weeks (gestational age at birth + weeks since birth). */
export const postmenstrualWeeks = (gaWeeks: number, ageDays: number) => gaWeeks + ageDays / 7;

/** True when the infant was born preterm and has not yet reached term-equivalent age. */
export function isPretermBeforeTerm(gaWeeks: number | null | undefined, ageDays: number | null | undefined): boolean {
  if (gaWeeks == null || ageDays == null || !Number.isFinite(gaWeeks) || !Number.isFinite(ageDays)) return false;
  return gaWeeks < 37 && postmenstrualWeeks(gaWeeks, ageDays) < TERM_WEEKS;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export interface PretermResult {
  pma: number;
  energy: { low: number; high: number; mid: number; perKg: Range; steps: string[] };
  protein: { low: number; high: number; mid: number; perKg: Range; steps: string[] };
  fluid: { low: number; high: number; steps: string[] };
  advance: { low: number; high: number };
  micro: { iron: Range; ca: Range; p: Range; vitD: Range };
  notes: string[];
  ref: string;
}

export function pretermEnteral(gaWeeks: number, ageDays: number, weightKg: number, birthWeightKg?: number | null): PretermResult {
  const pma = postmenstrualWeeks(gaWeeks, ageDays);
  const w = weightKg;
  const eL = Math.round(PRETERM_ENERGY.range[0] * w), eH = Math.round(PRETERM_ENERGY.range[1] * w);
  const pL = r1(PRETERM_PROTEIN.range[0] * w), pH = r1(PRETERM_PROTEIN.range[1] * w);
  const fL = Math.round(PRETERM_FLUID.range[0] * w), fH = Math.round(PRETERM_FLUID.range[1] * w);
  const notes = [
    `Postmenstrual age ${r1(pma)} weeks (born at ${gaWeeks} weeks + ${Math.floor(ageDays / 7)} weeks ${ageDays % 7} days). Term-child equations and stress factors are not used before term-equivalent age.`,
    `Energy above 140 kcal/kg/day only when growth is below the recommended range and protein is sufficient, never above ${PRETERM_ENERGY.slowGrowthMax} kcal/kg/day (Energy R2). Protein may go up to ${PRETERM_PROTEIN.slowGrowthMax} g/kg/day when growth is slow (Protein R1). Protein to energy ratio ${PRETERM_ENERGY.proteinPer100kcal.join("-")} g/100 kcal (Energy R3).`,
    `Fluid as low as ${PRETERM_FLUID.low} mL/kg/day may be safe if nutrient needs are met; up to ${PRETERM_FLUID.high} mL/kg/day may be appropriate in individual infants (Fluid R2, R3).`,
    `Feed advancement: routine daily increment of ${PRETERM_ADVANCE.join("-")} mL/kg/day (${Math.round(PRETERM_ADVANCE[0] * w)}-${Math.round(PRETERM_ADVANCE[1] * w)} mL/day at ${w} kg).`,
    `Reference for weight gain: fetal weight gain falls from just above ${FETAL_GAIN.early} g/kg/day at 23-25 weeks to about ${FETAL_GAIN.term} g/kg/day at term (Growth, conclusion 2). This is a reference, not a target.`,
    `Micronutrients: iron ${PRETERM_MICRO.ironMgPerKg.join("-")} mg/kg/day from 2 weeks of age in very low birth weight infants; calcium ${PRETERM_MICRO.caMgPerKg.join("-")} mg/kg/day and phosphorus ${PRETERM_MICRO.pMgPerKg.join("-")} mg/kg/day; vitamin D ${PRETERM_MICRO.vitDIuPerKg.join("-")} IU/kg/day.`,
  ];
  if (birthWeightKg == null) notes.unshift("Birth weight not entered: the paper covers preterm infants with a birth weight under 1800 g. Enter the birth weight to confirm it applies.");
  else if (birthWeightKg >= BW_LIMIT_KG) notes.unshift(`Birth weight ${birthWeightKg} kg is 1800 g or more: the paper covers birth weights under 1800 g. Shown as a guide; the neonatal team sets the plan for larger preterm babies.`);
  return {
    pma,
    energy: {
      low: eL, high: eH, mid: Math.round((eL + eH) / 2), perKg: PRETERM_ENERGY.range,
      steps: [`Preterm infant, enteral feeds (ESPGHAN 2022, Energy R1, GOR A): ${PRETERM_ENERGY.range.join("-")} kcal/kg/day x ${w} kg = ${eL}-${eH} kcal/day`],
    },
    protein: {
      low: pL, high: pH, mid: r1((pL + pH) / 2), perKg: PRETERM_PROTEIN.range,
      steps: [`Preterm infant, enteral feeds (ESPGHAN 2022, Protein R1, strong): ${PRETERM_PROTEIN.range.join("-")} g/kg/day x ${w} kg = ${pL}-${pH} g/day`],
    },
    fluid: { low: fL, high: fH, steps: [`Stable growing preterm infant (ESPGHAN 2022, Fluid R1, GOR B): ${PRETERM_FLUID.range.join("-")} mL/kg/day x ${w} kg = ${fL}-${fH} mL/day`] },
    advance: { low: Math.round(PRETERM_ADVANCE[0] * w), high: Math.round(PRETERM_ADVANCE[1] * w) },
    micro: { iron: PRETERM_MICRO.ironMgPerKg, ca: PRETERM_MICRO.caMgPerKg, p: PRETERM_MICRO.pMgPerKg, vitD: PRETERM_MICRO.vitDIuPerKg },
    notes,
    ref: EMBLETON_REF,
  };
}
