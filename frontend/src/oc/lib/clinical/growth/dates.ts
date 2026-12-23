/** Age calculations for paediatric tools. Dates are ISO strings (YYYY-MM-DD). */

/** Average days per month (365.25 / 12). */
export const DAYS_PER_MONTH = 30.4375;

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses an ISO date (UTC); throws on malformed or impossible dates such as 2026-02-30. */
export function parseIsoDate(value: string): number {
  const m = ISO.exec(value);
  if (!m) throw new RangeError(`invalid date "${value}" (expected YYYY-MM-DD)`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const t = Date.UTC(y, mo - 1, d);
  const chk = new Date(t);
  if (chk.getUTCFullYear() !== y || chk.getUTCMonth() !== mo - 1 || chk.getUTCDate() !== d) {
    throw new RangeError(`invalid calendar date "${value}"`);
  }
  return t;
}

/** Exact completed age in whole days, from dates (never from a typed, rounded age). */
export function ageInDays(dateOfBirth: string, assessmentDate: string): number {
  const days = Math.round((parseIsoDate(assessmentDate) - parseIsoDate(dateOfBirth)) / 86_400_000);
  if (days < 0) throw new RangeError("assessment date is before date of birth");
  return days;
}

export const ageInMonths = (days: number): number => days / DAYS_PER_MONTH;

export interface ResolvedAge {
  chronologicalDays: number;
  ageDaysUsed: number;
  basis: "chronological" | "corrected";
  gestationalAgeWeeks: number | null;
  postmenstrualWeeks: number | null;
  preterm: boolean;
  /** True below 50 weeks postmenstrual age, where the WHO standards are not valid. */
  belowWhoValidity: boolean;
}

/**
 * Prematurity handling (term = 37+ weeks):
 * - GA < 37 wk and postmenstrual age < 50 wk: WHO standards are not valid (no result).
 * - GA < 37 wk, PMA >= 50 wk: WHO standards on corrected age until 24 months chronological.
 * - otherwise: chronological age.
 */
export function resolveAge(chronologicalDays: number, gestationalAgeWeeks?: number | null, correctUntilDays = 730): ResolvedAge {
  const ga = gestationalAgeWeeks ?? null;
  if (ga !== null && (ga < 22 || ga > 44)) throw new RangeError("gestational age must be 22-44 weeks");
  const preterm = ga !== null && ga < 37;
  const pmw = ga === null ? null : ga + chronologicalDays / 7;
  if (!preterm || ga === null || pmw === null) {
    return {
      chronologicalDays,
      ageDaysUsed: chronologicalDays,
      basis: "chronological",
      gestationalAgeWeeks: ga,
      postmenstrualWeeks: pmw,
      preterm: false,
      belowWhoValidity: false,
    };
  }
  const belowWhoValidity = pmw < 50;
  const corrected = Math.max(0, chronologicalDays - Math.round((40 - ga) * 7));
  const useCorrected = !belowWhoValidity && chronologicalDays < correctUntilDays;
  return {
    chronologicalDays,
    ageDaysUsed: useCorrected ? corrected : chronologicalDays,
    basis: useCorrected ? "corrected" : "chronological",
    gestationalAgeWeeks: ga,
    postmenstrualWeeks: pmw,
    preterm: true,
    belowWhoValidity,
  };
}
