/**
 * Paediatric care-process engine, ported unchanged from the original OfficialCare
 * engine: Holliday-Segar maintenance fluid, intake compared with requirements,
 * diagnosis categories and paediatric energy + protein (never adult equations).
 */
import { burnRequirements } from "./burns";
import { isPretermBeforeTerm, pretermEnteral, type PretermResult } from "./preterm";
import { ACTIVITY_FACTORS, STRESS_FACTORS, proteinAspen, proteinIom2005, ree, type ReeResult } from "@/oc/lib/clinical/paediatric/formulas";
import { REF as CMAM_REF, samPlan, type SamInput, type SamPlan } from "@/oc/lib/clinical/paediatric/sam";

export const WF_VERSION = "2026-12-09.wf1";
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const r1 = (x: number) => Math.round(x * 10) / 10;

export interface Ref { text: string; status: "identified" | "verify"; note?: string }
/** 'identified': the original publication of a named method; 'verify': from a brief without a traceable original reference. */
export const REFS: Record<string, Ref> = {
  holliday: { text: "Holliday MA, Segar WE. The maintenance need for water in parenteral fluid therapy. Pediatrics. 1957;19(5):823-832.", status: "identified" },
  schofield: { text: "Schofield WN. Predicting basal metabolic rate, new standards and review of previous work. Hum Nutr Clin Nutr. 1985;39 Suppl 1:5-41.", status: "identified" },
  who1985: { text: "FAO/WHO/UNU. Energy and protein requirements. WHO Technical Report Series 724. Geneva: WHO; 1985.", status: "identified" },
  iom2005: { text: "Institute of Medicine. Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids. Washington, DC: National Academies Press; 2005.", status: "identified", note: "Age-band values were transcribed from the OfficialCare paediatric brief; the 6-12 month value (1.5 g/kg) should be checked against the final IOM table." },
  aspen: { text: "Mehta NM, Compher C, A.S.P.E.N. Board of Directors. A.S.P.E.N. Clinical Guidelines: nutrition support of the critically ill child. JPEN J Parenter Enteral Nutr 2009;33(3):260-276. Section 3 rationale, p. 267: 0-2 years 2-3 g/kg/day, 2-13 years 1.5-2 g/kg/day, 13-18 years 1.5 g/kg/day.", status: "identified" },
  paedFactors: { text: "Stress and activity factor ranges carried over from the original OfficialCare paediatric brief; their published source has not been found. A.S.P.E.N. 2009 (Mehta and Compher, JPEN 2009;33:260-276, p. 263) warns that a uniform stress factor is simplistic, likely to be inaccurate and may lead to overfeeding: use measured energy expenditure or a condition-specific method where one exists.", status: "verify" },
  muac2009: { text: "WHO, UNICEF. WHO child growth standards and the identification of severe acute malnutrition in infants and children. Joint statement. 2009.", status: "identified" },
  mfct: { text: "MAFOODS. Malawian Food Composition Table 2019, 1st edition. Government of Malawi / SAFOODS (SAMRC); 2019. ISBN 978-1-928340-41-6.", status: "identified" },
};

// ---------- intake vs requirement ----------
export type PctMet =
  | { ok: false; error: string }
  | { ok: true; single: true; pct: number; diff: number; status: "below" | "meeting" | "above"; req: number; rule: string }
  | { ok: true; single: false; pctLow: number; pctHigh: number; pct: number; diff: number; status: "below" | "meeting" | "above"; req: [number, number]; rule: string };
