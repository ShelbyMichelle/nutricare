/**
 * Adult nutrition assessment engine: a faithful port of the original OfficialCare
 * engine, including the clinical content review references and the ESPEN
 * energy and protein options. Values are never invented: anything the source
 * does not give is asked for, flagged, or marked as an OfficialCare default.
 */
import { FAO_PREG_REF, IOM_GWG_REF, gestationalWeightGain, pregnancyEnergyAddition } from "@/oc/lib/clinical/adult/pregnancy";
import {
  ASCITES_KG, ATTR, CONTEXTS, CTX_PROTEIN, DRI, DRI_WITHHELD, ENERGY_ROWS, ENGINE_VERSION, ESPEN_PROTEIN,
  ESPEN_PROTEIN_CONTEXTS, FLUID_RESTRICTION_NOTE, KH_MAC_WEIGHT, KH_STATURE, MANUAL, OEDEMA_KG, PROTEIN_CATEGORIES,
  REFERENCE_MAP, SOURCE_ISSUES, STRESS_ROWS, ULNA_ROWS, WEIGHT_CHANGE,
  type Ascites, type ClinicalContext, type Oedema, type RefText, type Sex, type SourceIssue, type StressRow,
} from "@/oc/lib/clinical/adult/tables";

export type WeightBasis = "actual" | "dry" | "ibw" | "adjusted25" | "adjusted50";
export type MacroContext = "normal" | "glucose_intolerance" | "respiratory";
export type CardStatus = "info" | "ok" | "attention" | "risk" | "needs_input" | "blocked";

export interface AdultInput {
  sex?: Sex | null;
  ageYears?: number | null;
  weightKg?: number | null;
  heightCm?: number | null;
  usualWeightKg?: number | null;
  usualTimeframe?: "1w" | "1m" | "3m" | "6m" | null;
  ibwKg?: number | null;
  weightBasis?: WeightBasis | null;
  basisReason?: string | null;
  oedema?: Oedema | null;
  ascites?: Ascites | null;
  muacCm?: number | null;
  waistCm?: number | null;
  kneeHeightCm?: number | null;
  demiSpanCm?: number | null;
  ulnaCm?: number | null;
  calfCm?: number | null;
  subscapularMm?: number | null;
  equationGroup?: "black" | "white" | null;
  context?: string | null;
  energyMethod?: "weight_based" | "harris_stress" | null;
  energyRowKey?: string | null;
  stressKey?: string | null;
  stressFactor?: number | null;
  stressReason?: string | null;
  extras?: { ventilated?: boolean; tempC?: number | null; sedation?: number | null; activity?: "bedridden" | "restless" | null; activityFactor?: number | null } | null;
  proteinCategory?: 0 | 1 | 2 | 3 | null;
  espenProteinKey?: string | null;
  urineVolumeL?: number | null;
  urineUreaMmolL?: number | null;
  proteinIntakeG?: number | null;
  approvedEnergyKcal?: number | null;
  approvedProteinG?: number | null;
  glucoseMmol?: number | null;
  macroContext?: MacroContext | null;
  propofolMlPerDay?: number | null;
  fluidIntakeMl?: number | null;
  fluidOutputMl?: number | null;
  serumKmmol?: number | null;
  lifeStage?: "pregnant" | "lactating" | null;
  /** Pregnancy only: weight before pregnancy (kg) and completed weeks of pregnancy. */
  prePregnancyWeightKg?: number | null;
  pregnancyWeeks?: number | null;
  /** Care setting: an outpatient gets no default hospital activity factor. */
  setting?: "hospital" | "outpatient" | null;
}

export interface AdultCard {
  id: string;
  title: string;
  status: CardStatus;
  missing: string[];
  flags: string[];
  steps: string[];
  inputs: Record<string, unknown>;
  reference: string;
  notes: string[];
  value?: string;
  unit?: string;
  formula?: string;
  range?: [number, number];
  num?: Record<string, number | boolean | null | undefined>;
  override?: { factor: number; reason: string; sourceRange: [number, number] | null };
  defaultCategory?: { cat: number; rule: string; sourced: boolean };
  origRefs?: (string | null)[];
  trace?: string;
  refs?: RefText[];
  refVerify?: boolean;
}

export interface Target { value: number; src: string; calculated: number | null; range?: [number, number] }
export interface Diagnosis { problem: string; evidence: string[]; etiology: string; pes: string; note: string }
export interface AdultAssessment {
  cards: AdultCard[];
  targets: { energy: Target | null; protein: Target | null };
  errors: string[];
  warnings: string[];
  diagnoses: Diagnosis[];
  needs: string[];
  suggestions: { energyMethod: "weight_based" | "harris_stress"; macroContext: MacroContext; driStage: string | null };
  issues: SourceIssue[];
  engineVersion: string;
}

// ---------- helpers ----------
const n = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const r0 = (x: number) => Math.round(x);
const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;
const fmt = (x: number) => x.toLocaleString("en-US", { maximumFractionDigits: 0 });
const fmtRound = (x: number) => Math.round(x).toLocaleString("en-US");
const card = (id: string, title: string, reference: string, o: Partial<AdultCard> = {}): AdultCard =>
  ({ id, title, status: "info", missing: [], flags: [], steps: [], inputs: {}, reference, notes: [], ...o });
const need = (c: AdultCard, ...m: string[]) => { c.status = "needs_input"; c.missing.push(...m); return c; };
const present = (...pairs: [boolean, string][]) => pairs.filter(([missing]) => missing).map(([, label]) => label);

function refInfo(r: string | null | undefined): RefText | null {
  if (!r) return null;
  const mapped = REFERENCE_MAP[r];
  if (mapped) return mapped;
  if (/^Manual/.test(r)) {
    const t = r.replace(/^Manual [\d.\-]+ ?/, "").replace(/[()]/g, "").trim();
    return { text: (t ? t.charAt(0).toUpperCase() + t.slice(1) + ": " : "") + "original source not listed; confirm against your local protocol", verify: true };
  }
  if (r === "Harris & Benedict") return { text: "Harris-Benedict equation (confirm the version used in your facility)", verify: true };
  return { text: r, verify: false };
}

function attribute(c: AdultCard) {
  c.trace = String(c.reference || "").replace(MANUAL, "Calculation manual");
  const seen = new Set<string>();
  c.refs = (c.origRefs ?? ATTR[c.id] ?? [])
    .map(refInfo)
    .filter((x): x is RefText => !!x && !seen.has(x.text) && !!seen.add(x.text));
  c.refVerify = c.refs.some((x) => x.verify);
  c.reference = c.refs.length ? c.refs.map((x) => x.text).join(" | ") : "Standard arithmetic (no external reference needed)";
  delete c.origRefs;
}

// ---------- validation ----------
type NumericKey = { [K in keyof AdultInput]-?: AdultInput[K] extends number | null | undefined ? K : never }[keyof AdultInput];

export function validateAdult(i: AdultInput) {
  const errors: string[] = [], warnings: string[] = [], invalid: string[] = [];
  const rng = (v: unknown, lo: number, hi: number, msg: string, key = "") => {
    if (n(v) && (v < lo || v > hi)) { errors.push(msg); if (key) invalid.push(key); }
  };
  rng(i.ageYears, 0, 120, "Age must be 0-120 years.", "ageYears");
  if (n(i.ageYears) && i.ageYears >= 0 && i.ageYears < 18) { errors.push("This engine is for adults (18+). Use the child growth tools for younger patients."); invalid.push("ageYears"); }
  if (n(i.heightCm)) {
    if (i.heightCm < 3) { errors.push("Height looks like metres. Enter height in centimetres."); invalid.push("heightCm"); }
    else rng(i.heightCm, 100, 230, "Height must be 100-230 cm.", "heightCm");
  }
  if (n(i.weightKg)) {
    rng(i.weightKg, 20, 400, "Weight must be 20-400 kg (check pounds vs kilograms).", "weightKg");
    if (i.weightKg > 250 && i.weightKg <= 400) warnings.push("Weight above 250 kg: check the unit.");
  }
  rng(i.usualWeightKg, 20, 400, "Usual weight must be 20-400 kg.", "usualWeightKg");
  rng(i.ibwKg, 25, 200, "Ideal body weight must be 25-200 kg.", "ibwKg");
  rng(i.muacCm, 10, 60, "MUAC must be 10-60 cm.", "muacCm");
  rng(i.waistCm, 40, 250, "Waist must be 40-250 cm.", "waistCm");
  rng(i.kneeHeightCm, 30, 70, "Knee height must be 30-70 cm.", "kneeHeightCm");
  rng(i.demiSpanCm, 40, 120, "Demi-span must be 40-120 cm.", "demiSpanCm");
  rng(i.ulnaCm, 15, 40, "Ulna length must be 15-40 cm.", "ulnaCm");
  rng(i.calfCm, 15, 70, "Calf circumference must be 15-70 cm.", "calfCm");
  rng(i.subscapularMm, 1, 60, "Subscapular skinfold must be 1-60 mm.", "subscapularMm");
  rng(i.extras?.tempC, 30, 43, "Body temperature must be 30-43 C.", "tempC");
  rng(i.urineVolumeL, 0, 10, "Urine volume is in litres (0-10).", "urineVolumeL");
  rng(i.urineUreaMmolL, 0, 1000, "Urinary urea is in mmol/L (0-1000).", "urineUreaMmolL");
  rng(i.glucoseMmol, 1, 60, "Glucose is in mmol/L (1-60).", "glucoseMmol");
  rng(i.proteinIntakeG, 0, 400, "Protein intake must be 0-400 g/day.", "proteinIntakeG");
  if (i.weightBasis && i.weightBasis !== "actual" && !i.basisReason?.trim()) warnings.push("Record the clinical reason for using a weight other than actual weight.");
  return { errors, warnings, invalid };
}

