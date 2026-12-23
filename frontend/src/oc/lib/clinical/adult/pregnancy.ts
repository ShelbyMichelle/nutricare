/**
 * Pregnancy layer for the adult assessment: BMI before pregnancy, gestational
 * weight gain (IOM 2009) and the energy addition by trimester (FAO/WHO/UNU 2004).
 *
 * - Institute of Medicine and National Research Council. Weight Gain During
 *   Pregnancy: Reexamining the Guidelines. Washington, DC: National Academies
 *   Press; 2009. Summary, Table S-1 (p. 2): total gain and 2nd/3rd trimester
 *   rates by pre-pregnancy BMI; calculations assume 0.5-2 kg gain in the first
 *   trimester. Singleton pregnancies.
 * - FAO/WHO/UNU. Human energy requirements. 2004, section 6.3: +85, +285 and
 *   +475 kcal/day in the first, second and third trimesters (the same values
 *   as the Knowledge hub pregnancy calculator).
 */
import hubTables from "@/oc/lib/data/hub/tables.json";

export const IOM_GWG_REF = "Institute of Medicine (US) and National Research Council. Weight Gain During Pregnancy: Reexamining the Guidelines. Washington, DC: National Academies Press; 2009. Summary, Table S-1, p. 2 (singleton pregnancy).";
export const FAO_PREG_REF = "FAO/WHO/UNU. Human energy requirements. Report of a Joint FAO/WHO/UNU Expert Consultation. Rome: FAO; 2004. Section 6.3 (pregnancy).";

type Range = readonly [number, number];
export const IOM_GWG: readonly { group: string; maxBmi: number; total: Range; rate: Range; rateMean: number }[] = [
  { group: "Underweight (BMI under 18.5)", maxBmi: 18.5, total: [12.5, 18], rate: [0.44, 0.58], rateMean: 0.51 },
  { group: "Normal weight (BMI 18.5-24.9)", maxBmi: 25, total: [11.5, 16], rate: [0.35, 0.5], rateMean: 0.42 },
  { group: "Overweight (BMI 25.0-29.9)", maxBmi: 30, total: [7, 11.5], rate: [0.23, 0.33], rateMean: 0.28 },
  { group: "Obese (BMI 30 or more)", maxBmi: Infinity, total: [5, 9], rate: [0.17, 0.27], rateMean: 0.22 },
];
export const FIRST_TRIMESTER_GAIN: Range = [0.5, 2];
const FIRST_TRIMESTER_END = 13;

const r1 = (n: number) => Math.round(n * 10) / 10;

export const trimester = (weeks: number): "t1" | "t2" | "t3" => (weeks < 14 ? "t1" : weeks < 28 ? "t2" : "t3");
export function pregnancyEnergyAddition(weeks: number): { add: number; label: string } {
  const t = trimester(weeks);
  const add = (hubTables as { pregAdd: { fao: Record<string, number> } }).pregAdd.fao[t]!;
  const label = { t1: "first", t2: "second", t3: "third" }[t];
  return { add, label: `${label} trimester (week ${weeks})` };
}

export interface GwgResult {
  preBmi: number;
  group: string;
  total: Range;
  expected: Range;
  gained: number;
  status: "below" | "within" | "above";
  steps: string[];
}

export function gestationalWeightGain(preWeightKg: number, heightCm: number, currentKg: number, weeks: number): GwgResult {
  const preBmi = preWeightKg / (heightCm / 100) ** 2;
  const row = IOM_GWG.find((g) => preBmi < g.maxBmi)!;
  const later = Math.max(0, weeks - FIRST_TRIMESTER_END);
  const frac = Math.min(weeks, FIRST_TRIMESTER_END) / FIRST_TRIMESTER_END;
  const expected: Range = [r1(FIRST_TRIMESTER_GAIN[0] * frac + row.rate[0] * later), r1(FIRST_TRIMESTER_GAIN[1] * frac + row.rate[1] * later)];
  const gained = r1(currentKg - preWeightKg);
  const status = gained < expected[0] ? "below" : gained > expected[1] ? "above" : "within";
  const steps = [
    `BMI before pregnancy = ${preWeightKg} / (${heightCm / 100})^2 = ${preBmi.toFixed(1)} kg/m2: ${row.group}`,
    `Recommended total gain for this group: ${row.total[0]}-${row.total[1]} kg; 2nd and 3rd trimester rate ${row.rate[0]}-${row.rate[1]} kg/week (mean ${row.rateMean})`,
    weeks <= FIRST_TRIMESTER_END
      ? `Expected by week ${weeks}: ${expected[0]}-${expected[1]} kg (first trimester 0.5-2 kg, prorated)`
      : `Expected by week ${weeks}: first trimester 0.5-2 kg + ${later} weeks x ${row.rate[0]}-${row.rate[1]} kg = ${expected[0]}-${expected[1]} kg`,
    `Gained so far: ${currentKg} - ${preWeightKg} = ${gained} kg (${status === "within" ? "within" : status} the expected range)`,
  ];
  return { preBmi, group: row.group, total: row.total, expected, gained, status, steps };
}
