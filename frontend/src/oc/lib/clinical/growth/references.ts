/**
 * WHO growth reference tables (LMS rows), imported from the original app by
 * scripts/import-original/extract-who.ts. Source and licence are in each file's meta.
 */
import wfa from "@/oc/lib/data/who/wfa.json";
import hfa from "@/oc/lib/data/who/hfa.json";
import bmi from "@/oc/lib/data/who/bmi.json";
import hca from "@/oc/lib/data/who/hca.json";
import aca from "@/oc/lib/data/who/aca.json";
import tsa from "@/oc/lib/data/who/tsa.json";
import ssa from "@/oc/lib/data/who/ssa.json";
import wfl from "@/oc/lib/data/who/wfl.json";
import wfh from "@/oc/lib/data/who/wfh.json";
import wfa07 from "@/oc/lib/data/who/wfa07.json";
import hfa07 from "@/oc/lib/data/who/hfa07.json";
import bmi07 from "@/oc/lib/data/who/bmi07.json";
import type { Lms } from "@/oc/lib/clinical/growth/lms";

export type Sex = "M" | "F";

/** WHO 2006 (under 5) and WHO 2007 (5 to 19 years) indicators. */
export type Indicator =
  | "wfa" | "hfa" | "bmi" | "hca" | "aca" | "tsa" | "ssa" | "wfl" | "wfh"
  | "wfa07" | "hfa07" | "bmi07";

export interface ReferenceMeta {
  indicator: string;
  label: string;
  unit: string;
  keyKind: "ageDays" | "ageMonths" | "length" | "height";
  keyMin: number;
  keyMax: number;
  source: string;
  sourceUrl: string;
  sourceFile: string;
  datasetVersion: string;
  verificationStatus: string;
  licence: string;
}

/** Each row is [key, L, M, S]; key = age (days or months) or length/height (cm, 0.1 steps). */
export interface ReferenceTable {
  meta: ReferenceMeta;
  M: number[][];
  F: number[][];
}

export const REFERENCES: Record<Indicator, ReferenceTable> = {
  wfa, hfa, bmi, hca, aca, tsa, ssa, wfl, wfh, wfa07, hfa07, bmi07,
} as unknown as Record<Indicator, ReferenceTable>;

/** Exact-key lookup (age in days or months, or length/height at 0.1 cm). Null outside the table. */
export function lmsAt(ind: Indicator, sex: Sex, key: number): Lms | null {
  const set = REFERENCES[ind];
  const step = set.meta.keyKind === "ageDays" || set.meta.keyKind === "ageMonths" ? 1 : 0.1;
  const idx = Math.round((key - set.meta.keyMin) / step);
  const row = set[sex][idx];
  if (!row || Math.abs((row[0] ?? NaN) - key) > 1e-6) return null;
  return { l: row[1]!, m: row[2]!, s: row[3]! };
}
