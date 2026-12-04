import {
  WHO_LMS,
  WHO_LMS_AGE_MONTHS_MAX,
  WHO_LMS_HCFA_MONTHS_MAX,
  WHO_LMS_SOURCE,
  WHO_LMS_WFA_MONTHS_MAX,
  type LmsRow,
  type LmsTable,
} from "@/lib/who-lms-data";

export {
  WHO_LMS_SOURCE,
  WHO_LMS_AGE_MONTHS_MAX,
  WHO_LMS_WFA_MONTHS_MAX,
  WHO_LMS_HCFA_MONTHS_MAX,
};

export type GrowthIndicator = "wfa" | "lfa" | "wfl" | "bfa" | "hcfa";
export type AgeGrowthIndicator = "wfa" | "lfa" | "bfa" | "hcfa";
export type GrowthSex = "male" | "female";

export const WHO_AGE_MONTHS_MAX = WHO_LMS_AGE_MONTHS_MAX;
export const WHO_CHART_SDS = [-3, -2, 0, 2, 3] as const;
export const TERM_GESTATION_WEEKS = 40;

const INDICATOR_LABELS: Record<GrowthIndicator, string> = {
  wfa: "Weight-for-age",
  lfa: "Length/height-for-age",
  wfl: "Weight-for-length",
  bfa: "BMI-for-age",
  hcfa: "Head circumference-for-age",
};

export function indicatorAgeMax(indicator: GrowthIndicator): number | null {
  if (indicator === "wfl") return null;
  if (indicator === "wfa") return WHO_LMS_WFA_MONTHS_MAX;
  if (indicator === "hcfa") return WHO_LMS_HCFA_MONTHS_MAX;
  return WHO_LMS_AGE_MONTHS_MAX;
}

function interpolateLms(table: readonly LmsRow[], x: number): LmsRow | null {
  if (!table.length) return null;
  if (x < table[0][0] || x > table[table.length - 1][0]) return null;
  let lo = 0;
  let hi = table.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const midX = table[mid][0];
    if (midX === x) return table[mid];
    if (midX < x) lo = mid + 1;
    else hi = mid - 1;
  }
  const right = Math.max(1, lo);
  const left = right - 1;
  const a = table[left];
  const b = table[right];
  if (a[0] === b[0]) return a;
  const t = (x - a[0]) / (b[0] - a[0]);
  return [
    x,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
    a[3] + (b[3] - a[3]) * t,
  ] as const;
}

/** LMS Z-score. Optionally applies WHO restricted LMS beyond ±3 SD (weight-based). */
export function lmsZScore(
  measurement: number,
  L: number,
  M: number,
  S: number,
  restrictTails = false,
) {
  if (!(measurement > 0) || !(M > 0) || !(S > 0)) return NaN;
  let z: number;
  if (Math.abs(L) < 1e-7) {
    z = Math.log(measurement / M) / S;
  } else {
    z = (Math.pow(measurement / M, L) - 1) / (L * S);
  }
  if (!Number.isFinite(z)) return NaN;

  if (restrictTails && Math.abs(L) >= 1e-7) {
    if (z > 3) {
      const sd3pos = M * Math.pow(1 + L * S * 3, 1 / L);
      const sd2pos = M * Math.pow(1 + L * S * 2, 1 / L);
      const sd23 = sd3pos - sd2pos;
      if (sd23 > 0) z = 3 + (measurement - sd3pos) / sd23;
    } else if (z < -3) {
      const sd3neg = M * Math.pow(1 + L * S * -3, 1 / L);
      const sd2neg = M * Math.pow(1 + L * S * -2, 1 / L);
      const sd23 = sd2neg - sd3neg;
      if (sd23 > 0) z = -3 + (measurement - sd3neg) / sd23;
    }
  }
  return z;
}

/** Inverse LMS: measurement at a given Z (for plotting SD curves). */
export function lmsMeasurementAtZ(L: number, M: number, S: number, z: number) {
  if (!(M > 0) || !(S > 0) || !Number.isFinite(z)) return NaN;
  if (Math.abs(L) < 1e-7) return M * Math.exp(S * z);
  const inside = 1 + L * S * z;
  if (inside <= 0) return NaN;
  return M * Math.pow(inside, 1 / L);
}

export function lookupWhoLms(
  indicator: GrowthIndicator,
  sex: GrowthSex,
  x: number,
) {
  const table: LmsTable = WHO_LMS[indicator];
  const rows = sex === "male" ? table.male : table.female;
  return interpolateLms(rows, x);
}

