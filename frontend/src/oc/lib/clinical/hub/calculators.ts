/**
 * Knowledge hub calculators, ported by hand from the original OfficialCare
 * engine (CL_DEF in cl.js, eg.js and cr.js). Each run() keeps the original's
 * inputs, checks, rounding, wording and worked steps; golden-master tests
 * (tests/unit/hub-golden.test.ts) compare every calculator with the original.
 *
 * Calculation happens in the browser only. Nothing is saved.
 * The Fresubin feed-volume calculator (fxvol) is not included (no licence).
 */
import hubRefs from "@/oc/lib/data/hub/refs.json";
import tables from "@/oc/lib/data/hub/tables.json";

export type CalcInput = Record<string, string | boolean | undefined>;
export type CalcOk = { ok: 1; warn?: string[]; res: [string, string][]; steps: string[]; main: { v: number; unit: string } | null };
export type CalcResult = { err: string } | CalcOk;

type EgRow = { l: string; e: [number, number] | null; p: [number, number | null] | null; b: string; s: string; r: string; w?: string[] };
const EG_ROWS = tables.egRows as unknown as Record<string, EgRow>;
const CL_ADD = tables.pregAdd as Record<string, Record<string, number>>;
const CL_PREG = tables.pregStage as Record<string, string>;
const CL_LOAD = tables.sportLoad as unknown as Record<string, [string, number, number]>;
const CR_GV = tables.growthVelocity as unknown as [string, number, number, number, number, number][];
const CR_AMP = tables.amputation as unknown as Record<string, [string, number]>;
const CL_SRC = hubRefs as Record<string, { t: string }>;

/** Number as typed: comma decimal allowed; blank or text gives null (original clN). */
export const clN = (v: unknown): number | null => {
  const x = parseFloat(String(v ?? "").replace(",", "."));
  return isFinite(x) ? x : null;
};
const clR = (x: number) => Math.round(x);
const crR = (x: number, d = 1) => { const f = 10 ** d; return Math.round(x * f) / f; };
const egR1 = (x: number) => Math.round(x * 10) / 10;
const clMsj = (sex: unknown, w: number, h: number, a: number) => 10 * w + 6.25 * h - 5 * a + (sex === "M" ? 5 : -161);
function egAbw(w: number, h: number) {
  const ref = 25 * (h / 100) ** 2;
  return { ref, abw: w > ref ? ref + 0.33 * (w - ref) : w, bmi: w / ((h / 100) ** 2) };
}

