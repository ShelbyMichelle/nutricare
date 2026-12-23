/**
 * WHO growth z-scores for the child assessment and the Growth page. Pure
 * functions over the typed form; nothing is stored. The engine needs a date of
 * birth, so when only completed months were typed a stand-in date of birth is
 * made from the assessment date (approximate age, and the result says so).
 */
import { assessGrowth, type GrowthAssessment, type GrowthInput, type GrowthResult } from "@/oc/lib/clinical/growth/assess";
import { parseNumber } from "@/oc/features/assess/adult/form-state";
import { oedemaPresent, type ChildAge, type ChildFormState } from "./form-state";

const DAY = 86_400_000;

export type GrowthOutcome =
  | { kind: "needs"; message: string }
  | { kind: "error"; message: string }
  | { kind: "ok"; assessment: GrowthAssessment; approximateAge: boolean };

const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export function growthFor(s: ChildFormState, age: ChildAge): GrowthOutcome {
  if (s.sex !== "M" && s.sex !== "F") return { kind: "needs", message: "Choose the child's sex." };
  if (age.error) return { kind: "error", message: age.error };
  if (age.days == null) return { kind: "needs", message: "Enter the date of birth, or the age in completed months." };
  const on = s.assessmentDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(on)) return { kind: "needs", message: "Enter the assessment date." };
  const dob = age.source === "dates" ? s.dob.trim() : iso(Date.parse(`${on}T00:00:00Z`) - age.days * DAY);
  const num = (v: string) => parseNumber(v);
  const position = s.position === "recumbent" || s.position === "standing" ? s.position : null;
  const input: GrowthInput = {
    sex: s.sex, dateOfBirth: dob, assessmentDate: on,
    gestationalAgeWeeks: num(s.gaWeeks), weightKg: num(s.weightKg), lengthHeightCm: num(s.heightCm), measuredPosition: position,
    headCircumferenceCm: num(s.headCm), muacCm: num(s.muacCm), bilateralOedema: oedemaPresent(s),
  };
  try {
    return { kind: "ok", assessment: assessGrowth(input), approximateAge: age.source === "months" };
  } catch (e) {
    return { kind: "error", message: e instanceof Error ? e.message : "Check the entries." };
  }
}

export const INDICATOR_NAME: Record<string, string> = {
  wfa: "Weight-for-age", hfa: "Length/height-for-age", wfl: "Weight-for-length", wfh: "Weight-for-height", bmi: "BMI-for-age",
  hca: "Head circumference-for-age", aca: "MUAC-for-age", tsa: "Triceps skinfold-for-age", ssa: "Subscapular skinfold-for-age",
  wfa07: "Weight-for-age (5-10 years)", hfa07: "Height-for-age (5-19 years)", bmi07: "BMI-for-age (5-19 years)", muac_absolute: "MUAC (absolute cut-offs)",
};

const sign = (z: number) => (z > 0 ? "+" : z < 0 ? "−" : "");
export const zText = (z: number) => `${sign(z)}${Math.abs(z).toFixed(2)}`;

/** One readable line per indicator, as shown on screen and in the printed summary. */
export function resultLine(r: GrowthResult): string {
  const name = INDICATOR_NAME[r.indicator] ?? r.indicator;
  if (r.z != null && r.status !== "implausible_check_measurement") {
    const pct = r.percentile != null ? `, ${r.percentile < 0.1 ? "below the 0.1th" : r.percentile > 99.9 ? "above the 99.9th" : `${r.percentile.toFixed(r.percentile < 10 || r.percentile > 90 ? 1 : 0)}th`} percentile` : "";
    return `${name}: z ${zText(r.z)}${pct}${r.interpretation ? `. ${r.interpretation.label}` : ""}`;
  }
  if (r.indicator === "muac_absolute" && r.interpretation) return `${name}: ${r.interpretation.label}`;
  return `${name}: ${r.message ?? "no result"}`;
}

export const GROWTH_REF =
  "WHO Child Growth Standards 2006 (0-5 years) and WHO Growth Reference 2007 (5-19 years), World Health Organization. MUAC cut-offs: WHO/UNICEF joint statement 2009.";