// ---------- weight ----------
export function bmiClass(b: number): { label: string; risk: string; status: CardStatus } {
  if (b < 16) return { label: "Severe thinness", risk: "Low (other risks increased)", status: "risk" };
  if (b < 17) return { label: "Moderate thinness", risk: "Low (other risks increased)", status: "risk" };
  if (b < 18.5) return { label: "Mild thinness", risk: "Low (other risks increased)", status: "attention" };
  if (b < 25) return { label: "Normal", risk: "Average", status: "ok" };
  if (b < 30) return { label: "Pre-obese", risk: "Increased", status: "attention" };
  if (b < 35) return { label: "Obese class I", risk: "Moderate", status: "attention" };
  if (b < 40) return { label: "Obese class II", risk: "Severe", status: "risk" };
  return { label: "Obese class III", risk: "Very severe", status: "risk" };
}
const isSurgical = (i: AdultInput) => i.context === "surgery";
const fluidWeightKg = (i: AdultInput) => OEDEMA_KG[i.oedema ?? "none"] + ASCITES_KG[i.ascites ?? "none"];

function weightCard(i: AdultInput): { card: AdultCard; w: number | null } {
  const c = card("weight", "Weight for calculations", `${MANUAL}, section 1 and 6.7`);
  const W = i.weightKg, fl = fluidWeightKg(i);
  if (!n(W)) return { card: need(c, "Actual body weight (kg)"), w: null };
  const bmi = n(i.heightCm) ? W / (i.heightCm / 100) ** 2 : null;
  const dry = r1(W - fl);
  const mustChoose = fl > 0 || (isSurgical(i) && bmi !== null && bmi >= 30);
  let basis = i.weightBasis ?? null;
  if (!basis && !mustChoose) basis = "actual";
  if (!basis) {
    c.flags.push(fl > 0 ? "Oedema or ascites recorded: choose the weight basis (dry weight is usually intended)." : "Surgical patient with obesity: choose actual, ideal or adjusted weight.");
    return { card: need(c, "Weight basis"), w: null };
  }
  let w = W, label = "Actual body weight";
  if (basis === "dry") {
    c.origRefs = ["Manual 6.7 (oedema and ascites weights)"]; w = dry; label = `Dry weight (actual - ${fl} kg fluid)`;
    if (fl === 0) c.flags.push("No oedema or ascites recorded, so dry weight equals actual weight.");
  } else if (basis === "ibw") {
    if (!n(i.ibwKg)) return { card: need(c, "Ideal body weight (the manual has no IBW equation: enter it)"), w: null };
    w = i.ibwKg; label = "Ideal body weight (clinician entered)";
  } else if (basis === "adjusted25" || basis === "adjusted50") {
    if (!n(i.ibwKg)) return { card: need(c, "Ideal body weight (needed for adjusted weight)"), w: null };
    const f = basis === "adjusted25" ? 0.25 : 0.5;
    w = r1((W - i.ibwKg) * f + i.ibwKg); label = `Adjusted body weight (${f * 100}% correction)`;
    c.formula = `Adjusted weight = (actual - IBW) x ${f} + IBW`;
    c.steps.push(`(${W} - ${i.ibwKg}) x ${f} + ${i.ibwKg} = ${w} kg`);
    c.reference = `${MANUAL}, 1`;
    c.origRefs = [basis === "adjusted25" ? "Glynn et al. 1999" : "Barak et al. 2002"];
    if (!isSurgical(i)) c.flags.push("The manual introduces adjusted weight for surgical patients by BMI; check it applies to this diagnosis.");
  }
  if (basis === "actual" && fl > 0) c.flags.push("Oedema/ascites recorded but actual weight selected: fluid weight may overestimate requirements.");
  if (bmi !== null && bmi < 15) c.flags.push("BMI below 15: the manual advises starting from actual weight and reassessing as weight increases. Ideal weight can cause overfeeding.");
  if (i.weightBasis && i.weightBasis !== "actual" && !i.basisReason?.trim()) c.flags.push("Reason for adjusting weight not recorded.");
  c.value = `${r1(w)} kg`; c.unit = "kg"; c.num = { weight: w, actual: W, fluid: fl };
  c.inputs = { actualKg: W, basis, fluidKg: fl, ibwKg: i.ibwKg ?? null, reason: i.basisReason ?? null };
  c.steps.unshift(`Basis: ${label}`); c.status = c.flags.length ? "attention" : "ok";
  if (fl > 0) c.steps.push(`Fluid adjustment: oedema ${i.oedema ?? "none"} (${OEDEMA_KG[i.oedema ?? "none"]} kg) + ascites ${i.ascites ?? "none"} (${ASCITES_KG[i.ascites ?? "none"]} kg) = ${fl} kg`);
  return { card: c, w };
}

// ---------- anthropometry ----------
function bmiCard(i: AdultInput) {
  const c = card("bmi", "BMI", `${MANUAL}, 7.4 (WHO 2000)`);
  if (!n(i.weightKg) || !n(i.heightCm)) return need(c, ...present([!n(i.weightKg), "Weight"], [!n(i.heightCm), "Height"]));
  const b = i.weightKg / (i.heightCm / 100) ** 2, k = bmiClass(b);
  c.value = `${r1(b).toFixed(1)} kg/m2 - ${k.label}`; c.status = k.status; c.num = { bmi: b }; c.formula = "BMI = weight (kg) / height (m)^2";
  c.steps = [`${i.weightKg} / (${i.heightCm / 100})^2 = ${b.toFixed(2)}`, `Comorbidity risk: ${k.risk}`];
  c.inputs = { weightKg: i.weightKg, heightCm: i.heightCm };
  c.notes.push("Ranges used: <16, 16-<17, 17-<18.5, 18.5-<25, 25-<30, 30-<35, 35-<40, 40 and above (source prints overlapping boundaries).");
  if (i.lifeStage === "pregnant") {
    if (n(i.prePregnancyWeightKg)) {
      const pre = i.prePregnancyWeightKg / (i.heightCm / 100) ** 2, pk = bmiClass(pre);
      c.num.preBmi = pre;
      c.value = `${r1(pre).toFixed(1)} kg/m2 before pregnancy - ${pk.label}`; c.status = pk.status;
      c.steps.unshift(`Before pregnancy: ${i.prePregnancyWeightKg} / (${i.heightCm / 100})^2 = ${pre.toFixed(2)}`);
      c.notes.unshift(`Pregnant: BMI is classified on the weight before pregnancy (IOM 2009). BMI on today’s weight (${r1(b).toFixed(1)}) includes pregnancy gain and is not classified.`);
    } else c.flags.push("Pregnant: BMI on today’s weight includes pregnancy gain. Enter the weight before pregnancy to classify BMI and check weight gain.");
  }
  if (fluidWeightKg(i) > 0) {
    c.flags.push("Oedema/ascites present: BMI from actual weight overestimates body mass.");
    const dry = (i.weightKg - fluidWeightKg(i)) / (i.heightCm / 100) ** 2;
    c.notes.push(`BMI using dry weight: ${r1(dry).toFixed(1)} kg/m2 (${bmiClass(dry).label}).`);
  }
  return c;
}

function gwgCards(i: AdultInput): AdultCard[] {
  if (i.lifeStage !== "pregnant") return [];
  const c = card("gwg", "Weight gain in pregnancy", IOM_GWG_REF);
  if (!n(i.prePregnancyWeightKg) || !n(i.weightKg) || !n(i.heightCm) || !n(i.pregnancyWeeks)) return [need(c, ...present([!n(i.prePregnancyWeightKg), "Weight before pregnancy"], [!n(i.pregnancyWeeks), "Weeks of pregnancy"], [!n(i.weightKg), "Weight"], [!n(i.heightCm), "Height"]))];
  const G = gestationalWeightGain(i.prePregnancyWeightKg, i.heightCm, i.weightKg, i.pregnancyWeeks);
  c.value = `${G.gained} kg gained; expected ${G.expected[0]}-${G.expected[1]} kg by week ${i.pregnancyWeeks}`;
  c.status = G.status === "within" ? "ok" : "attention"; c.num = { gained: G.gained, expLow: G.expected[0], expHigh: G.expected[1] };
  c.formula = "Expected gain = first trimester 0.5-2 kg + (weeks - 13) x weekly rate for the BMI group before pregnancy";
  c.steps = G.steps; c.inputs = { prePregnancyWeightKg: i.prePregnancyWeightKg, weightKg: i.weightKg, heightCm: i.heightCm, weeks: i.pregnancyWeeks };
  c.notes.push("Ranges are for a singleton pregnancy. Oedema adds weight that is not tissue gain.");
  return [c];
}

