/**
 * ESPGHAN/ESPEN/ESPR/CSPEN 2018 paediatric PARENTERAL nutrition guidance:
 * energy (Joosten et al.) and amino acids (van Goudoever et al.).
 *
 * Every number below was copied from the published PDFs (Clinical Nutrition
 * 2018;37) on 21 Dec 2026. Page numbers are the journal's printed pages.
 * These are for children on parenteral (intravenous) nutrition. They are shown
 * as extra guidance and never replace the app's own energy and protein results.
 */

export const ESPGHAN_ENERGY_REF =
  "Joosten K, Embleton N, Yan W, Senterre T. ESPGHAN/ESPEN/ESPR/CSPEN guidelines on pediatric parenteral nutrition: Energy. Clin Nutr 2018;37:2309-2314. doi:10.1016/j.clnu.2018.06.944";
export const ESPGHAN_AA_REF =
  "van Goudoever JB, Carnielli V, Darmaun D, Sainz de Pipaon M. ESPGHAN/ESPEN/ESPR/CSPEN guidelines on pediatric parenteral nutrition: Amino acids. Clin Nutr 2018;37:2315-2323. doi:10.1016/j.clnu.2018.06.945";

export type PnPhase = "acute" | "stable" | "recovery" | "preterm_day1" | "preterm_growing";

export const PN_PHASES: readonly (readonly [PnPhase, string])[] = [
  ["acute", "Critical illness: acute phase"],
  ["stable", "Critical illness: stable phase"],
  ["recovery", "Recovery, or not critically ill"],
  ["preterm_day1", "Preterm newborn: first day of life"],
  ["preterm_growing", "Preterm newborn: after the first days (growing)"],
];

type Range = readonly [number, number];

/** Table 2, p. 2311: energy (kcal/kg/day) for parenteral nutrition, 2016 columns. Age groups in years. */
export const ENERGY_TABLE: readonly { band: string; maxYears: number; recovery: Range; stable: Range; acute: Range }[] = [
  { band: "0-1 years", maxYears: 1, recovery: [75, 85], stable: [60, 65], acute: [45, 50] },
  { band: "1-7 years", maxYears: 7, recovery: [65, 75], stable: [55, 60], acute: [40, 45] },
  { band: "7-12 years", maxYears: 12, recovery: [55, 65], stable: [40, 55], acute: [30, 40] },
  { band: "12-18 years", maxYears: 18, recovery: [30, 55], stable: [25, 40], acute: [20, 30] },
];
/** Table 2 preterm row: recovery 90-120; first day of life 45-55 (footnote a). R 2.4 and R 2.6, p. 2310. */
export const PRETERM_ENERGY = { day1: [45, 55] as Range, growing: [90, 120] as Range };

/** Amino acids for stable patients, p. 2316 (recommendations) and Table 3, p. 2319. */
export const PRETERM_AA = { day1Min: 1.5, day1Table: [1.5, 2.5] as Range, growing: [2.5, 3.5] as Range };

