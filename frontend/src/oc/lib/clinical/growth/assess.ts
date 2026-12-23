/**
 * WHO growth assessment: a faithful port of the original OfficialCare engine.
 * WHO Child Growth Standards 2006 (0 to 1856 days) and WHO 2007 Growth
 * Reference (61 to 228 completed months). This edition has no preterm growth
 * reference: infants under 50 weeks postmenstrual age get no result.
 */
import { DAYS_PER_MONTH, ageInDays, ageInMonths, resolveAge } from "@/oc/lib/clinical/growth/dates";
import { interpret, interpretMuacAbsolute, type Interpretation } from "@/oc/lib/clinical/growth/interpret";
import { percentileFromZ, valueAtZ, zWho } from "@/oc/lib/clinical/growth/lms";
import { REFERENCES, lmsAt, type Indicator, type Sex } from "@/oc/lib/clinical/growth/references";

export const MAX_DAYS = 1856; // 61 months minus 1 day: WHO igrowup cut-off for the under-5 standards

/** WHO Anthro flags: biologically implausible outside these z limits. */
export const FLAG: Record<Indicator, readonly [number, number]> = {
  hfa07: [-6, 6], wfa07: [-6, 5], bmi07: [-5, 5], hfa: [-6, 6], wfa: [-6, 5], wfl: [-5, 5], wfh: [-5, 5],
  bmi: [-5, 5], hca: [-5, 5], aca: [-5, 5], tsa: [-5, 5], ssa: [-5, 5],
};
/** WHO applies the SD2/SD3 extreme adjustment to every indicator except these. */
const NO_ADJUST: readonly Indicator[] = ["hfa", "hca", "hfa07"];
/** SPSS-style rounding (half away from zero), as WHO igrowup. */
const rnd = (x: number) => Math.sign(x) * Math.round(Math.abs(x));

export type ResultStatus =
  | "calculated"
  | "implausible_check_measurement"
  | "out_of_reference_range"
  | "invalid_input"
  | "missing_input"
  | "not_applicable"
  | "not_interpretable_oedema"
  | "no_reference_in_edition";

export interface ReferenceInfo {
  source: string;
  datasetVersion: string;
  verificationStatus: string;
  table: string;
}

export interface GrowthResult {
  indicator: Indicator | "muac_absolute";
  status: ResultStatus;
  measuredOn: string;
  measurement?: number;
  unit?: string;
  z?: number;
  percentile?: number;
  extremeAdjusted?: boolean;
  reference?: ReferenceInfo;
  interpretation?: Interpretation;
  message?: string;
}

export interface GrowthSummary {
  stunting: string | null;
  wasting: string | null;
  underweight: string | null;
  overweight: string | null;
}

export interface GrowthInput {
  sex: Sex;
  dateOfBirth: string;
  assessmentDate: string;
  gestationalAgeWeeks?: number | null;
  weightKg?: number | null;
  lengthHeightCm?: number | null;
  measuredPosition?: "recumbent" | "standing" | null;
  headCircumferenceCm?: number | null;
  muacCm?: number | null;
  tricepsSkinfoldMm?: number | null;
  subscapularSkinfoldMm?: number | null;
  bilateralOedema?: boolean;
}

export interface GrowthAssessment {
  ageDaysChronological: number;
  ageDaysUsed: number;
  ageMonthsUsed: number;
  ageBasis: "chronological" | "corrected";
  lengthHeightAdjustedCm: number | null;
  results: GrowthResult[];
  summary: GrowthSummary;
  warnings: string[];
  ageMonthsCompleted?: number;
  referenceSystem?: string;
}

export const PRETERM_NO_REFERENCE_WARNING =
  "Preterm infant under 50 weeks postmenstrual age: WHO standards are not valid here and this edition includes no preterm growth reference. No result is produced.";
const PRETERM_NO_REFERENCE_RESULT =
  "N/A: WHO standards are not valid before 50 weeks postmenstrual age. No approximate result is produced.";

const refInfo = (ind: Indicator): ReferenceInfo => {
  const m = REFERENCES[ind].meta;
  return { source: m.source, datasetVersion: m.datasetVersion, verificationStatus: m.verificationStatus, table: m.sourceFile };
};