function percentIbwCard(i: AdultInput) {
  const c = card("ibw", "% ideal body weight", `${MANUAL}, 7.1-7.2`);
  if (!n(i.weightKg) || !n(i.ibwKg)) return need(c, ...present([!n(i.weightKg), "Weight"], [!n(i.ibwKg), "Ideal body weight (clinician entered)"]));
  const p = (i.weightKg / i.ibwKg) * 100;
  c.num = { percentIbw: p }; c.formula = "%IBW = current weight / ideal weight x 100"; c.steps = [`${i.weightKg} / ${i.ibwKg} x 100 = ${p.toFixed(1)}%`];
  const lab: [string, CardStatus] = p > 120 ? ["Obese", "attention"] : p >= 110 ? ["Overweight", "attention"] : p >= 90 ? ["Not at risk", "ok"]
    : p >= 80 ? ["Mild risk", "attention"] : p >= 70 ? ["Moderate risk", "risk"] : ["Severe risk", "risk"];
  c.value = `${r1(p)}% - ${lab[0]}`; c.status = lab[1]; c.inputs = { weightKg: i.weightKg, ibwKg: i.ibwKg };
  c.notes.push("Bands used: >120, 110-<120, 90-<110, 80-<90, 70-<80, <70. The >200 \"morbid obesity\" row is not applied (layout unclear).",
    "Spinal cord injury: the manual says to reduce standard IBW by 5-10% (paraplegia) or 10-15% (quadriplegia) before entering it.");
  return c;
}

function percentUbwCard(i: AdultInput) {
  const c = card("ubw", "% usual body weight", `${MANUAL}, 7.2`);
  if (!n(i.weightKg) || !n(i.usualWeightKg)) return need(c, ...present([!n(i.weightKg), "Weight"], [!n(i.usualWeightKg), "Usual weight"]));
  const p = (i.weightKg / i.usualWeightKg) * 100;
  c.num = { percentUbw: p }; c.formula = "%UBW = current weight / usual weight x 100"; c.steps = [`${i.weightKg} / ${i.usualWeightKg} x 100 = ${p.toFixed(1)}%`];
  const lab: [string, CardStatus] = p < 75 ? ["Severe risk", "risk"] : p < 85 ? ["Moderate risk", "risk"] : p <= 95 ? ["Mild risk", "attention"] : ["Above the listed risk bands (no category printed)", "ok"];
  c.value = `${r1(p)}% - ${lab[0]}`; c.status = lab[1]; c.inputs = { weightKg: i.weightKg, usualWeightKg: i.usualWeightKg };
  c.notes.push("Bands used: <75 severe, 75-<85 moderate, 85-95 mild.");
  return c;
}

function weightChangeCard(i: AdultInput) {
  const c = card("wtchange", "Weight change", `${MANUAL}, 7.3`);
  if (!n(i.weightKg) || !n(i.usualWeightKg)) return need(c, ...present([!n(i.weightKg), "Weight"], [!n(i.usualWeightKg), "Usual weight"]));
  const p = ((i.usualWeightKg - i.weightKg) / i.usualWeightKg) * 100; c.num = { lossPct: p };
  c.formula = "% change = (usual - current) / usual x 100 (positive = loss)";
  c.steps = [`(${i.usualWeightKg} - ${i.weightKg}) / ${i.usualWeightKg} x 100 = ${p.toFixed(1)}%`];
  c.inputs = { weightKg: i.weightKg, usualWeightKg: i.usualWeightKg, timeframe: i.usualTimeframe ?? null };
  if (p <= 0) { c.value = `${r1(-p)}% gain`; c.status = "info"; return c; }
  if (!i.usualTimeframe) { c.value = `${r1(p)}% loss`; c.status = "needs_input"; c.missing.push("Time frame of the loss (1 week, 1 month, 3 months, 6 months)"); return c; }
  const [sig, sev] = WEIGHT_CHANGE[i.usualTimeframe];
  const lab: [string, CardStatus] = p > sev ? ["Severe weight loss", "risk"] : p >= sig ? ["Significant weight loss", "attention"] : ["Below the significant threshold", "ok"];
  c.value = `${r1(p)}% loss - ${lab[0]}`; c.status = lab[1];
  c.notes.push(`Thresholds for this period: significant from ${sig}%${sig !== sev ? ` (up to ${sev}%)` : ""}, severe above ${sev}%.`);
  if (fluidWeightKg(i) > 0) c.flags.push("Oedema/ascites can mask weight loss.");
  return c;
}

const CACHEXIA_REF = "Cederholm T et al. ESPEN guidelines on definitions and terminology of clinical nutrition. Clin Nutr 2017;36:49-64, section on cachexia, p. 53, citing Fearon K et al. Definition and classification of cancer cachexia: an international consensus. Lancet Oncol 2011;12:489-495.";
/** Cancer cachexia check (ESPEN 2017 definitions, after Fearon 2011). Shown for the cancer category. */
function cachexiaCards(i: AdultInput): AdultCard[] {
  const cancer = i.context === "cancer";
  if (!cancer) return [];
  const c = card("cachexia", "Cancer cachexia criteria", CACHEXIA_REF);
  if (!n(i.weightKg) || !n(i.usualWeightKg)) return [need(c, ...present([!n(i.weightKg), "Weight"], [!n(i.usualWeightKg), "Usual weight"]))];
  const loss = ((i.usualWeightKg - i.weightKg) / i.usualWeightKg) * 100;
  const bmi = n(i.heightCm) ? i.weightKg / (i.heightCm / 100) ** 2 : null;
  const met = loss > 5 ? "weight loss over 5%" : loss > 2 && bmi !== null && bmi < 20 ? "weight loss over 2% with BMI under 20" : null;
  c.formula = "Cachexia: weight loss over 5%, or over 2% when BMI is under 20 kg/m2 or muscle mass is low";
  c.steps = [`Weight loss ${r1(loss)}%${i.usualTimeframe ? ` (${i.usualTimeframe})` : ""}`, bmi !== null ? `BMI ${r1(bmi).toFixed(1)} kg/m2` : "BMI not available (height missing)"];
  c.inputs = { weightKg: i.weightKg, usualWeightKg: i.usualWeightKg, heightCm: i.heightCm ?? null };
  if (met) { c.value = `Criteria met: ${met}`; c.status = "risk"; }
  else { c.value = loss > 2 ? "Not met on weight and BMI: check muscle mass" : "Not met"; c.status = loss > 2 ? "attention" : "ok"; }
  c.notes.push("Low muscle mass (appendicular skeletal muscle index under 7.2 kg/m2 in men or 5.5 kg/m2 in women) with weight loss over 2% also meets the criteria; OfficialCare does not measure muscle.",
    "Weight loss must be unintentional, and oedema or ascites can hide it. Cachexia is a clinical diagnosis: confirm with the team.");
  return [c];
}

function waistCard(i: AdultInput) {
  const c = card("waist", "Waist circumference", `${MANUAL}, 7.5`);
  if (!n(i.waistCm) || !i.sex) return need(c, ...present([!n(i.waistCm), "Waist circumference (cm)"], [!i.sex, "Sex"]));
  const [a, b] = i.sex === "M" ? [94, 102] : [80, 88]; const w = i.waistCm;
  const lab: [string, CardStatus] = w < a ? ["Level 1: no action", "ok"] : w < b ? ["Level 2: be aware of risk, avoid weight gain", "attention"] : ["Level 3: seek advice, lose or maintain weight", "risk"];
  c.value = `${w} cm - ${lab[0]}`; c.status = lab[1]; c.inputs = { waistCm: w, sex: i.sex };
  c.steps = [`${i.sex === "M" ? "Men" : "Women"}: level 2 from ${a} cm, level 3 from ${b} cm`];
  return c;
}

function muacCard(i: AdultInput) {
  const c = card("muac", "Mid-upper arm circumference", `${MANUAL}, 7.6`);
  if (!n(i.muacCm)) return need(c, "MUAC (cm)");
  const m = i.muacCm;
  const lab: [string, CardStatus] = m < 19 ? ["Severe wasting", "risk"] : m < 22 ? ["Moderate wasting", "attention"] : ["No wasting", "ok"];
  c.value = `${m} cm - ${lab[0]}`; c.status = lab[1]; c.inputs = { muacCm: m }; c.steps = ["<19 severe, 19-<22 moderate, 22 and above none"];
  c.notes.push("Source prints \">22\" for no wasting; exactly 22.0 is treated as no wasting.");
  return c;
}

function estHeightCard(i: AdultInput) {
  const c = card("estheight", "Estimated height", `${MANUAL}, 6.1-6.3`);
  if (!n(i.ageYears) || !i.sex) return need(c, ...present([!n(i.ageYears), "Age"], [!i.sex, "Sex"]));
  const out: { m: string; h: number; see?: number; step: string }[] = [];
  const a = i.ageYears;
  if (n(i.kneeHeightCm)) {
    if (!i.equationGroup) need(c, "Equation group (Black or White) as printed in the source");
    else {
      const band = a > 60 ? ">60" : a >= 19 ? "19-60" : "6-18";
      const [b0, b1, b2, see] = KH_STATURE[`${i.sex}-${i.equationGroup}-${band}`]!;
      const h = b0 + b1 * i.kneeHeightCm + b2 * a;
      out.push({ m: "Knee height (Lee & Nieman)", h, see, step: `${b0} + ${b1} x ${i.kneeHeightCm}${b2 ? ` ${b2 < 0 ? "-" : "+"} ${Math.abs(b2)} x ${a}` : ""} = ${h.toFixed(1)} cm (SEE +/-${see} cm)` });
    }
  }
  if (n(i.demiSpanCm)) {
    if (a < 16) c.flags.push("Demi-span equations cover 16 years and over.");
    else {
      const old = a >= 55;
      const [m, k] = i.sex === "M" ? (old ? [1.2, 71] : [1.3, 68]) : (old ? [1.2, 67] : [1.3, 62]);
      const h = i.demiSpanCm * m + k;
      out.push({ m: "Demi-span (Gibson)", h, step: `${i.demiSpanCm} x ${m} + ${k} = ${h.toFixed(1)} cm` });
      c.notes.push("Demi-span bands: 16-<55 and 55 and over (source prints 16-54 and >55).");
    }
  }
  if (n(i.ulnaCm)) {
    const row = ULNA_ROWS[String(i.ulnaCm)];
    if (!row) c.flags.push("Ulna length: only the 8 values printed in the manual (18.5, 20, 22, 24, 26, 28, 30, 32 cm) can be looked up. The full table is needed for other values; no interpolation is done.");
    else {
      const key = ((i.sex === "M" ? "M" : "W") + (a < 65 ? "u65" : "o65")) as keyof typeof row;
      const h = row[key] * 100;
      out.push({ m: "Ulna length (lookup)", h, step: `Table row ${i.ulnaCm} cm: ${row[key]} m` });
    }
  }
  if (!out.length) { if (!c.missing.length) need(c, "Knee height, demi-span or ulna length"); return c; }
  c.origRefs = out.map((o) => o.m.startsWith("Knee") ? "Lee & Nieman" : o.m.startsWith("Demi") ? "Gibson" : "Manual 6.3 (ulna-length table)");
  c.status = "info"; c.value = out.map((o) => `${r1(o.h)} cm (${o.m})`).join("; "); c.steps = out.map((o) => o.step); c.num = { height: out[0]!.h };
  c.flags.push("Estimated height: measure standing height when possible. Estimates carry large errors.");
  c.inputs = { ageYears: a, sex: i.sex, group: i.equationGroup ?? null };
  return c;
}