export const CALC_RUN: Record<string, (d: CalcInput) => CalcResult> = {
  msj(d) {
    const w = clN(d.w), h = clN(d.h), a = clN(d.a), f = clN(d.f);
    if (!d.sex || w == null || h == null || a == null) return { err: "Enter sex, weight, height and age." };
    if (a < 18) return { err: "Mifflin-St Jeor is for adults 18 years and over. For children use the child requirement methods in the Child formulas page." };
    if (w < 25 || w > 300 || h < 120 || h > 230) return { err: "Check weight (25–300 kg) and height (120–230 cm)." };
    if (f != null && (f < 1 || f > 2)) return { err: "An activity or stress factor, if used, must be between 1.0 and 2.0." };
    const r = clMsj(d.sex, w, h, a), st = [`10 × ${w} + 6.25 × ${h} − 5 × ${a} ${d.sex === "M" ? "+ 5" : "− 161"} = ${clR(r)} kcal/day`];
    const res: [string, string][] = [["Resting energy expenditure", clR(r) + " kcal/day"]];
    if (f != null) { st.push(`${clR(r)} × ${f} = ${clR(r * f)} kcal/day`); res.push(["Energy with the factor chosen", clR(r * f) + " kcal/day"]); }
    return { ok: 1, res, steps: st, main: { v: clR(f != null ? r * f : r), unit: "kcal/day" } };
  },
  psu(d) {
    if (!d.vent) return { err: "Tick that the patient is mechanically ventilated: this equation is only for ventilated patients." };
    const w = clN(d.w), h = clN(d.h), a = clN(d.a), ve = clN(d.ve), tm = clN(d.tmax);
    if (!d.sex || w == null || h == null || a == null || ve == null || tm == null) return { err: "Enter sex, weight, height, age, minute ventilation and maximum temperature." };
    if (a < 18) return { err: "For adults 18 years and over only." };
    if (ve < 1 || ve > 40) return { err: "Check minute ventilation (1–40 L/min)." };
    if (tm < 33 || tm > 43) return { err: "Check maximum temperature (33–43 °C)." };
    const bmi = w / ((h / 100) ** 2);
    if (a >= 60 && bmi >= 30) return { err: `Age ${a} and BMI ${bmi.toFixed(1)}: Krause (p. 780) states PSU 2010 applies to obese patients aged 60 or over. Use the Penn State 2010 calculator in the Knowledge hub, or indirect calorimetry.` };
    const m = clMsj(d.sex, w, h, a), r = m * 0.96 + tm * 167 + ve * 31 - 6212;
    return {
      ok: 1, res: [["Mifflin-St Jeor (actual weight)", clR(m) + " kcal/day"], ["Penn State 2003b RMR", clR(r) + " kcal/day"]],
      steps: [`Mifflin-St Jeor = ${clR(m)} kcal/day`, `${clR(m)} × 0.96 + ${tm} × 167 + ${ve} × 31 − 6212 = ${clR(r)} kcal/day`], main: { v: clR(r), unit: "kcal/day" },
    };
  },
  preg(d) {
    const b = clN(d.base);
    if (b == null) return { err: "Enter her estimated energy requirement when not pregnant (for example from Mifflin-St Jeor with a factor, or the Adult assessment)." };
    if (b < 1000 || b > 4500) return { err: "Check the non-pregnant estimate (1,000–4,500 kcal/day)." };
    const s = (d.stage as string) || "t2", src = (d.src as string) || "fao", A = CL_ADD[src]!;
    let add = A[s]!;
    if (src === "fao" && s === "l1" && d.under) add = A.l1u!;
    const lab = CL_PREG[s] + (src === "fao" && s === "l1" ? (d.under ? " (undernourished or low gestational weight gain)" : " (well-nourished, adequate gestational weight gain)") : "");
    return {
      ok: 1, res: [["Addition", add + " kcal/day"], ["Estimated requirement", clR(b + add) + " kcal/day"]],
      steps: [`${lab}: + ${add} kcal/day (${src === "fao" ? "FAO/WHO/UNU 2004" : "US DRI as given in Krause 2017"})`, `${clR(b)} + ${add} = ${clR(b + add)} kcal/day`],
      main: { v: clR(b + add), unit: "kcal/day" },
    };
  },
  older(d) {
    const w = clN(d.w), a = clN(d.a);
    if (w == null || a == null) return { err: "Enter weight and age." };
    if (w < 25 || w > 300) return { err: "Check weight (25–300 kg)." };
    const warn = a < 65 ? ["The guideline is written for older persons; this person is " + a + "."] : [];
    return {
      ok: 1, warn, res: [["Energy guiding value", clR(30 * w) + " kcal/day"], ["Protein, at least", Math.round(w * 10) / 10 + " g/day"]],
      steps: [`30 × ${w} = ${clR(30 * w)} kcal/day`, `1.0 × ${w} = ${Math.round(w * 10) / 10} g protein/day (minimum)`], main: { v: clR(30 * w), unit: "kcal/day" },
    };
  },
  sport(d) {
    const w = clN(d.w);
    if (w == null) return { err: "Enter weight." };
    if (w < 25 || w > 200) return { err: "Check weight (25–200 kg)." };
    const L = CL_LOAD[(d.load as string) || "mod"]!;
    const res: [string, string][] = [["Carbohydrate", clR(L[1] * w) + "–" + clR(L[2] * w) + " g/day"], ["Protein", clR(1.2 * w) + "–" + clR(2.0 * w) + " g/day"]];
    const st = [`${L[1]}–${L[2]} g/kg × ${w} kg = ${clR(L[1] * w)}–${clR(L[2] * w)} g carbohydrate/day`, `1.2–2.0 g/kg × ${w} kg = ${clR(1.2 * w)}–${clR(2 * w)} g protein/day`], warn: string[] = [];
    const ei = clN(d.ei), ee = clN(d.eee), ff = clN(d.ffm);
    if (ei != null && ee != null && ff != null) {
      if (ff <= 0 || ff > w) return { err: "Fat-free mass must be above 0 and not more than body weight." };
      const ea = (ei - ee) / ff;
      res.push(["Energy availability", Math.round(ea * 10) / 10 + " kcal/kg FFM/day"]);
      st.push(`(${ei} − ${ee}) ÷ ${ff} = ${Math.round(ea * 10) / 10} kcal/kg FFM/day`);
      if (ea < 30) warn.push("Energy availability is below 30 kcal/kg fat-free mass a day: assess for low energy availability and refer as needed.");
    }
    return { ok: 1, warn, res, steps: st, main: null };
  },
  egcond(d) {
    const R = EG_ROWS[(d.row as string) || "poly"]!, w = clN(d.w), h = clN(d.h);
    if (w == null) return { err: "Enter the actual weight." };
    if (w < 25 || w > 300) return { err: "Check weight (25–300 kg)." };
    let wt = w, basis = "actual weight";
    const st: string[] = [], warn = [...(R.w || [])];
    if (R.b === "abw") {
      if (h == null) return { err: "Enter height: this option uses adjusted body weight." };
      if (h < 120 || h > 230) return { err: "Check height (120–230 cm)." };
      const A = egAbw(w, h);
      if (A.bmi < 30) warn.push("BMI is " + egR1(A.bmi) + ": this option is written for obesity (BMI 30 or more).");
      wt = A.abw; basis = "adjusted body weight";
      st.push(`Reference weight (BMI 25) = 25 × ${egR1(h / 100)}² = ${egR1(A.ref)} kg`,
        w > A.ref ? `Adjusted body weight = ${egR1(A.ref)} + 0.33 × (${w} − ${egR1(A.ref)}) = ${egR1(A.abw)} kg` : `Actual weight is not above the reference weight, so actual weight is used (${w} kg)`);
    }
    const res: [string, string][] = [["Weight used (" + basis + ")", egR1(wt) + " kg"]];
    const rg = (a: number, b: number | null, u: string) => (b == null ? `at least ${clR(a * wt)}${u}` : a === b ? `${clR(a * wt)}${u}` : `${clR(a * wt)}–${clR(b * wt)}${u}`);
    if (R.e) { res.push(["Energy", rg(R.e[0], R.e[1], " kcal/day")]); st.push(`Energy: ${R.e[0] === R.e[1] ? R.e[0] : R.e[0] + "–" + R.e[1]} kcal/kg × ${egR1(wt)} kg = ${rg(R.e[0], R.e[1], " kcal/day")}`); }
    else res.push(["Energy", "Not given by this guideline as kcal/kg"]);
    if (R.p) { res.push(["Protein", rg(R.p[0], R.p[1], " g/day")]); st.push(`Protein: ${R.p[1] == null ? "at least " + R.p[0] : R.p[0] === R.p[1] ? R.p[0] : R.p[0] + "–" + R.p[1]} g/kg × ${egR1(wt)} kg = ${rg(R.p[0], R.p[1], " g/day")}`); }
    else res.push(["Protein", "Not given by this guideline"]);
    st.push("Source: " + CL_SRC[R.s]!.t.split(". Clin")[0]!.split(". J Ren")[0] + ". " + R.r);
    return { ok: 1, warn, res, steps: st, main: R.e ? { v: clR(R.e[0] * wt), unit: "kcal/day" } : null };
  },
  egabw(d) {
    const w = clN(d.w), h = clN(d.h);
    if (w == null || h == null || !d.sex) return { err: "Enter sex, weight and height." };
    if (w < 25 || w > 300 || h < 120 || h > 230) return { err: "Check weight (25–300 kg) and height (120–230 cm)." };
    const A = egAbw(w, h), alt = 0.9 * h - (d.sex === "M" ? 100 : 106);
    const res: [string, string][] = [["BMI", egR1(A.bmi) + " kg/m²"], ["Reference weight (BMI 25)", egR1(A.ref) + " kg"]];
    const st = [`BMI = ${w} ÷ ${egR1(h / 100)}² = ${egR1(A.bmi)}`, `Reference weight = 25 × ${egR1(h / 100)}² = ${egR1(A.ref)} kg`], warn: string[] = [];
    if (w > A.ref) {
      const a25 = A.ref + 0.25 * (w - A.ref);
      res.push(["Adjusted body weight (ESPEN, 0.33)", egR1(A.abw) + " kg"], ["Adjusted body weight (ISRNM/ISPD, 0.25)", egR1(a25) + " kg"]);
      st.push(`ESPEN: ${egR1(A.ref)} + 0.33 × (${w} − ${egR1(A.ref)}) = ${egR1(A.abw)} kg`, `ISRNM/ISPD: ${egR1(A.ref)} + 0.25 × (${w} − ${egR1(A.ref)}) = ${egR1(a25)} kg`);
    } else warn.push("Actual weight is not above the reference weight: an adjusted weight does not apply.");
    res.push(["Simple ideal weight (ICU commentary)", egR1(alt) + " kg"]);
    st.push(`0.9 × ${h} − ${d.sex === "M" ? 100 : 106} = ${egR1(alt)} kg`);
    return { ok: 1, warn, res, steps: st, main: { v: egR1(w > A.ref ? A.abw : A.ref), unit: "kg" } };
  },
  egpsu10(d) {
    if (!d.vent) return { err: "Tick that the patient is mechanically ventilated: this equation is only for ventilated patients." };
    const w = clN(d.w), h = clN(d.h), a = clN(d.a), ve = clN(d.ve), tm = clN(d.tmax);
    if (!d.sex || w == null || h == null || a == null || ve == null || tm == null) return { err: "Enter sex, weight, height, age, minute ventilation and maximum temperature." };
    if (w < 25 || w > 300 || h < 120 || h > 230) return { err: "Check weight (25–300 kg) and height (120–230 cm)." };
    if (ve < 1 || ve > 40) return { err: "Check minute ventilation (1–40 L/min)." };
    if (tm < 33 || tm > 43) return { err: "Check maximum temperature (33–43 °C)." };
    const bmi = w / ((h / 100) ** 2);
    if (a < 60 || bmi < 30) return { err: `Age ${a}, BMI ${egR1(bmi)}: Penn State 2010 is only for patients aged 60 or over with BMI 30 or more. Use Penn State 2003b.` };
    const m = clMsj(d.sex, w, h, a), r = 0.71 * m + 85 * tm + 64 * ve - 3085;
    return {
      ok: 1, res: [["Mifflin-St Jeor (actual weight)", clR(m) + " kcal/day"], ["Penn State 2010 RMR", clR(r) + " kcal/day"]],
      steps: [`Mifflin-St Jeor = ${clR(m)} kcal/day`, `0.71 × ${clR(m)} + 85 × ${tm} + 64 × ${ve} − 3085 = ${clR(r)} kcal/day`], main: { v: clR(r), unit: "kcal/day" },
    };
  },
  egliv(d) {
    const s = (d.src as string) || "ic";
    let ree: number;
    const st: string[] = [], warn: string[] = [];
    if (s === "ic") {
      const v = clN(d.ree);
      if (v == null) return { err: "Enter the measured REE, or choose a predicted REE." };
      if (v < 600 || v > 4000) return { err: "Check the measured REE (600–4,000 kcal/day)." };
      ree = v; st.push(`Measured REE = ${clR(ree)} kcal/day`);
    } else {
      const w = clN(d.w), h = clN(d.h), a = clN(d.a);
      if (!d.sex || w == null || h == null || a == null) return { err: "Enter sex, weight, height and age for the predicted REE." };
      if (a < 18) return { err: "For adults only." };
      if (w < 25 || w > 300 || h < 120 || h > 230) return { err: "Check weight (25–300 kg) and height (120–230 cm)." };
      ree = clMsj(d.sex, w, h, a);
      st.push(`Predicted REE (Mifflin-St Jeor) = ${clR(ree)} kcal/day`);
      warn.push("Predicted, not measured, REE: the guideline prefers indirect calorimetry.");
      if (w / ((h / 100) ** 2) >= 25) warn.push("BMI 25 or more: the guideline does not recommend increased energy in overweight or obese patients with cirrhosis.");
    }
    st.push(`1.3 × ${clR(ree)} = ${clR(1.3 * ree)} kcal/day`);
    return { ok: 1, warn, res: [["REE", clR(ree) + " kcal/day"], ["Total energy (1.3 × REE)", clR(1.3 * ree) + " kcal/day"]], steps: st, main: { v: clR(1.3 * ree), unit: "kcal/day" } };
  },
  egglu(d) {
    const w = clN(d.w), c = clN(d.cho);
    if (w == null) return { err: "Enter weight." };
    if (w < 25 || w > 300) return { err: "Check weight (25–300 kg)." };
    const mx = 5 * w * 1440 / 1000, res: [string, string][] = [["Upper limit", clR(mx) + " g/day"]], st = [`5 mg × ${w} kg × 1,440 min ÷ 1,000 = ${clR(mx)} g/day`], warn: string[] = [];
    if (c != null) {
      if (c < 0 || c > 2000) return { err: "Check the carbohydrate given (0–2,000 g/day)." };
      const rate = c * 1000 / (w * 1440);
      res.push(["Rate given", Math.round(rate * 100) / 100 + " mg/kg/min"]);
      st.push(`${c} g × 1,000 ÷ (${w} kg × 1,440 min) = ${Math.round(rate * 100) / 100} mg/kg/min`);
      if (rate > 5) warn.push("Above 5 mg/kg/min: review the carbohydrate load with the ICU team.");
    }
    return { ok: 1, warn, res, steps: st, main: { v: clR(mx), unit: "g/day" } };
  },
  egakic(d) {
    const am = clN(d.am), w = clN(d.w), u = clN(d.urea);
    if (am == null || w == null) return { err: "Enter age in months and weight." };
    if (am < 0 || am >= 228) return { err: "For children under 19 years (under 228 months)." };
    if (w < 0.5 || w > 150) return { err: "Check weight (0.5–150 kg)." };
    const inf = am < 12, k = inf ? 120 : 150, warn: string[] = [];
    if (u != null && u > 25) warn.push("Serum urea is above 25 mmol/L: the guideline says to restrict protein intake. Agree the amount with the nephrology team.");
    if (am < 1) warn.push("Newborn: follow neonatal and nephrology protocols.");
    return {
      ok: 1, warn, res: [["Energy", clR(k * w) + " kcal/day"], ["Protein, maximum", egR1(w) + " g/day"]],
      steps: [`${inf ? "Infant (under 12 months)" : "Older child"}: ${k} kcal/kg × ${w} kg = ${clR(k * w)} kcal/day`, `Protein: 1 g/kg × ${w} kg = ${egR1(w)} g/day maximum`],
      main: { v: clR(k * w), unit: "kcal/day" },
    };
  },
  cramp(d) {
    const w = clN(d.w), h = clN(d.h);
    if (w == null) return { err: "Enter the measured weight." };
    if (w < 20 || w > 300) return { err: "Check weight (20-300 kg)." };
    const parts = Object.entries(CR_AMP).map(([k, [l, p]]) => [l, p, parseInt(String(d[k] || "0"), 10)] as const).filter((x) => x[2] > 0);
    if (!parts.length) return { err: "Choose the amputated part(s)." };
    const P = parts.reduce((a, x) => a + x[1] * x[2], 0) / 100;
    if (P >= 0.5) return { err: "The parts chosen add up to half the body weight or more: check the entries." };
    const est = w / (1 - P);
    const st = [parts.map((x) => x[0] + " " + x[1] + "% × " + x[2]).join(" + ") + " = " + crR(P * 100) + "%", `${w} ÷ (1 − ${crR(P, 3)}) = ${crR(est)} kg`];
    const res: [string, string][] = [["Estimated whole-body weight", crR(est) + " kg"], ["Proportion of body weight amputated", crR(P * 100) + "%"]];
    if (h != null) {
      if (h < 120 || h > 230) return { err: "Check height (120-230 cm)." };
      const b = est / ((h / 100) ** 2);
      res.push(["BMI using estimated weight", crR(b) + " kg/m²"]);
      st.push(`${crR(est)} ÷ ${crR(h / 100, 2)}² = ${crR(b)} kg/m²`);
    }
    return { ok: 1, res, steps: st, main: { v: crR(est), unit: "kg" } };
  },
  crpn(d) {
    const w = clN(d.w), g = clN(d.glu), l = clN(d.lip), aa = clN(d.aa), h = clN(d.hrs) ?? 24, p = clN(d.prop), kc = clN(d.kcal);
    if (w == null || g == null || l == null) return { err: "Enter weight, glucose and lipid per day." };
    if (w < 20 || w > 300) return { err: "Check weight (20-300 kg)." };
    if (h <= 0 || h > 24) return { err: "Infusion time must be 1-24 hours." };
    if (g < 0 || l < 0 || g > 1000 || l > 300) return { err: "Check the glucose (0-1000 g) and lipid (0-300 g) amounts." };
    const gir = g * 1000 / w / (h * 60), pl = p != null ? p * 0.1 : 0, lk = (l + pl) / w;
    const res: [string, string][] = [["Glucose infusion rate", crR(gir, 2) + " mg/kg/min"], ["Lipid incl. propofol", crR(lk, 2) + " g/kg/day"]];
    const st = [`${g} g × 1,000 ÷ ${w} kg ÷ (${h} h × 60) = ${crR(gir, 2)} mg/kg/min`], warn: string[] = [];
    if (p != null) { st.push(`Propofol ${p} mL × 0.1 g = ${crR(pl)} g lipid and ${crR(p * 1.1, 0)} kcal`); res.push(["Propofol energy", crR(p * 1.1, 0) + " kcal/day"]); }
    st.push(`(${l} + ${crR(pl)}) g ÷ ${w} kg = ${crR(lk, 2)} g/kg/day`);
    if (aa != null) { res.push(["Amino acids", crR(aa / w, 2) + " g/kg/day"]); st.push(`${aa} ÷ ${w} = ${crR(aa / w, 2)} g/kg/day amino acids`); }
    if (kc != null) {
      const tk = kc + (p != null ? p * 1.1 : 0);
      res.push(["Energy incl. propofol", crR(tk, 0) + " kcal/day (" + crR(tk / w, 1) + " kcal/kg)"]);
      st.push(`${kc} + ${p != null ? crR(p * 1.1, 0) : 0} = ${crR(tk, 0)} kcal ÷ ${w} kg = ${crR(tk / w, 1)} kcal/kg/day`);
    }
    if (gir > 5) warn.push("The glucose rate is above 5 mg/kg/min (ESPEN ICU 2019 Recommendation 23).");
    if (lk > 1.5) warn.push("Lipid is above 1.5 g/kg/day (ESPEN ICU 2019 Recommendation 25).");
    return { ok: 1, warn, res, steps: st, main: { v: crR(gir, 2), unit: "mg/kg/min" } };
  },
  insulin(d) {
    const tdd = clN(d.tdd), bg = clN(d.bg), tg = clN(d.target), cho = clN(d.cho), mmol = d.unit === "mmol", regular = d.type === "regular";
    if (tdd == null) return { err: "Enter the total daily insulin dose." };
    if (tdd < 2 || tdd > 300) return { err: "Check the total daily dose (2-300 units)." };
    if (regular && mmol) return { err: "The 1500 rule for regular insulin is given in mg/dL only. Choose mg/dL." };
    const rule = mmol ? 100 : regular ? 1500 : 1800, u = mmol ? "mmol/L" : "mg/dL", isf = rule / tdd, icr = 500 / tdd;
    const dp = mmol ? 1 : 0;
    const res: [string, string][] = [["Sensitivity factor", crR(isf, dp) + " " + u + " per unit"], ["Carbohydrate ratio", crR(icr, 1) + " g per unit"]];
    const st = [`${rule} rule: ${rule} ÷ ${tdd} = ${crR(isf, dp)} ${u} per unit`, `500 rule: 500 ÷ ${tdd} = ${crR(icr, 1)} g carbohydrate per unit`], warn = ["Teaching and checking only: the prescriber sets the dose."];
    let total = 0, parts = 0;
    if (bg != null && tg != null) {
      const corr = Math.max(0, (bg - tg) / isf);
      st.push(bg > tg ? `Correction = (${bg} − ${tg}) ÷ ${crR(isf, dp)} = ${crR(corr, 1)} units` : `Glucose ${bg} is at or below the target ${tg}: no correction`);
      res.push(["Correction dose", crR(corr, 1) + " units"]); total += corr; parts++;
      if (bg < (mmol ? 4 : 70)) warn.unshift("Glucose is low: treat the low glucose first; do not give a correction dose.");
    }
    if (cho != null) {
      const meal = cho / icr; st.push(`Meal dose = ${cho} ÷ ${crR(icr, 1)} = ${crR(meal, 1)} units`);
      res.push(["Meal dose", crR(meal, 1) + " units"]); total += meal; parts++;
    }
    if (parts === 2) { res.push(["Pre-meal dose (correction + meal)", crR(total, 1) + " units"]); st.push(`Total = ${crR(total, 1)} units (round as the prescriber directs)`); }
    return { ok: 1, warn, res, steps: st, main: parts === 2 ? { v: crR(total, 1), unit: "units" } : { v: crR(isf, dp), unit: u + " per unit" } };
  },
  tube(d) {
    const kc = clN(d.kcal), dens = clN(d.dens), prot = clN(d.prot), feeds = clN(d.feeds), hrs = clN(d.hours), start = clN(d.start), step = clN(d.step);
    if (kc == null || dens == null) return { err: "Enter the energy target and the feed energy density." };
    if (kc < 50 || kc > 5000) return { err: "Check the energy target (50-5,000 kcal/day)." };
    if (dens < 0.3 || dens > 2.5) return { err: "Check the energy density (0.3-2.5 kcal/mL)." };
    const vol = kc / dens, res: [string, string][] = [["Full volume", crR(vol, 0) + " mL/day"]], st = [`${kc} ÷ ${dens} = ${crR(vol, 0)} mL/day`], warn: string[] = [];
    if (prot != null) { const p = (vol * prot) / 100; res.push(["Protein delivered", crR(p, 1) + " g/day"]); st.push(`${crR(vol, 0)} mL x ${prot} g/100 mL = ${crR(p, 1)} g/day`); }
    if (feeds != null) {
      if (feeds < 1 || feeds > 24) return { err: "Number of feeds must be 1-24." };
      res.push(["Each bolus feed", crR(vol / feeds, 0) + " mL"]); st.push(`${crR(vol, 0)} ÷ ${feeds} feeds = ${crR(vol / feeds, 0)} mL per feed`);
    } else if (hrs != null) {
      if (hrs < 1 || hrs > 24) return { err: "Hours must be 1-24." };
      res.push(["Pump rate", crR(vol / hrs, 1) + " mL/h"]); st.push(`${crR(vol, 0)} ÷ ${hrs} h = ${crR(vol / hrs, 1)} mL/h`);
    } else warn.push("Enter the number of bolus feeds or the hours of continuous feeding to get volumes per feed or a pump rate.");
    if (start != null && step != null && start > 0 && start < 100 && step > 0) {
      const days: string[] = []; for (let p = start, dday = 1; dday <= 14; dday++, p = Math.min(100, p + step)) { days.push(`Day ${dday}: ${crR(p, 0)}% = ${crR((vol * p) / 100, 0)} mL`); if (p >= 100) break; }
      res.push(["Build-up", days.length + " day(s) to full volume"]); st.push(...days);
    }
    return { ok: 1, warn, res, steps: st, main: { v: crR(vol, 0), unit: "mL/day" } };
  },
  crgv(d) {
    const am = clN(d.am), w1 = clN(d.w1), w2 = clN(d.w2), l1 = clN(d.l1), l2 = clN(d.l2), n = clN(d.days);
    if (am == null || w1 == null || w2 == null || n == null) return { err: "Enter age, both weights and the days between them." };
    if (am < 0 || am >= 36) return { err: "Reference gains are shown for 0 to 36 months only." };
    if (n < 7 || n > 365) return { err: "Use an interval of 7 to 365 days." };
    if (w1 < 1 || w1 > 30 || w2 < 1 || w2 > 30) return { err: "Check the weights (1-30 kg)." };
    const ga = clN(d.ga), gd0 = (w2 - w1) * 1000 / n;
    if (ga != null && ga >= 22 && ga < 37 && ga + (am * 30.4375) / 7 < 40) {
      const pma = Math.round((ga + (am * 30.4375) / 7) * 10) / 10, gkg = gd0 / w1;
      const res: [string, string][] = [["Weight gain", crR(gd0) + " g/day (" + crR(gkg, 1) + " g/kg/day)"], ["Fetal reference at this age", "about 20 g/kg/day at 23-25 weeks, falling to about 10 g/kg/day at term"]];
      const st = [`(${w2} − ${w1}) × 1,000 ÷ ${n} = ${crR(gd0)} g/day`, `${crR(gd0)} ÷ ${w1} = ${crR(gkg, 1)} g/kg/day`, `Postmenstrual age about ${pma} weeks: preterm, before term-equivalent age, so term medians are not used.`];
      if (l1 != null && l2 != null) { const ld = (l2 - l1) * 10 / n; res.push(["Length gain", crR(ld, 2) + " mm/day"]); st.push(`(${l2} − ${l1}) × 10 ÷ ${n} = ${crR(ld, 2)} mm/day`); }
      const warn = ["Fetal reference from Embleton ND et al. ESPGHAN 2022 preterm enteral nutrition position paper, JPGN 2023;76:248-268 (Growth, conclusion 2). It is a reference, not a target; plot growth on the chart your unit uses."];
      if (gkg < 10) warn.unshift("Weight gain is below the term-age fetal reference of about 10 g/kg/day: review intake and feed tolerance with the neonatal team.");
      return { ok: 1, warn, res, steps: st, main: { v: crR(gd0), unit: "g/day" } };
    }
    const row = [...CR_GV].reverse().find((r) => am >= r[1])!, boy = d.sex === "M", gd = (w2 - w1) * 1000 / n;
    const res: [string, string][] = [["Weight gain", crR(gd) + " g/day (" + crR(gd / w1, 1) + " g/kg/day)"], ["Median gain at " + row[0], (boy ? row[2] : row[4]) + " g/day"]];
    const st = [`(${w2} − ${w1}) × 1,000 ÷ ${n} = ${crR(gd)} g/day`, `${crR(gd)} ÷ ${w1} = ${crR(gd / w1, 1)} g/kg/day`], warn: string[] = [];
    if (l1 != null && l2 != null) {
      const ld = (l2 - l1) * 10 / n;
      res.push(["Length gain", crR(ld, 2) + " mm/day"], ["Median length gain at " + row[0], (boy ? row[3] : row[5]) + " mm/day"]);
      st.push(`(${l2} − ${l1}) × 10 ÷ ${n} = ${crR(ld, 2)} mm/day`);
    }
    const pct = gd / (boy ? row[2] : row[4]) * 100;
    st.push(`Observed gain is ${crR(pct, 0)}% of the ${boy ? "boys’" : "girls’"} median for ${row[0]}`);
    if (gd <= 0) warn.push("No weight gain or weight loss: assess intake, illness (including TB) and malnutrition.");
    return { ok: 1, warn, res, steps: st, main: { v: crR(gd), unit: "g/day" } };
  },
};

export const runCalculator = (id: string, d: CalcInput): CalcResult => {
  const f = CALC_RUN[id];
  return f ? f(d) : { err: "Unknown calculator." };
};