function finish(ind: Indicator, x: number, unit: string, z: number, adjusted: boolean, on: string): GrowthResult {
  const [lo, hi] = FLAG[ind];
  const base: GrowthResult = {
    indicator: ind, status: "calculated", measurement: x, unit, z, percentile: percentileFromZ(z),
    extremeAdjusted: adjusted, reference: refInfo(ind), measuredOn: on,
  };
  if (z < lo || z > hi) {
    return {
      ...base,
      status: "implausible_check_measurement",
      message: `z-score ${z.toFixed(2)} is outside the biologically plausible range (${lo} to ${hi}); re-check the measurement and age before interpreting.`,
    };
  }
  return { ...base, interpretation: interpret(ind, z) };
}

const bad = (ind: Indicator, status: ResultStatus, message: string, on: string): GrowthResult =>
  ({ indicator: ind, status, message, measuredOn: on });

function byAge(ind: Indicator, sex: Sex, ageKey: number, x: number, unit: string, on: string): GrowthResult {
  const lms = lmsAt(ind, sex, ageKey);
  if (!lms) {
    return bad(ind, "out_of_reference_range",
      `${REFERENCES[ind].meta.label} reference covers ${REFERENCES[ind].meta.keyMin}-${MAX_DAYS} days; age ${ageKey} d is outside it.`, on);
  }
  const { z, adjusted } = zWho(x, lms, !NO_ADJUST.includes(ind));
  return finish(ind, x, unit, z, adjusted, on);
}

/**
 * Weight-for-length/height, WHO method: extreme-adjusted z at the two
 * neighbouring 0.1 cm rows, interpolated linearly.
 */
function byLength(ind: "wfl" | "wfh", sex: Sex, len: number, w: number, on: string): GrowthResult {
  const { keyMin, keyMax } = REFERENCES[ind].meta;
  const interp = Math.abs(len - rnd(len * 10) / 10) > 0.001;
  const lo = interp ? Math.trunc(len * 10 + 1e-9) / 10 : rnd(len * 10) / 10;
  const hi = interp ? rnd((len + 0.05) * 10) / 10 : lo;
  const a = lmsAt(ind, sex, Math.round(lo * 10) / 10);
  const b = lmsAt(ind, sex, Math.round(hi * 10) / 10);
  if (len < keyMin || len > keyMax || !a || !b) {
    return bad(ind, "out_of_reference_range",
      `${ind === "wfl" ? "Length" : "Height"} ${len.toFixed(1)} cm is outside the WHO reference (${keyMin}-${keyMax} cm); no result is estimated.`, on);
  }
  const za = zWho(w, a, true);
  const zb = zWho(w, b, true);
  const z = interp ? za.z - (za.z - zb.z) * ((len - lo) / 0.1) : za.z;
  return finish(ind, w, "kg", z, za.adjusted || zb.adjusted, on);
}

type Checked = number | "bad" | null;