function estWeightCard(i: AdultInput) {
  const c = card("estweight", "Estimated weight", `${MANUAL}, 6.4-6.5 (Lee & Nieman)`);
  if (!n(i.ageYears) || !i.sex) return need(c, ...present([!n(i.ageYears), "Age"], [!i.sex, "Sex"]));
  const s = i.sex, a = i.ageYears, res: string[] = [], steps: string[] = [];
  let best: { v: number; see: number } | null = null;
  const keep = (name: string, v: number, see: number) => {
    res.push(`${r1(v)} kg (${name}, SEE +/-${see} kg)`); steps.push(`${name}: ${v.toFixed(1)} kg`);
    if (!best || see < best.see) best = { v, see };
  };
  if (a >= 65 && n(i.muacCm) && n(i.calfCm)) {
    const M = i.muacCm, CC = i.calfCm, SS = i.subscapularMm, KH = i.kneeHeightCm;
    if (s === "F") {
      keep("MUAC + calf", M * 1.63 + CC * 1.43 - 37.46, 4.96);
      if (n(SS)) keep("MUAC + calf + subscapular", M * 0.92 + CC * 1.50 + SS * 0.42 - 26.19, 4.21);
      if (n(SS) && n(KH)) keep("MUAC + calf + subscapular + knee height", M * 0.98 + CC * 1.27 + SS * 0.40 + KH * 0.87 - 62.35, 3.80);
    } else {
      keep("MAC + calf", M * 2.31 + CC * 1.50 - 50.10, 5.37);
      if (n(SS)) keep("MAC + calf + subscapular", M * 1.92 + CC * 1.44 + SS * 0.26 - 39.97, 5.34);
      if (n(SS) && n(KH)) keep("MAC + calf + subscapular + knee height", M * 1.73 + CC * 0.98 + SS * 0.37 + KH * 1.16 - 81.69, 4.48);
    }
  }
  if (n(i.kneeHeightCm) && n(i.muacCm) && a >= 19 && a <= 80) {
    if (!i.equationGroup) {
      if (!res.length) return need(c, "Equation group (Black or White) as printed in the source");
      c.notes.push("Knee height + MAC equation also available once an equation group is chosen.");
    } else {
      const band = a <= 59 ? "19-59" : "60-80";
      const [kh, mac, ic, see] = KH_MAC_WEIGHT[`${s}-${i.equationGroup}-${band}`]!;
      const w = i.kneeHeightCm * kh + i.muacCm * mac + ic;
      keep("knee height + MAC", w, see);
      steps[steps.length - 1] = `${i.kneeHeightCm} x ${kh} + ${i.muacCm} x ${mac} ${ic < 0 ? "-" : "+"} ${Math.abs(ic)} = ${w.toFixed(1)} kg`;
    }
  } else if (n(i.kneeHeightCm) && n(i.muacCm) && a > 80) c.flags.push("Knee height + MAC equations are validated for 60-80 years only; not used above 80.");
  if (!res.length) { need(c, "Knee height + MUAC, or (65+) MUAC + calf circumference"); return c; }
  c.status = "info"; c.value = res.join("; "); c.steps = steps; c.num = { weight: (best as unknown as { v: number }).v };
  c.flags.push("Estimated weight (large error). Do not use in place of a measured weight unless it cannot be obtained.");
  return c;
}

// ---------- energy ----------
function bee(sex: Sex, w: number, h: number, a: number) {
  return sex === "M" ? 66.5 + 13.8 * w + 5.0 * h - 6.8 * a : 655.1 + 9.6 * w + 1.9 * h - 4.7 * a;
}
function beeCard(i: AdultInput, w: number | null) {
  const c = card("bee", "Basal energy (Harris-Benedict)", `${MANUAL}, 2.2`);
  const miss = present([!i.sex, "Sex"], [!n(i.ageYears), "Age"], [!n(i.heightCm), "Height"], [w === null, "Weight basis / weight"]);
  if (miss.length) return need(c, ...miss);
  const sex = i.sex as Sex, h = i.heightCm as number, a = i.ageYears as number, wk = w as number;
  const b = bee(sex, wk, h, a); c.num = { bee: b }; c.value = `${fmt(b)} kcal/day`; c.status = "info"; c.unit = "kcal/day";
  c.formula = sex === "M" ? "BEE = 66.5 + 13.8 x kg + 5.0 x cm - 6.8 x age" : "BEE = 655.1 + 9.6 x kg + 1.9 x cm - 4.7 x age";
  c.steps = [sex === "M" ? `66.5 + 13.8 x ${wk} + 5.0 x ${h} - 6.8 x ${a} = ${b.toFixed(1)}` : `655.1 + 9.6 x ${wk} + 1.9 x ${h} - 4.7 x ${a} = ${b.toFixed(1)}`];
  c.inputs = { sex, weightKg: wk, heightCm: h, ageYears: a };
  c.flags.push("The source prints rounded Harris-Benedict constants; confirm the version your institution uses.");
  return c;
}
const contextOf = (i: AdultInput): ClinicalContext | null => CONTEXTS.find((c) => c.key === i.context) ?? null;
export function suggestedEnergyMethod(i: AdultInput): "weight_based" | "harris_stress" {
  const c = contextOf(i);
  return c && c.energy.some((k) => !/^es_/.test(k)) ? "weight_based" : "harris_stress";
}

const AUTO_STRESS: Record<string, string> = { tb: "tb", liver: "liver" };
const ASK_STRESS = ["cancer"];