/** req = {low, high} (equal when a single value). A range is never collapsed to a midpoint. */
export function pctMet(intake: unknown, req: { low?: number | null; high?: number | null } | null | undefined): PctMet {
  if (!isNum(intake)) return { ok: false, error: "No intake recorded." };
  if (!req || !isNum(req.low) || !(req.low > 0)) return { ok: false, error: "Requirement not available yet." };
  const hi = isNum(req.high) ? req.high : req.low, single = Math.abs(hi - req.low) < 0.5;
  if (single) {
    const pct = (100 * intake) / req.low, diff = intake - req.low;
    const st = pct < 90 ? "below" : pct > 110 ? "above" : "meeting";
    return { ok: true, single: true, pct, diff, status: st, req: req.low, rule: "Meeting = within 90-110% of the requirement (OfficialCare display band, not a clinical cut-off)." };
  }
  const pl = (100 * intake) / req.low, ph = (100 * intake) / hi;
  const st = intake < req.low ? "below" : intake > hi ? "above" : "meeting";
  const diff = st === "below" ? intake - req.low : st === "above" ? intake - hi : 0;
  return {
    ok: true, single: false, pctLow: pl, pctHigh: ph, pct: st === "below" ? pl : st === "above" ? ph : (100 * intake) / ((req.low + hi) / 2), diff, status: st,
    req: [req.low, hi], rule: "Compared with the whole range: below the lower value, within, or above the upper value.",
  };
}

// ---------- Holliday-Segar ----------
export type HollidaySegar =
  | { ok: false; error: string }
  | { ok: true; mlPerDay: number; mlPerHour: number; rule421MlPerHour: number; steps: string[]; flags: string[]; ref: Ref; formula: string };
export function hollidaySegar(w: unknown, ageDays?: unknown): HollidaySegar {
  if (!isNum(w)) return { ok: false, error: "Enter weight to calculate maintenance fluid." };
  if (!(w >= 0.5 && w <= 150)) return { ok: false, error: "Weight must be 0.5-150 kg." };
  const a = Math.min(w, 10), b = Math.min(Math.max(w - 10, 0), 10), c = Math.max(w - 20, 0);
  const day = a * 100 + b * 50 + c * 20, hr = day / 24, rule421 = a * 4 + b * 2 + c * 1;
  const steps = [
    `First 10 kg: ${r1(a)} kg x 100 mL = ${Math.round(a * 100)} mL`, `Next 10 kg: ${r1(b)} kg x 50 mL = ${Math.round(b * 50)} mL`,
    `Each kg above 20: ${r1(c)} kg x 20 mL = ${Math.round(c * 20)} mL`, `Total ${Math.round(day)} mL/day; hourly = ${Math.round(day)} / 24 = ${r1(hr)} mL/h`,
    `(Hourly "4-2-1" form of the same method: ${r1(rule421)} mL/h)`,
  ];
  const flags = ["Estimated MAINTENANCE requirement only. It is not a fluid prescription: deficits, ongoing losses, restriction (for example cardiac, renal, raised intracranial pressure, SIADH risk) and fluid type must be prescribed separately by the treating clinician."];
  if (isNum(ageDays) && ageDays < 28) flags.push("Neonate (under 28 days): neonatal fluid needs are set by neonatal protocols. Shown for reference only.");
  if (w > 50) flags.push("OfficialCare applies no upper cap. Check your local protocol for larger children.");
  return { ok: true, mlPerDay: day, mlPerHour: hr, rule421MlPerHour: rule421, steps, flags, ref: REFS.holliday!, formula: "100 mL/kg for the first 10 kg + 50 mL/kg for the next 10 kg + 20 mL/kg for each kg above 20 kg" };
}

