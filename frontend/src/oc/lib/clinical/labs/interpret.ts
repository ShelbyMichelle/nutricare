/**
 * Laboratory result interpretation, ported from the original engine (lnInterp
 * in ln.js) with one change required by the privacy rules: there is no patient
 * record, so age, sex, pregnancy, clinical context and a CRP result are typed
 * for this one interpretation and never saved.
 *
 * Rules kept from the original:
 * - only the reference range printed by the reporting laboratory is used
 *   (no built-in normal ranges), and critical limits only from the
 *   laboratory's own critical-value policy;
 * - "may mean" statements are possibilities, never a diagnosis;
 * - a PES suggestion is offered only when the result is outside the
 *   laboratory range AND at least one supporting assessment finding is ticked.
 *
 * Golden-master tests: tests/unit/labs-golden.test.ts.
 */
import tests from "@/oc/lib/data/labs/tests.json";
import meta from "@/oc/lib/data/labs/meta.json";

export type LabTest = {
  n: string; g: string; u: string[]; syn: string; def?: string; crit?: number; low: string[]; high: string[]; cannot: string; conf: string[];
  ask: string[]; act: string[]; mon: string[]; refer: string[]; dx?: Partial<Record<"low" | "high", string>>; nodx?: string; mw?: string; refs: string[]; timing?: number;
};
export const LAB_TESTS = tests as unknown as Record<string, LabTest>;
export const LAB_META = meta as unknown as {
  groups: Record<string, string>; contexts: Record<string, string>; contextNotes: Record<string, (string | string[])[]>; safety: string[];
  positions: Record<"low" | "high" | "in" | "none", string>; deficiency: Record<"possible" | "confirmed" | "unlikely", string>; etiology: string;
  inflammation: string[]; sexDependent: string[]; aliases: Record<string, string[]>; glucoseTiming: Record<string, string>;
};

export type Position = "low" | "high" | "in" | "none";
export type DefStatus = "" | "possible" | "confirmed" | "unlikely";

/** One result as typed from the laboratory report, plus this session's context. */
export type LabEntry = {
  test: string;
  value: number;
  unit: string;
  date: string; // YYYY-MM-DD
  qual?: string | null; // glucose sample timing
  refLo: number | null; refHi: number | null;
  critLo: number | null; critHi: number | null;
  labCritical: boolean;
  preg?: "" | "yes" | "no" | null;
  conds: string[];
  findings: string[];
  findingOther?: string | null;
  defStatus?: DefStatus | null;
  ageYears: number | null;
  sex: "" | "M" | "F";
  crp?: { value: number; unit: string; refLo: number | null; refHi: number | null } | null;
};

export type Interpretation = {
  test: string; pos: Position; crit: boolean; refs: string[]; cav: string[]; may: string[];
  dx: { problem: string; evidence: string[]; pes: string } | null; dxWhy: string; posTxt: string; critTxt: string; def: DefStatus | string;
};

/** Number formatting used in the original: up to 3 decimals, trailing zeros dropped. */
export const lnR = (v: number | null | undefined) => (v == null || !isFinite(v) ? "-" : String(+(+v).toFixed(3)));
export const pxDate = (d: string | null | undefined) => {
  if (!d) return "-";
  const t = new Date(d.slice(0, 10) + "T00:00:00Z");
  return isNaN(+t) ? d : t.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};
export const lnRange = (r: { refLo: number | null; refHi: number | null; unit?: string }) =>
  r.refLo != null || r.refHi != null ? (r.refLo ?? "") + "–" + (r.refHi ?? "") + " " + (r.unit || "") : "none entered";
export function lnPos(r: { value: number | null; refLo: number | null; refHi: number | null }): Position {
  if (r.value == null || !isFinite(r.value)) return "none";
  if (r.refLo == null && r.refHi == null) return "none";
  if (r.refLo != null && r.value < r.refLo) return "low";
  if (r.refHi != null && r.value > r.refHi) return "high";
  return "in";
}
const lnCrit = (r: LabEntry) => !!(r.labCritical || (r.critLo != null && r.value < r.critLo) || (r.critHi != null && r.value > r.critHi));

/** Checks a typed entry the way the original form did; returns "" when it is usable. */
export function checkEntry(r: { date: string; value: number | null; unit: string; refLo: number | null; refHi: number | null; critLo: number | null; critHi: number | null }, today: string) {
  if (!r.date || r.date > today) return "Enter a sample date that is not in the future.";
  if (r.value == null || !isFinite(r.value) || r.value < 0) return "Enter the result as a number.";
  if (!r.unit) return "Enter the unit printed on the report.";
  for (const k of ["refLo", "refHi", "critLo", "critHi"] as const) if (r[k] != null && !isFinite(r[k]!)) return "Ranges must be numbers.";
  if (r.refLo != null && r.refHi != null && r.refLo >= r.refHi) return "Check the reference range: low must be below high.";
  if (r.critLo != null && r.critHi != null && r.critLo >= r.critHi) return "Check the critical limits: low must be below high.";
  return "";
}