export function normalizeGrowthSex(sex?: string | null): GrowthSex | null {
  if (!sex) return null;
  const s = sex.trim().toLowerCase();
  if (s === "male" || s === "m" || s === "boy") return "male";
  if (s === "female" || s === "f" || s === "girl") return "female";
  return null;
}

/** Completed months of age (WHO convention) between DOB and an as-of date. */
export function ageInCompletedMonths(
  dob?: string | null,
  asOf?: string | null,
): number | null {
  if (!dob) return null;
  const birth = new Date(`${dob.slice(0, 10)}T00:00:00Z`);
  const asOfDate = new Date(
    `${(asOf ?? new Date().toISOString().slice(0, 10)).slice(0, 10)}T00:00:00Z`,
  );
  if (Number.isNaN(birth.getTime()) || Number.isNaN(asOfDate.getTime())) {
    return null;
  }
  if (asOfDate < birth) return null;
  let months =
    (asOfDate.getUTCFullYear() - birth.getUTCFullYear()) * 12 +
    (asOfDate.getUTCMonth() - birth.getUTCMonth());
  if (asOfDate.getUTCDate() < birth.getUTCDate()) months -= 1;
  return months >= 0 ? months : null;
}

export function isPretermGestation(gestationalAgeWeeks?: number | null) {
  return (
    gestationalAgeWeeks != null &&
    Number.isFinite(gestationalAgeWeeks) &&
    gestationalAgeWeeks > 0 &&
    gestationalAgeWeeks < 37
  );
}

/**
 * Corrected (post-term) age in completed months for preterm infants.
 * Uses (40 − GA) weeks subtracted from chronological age. Returns null if
 * not preterm or inputs invalid. Clamped at 0.
 */
export function correctedAgeMonths(args: {
  chronologicalMonths: number | null;
  gestationalAgeWeeks?: number | null;
}): number | null {
  if (args.chronologicalMonths == null || args.chronologicalMonths < 0) {
    return null;
  }
  if (!isPretermGestation(args.gestationalAgeWeeks)) return null;
  const weeksEarly = TERM_GESTATION_WEEKS - Number(args.gestationalAgeWeeks);
  const monthsEarly = weeksEarly / (365.25 / 12 / 7);
  return Math.max(0, args.chronologicalMonths - monthsEarly);
}

/**
 * Age used for WHO table lookup: corrected age while chronological age is
 * under 24 months for preterm infants; otherwise chronological.
 */
export function whoLookupAgeMonths(args: {
  chronologicalMonths: number | null;
  gestationalAgeWeeks?: number | null;
}): { months: number | null; usedCorrected: boolean } {
  if (args.chronologicalMonths == null) {
    return { months: null, usedCorrected: false };
  }
  if (
    isPretermGestation(args.gestationalAgeWeeks) &&
    args.chronologicalMonths < 24
  ) {
    const corrected = correctedAgeMonths(args);
    if (corrected != null) {
      return { months: corrected, usedCorrected: true };
    }
  }
  return { months: args.chronologicalMonths, usedCorrected: false };
}

/**
 * Postmenstrual age in weeks (GA + postnatal weeks) for preterm charting.
 */
export function postmenstrualAgeWeeks(args: {
  chronologicalMonths: number | null;
  gestationalAgeWeeks?: number | null;
}): number | null {
  if (
    args.chronologicalMonths == null ||
    args.gestationalAgeWeeks == null ||
    !Number.isFinite(args.gestationalAgeWeeks) ||
    args.gestationalAgeWeeks <= 0
  ) {
    return null;
  }
  const postnatalWeeks = args.chronologicalMonths * (365.25 / 12 / 7);
  return Number(args.gestationalAgeWeeks) + postnatalWeeks;
}

/**
 * Compute WHO Child Growth Standards / Reference Z-score.
 * - wfa: age 0–120 months
 * - lfa / bfa: age 0–228 months
 * - hcfa: age 0–60 months
 * - wfl: recumbent length 45–110 cm
 */
export function whoGrowthZScore(args: {
  indicator: GrowthIndicator;
  sex: GrowthSex;
  measurement: number;
  /** Age in months for age-based indicators, or length cm for wfl. */
  index: number;
}) {
  const lms = lookupWhoLms(args.indicator, args.sex, args.index);
  if (!lms) return { error: "out_of_range" as const, z: null };
  const [, L, M, S] = lms;
  const restrict =
    args.indicator === "wfa" ||
    args.indicator === "wfl" ||
    args.indicator === "bfa";
  const z = lmsZScore(args.measurement, L, M, S, restrict);
  if (!Number.isFinite(z)) return { error: "invalid" as const, z: null };
  return { error: null, z, L, M, S };
}