// ---------- diagnosis categories ----------
export interface PaedDx { key: string; label: string; kind: "activity" | "stress" | "sam" | "protocol" | "none"; cat?: string; protein: "iom" | "aspen" | "sam" | "none"; note?: string }
export const PAED_DX: PaedDx[] = [
  { key: "healthy", label: "No acute illness / routine growth", kind: "activity", protein: "iom" },
  { key: "infection_sepsis", label: "Infection or sepsis", kind: "stress", cat: "infection_sepsis", protein: "aspen" },
  { key: "surgery", label: "Surgery (pre/post-operative)", kind: "stress", cat: "surgery", protein: "aspen" },
  { key: "trauma", label: "Trauma", kind: "stress", cat: "trauma", protein: "aspen" },
  { key: "closed_head_injury", label: "Closed head injury", kind: "stress", cat: "closed_head_injury", protein: "aspen" },
  { key: "burn", label: "Burns", kind: "stress", cat: "burn", protein: "aspen" },
  { key: "neuro_impairment", label: "Neurological impairment (for example cerebral palsy)", kind: "activity", protein: "iom", note: "ESPGHAN 2017: use the reference intakes for typically developing children, then adjust to weight and fat-mass change." },
  { key: "growth_failure", label: "Growth failure / catch-up growth", kind: "stress", cat: "growth_failure", protein: "aspen" },
  { key: "starvation", label: "Starvation / prolonged poor intake", kind: "stress", cat: "starvation", protein: "aspen" },
  { key: "sam", label: "Severe acute malnutrition (SAM)", kind: "sam", protein: "sam", note: "Feeds and targets follow the Malawi CMAM Guidelines (2016) for the phase chosen below. Review them; you can change the targets under \"Review or change the calculated targets\"." },
  { key: "other", label: "Other diagnosis (not covered)", kind: "none", protein: "none", note: "No diagnosis-specific recommendation is available in the supplied references. Enter energy and protein targets manually." },
];
const DX_WORDS: [RegExp, string][] = [
  [/sepsis|septic|infect|pneumonia|malaria|meningitis|diarrh|gastroenteritis|\btb\b|tubercul/i, "infection_sepsis"], [/surg|operat|laparotomy|post.?op/i, "surgery"],
  [/cerebral palsy|\bcp\b|neurolog|hypoxic|encephalopath|spastic/i, "neuro_impairment"], [/burn/i, "burn"], [/head injur|\btbi\b/i, "closed_head_injury"], [/trauma|fracture|injur/i, "trauma"],
  [/\bsam\b|severe acute malnutrition|kwashiorkor|marasm|oedematous malnutrition/i, "sam"], [/growth failure|faltering|catch.?up|failure to thrive|stunt/i, "growth_failure"],
  [/starv|poor intake|anorexia/i, "starvation"],
];
export function suggestPaedDx(text?: string | null): string | null { if (!text) return null; for (const [re, k] of DX_WORDS) if (re.test(text)) return k; return null; }
const ADULT_WORDS: [RegExp, string][] = [
  [/\bicu\b|critical|ventilat|intubat|septic shock/i, "icu"], [/pancrea/i, "pancreatitis"], [/cirrho|liver|hepat|ascites|encephalopathy/i, "liver"],
  [/renal|kidney|\bckd\b|\baki\b|dialysis|nephr/i, "renal"], [/crohn|colitis|\bibd\b|fistula|short bowel|open abdomen/i, "gi"], [/\btb\b|tubercul|\bptb\b/i, "tb"],
  [/stroke|\bcva\b|spinal|guillain|head injury|\btbi\b|paraplegi|tetraplegi|quadriplegi/i, "neuro"], [/cancer|carcinoma|tumou?r|lymphoma|leuk|malignan|sarcoma/i, "cancer"],
  [/diabet|\bdm\b|hyperglyc/i, "diabetes"], [/heart failure|\bccf\b|\bchf\b|cardiac failure/i, "heart"], [/surg|operat|laparotomy|post.?op|resection|amputation|transplant/i, "surgery"],
];
export function suggestAdultContext(text?: string | null): string | null { if (!text) return null; for (const [re, k] of ADULT_WORDS) if (re.test(text)) return k; return null; }

// ---------- paediatric energy + protein ----------
export interface PaedInput {
  sex?: "M" | "F" | null;
  ageYears?: number | null;
  ageDays?: number | null;
  weightKg?: number | null;
  heightCm?: number | null;
  dx?: string | null;
  factor?: number | null;
  factorOverrideReason?: string | null;
  activity?: string | null;
  aspenDose?: number | null;
  aspenReason?: string | null;
  oedema?: boolean;
  samSigns?: boolean;
  sam?: SamInput;
  /** Gestational age at birth (weeks) and birth weight (kg), for preterm infants. */
  gaWeeks?: number | null;
  birthWeightKg?: number | null;
  /** Burn size, % total body surface area (burns category only). */
  tbsaPct?: number | null;
}
type Loose = Record<string, unknown> & { ok: boolean; error?: string };
export interface PaedRequirements {
  energy: Loose;
  protein: Loose;
  dx: PaedDx | null;
  flags: string[];
  sam?: SamPlan;
  preterm?: PretermResult;
}