function energyCard(i: AdultInput, w: number | null): AdultCard {
  const c = card("energy", "Energy", `${MANUAL}, 2.1-2.4`);
  const method = i.energyMethod ?? suggestedEnergyMethod(i);
  c.inputs = { method, context: i.context ?? null }; c.unit = "kcal/day";
  if (method === "weight_based") {
    let rk = i.energyRowKey;
    const cx0 = contextOf(i), autoRow = !rk && !!cx0 && cx0.energy.length === 1;
    if (autoRow) rk = cx0!.energy[0];
    const row = ENERGY_ROWS.find((r) => r.key === rk);
    if (!row) return need(c, cx0 && cx0.energy.length > 1 ? "Clinical category for weight-based energy (this diagnosis has several source recommendations: choose the one that fits)" : "Clinical condition for weight-based energy");
    let kg: number | null = w, bl = "selected weight";
    if (row.basis === "ibw") { kg = i.ibwKg ?? null; bl = "ideal body weight"; }
    else if (row.basis === "usual") { kg = i.usualWeightKg ?? null; bl = "usual weight"; }
    else if (row.basis === "actual" && fluidWeightKg(i) > 0 && i.weightBasis && i.weightBasis !== "actual" && n(w)) { kg = w; bl = "weight chosen for calculations, because oedema or ascites is recorded"; }
    else if (row.basis === "actual") { kg = n(i.weightKg) ? i.weightKg : null; bl = "actual weight"; }
    if (!n(kg)) return need(c, row.basis === "ibw" ? "Ideal body weight (clinician entered)" : row.basis === "usual" ? "Usual weight" : "Weight");
    const lo = row.low * kg, hi = row.high * kg;
    c.range = [r0(lo), r0(hi)]; c.num = { low: lo, high: hi, work: row.low > 0 ? (lo + hi) / 2 : null, npe: !!row.npe };
    if (lo !== hi && row.low > 0) c.notes.push(`Working value ${fmt((lo + hi) / 2)} kcal/day: OfficialCare's default, the midpoint of the source range. Review and change it if needed.`);
    if (row.low === 0) c.flags.push("The source gives only an upper limit, so OfficialCare sets no working value: enter your energy target.");
    c.value = lo === hi ? `${fmt(lo)} kcal/day${row.npe ? " (non-protein)" : ""}` : `${fmt(lo)}-${fmt(hi)} kcal/day${row.npe ? " (non-protein)" : ""}`;
    c.status = "info";
    c.formula = "Energy = weight (kg) x energy factor (kcal/kg/day)";
    c.steps = [`${row.label}: ${row.low}${row.high !== row.low ? "-" + row.high : ""} kcal/kg x ${r1(kg)} kg (${bl}) = ${fmt(lo)}${lo !== hi ? "-" + fmt(hi) : ""}`];
    c.reference = row.es ? "ESPEN guideline" : `${MANUAL}, 2.1`; c.origRefs = [row.ref];
    if (autoRow) c.steps.push("Recommendation selected automatically: the only source recommendation for this diagnosis");
    c.inputs = { method, context: i.context ?? null, recommendation: row.label, selection: autoRow ? "automatic (single recommendation)" : "clinician selected" };
    if (row.note) c.notes.push(row.note);
    if (row.npe) c.flags.push("This guideline gives NON-PROTEIN energy per kg. Protein energy is added separately; the manual gives no rule for the total.");
    if (row.key === "icu_obese_actual" || row.key === "icu_obese_ibw") c.notes.push("Two ASPEN options exist for obese ICU patients (actual weight or ideal weight): choose one.");
    return c;
  }
  const b = beeCard(i, w);
  if (b.status === "needs_input") return need(c, ...b.missing);
  const basal = b.num!.bee as number;
  const cx = contextOf(i);
  let sk = i.stressKey, autoK = false;
  if (!sk && cx && AUTO_STRESS[cx.key]) { sk = AUTO_STRESS[cx.key]; autoK = true; }
  if (!sk && cx && ASK_STRESS.includes(cx.key)) {
    c.num = { bee: basal }; c.value = `Basal ${fmt(basal)} kcal/day`;
    return need(c, "Stress category (this diagnosis has several source factors: choose the one that fits)");
  }
  const noStress = !sk, custom = sk === "custom";
  const s: StressRow | undefined = noStress ? { key: "none", label: "No stress condition recorded", low: 1, high: 1, ref: null }
    : custom ? { key: "custom", label: "Clinician-entered factor", low: 0.5, high: 2.5, ref: null }
    : STRESS_ROWS.find((r) => r.key === sk);
  if (!s) return need(c, "Stress factor condition");
  let f = i.stressFactor, fsrc = "clinician";
  if (noStress && !n(f)) { f = 1; fsrc = "none"; }
  if (!n(f) && !custom && s.low === s.high) { f = s.low; fsrc = "auto"; }
  if (!n(f) && !custom) { f = r2((s.low + s.high) / 2); fsrc = "default"; }
  if (!n(f)) { c.num = { bee: basal }; return need(c, "Your stress factor (0.5-2.5) and the reason"); }
  const outside = f < s.low - 1e-9 || f > s.high + 1e-9, why = (i.stressReason || "").trim();
  if (!noStress && (custom || outside)) {
    if (f < 0.5 || f > 2.5) { c.flags.push("A stress factor must be between 0.5 and 2.5."); c.num = { bee: basal }; return need(c, "A stress factor between 0.5 and 2.5"); }
    if (!why) {
      c.flags.push(custom ? "A clinician-entered factor needs a recorded reason." : `Factor ${f} is outside the source range ${s.low}-${s.high}. Record the clinical reason to use it as an override.`);
      c.num = { bee: basal }; return need(c, "Reason for the clinician-entered stress factor");
    }
    fsrc = "override"; c.override = { factor: f, reason: why, sourceRange: custom ? null : [s.low, s.high] };
    c.flags.push(custom ? `Clinician-entered stress factor ${f} (no source value). Reason: ${why}` : `Clinician override: factor ${f} is outside the source range ${s.low}-${s.high}. Reason: ${why}`);
  }
  if (autoK) c.steps.push(`Stress condition selected automatically from the diagnosis: ${s.label}`);
  if (fsrc === "auto") c.steps.push(`Factor ${f} selected automatically (the source gives a single value)`);
  if (fsrc === "default") c.flags.push(`Stress factor ${f} is OfficialCare's default: the midpoint of the source range ${s.low}-${s.high}. Review and change it if the patient's severity differs.`);
  if (noStress) c.flags.push("No stress condition recorded: stress factor 1.0 used. Choose a stress condition if one applies.");
  let e = basal * f;
  c.steps.push(`Basal ${basal.toFixed(0)} x stress ${f} (${s.label}) = ${e.toFixed(0)}`);
  c.inputs = {
    method, context: i.context ?? null, stressCondition: s.label, stressFactor: f,
    factorSource: fsrc === "auto" ? "automatic (single source value)" : fsrc === "default" ? "OfficialCare default (midpoint of source range)"
      : fsrc === "none" ? "no stress condition (1.0)" : fsrc === "override" ? "clinician override" : "clinician selected within source range",
  };
  const x = i.extras ?? {}, ad: string[] = [];
  if (x.ventilated) { e *= 0.95; ad.push("ventilated x 0.95"); }
  if (n(x.tempC) && x.tempC !== 37) { const tf = 1 + 0.13 * (x.tempC - 37); e *= tf; ad.push(`temperature ${x.tempC} C x ${tf.toFixed(2)}`); }
  if (n(x.sedation)) {
    if (x.sedation < 0.75 || x.sedation > 1) c.flags.push("Sedation factor must be 0.75-1.00.");
    else { e *= x.sedation; ad.push(`sedation x ${x.sedation}`); }
  }
  let act = x.activity, af = x.activityFactor;
  const actDefault = !act && noStress && i.setting !== "outpatient";
  if (!act && i.setting === "outpatient") c.flags.push("Outpatient: no hospital activity factor is applied, so this is close to resting energy. Choose a weight-based method or type your own energy target if she or he is up and about.");
  if (actDefault) act = "bedridden";
  if (act) {
    const [lo, hi] = act === "bedridden" ? [1.1, 1.2] : [1.2, 1.45];
    if (!n(af)) { af = r2((lo + hi) / 2); c.flags.push(`Activity factor ${af} is OfficialCare's default (midpoint of ${lo}-${hi})${actDefault ? " for a hospitalised patient who is bedridden and awake" : ""}. Review it.`); }
    if (af < lo || af > hi) c.flags.push(`Activity factor must be within ${lo}-${hi}.`);
    else { e *= af; ad.push(`activity (${act === "bedridden" ? "bedridden and awake" : "very restless"}) x ${af}`); }
  }
  if (ad.length) { c.steps.push("Additional adjustments: " + ad.join(", ") + ` -> ${e.toFixed(0)}`); c.flags.push("The source gives no rule for combining these factors. Review each and confirm."); }
  c.num = { bee: basal, energy: e, factor: f, work: e }; c.range = [r0(e), r0(e)]; c.value = `${fmt(e)} kcal/day`;
  c.status = c.override ? "attention" : "info"; c.formula = "Energy = BEE x stress factor (x any ticked adjustments)";
  c.reference = `${MANUAL}, 2.2-2.4`;
  c.origRefs = custom || noStress ? ["Harris & Benedict"] : ["Harris & Benedict", s.ref];
  if (ad.length) c.origRefs.push("Manual 2.4 (adjustment factors)");
  c.notes.push("If several stress conditions apply, the source says to use the highest factor.");
  if (s.key === "starvation") c.flags.push("Starvation/refeeding factor: follow your refeeding protocol; do not rapidly increase feeding.");
  return c;
}

// ---------- protein, nitrogen ----------
function defaultProteinCategory(i: AdultInput, ec: AdultCard) {
  if (n(i.urineVolumeL) && n(i.urineUreaMmolL)) {
    const u = i.urineVolumeL * i.urineUreaMmolL * 0.028;
    return { cat: u < 5 ? 0 : u < 10 ? 1 : u <= 15 ? 2 : 3, rule: `from urinary nitrogen ${u.toFixed(1)} g/day (source bands)`, sourced: true };
  }
  const factor = ec.num?.factor;
  const f = n(factor) && ec.inputs.factorSource !== "no stress condition (1.0)" ? factor : null;
  if (f !== null) return { cat: f < 1.1 ? 1 : f < 1.3 ? 2 : 3, rule: `from the energy stress factor ${f} (below 1.1 mild, 1.1-1.29 moderate, 1.3 and above severe)`, sourced: false };
  const k = i.context ?? "general";
  return { cat: CTX_PROTEIN[k] ?? 1, rule: `default for the clinical category "${(contextOf(i) || { label: "General" }).label}"`, sourced: false };
}