export function whoZInterpretation(z: number) {
  if (z <= -3) return { label: "≤ −3 SD (severe)", tone: "red" as const };
  if (z < -2) return { label: "−3 to < −2 SD (moderate)", tone: "red" as const };
  if (z < -1) return { label: "−2 to < −1 SD", tone: "yellow" as const };
  if (z <= 1) return { label: "−1 to +1 SD (within usual range)", tone: "green" as const };
  if (z <= 2) return { label: ">+1 to +2 SD", tone: "yellow" as const };
  if (z <= 3) return { label: ">+2 to +3 SD", tone: "yellow" as const };
  return { label: ">+3 SD", tone: "red" as const };
}

export type WhoZChip = {
  indicator: GrowthIndicator;
  label: string;
  z: number;
  interpretation: ReturnType<typeof whoZInterpretation>;
};

function pushChip(
  chips: WhoZChip[],
  indicator: GrowthIndicator,
  sex: GrowthSex,
  measurement: number,
  index: number,
) {
  const max = indicatorAgeMax(indicator);
  if (max != null && (index < 0 || index > max)) return;
  const result = whoGrowthZScore({ indicator, sex, measurement, index });
  if (result.z == null) return;
  chips.push({
    indicator,
    label: INDICATOR_LABELS[indicator],
    z: result.z,
    interpretation: whoZInterpretation(result.z),
  });
}

/**
 * Live Z-scores for assessment form values.
 * Length prefers recumbent `lengthCm`; falls back to standing height for LFA/WFL/BMI.
 */
export function computeVisitWhoZScores(args: {
  sex?: string | null;
  ageMonths: number | null;
  gestationalAgeWeeks?: number | null;
  weightKg?: number | null;
  lengthCm?: number | null;
  heightCm?: number | null;
  headCircumferenceCm?: number | null;
}): { chips: WhoZChip[]; lookupMonths: number | null; usedCorrected: boolean } {
  const sex = normalizeGrowthSex(args.sex);
  const lookup = whoLookupAgeMonths({
    chronologicalMonths: args.ageMonths,
    gestationalAgeWeeks: args.gestationalAgeWeeks,
  });
  if (!sex || lookup.months == null || lookup.months < 0) {
    return { chips: [], lookupMonths: null, usedCorrected: false };
  }

  const length =
    args.lengthCm != null && args.lengthCm > 0
      ? args.lengthCm
      : args.heightCm != null && args.heightCm > 0
        ? args.heightCm
        : null;
  const chips: WhoZChip[] = [];

  if (args.weightKg != null && args.weightKg > 0) {
    pushChip(chips, "wfa", sex, args.weightKg, lookup.months);
  }

  if (length != null) {
    pushChip(chips, "lfa", sex, length, lookup.months);
  }

  if (
    args.weightKg != null &&
    args.weightKg > 0 &&
    length != null &&
    lookup.months <= 24
  ) {
    pushChip(chips, "wfl", sex, args.weightKg, length);
  }

  if (args.weightKg != null && args.weightKg > 0 && length != null) {
    const heightM = length / 100;
    const bmi = args.weightKg / (heightM * heightM);
    if (Number.isFinite(bmi) && bmi > 0) {
      pushChip(chips, "bfa", sex, bmi, lookup.months);
    }
  }

  if (args.headCircumferenceCm != null && args.headCircumferenceCm > 0) {
    pushChip(chips, "hcfa", sex, args.headCircumferenceCm, lookup.months);
  }

  return {
    chips,
    lookupMonths: lookup.months,
    usedCorrected: lookup.usedCorrected,
  };
}

export type WhoCurvePoint = {
  x: number;
  sd_m3: number | null;
  sd_m2: number | null;
  sd_0: number | null;
  sd_p2: number | null;
  sd_p3: number | null;
};

/** SD reference curves for age-based WHO charts (x = completed months). */
export function whoAgeReferenceCurves(
  indicator: AgeGrowthIndicator,
  sex: GrowthSex,
): WhoCurvePoint[] {
  const table = WHO_LMS[indicator];
  const rows = sex === "male" ? table.male : table.female;
  return rows.map(([x, L, M, S]) => {
    const at = (z: number) => {
      const v = lmsMeasurementAtZ(L, M, S, z);
      return Number.isFinite(v) ? Number(v.toFixed(3)) : null;
    };
    return {
      x,
      sd_m3: at(-3),
      sd_m2: at(-2),
      sd_0: at(0),
      sd_p2: at(2),
      sd_p3: at(3),
    };
  });
}