function samRequirements(par: PaedInput, out: PaedRequirements): PaedRequirements {
  const S = samPlan(par.sam || {});
  out.sam = S;
  const mk = (x: SamPlan["energy"], u: "kcal" | "g", what: string): Loose =>
    x
      ? { ok: true, kcal: u === "kcal" ? x.low : undefined, g: u === "g" ? x.low : undefined, low: x.low, high: x.high, perKg: x.perKg[0], perKgRange: x.perKg, method: "Malawi CMAM 2016", steps: [x.basis], notes: [], refs: [CMAM_REF], formula: x.basis, cmam: true }
      : { ok: false, manualOnly: true, error: S.error || what + ": the CMAM guideline gives no value here. Enter your target in \"Review or change the calculated targets\".", refs: [CMAM_REF] };
  out.energy = mk(S.ok ? S.energy : null, "kcal", "Energy");
  out.protein = mk(S.ok ? S.protein : null, "g", "Protein");
  return out;
}

export function paedRequirements(p: PaedInput): PaedRequirements {
  const out: PaedRequirements = { energy: { ok: false }, protein: { ok: false }, dx: PAED_DX.find((d) => d.key === p.dx) ?? null, flags: [] };
  const miss: string[] = [];
  if (p.sex !== "M" && p.sex !== "F") miss.push("Sex");
  if (!isNum(p.ageYears)) miss.push("Age (date of birth and assessment date)");
  if (!isNum(p.weightKg)) miss.push("Weight");
  if (isNum(p.ageYears) && p.ageYears >= 19) { out.energy.error = out.protein.error = "Patient is 19 years or older: use the adult assessment."; return out; }
  if (miss.length) { out.energy.error = out.protein.error = "Needs: " + miss.join(", "); out.energy.missing = out.protein.missing = miss; return out; }
  if (isNum(p.gaWeeks) && isNum(p.ageDays) && isPretermBeforeTerm(p.gaWeeks, p.ageDays)) {
    const wt = p.weightKg as number, P = pretermEnteral(p.gaWeeks, p.ageDays, wt, p.birthWeightKg);
    const refs = [{ text: P.ref }], dflt = "OfficialCare default, the midpoint of the source range. Review and change it if needed.";
    out.preterm = P;
    out.energy = { ok: true, kcal: P.energy.mid, low: P.energy.low, high: P.energy.high, perKg: P.energy.mid / wt, method: "ESPGHAN 2022 (preterm, enteral)", steps: [...P.energy.steps, `Working value ${P.energy.mid} kcal/day: ${dflt}`], notes: [], refs, formula: "Energy = weight (kg) x 115-140 kcal/kg/day" };
    out.protein = { ok: true, g: P.protein.mid, low: P.protein.low, high: P.protein.high, perKg: P.protein.mid / wt, method: "ESPGHAN 2022 (preterm, enteral)", steps: [...P.protein.steps, `Working value ${P.protein.mid} g/day: ${dflt}`], notes: [], refs };
    out.flags.push("Born preterm and not yet at term-equivalent age (40 weeks): energy, protein and fluid follow the ESPGHAN 2022 preterm enteral recommendations. Term-child equations and stress factors are not used.");
    return out;
  }
  if (!out.dx) { out.energy.error = out.protein.error = "Choose the clinical category for this diagnosis."; out.energy.missing = out.protein.missing = ["Clinical category"]; return out; }
  if (p.oedema) out.flags.push("Bilateral oedema: measured weight includes fluid. Requirements based on it may be overestimated; treat as severe acute malnutrition per protocol.");
  if (p.samSigns && out.dx.key !== "sam") out.flags.push("Growth or MUAC results indicate severe acute malnutrition: check whether the SAM category applies.");
  const dx = out.dx;
  if (dx.kind === "sam") return samRequirements(p, out);
  if (dx.kind === "protocol" || dx.kind === "none") { out.energy.error = out.protein.error = dx.note; out.energy.manualOnly = out.protein.manualOnly = true; return out; }
  const age = p.ageYears as number, wt = p.weightKg as number;
  // energy
  const useSch = isNum(p.heightCm);
  const R: ReeResult = ree(useSch ? "schofield1985" : "who1985", p.sex, age, wt, useSch ? (p.heightCm as number) : undefined);
  if (!R.ok) out.energy.error = R.error;
  else {
    const kind = dx.kind, table = kind === "stress" ? STRESS_FACTORS : ACTIVITY_FACTORS;
    let cat = kind === "stress" ? dx.cat : p.activity;
    if (!cat && kind === "activity") { cat = "light"; out.flags.push("Activity level not recorded: OfficialCare used \"light\" as the default. Change it if the child is more or less active."); }
    const steps = [`REE (${R.equation}, ${R.ageBand}, ${p.sex === "M" ? "male" : "female"}): ${R.equationText} = ${R.reeKcalPerDay} kcal/day`];
    const refs = [useSch ? REFS.schofield : REFS.who1985, REFS.paedFactors];
    if (!useSch) steps.push("No height entered: WHO (1985) weight-only equation used. Enter height to use Schofield (weight and height).");
    if (!cat) out.energy = { ok: false, error: "Choose the activity level.", missing: ["Activity level"], ree: R, refs };
    else {
      const rg = table[cat]!;
      let f = p.factor, src = "clinician";
      if (!isNum(f) && rg[0] === rg[1]) { f = rg[0]; src = "auto"; }
      if (!isNum(f)) { f = Math.round(((rg[0] + rg[1]) / 2) * 100) / 100; src = "default"; }
      const outside = f < rg[0] - 1e-9 || f > rg[1] + 1e-9, why = (p.factorOverrideReason || "").trim();
      if (outside && !(f >= 0.5 && f <= 3)) out.energy = { ok: false, error: "A factor must be between 0.5 and 3.0.", missing: ["Factor 0.5-3.0"], ree: R, refs };
      else if (outside && !why) out.energy = { ok: false, error: `Factor ${f} is outside the source range ${rg[0]}-${rg[1]}: record the reason to use it as an override.`, missing: ["Reason for the override"], ree: R, refs };
      else {
        if (outside) src = "override";
        const kcal = Math.round(R.reeKcalPerDay * f);
        steps.push(
          `${kind === "stress" ? "Stress" : "Activity"} factor (${cat.replace(/_/g, " ")}): ${f}${src === "auto" ? " (single source value, selected automatically)" : src === "default" ? ` (OfficialCare default: midpoint of the source range ${rg[0]}-${rg[1]}; review)` : src === "override" ? ` (clinician override outside ${rg[0]}-${rg[1]}; reason: ${why})` : ` (clinician selected within ${rg[0]}-${rg[1]})`}`,
          `Energy = ${R.reeKcalPerDay} x ${f} = ${kcal} kcal/day (${r1(kcal / wt)} kcal/kg)`,
        );
        out.energy = {
          ok: true, kcal, low: kcal, high: kcal, perKg: kcal / wt, ree: R, factor: f, factorRange: rg,
          sourceRangeKcal: [Math.round(R.reeKcalPerDay * rg[0]), Math.round(R.reeKcalPerDay * rg[1])], factorKind: kind, category: cat, factorSource: src,
          overrideReason: src === "override" ? why : null, steps, refs, formula: "Energy = REE x one factor (stress OR activity, never both)",
        };
      }
    }
  }
  // protein
  if (dx.protein === "iom") {
    const r = proteinIom2005(wt, age);
    out.protein = r.ok
      ? { ok: true, g: r.proteinGPerDay, low: r.proteinGPerDay, high: r.proteinGPerDay, perKg: r.gPerKg, method: "IOM 2005 (healthy children)", band: r.ageBand, steps: [`${r.ageBand}: ${r.gPerKg} g/kg x ${wt} kg = ${r.proteinGPerDay} g/day`], notes: [r.note], refs: [REFS.iom2005] }
      : { ok: false, error: r.error, refs: [REFS.iom2005] };
  } else {
    let dose = isNum(p.aspenDose) ? p.aspenDose : undefined, why = p.aspenReason ?? undefined, dflt = false;
    const probe = proteinAspen(wt, age, undefined, undefined);
    if (dose === undefined && !probe.ok && probe.needsSelection) { dose = (probe.range![0] + probe.range![1]) / 2; why = "OfficialCare default: midpoint of the ASPEN range " + probe.range!.join("-") + " g/kg/day"; dflt = true; }
    else if (dose !== undefined && !(why && why.trim())) why = "clinician selected";
    const r = proteinAspen(wt, age, dose, why);
    if (r.ok) r.isDefault = dflt;
    out.protein = r.ok
      ? { ok: true, g: r.proteinGPerDay, low: r.proteinGPerDay, high: r.proteinGPerDay, perKg: r.gPerKg, method: "ASPEN (sick children)", band: r.ageBand, steps: [`${r.ageBand}: ${r.gPerKg} g/kg x ${wt} kg = ${r.proteinGPerDay} g/day` + (r.rationale ? ` (${r.rationale})` : "")], notes: r.isDefault ? ["Dose is OfficialCare's default; review and change it if needed."] : [], isDefault: !!r.isDefault, refs: [REFS.aspen] }
      : { ok: false, error: r.error, needsSelection: !!r.needsSelection, range: r.range, missing: r.needsSelection ? ["Protein dose within " + r.range!.join("-") + " g/kg/day and the reason"] : [], refs: [REFS.aspen], partialG: r.range ? [Math.round(wt * r.range[0]), Math.round(wt * r.range[1])] : null };
  }
  if (dx.key === "neuro_impairment") {
    const ni = [
      "Neurological impairment (ESPGHAN 2017, Rec 5a and 6a): energy and protein from the reference intakes for typically developing children, as shown above.",
      "Rec 5b: monitor body weight and fat mass (skinfolds) regularly, and adjust energy to the trend. Non-ambulant children often need less energy than equations predict.",
      "Red flags for undernutrition (Rec 3c) include weight-for-age z-score below -2 and triceps skinfold below the 10th centile for age and sex.",
      "Rec 20: consider enteral (tube) feeding if total oral feeding time is more than 3 hours a day; Rec 25: use tube feeding when oral feeding is unsafe or inefficient.",
      "Rec 2e: assess micronutrient status (for example vitamin D, iron, calcium, phosphorus).",
    ];
    const NI_REF = { text: "Romano C, van Wynckel M, Hulst J, et al. European Society for Paediatric Gastroenterology, Hepatology and Nutrition guidelines for the evaluation and treatment of gastrointestinal and nutritional complications in children with neurological impairment. J Pediatr Gastroenterol Nutr 2017;65(2):242-264." };
    if (out.energy.ok) { out.energy.steps = [...(out.energy.steps as string[]), ...ni]; out.energy.refs = [...((out.energy.refs as unknown[]) ?? []), NI_REF]; }
    if (out.protein.ok) out.protein.refs = [...((out.protein.refs as unknown[]) ?? []), NI_REF];
  }
  if (dx.key === "burn") {
    if (!isNum(p.tbsaPct)) out.flags.push("Burns: enter the burn size (% body surface area) to use the Galveston burn formula and burn protein range instead of a stress factor.");
    else {
      const B = burnRequirements(age, wt, p.heightCm, p.tbsaPct), refs = B.refs.map((text) => ({ text }));
      if (!B.ok) out.flags.push(B.error as string);
      else {
        const [pL, pH] = B.proteinG!, mid = Math.round(((pL + pH) / 2) * 10) / 10;
        out.energy = { ok: true, kcal: B.kcal, low: B.kcal, high: B.kcal, perKg: (B.kcal as number) / wt, method: "Galveston (burns)", steps: [...B.steps, ...B.notes], refs, formula: "Energy = base x body surface area + burn factor x burned body surface area (Galveston, by age)" };
        out.protein = { ok: true, g: mid, low: pL, high: pH, perKg: mid / wt, method: "Burns (2.5-4.0 g/kg/day)", steps: [`Children with burns: 2.5-4.0 g/kg/day x ${wt} kg = ${pL}-${pH} g/day (Clark 2017, citing ISBI 2016)`, `Working value ${mid} g/day: OfficialCare default, the midpoint of the source range. Review and change it if needed.`], notes: [], refs };
      }
    }
  }
  return out;
}
