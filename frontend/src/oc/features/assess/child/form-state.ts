/**
 * Child assessment form state (strings, as typed) and its conversion to engine
 * input. Pure functions, tested without a browser. Nothing here is stored.
 */
import { ageInDays, DAYS_PER_MONTH } from "@/oc/lib/clinical/growth/dates";
import type { PaedInput } from "@/oc/lib/clinical/paediatric/care";
import type { SamInput } from "@/oc/lib/clinical/paediatric/sam";
import { parseNumber, todayIso } from "@/oc/features/assess/adult/form-state";

export const CHILD_FIELDS = [
  "assessmentDate", "dob", "ageMonths", "sex", "headCm", "gaWeeks", "birthWeightKg", "position", "dxText", "dx", "weightKg", "heightCm", "muacCm", "oedema",
  "activity", "factor", "factorReason", "aspenDose", "aspenReason",
  "samPhase", "samFreq", "samProd", "samBreastfed", "samDay1Kg", "tbsa", "pnPhase", "intakeKcal", "intakeProteinG", "pes",
] as const;
export type ChildField = (typeof CHILD_FIELDS)[number];
export type ChildFormState = Record<ChildField, string>;

export function emptyChildForm(): ChildFormState {
  const s = Object.fromEntries(CHILD_FIELDS.map((f) => [f, ""])) as ChildFormState;
  s.assessmentDate = todayIso();
  return s;
}

export type AgeSource = "dates" | "months" | "none" | "invalid";
export interface ChildAge { days: number | null; source: AgeSource; error: string | null }

/** Exact age from date of birth when given; otherwise completed months as typed (approximate). */
export function childAge(s: ChildFormState): ChildAge {
  if (s.dob.trim()) {
    try {
      return { days: ageInDays(s.dob.trim(), s.assessmentDate.trim()), source: "dates", error: null };
    } catch (e) {
      return { days: null, source: "invalid", error: e instanceof RangeError && /before/.test(e.message) ? "The assessment date is before the date of birth." : "Check the date of birth and assessment date." };
    }
  }
  const m = parseNumber(s.ageMonths);
  if (m == null) return { days: null, source: "none", error: null };
  if (!Number.isFinite(m) || m < 0 || m > 228) return { days: null, source: "invalid", error: "Age in months must be between 0 and 228." };
  return { days: Math.round(m * DAYS_PER_MONTH), source: "months", error: null };
}

const str = (v: string) => (v.trim() === "" ? null : v.trim());
const OEDEMA_GRADES = ["+", "++", "+++"] as const;
export const oedemaPresent = (s: ChildFormState) => (OEDEMA_GRADES as readonly string[]).includes(s.oedema);

export function toPaedInput(s: ChildFormState, age: ChildAge): PaedInput {
  const num = (f: ChildField) => parseNumber(s[f]);
  const sex = s.sex === "M" || s.sex === "F" ? s.sex : null;
  const days = age.days;
  const sam: SamInput = {
    ageDays: days, weightKg: num("weightKg"), oedema: oedemaPresent(s),
    grade: (oedemaPresent(s) ? s.oedema : "") as SamInput["grade"],
    phase: (str(s.samPhase) ?? "") as SamInput["phase"], freq: (str(s.samFreq) ?? "") as SamInput["freq"],
    prod: (str(s.samProd) ?? "") as SamInput["prod"], breastfed: (str(s.samBreastfed) ?? "") as SamInput["breastfed"],
    day1Kg: num("samDay1Kg"),
  };
  return {
    sex, ageDays: days, ageYears: days != null ? days / 365.25 : null,
    weightKg: num("weightKg"), heightCm: num("heightCm"), dx: str(s.dx),
    factor: num("factor"), factorOverrideReason: str(s.factorReason), activity: str(s.activity),
    aspenDose: num("aspenDose"), aspenReason: str(s.aspenReason), oedema: oedemaPresent(s), sam,
    gaWeeks: num("gaWeeks"), birthWeightKg: num("birthWeightKg"), tbsaPct: num("tbsa"),
  };
}