export function interpretLab(r: LabEntry): Interpretation | null {
  const T = LAB_TESTS[r.test];
  if (!T) return null;
  const pos = lnPos(r), crit = lnCrit(r), u = r.unit || "", val = lnR(r.value) + " " + u, refs = [...T.refs];
  const cav: string[] = [];
  const posTxt = pos === "none" ? "No laboratory reference range entered: OfficialCare cannot classify this result. Enter the range printed on the laboratory report."
    : pos === "low" ? `${val} is below the laboratory’s reference range (${lnRange(r)}).`
      : pos === "high" ? `${val} is above the laboratory’s reference range (${lnRange(r)}).`
        : r.refLo != null && r.refHi != null ? `${val} is within the laboratory’s reference range (${lnRange(r)}).`
          : r.refLo != null ? `${val} is not below the laboratory’s lower limit (${r.refLo} ${u}).` : `${val} is not above the laboratory’s upper limit (${r.refHi} ${u}).`;
  const critTxt = crit
    ? (r.labCritical ? "The laboratory flagged this result as critical." : "This result is beyond the critical limit entered from the laboratory’s critical-value policy.") +
      " Follow the local critical-value policy and arrange immediate clinical review. Nutrition care does not replace urgent medical management."
    : "";
  const may = pos === "low" ? T.low : pos === "high" ? T.high
    : pos === "in" ? ["Within the laboratory range. A result within range does not exclude a problem when the clinical picture suggests one; use trends and the full assessment."]
      : [...T.low.map((x) => "If below range: " + x), ...T.high.map((x) => "If above range: " + x)];
  cav.push(...T.conf);
  if (T.timing && r.test === "glu") cav.push("Sample timing: " + (LAB_META.glucoseTiming[r.qual || "unk"] || "not recorded") + ". Compare like with like (fasting with fasting).");
  const age = r.ageYears;
  if (age != null && age < 18) cav.push("Child or adolescent (" + (age < 2 ? Math.round(age * 12) + " months" : Math.floor(age) + " years") + "): reference intervals differ by age. Check that the range entered is the laboratory’s range for this age.");
  if (LAB_META.sexDependent.includes(r.test)) cav.push("Reference intervals for this test differ by sex: check that the range entered is the laboratory’s range for a " + (r.sex === "F" ? "female" : r.sex === "M" ? "male" : "patient of this sex") + (age != null && age < 18 ? " of this age" : "") + ".");
  if (r.preg === "yes") cav.push("Pregnant at the time of the test: use the laboratory’s pregnancy-specific (trimester) range where one exists; pregnancy changes several results (for example haemoglobin, HbA1c, thyroid tests, albumin).");
  for (const c of r.conds) {
    const N = LAB_META.contextNotes[c];
    if (N && (N.slice(0, -2) as string[]).includes(r.test)) { cav.push(N[N.length - 2] as string); refs.push(...(N[N.length - 1] as string[])); }
  }
  if (LAB_META.inflammation.includes(r.test)) {
    const cr = r.crp;
    cav.push(cr ? `CRP entered with this result: ${lnR(cr.value)} ${cr.unit || ""} (${LAB_META.positions[lnPos(cr)].toLowerCase()}). Inflammation lowers or raises this marker independent of stores.`
      : "No CRP entered with this result: inflammation cannot be excluded. Interpret with CRP and the clinical picture.");
    refs.push("BERGER");
  }
  // PES: only when outside the laboratory range AND a supporting assessment finding is recorded
  const lab = T.dx && (pos === "low" || pos === "high") ? T.dx[pos] : null;
  const fd = [...(r.findings || []), ...(r.findingOther ? [r.findingOther] : [])];
  let dxWhy = "", dx: Interpretation["dx"] = null;
  if (!T.dx) dxWhy = T.nodx || "This test is not used as a basis for a nutrition diagnosis.";
  else if (pos === "none") dxWhy = "No PES suggestion: enter the laboratory’s reference range first.";
  else if (pos === "in") dxWhy = "No PES suggestion: the result is within the laboratory range.";
  else if (!lab) dxWhy = "No PES suggestion for a result in this direction.";
  else if (!fd.length) dxWhy = "A PES statement is suggested only after you record at least one supporting assessment finding below.";
  else {
    const ev = [`${T.n} ${val} on ${pxDate(r.date)}, ${pos === "low" ? "below" : "above"} the laboratory range ${lnRange(r)}`, ...fd];
    dx = { problem: lab, evidence: ev, pes: `${lab} related to ${LAB_META.etiology} as evidenced by ${ev.join("; ")}.` };
  }
  const def = T.def ? r.defStatus || (pos === "low" ? "possible" : "") : "";
  return { test: r.test, pos, crit, refs, cav, may, dx, dxWhy, posTxt, critTxt, def };
}

/** One medicine entry in the drug–nutrient reference. */
export type Drug = {
  id: string; n: string; cls: string; gen: string[]; syn: string; nut: string[]; labs: string[]; mech: string; risk: string; ask: string[]; care: string[]; mon: string[];
  refer: string[]; refs: string[]; verify?: string[]; itype?: string; popc?: string; cat?: string; food?: string; mw?: string; ind?: string; gi?: string;
};