export function assessGrowth(input: GrowthInput): GrowthAssessment {
  const on = input.assessmentDate;
  const warnings: string[] = [];
  const results: GrowthResult[] = [];
  const days = ageInDays(input.dateOfBirth, input.assessmentDate); // throws on invalid or impossible dates
  if (input.sex !== "M" && input.sex !== "F") throw new RangeError("sex must be M or F");
  const age = resolveAge(days, input.gestationalAgeWeeks);
  const num = (v: number | null | undefined, name: string, min: number, max: number): Checked => {
    if (v === undefined || v === null) return null;
    if (!Number.isFinite(v) || v < min || v > max) {
      warnings.push(`${name} ${v} is outside the allowed entry range (${min}-${max}); ignored.`);
      return "bad";
    }
    return v;
  };
  const older = days > MAX_DAYS;
  const w = num(input.weightKg, "Weight (kg)", 0.3, older ? 250 : 40);
  let len = num(input.lengthHeightCm, "Length/height (cm)", 20, older ? 230 : 150);
  const hc = num(input.headCircumferenceCm, "Head circumference (cm)", 15, 65);
  const muac = num(input.muacCm, "MUAC (cm)", 5, 30);
  const ts = num(input.tricepsSkinfoldMm, "Triceps skinfold (mm)", 1, 40);
  const ss = num(input.subscapularSkinfoldMm, "Subscapular skinfold (mm)", 1, 40);

  const summary: GrowthSummary = { stunting: null, wasting: null, underweight: null, overweight: null };
  const mk = (): GrowthAssessment => ({
    ageDaysChronological: days,
    ageDaysUsed: age.ageDaysUsed,
    ageMonthsUsed: ageInMonths(age.ageDaysUsed),
    ageBasis: age.basis,
    lengthHeightAdjustedCm: typeof len === "number" ? len : null,
    results, summary, warnings,
  });

  if (age.belowWhoValidity) {
    warnings.push(PRETERM_NO_REFERENCE_WARNING);
    for (const i of ["wfa", "hfa", "wfl", "bmi", "hca"] as const) {
      results.push(bad(i, "no_reference_in_edition", PRETERM_NO_REFERENCE_RESULT, on));
    }
    return mk();
  }
  if (age.basis === "corrected") warnings.push(`Corrected age used (${age.ageDaysUsed} d) for a preterm infant; confirm local clinical policy.`);

  // Recumbent under 24 months (731 d), standing from 24 months; 0.7 cm adjustment if the other was used.
  const useLengthTable = age.ageDaysUsed < 731;
  if (typeof len === "number") {
    const pos = input.measuredPosition ?? null;
    if (pos === null) warnings.push("Length/height position not recorded; assumed recumbent <24 mo and standing >=24 mo.");
    else if (useLengthTable && pos === "standing") { len += 0.7; warnings.push("Standing height in a child <24 months: +0.7 cm applied (WHO convention)."); }
    else if (!useLengthTable && pos === "recumbent") { len -= 0.7; warnings.push("Recumbent length in a child >=24 months: -0.7 cm applied (WHO convention)."); }
  }
  const oed = !!input.bilateralOedema;
  if (oed) warnings.push("Bilateral pitting oedema: classify as severe acute malnutrition irrespective of weight-based z-scores, which are not interpretable.");
  const oedBad = (i: Indicator) => bad(i, "not_interpretable_oedema", "Oedema inflates weight; weight-based z-score not interpretable.", on);

  // WHO 2007 Growth Reference, 5 to 19 years (61-228 completed months; weight-for-age 61-120 months only).
  if (age.ageDaysUsed > MAX_DAYS) {
    const mo = Math.floor(age.ageDaysUsed / DAYS_PER_MONTH);
    const ref07 = "WHO 2007 Growth Reference (5-19 y), expanded z-score tables";
    if (mo > 228) { warnings.push("Age is above 19 years (228 months): the WHO 2007 Growth Reference does not apply. Use adult BMI."); return mk(); }
    if (age.preterm && age.basis !== "corrected") warnings.push("Born preterm: from 24 months chronological age is used (no correction), as for the WHO standards.");
    if (oed) warnings.push("Bilateral oedema in an older child: weight-based z-scores are not interpretable.");
    for (let k = warnings.length - 1; k >= 0; k--) if (/position not recorded/i.test(warnings[k]!)) warnings.splice(k, 1);
    const naW = (i: Indicator, msg: string) => results.push(bad(i, "not_applicable", msg, on));
    if (w === "bad") results.push(bad("wfa07", "invalid_input", "Weight out of range.", on));
    else if (w === null) results.push(bad("wfa07", "missing_input", "No weight entered.", on));
    else if (mo > 120) naW("wfa07", "N/A: WHO 2007 weight-for-age covers 5-10 years only (61-120 months). WHO advises BMI-for-age beyond 10 years.");
    else results.push(oed ? oedBad("wfa07") : byAge("wfa07", input.sex, mo, w, "kg", on));
    if (len === "bad") results.push(bad("hfa07", "invalid_input", "Height out of range.", on));
    else if (len === null) results.push(bad("hfa07", "missing_input", "No height entered.", on));
    else results.push(byAge("hfa07", input.sex, mo, len, "cm", on));
    if (typeof w === "number" && typeof len === "number") {
      results.push(oed ? oedBad("bmi07") : byAge("bmi07", input.sex, mo, (w * 10000) / (len * len), "kg/m2", on));
    } else results.push(bad("bmi07", "missing_input", "Needs weight and height.", on));
    naW("wfh", "N/A: weight-for-height has no WHO reference after 5 years. Use BMI-for-age.");
    if (hc !== null) naW("hca", "N/A: WHO head circumference standards end at 5 years; WHO 2007 has no head circumference reference.");
    if (muac !== null) naW("aca", "N/A: WHO MUAC-for-age standards end at 5 years, and the WHO 2009 MUAC cut-offs cover 6-59 months only.");
    if (ts !== null) naW("tsa", "N/A: no WHO 2007 skinfold reference.");
    if (ss !== null) naW("ssa", "N/A: no WHO 2007 skinfold reference.");
    for (const r of results) {
      if (r.status !== "calculated" || !r.interpretation) continue;
      const it = r.interpretation;
      if (r.indicator === "hfa07") summary.stunting = it.label;
      if (r.indicator === "wfa07") summary.underweight = it.label;
      if (r.indicator === "bmi07") {
        if (it.domain === "overweight") { summary.overweight = it.label; summary.wasting = "No thinness (BMI-for-age)"; }
        else { summary.wasting = it.label; summary.overweight = "Not overweight (BMI-for-age)"; }
      }
    }
    if (oed) summary.wasting = "Bilateral oedema: needs clinical assessment";
    return { ...mk(), ageMonthsCompleted: mo, referenceSystem: ref07 };
  }

  if (w === "bad") results.push(bad("wfa", "invalid_input", "Weight out of range.", on));
  else if (w === null) results.push(bad("wfa", "missing_input", "No weight entered.", on));
  else results.push(oed ? oedBad("wfa") : byAge("wfa", input.sex, age.ageDaysUsed, w, "kg", on));

  if (len === "bad") results.push(bad("hfa", "invalid_input", "Length/height out of range.", on));
  else if (len === null) results.push(bad("hfa", "missing_input", "No length/height entered.", on));
  else results.push(byAge("hfa", input.sex, age.ageDaysUsed, len, "cm", on));

  const wi = useLengthTable ? "wfl" : "wfh";
  if (typeof w === "number" && typeof len === "number") {
    results.push(oed ? oedBad(wi) : byLength(wi, input.sex, len, w, on));
    results.push(oed ? oedBad("bmi") : byAge("bmi", input.sex, age.ageDaysUsed, (w * 10000) / (len * len), "kg/m2", on));
  } else {
    results.push(bad(wi, "missing_input", "Needs weight and length/height.", on));
    results.push(bad("bmi", "missing_input", "Needs weight and length/height.", on));
  }
  const opt = (ind: Indicator, v: Checked, unit: string, minAge = 0) => {
    if (v === null) return;
    if (v === "bad") { results.push(bad(ind, "invalid_input", "Value out of range.", on)); return; }
    if (age.ageDaysUsed < minAge) { results.push(bad(ind, "out_of_reference_range", "Reference starts at 3 months (91 days).", on)); return; }
    results.push(byAge(ind, input.sex, age.ageDaysUsed, v, unit, on));
  };
  opt("hca", hc, "cm");
  opt("aca", muac, "cm", 91);
  opt("tsa", ts, "mm", 91);
  opt("ssa", ss, "mm", 91);
  if (typeof muac === "number") {
    const ab = interpretMuacAbsolute(muac, age.ageDaysUsed);
    if (ab) {
      results.push({
        indicator: "muac_absolute", status: "calculated", measurement: muac, unit: "cm", interpretation: ab,
        reference: { source: "WHO/UNICEF joint statement 2009 (6-59 months MUAC cut-offs)", datasetVersion: "2009", verificationStatus: "published-cutoff", table: "-" },
        measuredOn: on,
      });
    }
  }

  // Stunting, wasting, underweight and overweight stay separate; one is never inferred from another.
  for (const r of results) {
    if (r.status !== "calculated" || !r.interpretation || r.indicator === "muac_absolute") continue;
    const { domain, label } = r.interpretation;
    if (domain === "stunting" || domain === "underweight") summary[domain] = label;
    if (domain === "wasting" && (r.indicator === "wfl" || r.indicator === "wfh")) summary.wasting = label;
    if (domain === "overweight" && (r.indicator === "wfl" || r.indicator === "wfh")) summary.overweight = label;
  }
  if (oed) summary.wasting = "Bilateral oedema: severe acute malnutrition";
  return mk();
}

/** WHO SD curve values for charts: measurement at each z over the key range. */
export function referenceCurves(ind: Indicator, sex: Sex, step = 1, zs: number[] = [-3, -2, -1, 0, 1, 2, 3]) {
  const rows = REFERENCES[ind][sex];
  return rows
    .filter((_, i) => i % step === 0 || i === rows.length - 1)
    .map(([k, l, m, s]) => ({
      key: k!,
      values: Object.fromEntries(zs.map((z) => [z, valueAtZ(z, { l: l!, m: m!, s: s! })])) as Record<number, number>,
    }));
}
