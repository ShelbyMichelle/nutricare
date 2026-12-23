/** WHO cut-off interpretation for each indicator, carried over unchanged from the original app. */
import type { Indicator } from "@/oc/lib/clinical/growth/references";

export type Domain = "stunting" | "wasting" | "overweight" | "underweight" | "head" | "body composition";

export interface Interpretation {
  code: string;
  label: string;
  domain: Domain;
  /** 0 normal, 1 watch, 2 moderate, 3 severe */
  severity: 0 | 1 | 2 | 3;
  note?: string;
}

const ok = (domain: Domain, label = "Within WHO normal range (-2 to +2 SD)"): Interpretation => ({
  code: "normal",
  label,
  domain,
  severity: 0,
});

const UNDERWEIGHT_NOTE = "Underweight is a composite; it does not by itself show wasting or stunting.";
const HEAD_NOTE = "Not a diagnosis; clinical assessment and serial measurement advised.";

/**
 * Each indicator is interpreted on its own: weight-for-age is never used as
 * proof of wasting or stunting.
 */
export function interpret(ind: Indicator, z: number): Interpretation {
  switch (ind) {
    case "hfa":
    case "hfa07":
      if (z < -3) return { code: "severe_stunting", label: "Severe stunting (height-for-age < -3 SD)", domain: "stunting", severity: 3 };
      if (z < -2) return { code: "stunting", label: "Stunting (height-for-age < -2 SD)", domain: "stunting", severity: 2 };
      if (z > 3)
        return {
          code: "very_tall",
          label: "Very tall (> +3 SD)",
          domain: "stunting",
          severity: 1,
          note: "Rarely a problem unless it suggests an endocrine disorder; assess if unexpected.",
        };
      return ok("stunting", "Normal height-for-age");
    case "wfl":
    case "wfh":
      if (z < -3) return { code: "severe_wasting", label: "Severe wasting (weight-for-length/height < -3 SD)", domain: "wasting", severity: 3 };
      if (z < -2) return { code: "moderate_wasting", label: "Moderate wasting (-3 to < -2 SD)", domain: "wasting", severity: 2 };
      if (z > 3) return { code: "obesity", label: "Obesity (> +3 SD)", domain: "overweight", severity: 3 };
      if (z > 2) return { code: "overweight", label: "Overweight (> +2 SD)", domain: "overweight", severity: 2 };
      if (z > 1) return { code: "risk_overweight", label: "Possible risk of overweight (> +1 SD)", domain: "overweight", severity: 1 };
      return ok("wasting", "Normal weight-for-length/height");
    case "bmi07":
      if (z < -3) return { code: "severe_thinness", label: "Severe thinness (BMI-for-age < -3 SD)", domain: "wasting", severity: 3 };
      if (z < -2) return { code: "thinness", label: "Thinness (BMI-for-age < -2 SD)", domain: "wasting", severity: 2 };
      if (z > 2) return { code: "obesity", label: "Obesity (BMI-for-age > +2 SD)", domain: "overweight", severity: 3 };
      if (z > 1) return { code: "overweight", label: "Overweight (BMI-for-age > +1 SD)", domain: "overweight", severity: 2 };
      return ok("wasting", "Normal BMI-for-age (-2 to +1 SD)");
    case "bmi":
      if (z < -3) return { code: "severe_thinness", label: "Severe thinness (BMI-for-age < -3 SD)", domain: "wasting", severity: 3 };
      if (z < -2) return { code: "thinness", label: "Thinness (BMI-for-age < -2 SD)", domain: "wasting", severity: 2 };
      if (z > 3) return { code: "obesity", label: "Obesity (> +3 SD)", domain: "overweight", severity: 3 };
      if (z > 2) return { code: "overweight", label: "Overweight (> +2 SD)", domain: "overweight", severity: 2 };
      if (z > 1) return { code: "risk_overweight", label: "Possible risk of overweight (> +1 SD)", domain: "overweight", severity: 1 };
      return ok("wasting", "Normal BMI-for-age");
    case "wfa":
    case "wfa07":
      if (z < -3)
        return { code: "severe_underweight", label: "Severely underweight (weight-for-age < -3 SD)", domain: "underweight", severity: 3, note: UNDERWEIGHT_NOTE };
      if (z < -2)
        return { code: "underweight", label: "Underweight (weight-for-age < -2 SD)", domain: "underweight", severity: 2, note: UNDERWEIGHT_NOTE };
      if (z > 2)
        return {
          code: "high_weight_for_age",
          label: "High weight-for-age (> +2 SD)",
          domain: "underweight",
          severity: 1,
          note: "Not used to diagnose overweight; assess weight-for-length/height or BMI-for-age.",
        };
      return ok("underweight", "Normal weight-for-age");
    case "hca":
      if (z < -2) return { code: "small_head", label: "Head circumference below -2 SD", domain: "head", severity: 2, note: HEAD_NOTE };
      if (z > 2) return { code: "large_head", label: "Head circumference above +2 SD", domain: "head", severity: 2, note: HEAD_NOTE };
      return ok("head", "Head circumference within -2 to +2 SD");
    case "aca":
      if (z < -3) return { code: "very_low_muac_for_age", label: "MUAC-for-age < -3 SD", domain: "wasting", severity: 3 };
      if (z < -2) return { code: "low_muac_for_age", label: "MUAC-for-age < -2 SD", domain: "wasting", severity: 2 };
      return ok("wasting", "MUAC-for-age within -2 to +2 SD");
    case "tsa":
    case "ssa":
      return {
        code: "reference_only",
        label: "WHO provides no diagnostic cut-offs for skinfolds; shown against the reference only",
        domain: "body composition",
        severity: 0,
      };
  }
}

/** Absolute MUAC screening for 6 to 59 months (WHO/UNICEF 2009 joint statement cut-offs). */
export function interpretMuacAbsolute(cm: number, ageDays: number): Interpretation | null {
  if (ageDays < 183 || ageDays > 1826) return null;
  if (cm < 11.5) return { code: "sam_muac", label: "Severe acute malnutrition by MUAC (< 11.5 cm)", domain: "wasting", severity: 3 };
  if (cm < 12.5) return { code: "mam_muac", label: "Moderate acute malnutrition by MUAC (11.5 to < 12.5 cm)", domain: "wasting", severity: 2 };
  return { code: "normal", label: "MUAC >= 12.5 cm", domain: "wasting", severity: 0 };
}
