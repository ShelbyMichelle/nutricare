import {
  FENTON_LMS,
  FENTON_LMS_AVAILABLE,
  FENTON_LMS_SOURCE,
  type FentonLmsRow,
  type FentonLmsTable,
} from "@/lib/fenton-lms-data";
import {
  lmsMeasurementAtZ,
  lmsZScore,
  normalizeGrowthSex,
  postmenstrualAgeWeeks,
  whoZInterpretation,
  type GrowthSex,
} from "@/lib/who-growth";

export { FENTON_LMS_AVAILABLE, FENTON_LMS_SOURCE };

export type FentonIndicator = "weight" | "length" | "hc";

export const FENTON_PMA_MIN_WEEKS = 22;
export const FENTON_PMA_MAX_WEEKS = 50;

const LABELS: Record<FentonIndicator, string> = {
  weight: "Weight-for-PMA (Fenton)",
  length: "Length-for-PMA (Fenton)",
  hc: "Head circumference-for-PMA (Fenton)",
};

function interpolate(table: readonly FentonLmsRow[], x: number): FentonLmsRow | null {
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

export function fentonZScore(args: {
  indicator: FentonIndicator;
  sex: GrowthSex;
  measurement: number;
  /** Postmenstrual age in weeks (exact). */
  pmaWeeks: number;
}) {
  if (!FENTON_LMS_AVAILABLE) {
    return { error: "licence_required" as const, z: null };
  }
  const table: FentonLmsTable = FENTON_LMS[args.indicator];
  const rows = args.sex === "male" ? table.male : table.female;
  const lms = interpolate(rows, args.pmaWeeks);
  if (!lms) return { error: "out_of_range" as const, z: null };
  const [, L, M, S] = lms;
  const restrict = args.indicator === "weight";
  const z = lmsZScore(args.measurement, L, M, S, restrict);
  if (!Number.isFinite(z)) return { error: "invalid" as const, z: null };
  return { error: null, z, L, M, S };
}

export type FentonZChip = {
  indicator: FentonIndicator;
  label: string;
  z: number;
  interpretation: ReturnType<typeof whoZInterpretation>;
};

export function computeVisitFentonZScores(args: {
  sex?: string | null;
  chronologicalMonths: number | null;
  gestationalAgeWeeks?: number | null;
  weightKg?: number | null;
  lengthCm?: number | null;
  heightCm?: number | null;
  headCircumferenceCm?: number | null;
}): { chips: FentonZChip[]; pmaWeeks: number | null; available: boolean } {
  if (!FENTON_LMS_AVAILABLE) {
    return { chips: [], pmaWeeks: null, available: false };
  }
  const sex = normalizeGrowthSex(args.sex);
  const pma = postmenstrualAgeWeeks({
    chronologicalMonths: args.chronologicalMonths,
    gestationalAgeWeeks: args.gestationalAgeWeeks,
  });
  if (
    !sex ||
    pma == null ||
    pma < FENTON_PMA_MIN_WEEKS ||
    pma > FENTON_PMA_MAX_WEEKS
  ) {
    return { chips: [], pmaWeeks: pma, available: true };
  }

  const length =
    args.lengthCm != null && args.lengthCm > 0
      ? args.lengthCm
      : args.heightCm != null && args.heightCm > 0
        ? args.heightCm
        : null;
  const chips: FentonZChip[] = [];

  const push = (indicator: FentonIndicator, measurement: number) => {
    const result = fentonZScore({
      indicator,
      sex,
      measurement,
      pmaWeeks: pma,
    });
    if (result.z == null) return;
    chips.push({
      indicator,
      label: LABELS[indicator],
      z: result.z,
      interpretation: whoZInterpretation(result.z),
    });
  };

  if (args.weightKg != null && args.weightKg > 0) push("weight", args.weightKg);
  if (length != null) push("length", length);
  if (args.headCircumferenceCm != null && args.headCircumferenceCm > 0) {
    push("hc", args.headCircumferenceCm);
  }

  return { chips, pmaWeeks: pma, available: true };
}

export type FentonCurvePoint = {
  x: number;
  sd_m3: number | null;
  sd_m2: number | null;
  sd_0: number | null;
  sd_p2: number | null;
  sd_p3: number | null;
};

export function fentonReferenceCurves(
  indicator: FentonIndicator,
  sex: GrowthSex,
): FentonCurvePoint[] {
  if (!FENTON_LMS_AVAILABLE) return [];
  const table = FENTON_LMS[indicator];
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