/** ESPEN protein row chosen by the clinician (adds to, never replaces, the stress categories). */
function espenProteinCard(c: AdultCard, i: AdultInput, w: number, key: string, ctx: ClinicalContext | null): AdultCard | null {
  const R = ESPEN_PROTEIN[key];
  if (!R) return null;
  let kg = w, bl = "weight used for calculations";
  c.steps = [];
  if (R.b === "abw") {
    const wt = i.weightKg, h = i.heightCm;
    if (!(n(wt) && wt > 0 && n(h) && h > 0)) { c.status = "needs_input"; c.missing.push("Actual weight and height (this ESPEN option uses adjusted body weight)"); return c; }
    const ref = 25 * Math.pow(h / 100, 2), abw = wt > ref ? ref + 0.33 * (wt - ref) : wt, bmi = wt / Math.pow(h / 100, 2);
    kg = abw; bl = "ESPEN adjusted body weight";
    c.steps.push(`Weight at BMI 25 = 25 x ${r1(h / 100)}² = ${r1(ref)} kg`,
      wt > ref ? `Adjusted body weight = ${r1(ref)} + 0.33 x (${wt} - ${r1(ref)}) = ${r1(abw)} kg` : `Actual weight is not above the BMI 25 weight, so actual weight is used (${wt} kg)`);
    if (bmi < 30) c.flags.push(`BMI is ${r1(bmi)}: this ESPEN option is written for obesity (BMI 30 or more).`);
  }
  if (!(n(kg) && kg > 0)) { c.status = "needs_input"; c.missing.push("Weight"); return c; }
  const hi = R.hi == null ? R.lo : R.hi, lo = R.lo * kg, up = hi * kg;
  c.range = [Math.round(lo), Math.round(up)];
  c.num = { low: lo, high: up, perKgLow: R.lo, perKgHigh: hi, work: (lo + up) / 2, workPerKg: (R.lo + hi) / 2 };
  c.value = R.hi == null ? `at least ${fmtRound(lo)} g/day` : lo === up ? `${fmtRound(lo)} g/day` : `${fmtRound(lo)}-${fmtRound(up)} g/day`;
  c.formula = "Protein = weight (kg) x ESPEN protein target (g/kg/day)"; c.status = "info";
  c.steps.push(`${R.l}: ${R.hi == null ? "at least " + R.lo : R.lo === hi ? R.lo : R.lo + "-" + hi} g/kg x ${r1(kg)} kg (${bl}) = ${R.hi == null ? "at least " + fmtRound(lo) : lo === up ? fmtRound(lo) : fmtRound(lo) + "-" + fmtRound(up)} g`);
  c.inputs = { source: "ESPEN guideline", recommendation: R.l, selection: "clinician selected", weightKg: r1(kg) };
  if (R.hi == null) c.notes.push(`ESPEN gives a minimum (at least ${R.lo} g/kg). Working value ${r1(lo)} g/day is that minimum; raise it if the patient needs more.`);
  else if (lo !== up) c.notes.push(`Working value ${r1((lo + up) / 2)} g/day: OfficialCare's default, the midpoint of the ESPEN range. Review and change it if needed.`);
  if (up > 100) c.flags.push("Above 100 g/day: check this is intended (uncommon except in catabolic critical illness); check carbohydrate and fat loads.");
  if (ctx && ctx.cautions && ctx.cautions.includes("renal") && !/^kid_|poly_ckd/.test(key)) c.flags.push("Renal patient: ESPEN kidney guidance (Recommendation 18) gives protein by kidney function, illness and dialysis; consider those options.");
  if (/^kid_/.test(key)) c.notes.push("ESPEN kidney Recommendation 16 (GPP): protein may be better guided by protein catabolic rate than by body weight alone.");
  c.notes.push("Compensate for losses from wounds, stoma or fistula (not calculated).");
  c.reference = "ESPEN guideline"; c.origRefs = [R.ref];
  return c;
}

function proteinCard(i: AdultInput, w: number | null, ec: AdultCard): AdultCard {
  const c = card("protein", "Protein", `${MANUAL}, 3.1`); c.unit = "g/day";
  if (w === null) return need(c, "Weight basis / weight");
  if (i.espenProteinKey) { const ep = espenProteinCard(c, i, w, i.espenProteinKey, contextOf(i)); if (ep) return ep; }
  let pcat = i.proteinCategory;
  if (pcat === null || pcat === undefined) {
    const d = defaultProteinCategory(i, ec);
    pcat = d.cat as 0 | 1 | 2 | 3; c.defaultCategory = d;
    c.flags.push(`Stress category ${PROTEIN_CATEGORIES[pcat]!.label} chosen by OfficialCare ${d.rule}${d.sourced ? "" : " (a OfficialCare rule, not stated in the source)"}. Confirm it or choose another.`);
  }
  const p = PROTEIN_CATEGORIES[pcat]!, lo = p.low * w, hi = p.high * w;
  c.range = [r0(lo), r0(hi)]; c.num = { low: lo, high: hi, perKgLow: p.low, perKgHigh: p.high };
  c.value = lo === hi ? `${fmt(lo)} g/day` : `${fmt(lo)}-${fmt(hi)} g/day`; c.formula = "Protein = weight (kg) x protein target (g/kg/day)"; c.status = "info";
  c.steps = [`${p.label}: ${p.low}${p.high !== p.low ? "-" + p.high : ""} g/kg x ${r1(w)} kg = ${fmt(lo)}${lo !== hi ? "-" + fmt(hi) : ""} g`];
  c.inputs = { category: p.label, categorySource: c.defaultCategory ? "OfficialCare default" : "clinician selected", weightKg: w };
  c.num.work = (lo + hi) / 2; c.num.workPerKg = (p.low + p.high) / 2;
  if (lo !== hi) c.notes.push(`Working value ${r1((lo + hi) / 2)} g/day: OfficialCare's default, the midpoint of the category range. Review and change it if needed.`);
  if (hi > 100) c.flags.push("Above 100 g/day: the manual says this is uncommon except in catabolic critical illness; check carbohydrate and fat loads.");
  if (pcat === 3) c.flags.push("Source discrepancy: severe stress is 1.6-2.5 g/kg in the protein table but 1.9-2.5 g/kg in the urinary nitrogen table. 1.6-2.5 used.");
  const ctx = contextOf(i);
  if (ctx?.cautions.includes("renal")) c.flags.push("Renal patient: protein targets depend on kidney function, dialysis status and your renal protocol.");
  if (ctx?.cautions.includes("liver")) c.flags.push("Liver disease: confirm protein with your hepatic protocol.");
  c.notes.push("Compensate for losses from wounds, stoma or fistula (not calculated).");
  return c;
}

function nitrogenCards(i: AdultInput): AdultCard[] {
  const out: AdultCard[] = []; const e = i.approvedEnergyKcal, p = i.approvedProteinG;
  const r = card("npen", "Non-protein energy : nitrogen ratio", `${MANUAL}, 3.2`);
  if (!n(e) || !n(p)) need(r, ...present([!n(e), "Approved energy target"], [!n(p), "Approved protein target"]));
  else {
    const N = p / 6.25, npe = e - 4 * p;
    if (npe <= 0 || N <= 0) { r.status = "attention"; r.flags.push("Protein energy equals or exceeds total energy."); }
    else {
      const q = npe / N; r.num = { ratio: q, npe, nitrogen: N };
      r.formula = "NPE:N = (total kcal - 4 x protein g) / (protein g / 6.25)";
      r.steps = [`Nitrogen = ${p} / 6.25 = ${N.toFixed(1)} g`, `NPE = ${e} - 4 x ${p} = ${npe.toFixed(0)} kcal (protein 4 kcal/g is a standard factor, not printed in the manual)`, `Ratio = ${npe.toFixed(0)} / ${N.toFixed(1)} = ${q.toFixed(0)}:1`];
      const lab = q > 150 ? "Normal / mildly elevated stress" : q >= 100 ? "Moderate stress" : q >= 80 ? "Severe stress" : "Below 80:1 (not defined in the manual)";
      r.value = `${r0(q)}:1 - ${lab}`; r.status = q > 150 ? "ok" : q >= 80 ? "attention" : "risk"; r.inputs = { energy: e, protein: p };
      r.notes.push("Bands used: >150, 100-150, 80-<100.");
    }
  }
  out.push(r);
  const u = card("urinary_n", "Urinary nitrogen and nitrogen balance", `${MANUAL}, 3.3-3.4`);
  if (!n(i.urineVolumeL) || !n(i.urineUreaMmolL)) {
    need(u, ...present([!n(i.urineVolumeL), "24-hour urine volume (L)"], [!n(i.urineUreaMmolL), "Urinary urea (mmol/L)"]));
    out.push(u); return out;
  }
  const uun = i.urineVolumeL * i.urineUreaMmolL * 0.028, tun = uun * 1.2, tno = tun + 4;
  u.num = { uun, tun, totalOutput: tno };
  u.steps = [`Urinary nitrogen = ${i.urineVolumeL} x ${i.urineUreaMmolL} x 0.028 = ${uun.toFixed(1)} g (urea nitrogen only)`, `Total urinary nitrogen = ${uun.toFixed(1)} x 1.2 = ${tun.toFixed(1)} g`, `Total nitrogen output = ${tun.toFixed(1)} + 4 (obligatory losses) = ${tno.toFixed(1)} g/24 h`];
  const cat = uun < 5 ? "0 - Normal (0.8 g/kg)" : uun < 10 ? "1 - Mild (0.8-1.0 g/kg)" : uun <= 15 ? "2 - Moderate (1.2-1.5 g/kg)" : "3 - Severe (1.9-2.5 g/kg as printed)";
  u.status = uun < 5 ? "ok" : uun <= 15 ? "attention" : "risk";
  let v = `Urinary N ${uun.toFixed(1)} g/day: stress ${cat}; total output ${tno.toFixed(1)} g/day`;
  if (n(i.proteinIntakeG)) {
    const inN = i.proteinIntakeG / 6.25, bal = inN - tno; u.num.balance = bal;
    u.steps.push(`Intake = ${i.proteinIntakeG} / 6.25 = ${inN.toFixed(1)} g; balance = ${inN.toFixed(1)} - ${tno.toFixed(1)} = ${bal.toFixed(1)} g/day`);
    v += `; balance ${bal >= 0 ? "+" : ""}${bal.toFixed(1)} g/day`;
    u.flags.push("Nitrogen balance is an added standard calculation (intake minus output), not an equation printed in the manual.");
  } else u.missing.push("Protein intake in the same 24 h (g) for a nitrogen balance");
  u.value = v; u.formula = "Urinary N = urine L x urea mmol/L x 0.028; total urinary N = x 1.2; output = + 4 g";
  u.flags.push("Unreliable in unstable patients; affected by hydration, liver/renal function, GI bleeding and critical illness. Does not include wound or fistula losses.");
  u.notes.push("Stress bands: <5, 5-<10, 10-15, >15 g/day (source ranges overlap at 10).");
  u.inputs = { urineVolumeL: i.urineVolumeL, urineUreaMmolL: i.urineUreaMmolL, proteinIntakeG: i.proteinIntakeG ?? null };
  out.push(u); return out;
}

