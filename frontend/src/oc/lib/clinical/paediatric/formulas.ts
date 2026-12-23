/**
 * Paediatric energy and protein formulas, ported unchanged from the original
 * OfficialCare engine (paediatric brief, section 6). Age is in years as a
 * decimal (days / 365.25). Out-of-band input returns an error, never a guess.
 */
export const FORMULA_VERSION = "2026-12-08.1";

export type Sex = "M" | "F";
export type Fail = { ok: false; error: string };
const err = (error: string): Fail => ({ ok: false, error });
const round = (x: number, d: number) => { const p = 10 ** d; return Math.round(x * p) / p; };

// 6.1 IOM 2005 protein, healthy children (g/kg/day)
const IOM = [
  { from: 1 / 12, to: 0.5, v: 1.52, label: "1-<6 months" }, { from: 0.5, to: 1, v: 1.5, label: "6-<12 months" },
  { from: 1, to: 4, v: 1.1, label: "1-3 years (to <4 y)" }, { from: 4, to: 14, v: 0.95, label: "4-13 years (to <14 y)" },
  { from: 14, to: 19, v: 0.85, label: "14-18 years (to <19 y)" },
];
export function proteinIom2005(weightKg: number, ageYears: number) {
  const b = IOM.find((x) => ageYears >= x.from && ageYears < x.to);
  if (!(weightKg > 0)) return err("weight must be > 0");
  if (!b) return err("IOM 2005 values cover 1 month to 18 years only");
  return {
    ok: true as const, formula: "IOM 2005 protein (healthy children)", ageBand: b.label, gPerKg: b.v, proteinGPerDay: round(weightKg * b.v, 1), unit: "g/day",
    note: "Band edges 3-4 y and 18-19 y are assumed; confirm with the clinical reviewer.",
  };
}

// ASPEN protein, injured or critically ill children: Mehta NM, Compher C. JPEN 2009;33:260-276, Section 3 rationale, p. 267
// (0-2 y 2-3, 2-13 y 1.5-2, 13-18 y 1.5 g/kg/day). The original brief gave 3 g/kg for 0-2 y; corrected 22 Dec 2026.
// Ranges need an explicit, documented professional choice.
const ASPEN = [
  { from: 0, to: 2, lo: 2, hi: 3, label: "0-<2 years" }, { from: 2, to: 13, lo: 1.5, hi: 2, label: "2-<13 years" },
  { from: 13, to: 19, lo: 1.5, hi: 1.5, label: "13-18 years" },
];
export type AspenResult =
  | { ok: true; formula: string; ageBand: string; gPerKg: number; proteinGPerDay: number; unit: string; rationale: string | null; isDefault?: boolean }
  | { ok: false; error: string; needsSelection?: boolean; range?: [number, number] };
export function proteinAspen(weightKg: number, ageYears: number, selectedGPerKg?: number, rationale?: string): AspenResult {
  const b = ASPEN.find((x) => ageYears >= x.from && ageYears < x.to);
  if (!(weightKg > 0)) return err("weight must be > 0");
  if (!b) return err("ASPEN values cover 0 to 18 years only");
  const range = b.lo !== b.hi;
  if (range && selectedGPerKg === undefined) return { ok: false, error: `Range ${b.lo}-${b.hi} g/kg/day: the professional must select a dose.`, needsSelection: true, range: [b.lo, b.hi] };
  const dose = range ? (selectedGPerKg as number) : b.lo;
  if (dose < b.lo || dose > b.hi) return err(`selected dose must be within ${b.lo}-${b.hi} g/kg/day`);
  if (range && !(rationale && rationale.trim())) return err("record why this dose was chosen (documentation required)");
  return { ok: true, formula: "ASPEN protein (sick children)", ageBand: b.label, gPerKg: dose, proteinGPerDay: round(weightKg * dose, 1), unit: "g/day", rationale: rationale ?? null };
}

// 6.3 stress factors, 6.4 activity factors (ranges; the clinician picks one value)
export const STRESS_FACTORS: Record<string, [number, number]> = {
  starvation: [0.7, 0.85], surgery: [1.05, 1.5], infection_sepsis: [1.2, 1.6], closed_head_injury: [1.3, 1.3],
  trauma: [1.1, 1.8], burn: [1.5, 2.5], growth_failure: [1.5, 2.0],
};
export const ACTIVITY_FACTORS: Record<string, [number, number]> = { confined_to_bed: [1.0, 1.1], light: [1.3, 1.5], moderate: [1.5, 1.85], high_vigorous: [1.8, 2.15] };

