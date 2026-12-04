import { WHO_LMS, WHO_LMS_SOURCE, type LmsRow, type LmsTable } from "@/lib/who-lms-data";

export { WHO_LMS_SOURCE };

export type GrowthIndicator = "wfa" | "lfa" | "wfl";
export type GrowthSex = "male" | "female";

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

export function lookupWhoLms(
  indicator: GrowthIndicator,
  sex: GrowthSex,
  x: number,
) {
  const table: LmsTable = WHO_LMS[indicator];
  const rows = sex === "male" ? table.male : table.female;
  return interpolateLms(rows, x);
}

/**
 * Compute WHO Child Growth Standards Z-score (birth–24 months tables).
 * - wfa / lfa: x = age in completed months (0–24)
 * - wfl: x = recumbent length in cm (45–110)
 */
export function whoGrowthZScore(args: {
  indicator: GrowthIndicator;
  sex: GrowthSex;
  measurement: number;
  /** Age in months for wfa/lfa, or length cm for wfl. */
  index: number;
}) {
  const lms = lookupWhoLms(args.indicator, args.sex, args.index);
  if (!lms) return { error: "out_of_range" as const, z: null };
  const [, L, M, S] = lms;
  const restrict = args.indicator === "wfa" || args.indicator === "wfl";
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