// ---------- carbohydrate, fat, fluid, electrolytes ----------
export const suggestedMacroContext = (i: AdultInput): MacroContext => n(i.glucoseMmol) && i.glucoseMmol > 10 ? "glucose_intolerance" : "normal";

function macroCards(i: AdultInput, w: number | null): AdultCard[] {
  const cho = card("cho", "Carbohydrate", `${MANUAL}, 4.1-4.4`), fat = card("fat", "Fat", `${MANUAL}, 4.3-4.5`);
  cho.unit = fat.unit = "g/day";
  const e = i.approvedEnergyKcal, p = i.approvedProteinG;
  if (!n(e) || !n(p)) { need(cho, "Approved energy and protein targets"); need(fat, "Approved energy and protein targets"); return [cho, fat]; }
  const npe = e - 4 * p;
  if (npe <= 0) { cho.status = fat.status = "attention"; cho.flags.push("Protein energy is not below total energy: cannot split non-protein energy."); return [cho, fat]; }
  const ctx = i.macroContext ?? suggestedMacroContext(i);
  const [cf, ff] = ctx === "normal" ? [0.7, 0.3] : ctx === "glucose_intolerance" ? [0.6, 0.4] : [0.5, 0.5];
  const cg = (npe * cf) / 4, fg = (npe * ff) / 9;
  cho.num = { grams: cg, npe }; fat.num = { grams: fg, npe };
  cho.value = `${fmt(cg)} g/day`; fat.value = `${fmt(fg)} g/day`; cho.status = fat.status = "info";
  const lab = ctx === "normal" ? "Normal requirements 70:30" : ctx === "glucose_intolerance" ? "Glucose intolerance (>10 mmol/L) 60:40" : "Respiratory failure / difficult weaning with high pCO2 50:50";
  cho.formula = "CHO (g) = NPE x CHO fraction / 4"; fat.formula = "Fat (g) = NPE x fat fraction / 9";
  cho.steps = [`NPE = ${e} - 4 x ${p} = ${npe.toFixed(0)} kcal`, `Ratio: ${lab}`, `${npe.toFixed(0)} x ${cf} / 4 = ${cg.toFixed(0)} g`];
  fat.steps = [`${npe.toFixed(0)} x ${ff} / 9 = ${fg.toFixed(0)} g`];
  cho.inputs = fat.inputs = { energy: e, protein: p, ratio: ctx };
  cho.notes.push("Percentages are of non-protein energy (NPE), not total energy.");
  if (cg < 150) cho.flags.push("Below the minimum of 150-200 g/day listed in the manual.");
  if (w) {
    const gir = (cg * 1000) / (w * 1440); cho.num.gir = gir;
    cho.steps.push(`Rate: ${cg.toFixed(0)} g x 1000 / (${r1(w)} kg x 1440 min) = ${gir.toFixed(1)} mg/kg/min`);
    if (gir > 7) cho.flags.push("Above the 6-7 mg/kg/min maximum (no metabolic stress).");
    else if (gir > 5 && i.proteinCategory === 3) cho.flags.push("Above the 4-5 mg/kg/min maximum for severe stress.");
  }
  if (fg < 14.3 && fg > 0) fat.flags.push("Below the 100 g/week essential fatty acid minimum (about 14 g/day).");
  if (w && fg / w > 2) fat.flags.push("Above 2 g/kg/day: the manual lists 1-2 g/kg/day as the safe maximum.");
  if (n(i.propofolMlPerDay) && i.propofolMlPerDay > 0) {
    const pf = 0.1 * i.propofolMlPerDay; fat.num.propofolFat = pf;
    fat.steps.push(`Propofol lipid: ${i.propofolMlPerDay} mL x 0.1 g = ${pf.toFixed(1)} g/day (counts towards the fat total)`);
    fat.notes.push(`Fat from other sources after propofol: ${Math.max(0, fg - pf).toFixed(0)} g/day.`);
  }
  if (ctx === "glucose_intolerance") cho.notes.push("Also count glucose from IV fluids and other sources.");
  const cx = contextOf(i);
  if (cx?.cautions.includes("diabetes")) cho.flags.push("Diabetes: insulin or medication dosing is NOT calculated by OfficialCare; use your clinician-approved protocol.");
  return [cho, fat];
}

function fluidCard(i: AdultInput, w: number | null) {
  const c = card("fluid", "Fluid", `${MANUAL}, 5.2`); c.unit = "mL/day";
  if (w === null) return need(c, "Weight basis / weight");
  const lo = 30 * w, hi = 35 * w;
  c.range = [r0(lo), r0(hi)]; c.value = `${fmt(lo)}-${fmt(hi)} mL/day`; c.num = { low: lo, high: hi }; c.status = "info";
  c.formula = "Fluid = 30-35 mL x weight (kg)"; c.steps = [`30-35 x ${r1(w)} = ${fmt(lo)}-${fmt(hi)} mL`];
  const cx = contextOf(i);
  const restricted = !!cx?.cautions.some((k) => k === "fluid_restriction" || k === "critical") || fluidWeightKg(i) > 0 || i.lifeStage === "pregnant";
  if (restricted) { c.status = "attention"; c.flags.push(FLUID_RESTRICTION_NOTE); c.flags.push("This simple estimate is not a recommendation for this patient: the fluid target must be set clinically."); }
  if (cx?.cautions.includes("critical")) c.notes.push("In ICU, fluid requirements are normally determined by the doctor.");
  c.notes.push("Include oral, enteral, IV and medication fluids.");
  return c;
}

function fluidBalanceCard(i: AdultInput) {
  const c = card("fluid_balance", "Net fluid balance", `${MANUAL}, 5.3 (basic arithmetic)`);
  if (!n(i.fluidIntakeMl) || !n(i.fluidOutputMl)) return need(c, "Total fluid intake and output (mL)");
  const b = i.fluidIntakeMl - i.fluidOutputMl;
  c.value = `${b >= 0 ? "+" : ""}${fmt(b)} mL`; c.status = "info"; c.formula = "Balance = intake - output";
  c.steps = [`${i.fluidIntakeMl} - ${i.fluidOutputMl} = ${b} mL`];
  c.flags.push("Basic arithmetic: define which sources are counted in your local workflow.");
  return c;
}

function electrolyteCard(i: AdultInput, stage: string | null) {
  const c = card("electrolytes", "Electrolytes", `${MANUAL}, 5.1 and 8.5`); c.status = "blocked";
  c.value = "Replacement not calculated";
  c.flags.push("Potassium, phosphate and magnesium replacement need current labs, renal function, route, rate limits, monitoring and prescriber authorisation. OfficialCare does not calculate them.");
  c.flags.push("Phosphate: the source line is not coherent or safe as written. Use your hospital protocol.");
  c.notes.push("Reference only (teaching figures): potassium is expected to rise about 0.25 mmol/L per 20 mmol KCl infused; estimated deficits listed are 100-200 mmol at 3-4 mmol/L and 200-400 mmol at 2-3 mmol/L. These are not orders.");
  if (n(i.serumKmmol) && i.serumKmmol < 3.5) c.flags.push(`Serum potassium ${i.serumKmmol} mmol/L is low: needs prescriber review.`);
  const d = DRI.find((x) => x.stage === stage);
  if (d) c.notes.push(`Adequate intakes (${d.stage}): sodium ${d.na} g, chloride ${d.cl} g, potassium ${d.k} g, water ${d.waterL} L per day (healthy reference, not therapeutic targets).`);
  return c;
}

export function driStage(i: AdultInput): string | null {
  if (!n(i.ageYears) || !i.sex || i.ageYears < 19) return null;
  const a = i.ageYears;
  if (i.sex === "F" && i.lifeStage === "pregnant" && a <= 50) return "Pregnancy 19-50";
  if (i.sex === "F" && i.lifeStage === "lactating" && a <= 50) return "Lactation 19-50";
  const g = i.sex === "M" ? "Men" : "Women";
  return a <= 30 ? `${g} 19-30` : a <= 50 ? `${g} 31-50` : a <= 70 ? `${g} 51-70` : `${g} >70`;
}

function driCard(i: AdultInput) {
  const c = card("dri", "Reference intakes (DRI)", `${MANUAL}, 8`); const s = driStage(i);
  if (!s) return need(c, !i.sex || !n(i.ageYears) ? "Age and sex" : "Age 19 or over (the manual lists adult DRIs from 19)");
  const d = DRI.find((x) => x.stage === s)!;
  c.status = "info"; c.value = `${s}: protein ${d.protein} g, carbohydrate ${d.cho} g, fibre ${d.fibre} g, fat ${d.fatPct}% energy`;
  c.num = Object.fromEntries(Object.entries(d).filter(([, v]) => typeof v === "number")) as Record<string, number>;
  c.steps = [
    `Vitamin C ${d.vitC} mg, thiamin ${d.thiamin} mg, riboflavin ${d.ribo} mg, niacin ${d.niacin} mg, B6 ${d.b6} mg, folate ${d.folate} mcg, B12 ${d.b12} mcg`,
    `Vitamin D ${d.vitD_IU} IU, vitamin E ${d.vitE} mg, vitamin K ${d.vitK} mcg`,
    `Calcium ${d.ca} mg, phosphorus ${d.p} mg, magnesium ${d.mg} mg, iron ${d.fe ?? "withheld"} mg, zinc ${d.zn} mg, iodine ${d.iodine} mcg, selenium ${d.se} mcg`,
    `Sodium ${d.na} g, chloride ${d.cl} g, potassium ${d.k} g, water ${d.waterL} L`,
  ];
  c.flags.push(...DRI_WITHHELD); c.notes.push("Reference intakes for healthy people, not therapeutic targets."); c.inputs = { stage: s };
  return c;
}