// 6.5 Schofield 1985 and 6.6 WHO 1985 REE (kcal/day). Coefficients exactly as supplied in the brief.
const SCH: Record<string, [number, number, number]> = {
  M0: [0.17, 15.17, -617.6], F0: [16.25, 10.232, -413.5], M3: [19.6, 1.303, 414.9],
  F3: [16.97, 1.618, 371.2], M10: [16.25, 1.372, 515.5], F10: [8.365, 4.65, 200],
};
const WHO85: Record<string, [number, number]> = { M0: [60.9, -54], F0: [61, -51], M3: [22.7, 495], F3: [22.5, 499], M10: [17.5, 651], F10: [12.2, 746] };
const band = (a: number) => (a < 3 ? "0" : a < 10 ? "3" : "10");
const bandLabel: Record<string, string> = { "0": "0-<3 years", "3": "3-<10 years", "10": "10-18 years (to <19 y)" };

export type ReeResult =
  | { ok: true; equation: string; referenceYear: number; ageBand: string; sex: Sex; equationText: string; inputs: Record<string, number>; reeKcalPerDay: number; unit: string }
  | Fail;
export function ree(equation: "schofield1985" | "who1985", sex: unknown, ageYears: number, weightKg: number, heightCm?: number): ReeResult {
  if (sex !== "M" && sex !== "F") return err("sex must be M or F");
  if (!(ageYears >= 0 && ageYears < 19)) return err("equations cover 0-18 years only");
  if (!(weightKg > 0 && weightKg < 200)) return err("weight must be 0-200 kg");
  const k = sex + band(ageYears);
  let kcal: number, inputs: Record<string, number>, eq: string;
  if (equation === "schofield1985") {
    if (!(heightCm && heightCm > 30 && heightCm < 230)) return err("Schofield needs height (30-230 cm)");
    const [w, h, c] = SCH[k]!;
    kcal = w * weightKg + h * heightCm + c; inputs = { weightKg, heightCm };
    eq = `${w} x weight + ${h} x height ${c < 0 ? "-" : "+"} ${Math.abs(c)}`;
  } else {
    const [w, c] = WHO85[k]!;
    kcal = w * weightKg + c; inputs = { weightKg }; eq = `${w} x weight ${c < 0 ? "-" : "+"} ${Math.abs(c)}`;
  }
  return {
    ok: true, equation: equation === "schofield1985" ? "Schofield (1985)" : "WHO (1985)", referenceYear: 1985, ageBand: bandLabel[band(ageYears)]!,
    sex, equationText: eq, inputs, reeKcalPerDay: round(kcal, 0), unit: "kcal/day",
  };
}

// TEE = REE x ONE factor (stress OR activity), ported unchanged from the original formulas tab.
export interface TeeRequest {
  reeKcal: number;
  kind: "stress" | "activity";
  category: string;
  factor: number;
  override?: { kcal: number; reason: string };
  alsoApplyOther?: boolean;
  protocolAllowsCombined?: boolean;
}
export type TeeResult =
  | { ok: true; reeKcalPerDay: number; factorType: "stress" | "activity"; category: string; factor: number; factorRange: [number, number]; calculatedTeeKcalPerDay: number; finalTeeKcalPerDay: number; overridden: boolean; overrideReason: string | null; unit: string }
  | Fail;
export function tee(r: TeeRequest): TeeResult {
  if (r.alsoApplyOther && !r.protocolAllowsCombined) return err("Do not multiply both activity and stress factors unless a protocol explicitly defines combined factors.");
  const table = r.kind === "stress" ? STRESS_FACTORS : ACTIVITY_FACTORS;
  const rg = table[r.category];
  if (!rg) return err(`unknown ${r.kind} category "${r.category}": a clinician must select one`);
  if (!(r.factor >= rg[0] && r.factor <= rg[1])) return err(`factor must be within ${rg[0]}-${rg[1]} for ${r.category}`);
  if (!(r.reeKcal > 0)) return err("REE must be > 0");
  const calc = round(r.reeKcal * r.factor, 0);
  if (r.override && !(r.override.reason && r.override.reason.trim())) return err("an override requires a recorded reason");
  return {
    ok: true, reeKcalPerDay: r.reeKcal, factorType: r.kind, category: r.category, factor: r.factor, factorRange: rg,
    calculatedTeeKcalPerDay: calc, finalTeeKcalPerDay: r.override ? r.override.kcal : calc, overridden: !!r.override, overrideReason: r.override?.reason ?? null, unit: "kcal/day",
  };
}