export interface PnInput { ageDays: number | null; weightKg: number | null; phase: PnPhase }
export interface PnResult {
  ok: boolean;
  error?: string;
  energy?: { perKg: Range; kcal: Range; basis: string };
  aminoAcids?: { text: string; perKg?: Range; g?: Range; basis: string };
  notes: string[];
  refs: string[];
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const times = (w: number, [a, b]: Range): Range => [Math.round(w * a), Math.round(w * b)];
const timesG = (w: number, [a, b]: Range): Range => [r1(w * a), r1(w * b)];

/** Term-born infants, from birth to the end of the first month (the guideline's "term infants"). */
const TERM_INFANT_MAX_DAYS = 30;

export function espghanPn({ ageDays, weightKg, phase }: PnInput): PnResult {
  const refs = [ESPGHAN_ENERGY_REF, ESPGHAN_AA_REF];
  if (weightKg == null || !(weightKg > 0)) return { ok: false, error: "Enter the weight.", notes: [], refs };
  const w = weightKg;

  if (phase === "preterm_day1" || phase === "preterm_growing") {
    const day1 = phase === "preterm_day1";
    const e = day1 ? PRETERM_ENERGY.day1 : PRETERM_ENERGY.growing;
    return {
      ok: true,
      energy: {
        perKg: e,
        kcal: times(w, e),
        basis: day1
          ? "R 2.4 (p. 2310): on the first day of life, at least 45-55 kcal/kg/day to meet minimal energy needs."
          : "R 2.6 (p. 2310): very low birth weight infants, 90-120 kcal/kg/day to approach intra-uterine growth. Table 2, p. 2311.",
      },
      aminoAcids: day1
        ? { text: `At least ${PRETERM_AA.day1Min} g/kg/day (${r1(w * PRETERM_AA.day1Min)} g/day)`, perKg: PRETERM_AA.day1Table, g: timesG(w, PRETERM_AA.day1Table), basis: "R 3.1 (p. 2316): start on the first day with at least 1.5 g/kg/day. Table 3 (p. 2319): 1.5-2.5 g/kg/day on the first day." }
        : { text: "2.5-3.5 g/kg/day", perKg: PRETERM_AA.growing, g: timesG(w, PRETERM_AA.growing), basis: "R 3.2 (p. 2316): from day 2 onwards, 2.5-3.5 g/kg/day. R 3.3: above 3.5 g/kg/day only in clinical trials." },
      notes: day1 ? [] : ["R 2.5 (p. 2310): after the first weight loss, aim for a weight gain of 17-20 g/kg/day in very low birth weight infants."],
      refs,
    };
  }

  if (ageDays == null) return { ok: false, error: "Enter the age or date of birth.", notes: [], refs };
  // Birthdays count from the day they fall (365 days = 1 year).
  const row = ENERGY_TABLE.find((r) => ageDays < Math.round(r.maxYears * 365.25));
  if (!row) return { ok: false, error: "This guidance covers children up to 18 years.", notes: [], refs };
  const e = row[phase];
  const phaseWord = phase === "acute" ? "acute phase" : phase === "stable" ? "stable phase" : "recovery phase";

  let aminoAcids: PnResult["aminoAcids"];
  if (phase === "acute") {
    aminoAcids = {
      text: "No g/kg figure for the acute phase",
      basis: "R 3.5, 3.7, 3.9 and 3.11 (p. 2316): in critically ill children, withholding parenteral nutrition, including amino acids, for 1 week while giving micronutrients can be considered.",
    };
  } else if (ageDays <= TERM_INFANT_MAX_DAYS) {
    aminoAcids = { text: "1.5-3.0 g/kg/day", perKg: [1.5, 3.0], g: timesG(w, [1.5, 3.0]), basis: "R 3.4 (p. 2316): stable term infants, at least 1.5 g/kg/day and not more than 3.0 g/kg/day. Table 3 (p. 2319): 1.5-3.0." };
  } else if (ageDays < Math.round(3 * 365.25)) {
    aminoAcids = { text: `At least 1.0 g/kg/day (${r1(w)} g/day); Table 3 gives 2.5 g/kg/day (${r1(w * 2.5)} g/day)`, basis: "R 3.6 (p. 2316): stable infants and children from 1 month to 3 years, at least 1.0 g/kg/day. Table 3 (p. 2319): 2.5 g/kg/day from the 2nd month to the 3rd year." };
  } else {
    aminoAcids = { text: "1.0-2.0 g/kg/day", perKg: [1.0, 2.0], g: timesG(w, [1.0, 2.0]), basis: ageDays < Math.round(12 * 365.25) ? "R 3.8 (p. 2316): stable children aged 3-12 years, 1.0-2.0 g/kg/day may be considered." : "R 3.10 (p. 2316): stable adolescents, at least 1.0 and at most 2.0 g/kg/day may be considered." };
  }

  const notes = [
    "Table 2 note (p. 2311): acute and stable phase values apply in critical care; recovery phase values can be used for all other patients.",
  ];
  if (phase === "acute") notes.push("R 2.9 (p. 2310): withholding parenteral nutrition for 1 week in critically ill children while giving micronutrients can be considered.");
  if (phase === "stable") notes.push("R 2.8 (p. 2310): in the stable phase, energy can be increased to about 1.3 x REE (Schofield) to allow growth, and further in recovery.");

  return {
    ok: true,
    energy: { perKg: e, kcal: times(w, e), basis: `Table 2 (p. 2311), ${row.band}, ${phaseWord}: ${e[0]}-${e[1]} kcal/kg/day.` },
    aminoAcids,
    notes,
    refs,
  };
}