// ---------- ADIME suggestions ----------
function diagnoses(cards: AdultCard[], i: AdultInput): Diagnosis[] {
  const g = (id: string) => cards.find((c) => c.id === id)!;
  const out: Diagnosis[] = [], E = "[etiology: to be completed by the clinician]";
  const add = (problem: string, ev: string[]) => out.push({ problem, evidence: ev, etiology: E, pes: `${problem} related to ${E} as evidenced by ${ev.join("; ")}.`, note: "Suggestion for professional review; confirm the problem and etiology before use." });
  const bmiNum = g("bmi").num, b = (i.lifeStage === "pregnant" ? bmiNum?.preBmi : bmiNum?.bmi) as number | undefined, wc = g("wtchange"), m = g("muac");
  const ib = g("ibw").num?.percentIbw as number | undefined, ub = g("ubw").num?.percentUbw as number | undefined;
  if (b !== undefined && b < 18.5) add("Underweight", [`BMI ${r1(b)} kg/m2 (${bmiClass(b).label})`]);
  if (b !== undefined && b >= 25) add(b >= 30 ? "Obesity" : "Overweight", [`BMI ${r1(b)} kg/m2 (${bmiClass(b).label})`]);
  if (wc.status === "attention" || wc.status === "risk") add("Weight loss (confirm whether unintentional)", [wc.value as string]);
  const mal: string[] = [];
  if (m.status === "risk" || m.status === "attention") mal.push(`MUAC ${i.muacCm} cm`);
  if (ub !== undefined && ub < 85) mal.push(`${r1(ub)}% usual weight`);
  if (ib !== undefined && ib < 90) mal.push(`${r1(ib)}% ideal weight`);
  if (b !== undefined && b < 16) mal.push(`BMI ${r1(b)}`);
  if (mal.length) add("Possible malnutrition (apply your diagnostic criteria)", mal);
  if (n(i.glucoseMmol) && i.glucoseMmol > 10) add("Altered nutrition-related laboratory values (glucose)", [`Glucose ${i.glucoseMmol} mmol/L`]);
  if (fluidWeightKg(i) > 0) out.push({ problem: "Fluid-related weight distortion", evidence: [`Oedema ${i.oedema}, ascites ${i.ascites}`], etiology: E, pes: "Not a nutrition diagnosis: interpret weight and BMI with caution.", note: "Information for the assessment, not a diagnosis." });
  return out;
}

const ESPEN_ICU_ENERGY_LABEL = ENERGY_ROWS.find((r) => r.key === "es_icu")?.label;
const hasEspenEnergy = (ctxKey: string) => (CONTEXTS.find((c) => c.key === ctxKey)?.energy ?? []).some((k) => /^es_/.test(k));

export function assessAdult(input: AdultInput): AdultAssessment {
  const v = validateAdult(input);
  const cleaned: AdultInput = { ...input, extras: { ...(input.extras ?? {}) } };
  for (const k of v.invalid) {
    if (k === "tempC") cleaned.extras!.tempC = null;
    else (cleaned as Record<string, unknown>)[k as NumericKey] = null;
  }
  const wc = weightCard(cleaned), w = wc.w;
  const cards: AdultCard[] = [];
  cards.push(wc.card, bmiCard(cleaned), ...gwgCards(cleaned), percentIbwCard(cleaned), percentUbwCard(cleaned), weightChangeCard(cleaned), ...cachexiaCards(cleaned), waistCard(cleaned), muacCard(cleaned), estHeightCard(cleaned), estWeightCard(cleaned));
  const ci = cleaned;
  const ecard = energyCard(ci, w), pcard = proteinCard(ci, w, ecard);
  cards.push(ecard, pcard);
  const approvedE = cleaned.approvedEnergyKcal, approvedP = cleaned.approvedProteinG;
  // Final targets: the calculated working value unless the clinician overrides it.
  const wp = pcard.num && n(pcard.num.work) ? pcard.num.work : null;
  let we = ecard.num && n(ecard.num.work) ? ecard.num.work : null, eRule = "calculated";
  if (we !== null && ecard.num!.npe) {
    if (wp !== null) {
      we = we + 4 * wp; eRule = "calculated: non-protein energy + protein x 4 kcal/g";
      ecard.notes.push(`Total energy working value ${fmt(we)} kcal/day = non-protein energy ${fmt(ecard.num!.work as number)} + protein ${r1(wp)} g x 4 kcal/g (standard factor; the source gives no rule for the total).`);
    } else we = null;
  }
  if (we !== null && cleaned.lifeStage === "pregnant" && n(cleaned.pregnancyWeeks) && cleaned.pregnancyWeeks > 0 && cleaned.pregnancyWeeks <= 42) {
    const A = pregnancyEnergyAddition(cleaned.pregnancyWeeks);
    ecard.notes.push(`Pregnancy, ${A.label}: + ${A.add} kcal/day added to the working value (${fmt(we)} + ${A.add} = ${fmt(we + A.add)} kcal/day). ${FAO_PREG_REF}`);
    we = we + A.add; eRule = eRule + " + pregnancy addition";
  } else if (we !== null && cleaned.lifeStage === "pregnant") ecard.flags.push("Pregnant: enter the weeks of pregnancy to add the energy for the trimester (FAO/WHO/UNU 2004).");
  const targets: AdultAssessment["targets"] = {
    energy: n(approvedE) ? { value: approvedE, src: "clinician override", calculated: we } : we !== null ? { value: r0(we), src: eRule, calculated: we, range: ecard.range } : null,
    protein: n(approvedP) ? { value: approvedP, src: "clinician override", calculated: wp } : wp !== null ? { value: r1(wp), src: "calculated", calculated: wp, range: pcard.range } : null,
  };
  if (targets.energy) ci.approvedEnergyKcal = targets.energy.value;
  if (targets.protein) ci.approvedProteinG = targets.protein.value;
  cards.push(...nitrogenCards(ci), ...macroCards(ci, w), fluidCard(ci, w), fluidBalanceCard(ci), electrolyteCard(ci, driStage(ci)), driCard(ci));
  const ec = cards.find((c) => c.id === "energy")!, pc = cards.find((c) => c.id === "protein")!;
  if (n(approvedE) && ec.range && (approvedE < ec.range[0] - 0.5 || approvedE > ec.range[1] + 0.5)) ec.flags.push(`Approved energy ${approvedE} is outside the calculated range ${ec.value}: record the reason.`);
  if (n(approvedP) && pc.range && (approvedP < pc.range[0] - 0.5 || approvedP > pc.range[1] + 0.5)) pc.flags.push(`Approved protein ${approvedP} g is outside the calculated range ${pc.value}: record the reason.`);
  cards.forEach(attribute);
  const needs = [...new Set(cards.filter((c) => c.status === "needs_input").flatMap((c) => c.missing.map((m) => `${c.title}: ${m}`)))];

  // Pointers to the ESPEN choices and the ICU first-week limit.
  const ctxKey = input.context || "general";
  if (ec.inputs.method === "harris_stress" && hasEspenEnergy(ctxKey)) ec.notes.push('Current ESPEN weight-based options exist for this category: choose "Weight-based" as the energy method to use one.');
  if (ec.inputs.recommendation === ESPEN_ICU_ENERGY_LABEL && n(ec.num?.low) && n(ec.num?.high)) {
    ec.flags.push(`ESPEN ICU Recommendation 19 (grade B): in the first ICU week give less than 70% of this estimate (below ${fmtRound(0.7 * (ec.num.low as number))}-${fmtRound(0.7 * (ec.num.high as number))} kcal/day). Recommendation 18: after day 3, up to 80-100% of measured energy expenditure.`);
  }
  if (!input.espenProteinKey && (ESPEN_PROTEIN_CONTEXTS[ctxKey] ?? []).length && pc.status !== "needs_input") {
    pc.notes.push('ESPEN protein recommendations exist for this category: choose one under "ESPEN protein recommendation" to use it instead of the stress category.');
  }

  return {
    cards, targets, errors: v.errors, warnings: v.warnings, diagnoses: diagnoses(cards, cleaned), needs,
    suggestions: { energyMethod: suggestedEnergyMethod(input), macroContext: suggestedMacroContext(input), driStage: driStage(input) },
    issues: SOURCE_ISSUES, engineVersion: ENGINE_VERSION,
  };
}

/** ESPEN protein options for the picker, filtered by clinical category. */
export function espenProteinOptions(ctxKey?: string | null) {
  const keys = ctxKey && ESPEN_PROTEIN_CONTEXTS[ctxKey] ? ESPEN_PROTEIN_CONTEXTS[ctxKey] : Object.keys(ESPEN_PROTEIN);
  return keys.map((k) => {
    const P = ESPEN_PROTEIN[k]!;
    return { key: k, label: `${P.l}: ${P.hi == null ? "at least " + P.lo : P.lo === P.hi ? P.lo : P.lo + "-" + P.hi} g/kg${P.b === "abw" ? " (adjusted weight)" : ""}` };
  });
}
