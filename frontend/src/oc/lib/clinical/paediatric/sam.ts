/**
 * SAM therapeutic feeding from the Malawi CMAM Guidelines 2016 (2nd edition),
 * ported unchanged from the original OfficialCare engine. Every step cites the
 * guideline page. Included on the owner's recorded decision (licensing register).
 */
import T from "@/oc/lib/data/sam/cmam-2016-tables.json";

type Row = number[];
type Band = (number | null)[];
const SAM_T = T as unknown as Record<"a54" | "a55" | "a56" | "a57" | "a58" | "a59" | "a510", Row[]> & { t22: Band[] };

export const REF = { text: "Ministry of Health (MOH). 2016. Guidelines for Community-Based Management of Acute Malnutrition. 2nd Edition. Lilongwe, Malawi: MOH." };
interface Milk { n: string; kcal: number; prot: number; pg: number }
export const MILK: Record<"F75" | "F100" | "F100D", Milk> = {
  F75: { n: "F-75", kcal: 75, prot: 0.9, pg: 141 },
  F100: { n: "F-100", kcal: 100, prot: 2.9, pg: 141 },
  F100D: { n: "F-100-Diluted", kcal: 74, prot: 2.1, pg: 141 },
};
export const RUTF = { kcal: 500, prot: 12.5, g: 92, pg: 142 };
const FEEDS: Record<string, number> = { "2": 12, "3": 8, "4": 6 };
export const PHASES = [["stab", "Stabilisation (Phase 1)"], ["trans", "Transition"], ["rehab", "Rehabilitation (Phase 2)"]] as const;
export type SamPhase = (typeof PHASES)[number][0];

const p = (n: number) => "CMAM 2016, p. " + n;
const r0 = (x: number) => Math.round(x), r1 = (x: number) => Math.round(x * 10) / 10, r5 = (x: number) => Math.round(x / 5) * 5;
const isN = (x: unknown): x is number => typeof x === "number" && isFinite(x);
/** Nearest 0.2 kg row of a weight table (ties go to the lower weight). */
function nearest(tab: Row[], w: number): Row {
  let best: { r: Row; d: number } | null = null;
  for (const r of tab) { const d = Math.abs(r[0]! - w); if (best === null || d < best.d - 1e-9) best = { r, d }; }
  return best!.r;
}
const inTable = (tab: Row[], w: number) => w >= tab[0]![0]! - 0.1 - 1e-9 && w <= tab[tab.length - 1]![0]! + 0.1 + 1e-9;
/** Infant weight bands (weight read to 0.1 kg). */
function band(tab: Row[], w: number): Band | null {
  const x = Math.round(w * 10) / 10;
  return (tab as Band[]).find((b) => (b[0] === null ? x <= b[1]! + 1e-9 : x >= b[0]! - 1e-9 && x <= b[1]! + 1e-9)) ?? null;
}
const bandTxt = (b: Band) => (b[0] === null ? "up to " + b[1] + " kg" : b[0] + "-" + b[1] + " kg");
const t22 = (w: number) => SAM_T.t22.find((b) => (b[1] === null ? w >= b[0]! : w >= b[0]! && w < b[1]! + 0.1 - 1e-9)) ?? null;
const supply = (m: Milk, ml: number) => ({ kcal: (ml * m.kcal) / 100, prot: (ml * m.prot) / 100 });

export interface SamInput {
  ageDays?: number | null;
  weightKg?: number | null;
  oedema?: boolean;
  grade?: "" | "+" | "++" | "+++";
  phase?: SamPhase | "";
  freq?: "2" | "3" | "4" | "";
  prod?: "rutf" | "f100" | "";
  breastfed?: "yes" | "no" | "";
  day1Kg?: number | null;
}
interface Target { low: number; high: number; perKg: [number, number]; basis: string }
export interface SamPlan {
  ok: boolean;
  ref: typeof REF;
  phase: string;
  phaseLabel?: string;
  steps: string[];
  notes: string[];
  cautions: string[];
  missing: string[];
  energy: Target | null;
  protein: Target | null;
  fluid: { mlPerDay: number; perKg: number; basis: string } | null;
  feed: { ml: number; dailyMl: number; minDailyMl?: number; dailyMlMax?: number } | null;
  rutf: { perDay: number; perWeek: number; band: Band | null } | null;
  schedule: string[];
  error?: string | null;
  oedema?: boolean;
  grade?: string;
  group?: "over15" | "infant" | "child";
  product?: Milk | { n: string };
  feedsPerDay?: number | string;
  interval?: string;
  tableRow?: { annex: string; page: number; kg: number | string };
  setting?: string;
  range?: { min: number; max: number; dmin: number; dmax: number };
  breastfed?: boolean;
}

export function samPlan(o: SamInput): SamPlan {
  const S: SamPlan = { ok: false, ref: REF, phase: o.phase || "stab", steps: [], notes: [], cautions: [], missing: [], energy: null, protein: null, fluid: null, feed: null, rutf: null, schedule: [] };
  S.phaseLabel = (PHASES.find((x) => x[0] === S.phase) ?? PHASES[0])[1];
  const w0 = o.weightKg;
  if (!isN(w0) || !(w0 > 0)) { S.error = "Enter weight to calculate SAM feeds."; S.missing.push("Weight"); return S; }
  if (!isN(o.ageDays)) { S.error = "Age is needed (date of birth and assessment date)."; S.missing.push("Age"); return S; }
  const months = o.ageDays / 30.4375, years = o.ageDays / 365.25, oed = !!(o.grade || o.oedema);
  S.oedema = oed; S.grade = o.grade || "";
  if (years > 15) { S.group = "over15"; S.error = "The CMAM inpatient feeding protocol covers children 6 months to 15 years (p. 89). For older patients use the adolescent and adult guideline and enter targets yourself."; return S; }
  S.group = months < 6 || w0 < 3 ? "infant" : "child";
  return S.group === "infant" ? infant(S, o, w0, oed) : child(S, o, w0, oed);
}

function stabRef(w: number, sev: boolean) {
  const tab = sev ? SAM_T.a55 : SAM_T.a54;
  if (!inTable(tab, w)) return null;
  const r = nearest(tab, w);
  return `${sev ? "Annex 5-5" : "Annex 5-4"}, ${r[0]} kg: ${r[2]} ml every 3 hours or ${r[3]} ml every 4 hours`;
}

function child(S: SamPlan, o: SamInput, w0: number, oed: boolean): SamPlan {
  const ph = S.phase;
  if (ph === "stab") {
    if (o.oedema && !o.grade) { S.error = "Choose the oedema grade (+, ++ or +++): severe oedema (+++) uses a different F-75 table."; S.missing.push("Oedema grade"); return S; }
    const sev = o.grade === "+++";
    const w = isN(o.day1Kg) && o.day1Kg > 0 ? o.day1Kg : w0;
    const freq = o.freq && FEEDS[o.freq] ? o.freq : "2", n = FEEDS[freq]!;
    const mlkg = sev ? 100 : 130, tab = sev ? SAM_T.a55 : SAM_T.a54, an = sev ? "Annex 5-5" : "Annex 5-4", apg = sev ? 134 : 133;
    S.product = MILK.F75; S.feedsPerDay = n; S.interval = freq + "-hourly";
    S.steps.push(`Stabilisation: F-75, 100 kcal/kg/day and protein 1-1.5 g/kg/day; liquid ${mlkg} ml/kg/day${sev ? " (severe oedema)" : " (no severe oedema)"} (${p(100)}).`);
    if (o.grade === "+" || o.grade === "++") S.cautions.push("Oedema " + o.grade + ": the guideline reduces liquid to 100 ml/kg/day only for severe oedema (p. 100), so the 130 ml/kg/day table (Annex 5-4) is used. Confirm with your unit protocol.");
    S.steps.push(`Weight used: ${w} kg${w !== w0 ? " (day 1 weight)" : ""}. Use the day 1 weight for the whole stabilisation phase, even if weight changes (${p(100)}).`);
    let perFeed: number, daily: number, min80: number;
    if (inTable(tab, w)) {
      const r = nearest(tab, w), col = freq === "2" ? 1 : freq === "3" ? 2 : 3;
      perFeed = r[col]!; daily = r[4]!; min80 = r[5]!;
      S.tableRow = { annex: an, page: apg, kg: r[0]! };
      S.steps.push(`${an} (${p(apg)}), row ${r[0]} kg: ${perFeed} ml F-75 every ${freq} hours (${n} feeds); daily total ${daily} ml; 80% of daily total (minimum) ${min80} ml.`);
    } else {
      daily = r0(mlkg * w); perFeed = r5(daily / n); min80 = r5(daily * 0.8);
      S.steps.push(`${w} kg is outside ${an} (${tab[0]![0]}-${tab[tab.length - 1]![0]} kg): calculated from ${mlkg} ml/kg/day = ${daily} ml/day, / ${n} feeds = ${perFeed} ml per feed (rounded to 5 ml as in the annex); 80% minimum ${min80} ml.`);
      S.cautions.push(`Weight outside the ${an} look-up table: volumes calculated from ${mlkg} ml/kg/day. Check them.`);
    }
    S.feed = { ml: perFeed, dailyMl: daily, minDailyMl: min80 };
    const sp = supply(MILK.F75, daily);
    S.energy = { low: r0(100 * w), high: r0(100 * w), perKg: [100, 100], basis: `100 kcal/kg/day x ${w} kg (${p(100)})` };
    S.protein = { low: r1(1 * w), high: r1(1.5 * w), perKg: [1, 1.5], basis: `1-1.5 g/kg/day x ${w} kg (${p(100)})` };
    S.fluid = { mlPerDay: r0(mlkg * w), perKg: mlkg, basis: `${mlkg} ml/kg/day (${p(100)})` };
    S.steps.push(`The F-75 volume supplies ${r0(sp.kcal)} kcal and ${r1(sp.prot)} g protein a day (F-75: 75 kcal and 0.9 g protein per 100 ml, ${p(141)}).`);
    S.schedule = [`F-75 ${perFeed} ml every ${freq} hours, day and night (${n} feeds).`, "Breastfed children: breast milk on demand before F-75 (p. 100)."];
    S.notes.push(
      "Give 2-hourly feeds for at least the first day. With little or no vomiting, moderate diarrhoea (< 5 watery stools a day) and most feeds finished, change to 3-hourly; after a day on 3-hourly, change to 4-hourly if the same holds (Annex 5-4/5-5 notes, pp. 133-134).",
      "Feed by cup and saucer. Use a nasogastric tube only if the child takes < 80% of the feed at two consecutive feeds, or for the other reasons on p. 101; only in stabilisation (pp. 100-101).",
      "Vomiting: estimate the amount vomited and offer it again; if vomiting continues, give half the amount twice as often (p. 101).",
      "Children on F-75 should not gain weight (p. 93). Move to transition when appetite returns, oedema is subsiding (+++ reduced to ++ or less) and there are no serious medical problems (p. 102).",
    );
    S.ok = true; return S;
  }
  if (ph === "trans") {
    const prod = o.prod === "f100" ? "f100" : "rutf";
    S.energy = { low: r0(150 * w0), high: r0(150 * w0), perKg: [150, 150], basis: `150 kcal/kg/day x ${w0} kg (${p(102)})` };
    S.steps.push(`Transition: energy about one-third higher than stabilisation, 150 kcal/kg/day (${p(102)}).`);
    if (prod === "rutf") {
      S.product = { n: "RUTF" };
      const b = t22(w0);
      if (b) {
        S.rutf = { perDay: b[2]!, perWeek: b[3]!, band: b };
        S.steps.push(`RUTF: give the full day's amount from Table 22 (${p(103)}; table ${p(74)}-${75}): ${b[1] === null ? b[0] + " kg and above" : b[0] + "-" + b[1] + " kg"} = ${b[2]} packets a day (92 g, 500 kcal each).`);
      } else {
        S.cautions.push("Table 22 starts at 3.5 kg: no RUTF ration is listed for this weight. Enter the amount yourself.");
        S.steps.push("RUTF: weight below Table 22 (starts at 3.5 kg).");
      }
      const st = stabRef(w0, oed && o.grade === "+++");
      S.steps.push(`F-75 alongside RUTF: every 3-4 hours, the same F-75 amount as in stabilisation${st ? ` (${st})` : ""}. Halve the F-75 when the child finishes 50% of the RUTF; stop F-75 when the child finishes 75-100% of the daily RUTF (${p(103)}).`);
      S.protein = null;
      S.notes.push(`The guideline gives no protein target for the transition phase. The full RUTF ration supplies ${S.rutf ? r1(S.rutf.perDay * RUTF.prot) + " g protein a day (12.5 g per packet, p. 142)" : "protein according to the amount given"}; enter a protein target if you need one.`);
      S.schedule = [
        S.rutf ? `RUTF: ${S.rutf.perDay} packets for the day, as small frequent feeds every 4 hours (5-6 times a day). Check the amount eaten 5 times a day.` : "RUTF: amount to be entered by the clinician.",
        `F-75 every 3-4 hours at the stabilisation amount${st ? " (" + st + ")" : ""}, reduced as RUTF intake rises.`,
        "Breast milk on demand before RUTF; plenty of clean water during and after RUTF feeds (p. 103).",
      ];
      S.notes.push("Refer to OTP when the child takes more than 75% of the daily RUTF, oedema is reduced to ++ or +, complications are resolving and the child is alert (pp. 103-104).");
    } else {
      S.product = MILK.F100;
      const freq = o.freq === "4" ? "4" : "3", n = FEEDS[freq]!;
      S.feedsPerDay = n; S.interval = freq + "-hourly";
      let perFeed: number, daily: number;
      const tab = SAM_T.a56;
      if (inTable(tab, w0)) {
        const r = nearest(tab, w0);
        perFeed = freq === "3" ? r[1]! : r[3]!; daily = r[5]!;
        S.tableRow = { annex: "Annex 5-6", page: 135, kg: r[0]! };
        S.steps.push(`F-100 (children who cannot take RUTF): Annex 5-6 (${p(135)}), row ${r[0]} kg, minimum column (150 ml/kg/day = 150 kcal/kg/day): ${perFeed} ml every ${freq} hours; ${daily} ml a day.`);
        if (r[0] === 9.6) S.cautions.push("Annex 5-6, 9.6 kg row: the printed minimum values (145 ml per 3-hourly feed, 1,140 ml a day) do not match 150 ml/kg/day (about 180 ml and 1,440 ml). Confirm the volume before use.");
      } else {
        daily = r0(150 * w0); perFeed = r5(daily / n);
        S.steps.push(`${w0} kg is outside Annex 5-6 (2.0-10.0 kg): 150 ml/kg/day = ${daily} ml, / ${n} feeds = ${perFeed} ml per feed.`);
        S.cautions.push("Weight outside the Annex 5-6 look-up table: volume calculated from 150 ml/kg/day. Check it.");
      }
      S.cautions.push("The transition text (p. 103) also says \"130 ml of F-100 (150 kcal) per kg\" and that feed volume stays as in stabilisation. 130 ml of F-100 gives 130 kcal, not 150. OfficialCare uses the Annex 5-6 minimum (150 ml/kg/day), which matches the 150 kcal/kg/day target (p. 104). Confirm with your unit protocol.");
      S.feed = { ml: perFeed, dailyMl: daily };
      const sp = supply(MILK.F100, daily);
      S.protein = { low: r1(sp.prot), high: r1(sp.prot), perKg: [r1(sp.prot / w0), r1(sp.prot / w0)], basis: `protein in ${daily} ml F-100 (2.9 g per 100 ml, ${p(141)}); the guideline sets no separate protein target` };
      S.schedule = [`F-100 ${perFeed} ml every ${freq} hours (${n} feeds), same timing as stabilisation (p. 103).`, "Breast milk on demand before F-100. Never force-feed."];
      S.notes.push("Move to inpatient rehabilitation when the child takes all the F-100 prescribed for transition (150 kcal/kg/day), oedema is ++ or less and complications are resolving (p. 104).");
    }
    S.notes.push("Return to stabilisation if: weight gain > 10 g/kg/day with rising respiratory rate, increasing oedema, rapid liver enlargement, fluid overload, tense abdominal distension, need for IV infusion or NG feeding, or refeeding diarrhoea with weight loss (p. 104).");
    S.ok = true; return S;
  }
  // rehabilitation
  const prod = o.prod === "f100" ? "f100" : "rutf";
  S.energy = { low: r0(200 * w0), high: r0(200 * w0), perKg: [200, 200], basis: `200 kcal/kg/day x ${w0} kg (${prod === "rutf" ? p(74) : p(105)})` };
  if (prod === "rutf") {
    S.product = { n: "RUTF" }; S.setting = "Outpatient (OTP)";
    const b = t22(w0);
    S.steps.push(`Rehabilitation in OTP: RUTF 200 kcal/kg/day (${p(74)}).`);
    let perDay: number;
    if (b) {
      perDay = b[2]!; S.rutf = { perDay: b[2]!, perWeek: b[3]!, band: b };
      S.steps.push(`Table 22 (${p(74)}-75), ${b[1] === null ? b[0] + " kg and above" : b[0] + "-" + b[1] + " kg"}: ${b[2]} packets a day, ${b[3]} packets a week (92 g packets, 500 kcal each).`);
    } else {
      perDay = Math.round(((200 * w0) / RUTF.kcal) * 4) / 4; S.rutf = { perDay, perWeek: Math.ceil(perDay * 7), band: null };
      S.steps.push(`${w0} kg is below Table 22 (starts at 3.5 kg): 200 kcal/kg/day x ${w0} kg / 500 kcal per packet = ${perDay} packets a day (to the nearest quarter).`);
      S.cautions.push("Weight below Table 22: RUTF amount calculated from 200 kcal/kg/day. Check it.");
    }
    S.protein = { low: r1(perDay * RUTF.prot), high: r1(perDay * RUTF.prot), perKg: [r1((perDay * RUTF.prot) / w0), r1((perDay * RUTF.prot) / w0)], basis: `protein in ${perDay} RUTF packets (12.5 g each, ${p(142)}); the guideline sets no separate protein target` };
    S.schedule = [
      `RUTF: ${perDay} packets a day${S.rutf.perWeek ? ", " + S.rutf.perWeek + " a week" : ""}. Small amounts, about every 3 hours during the day. Twin: double ration (p. 74).`,
      "Finish the daily RUTF before any other food, except breast milk; breast milk on demand before RUTF.",
      "Plenty of safe drinking water while eating RUTF. Do not mix RUTF with liquids or other food (p. 75).",
    ];
    S.notes.push("Weekly OTP visits: MUAC, weight, oedema, appetite test; return empty packets (p. 75). No extra vitamin A, iron/folic acid or zinc: RUTF contains them (p. 74).");
  } else {
    S.product = MILK.F100; S.setting = "Inpatient (NRU)";
    const n = 6; S.feedsPerDay = n; S.interval = "4-hourly";
    const daily = r0(200 * w0), target = r5(daily / n);
    S.steps.push(`Inpatient rehabilitation (children who cannot take RUTF): F-100 200 ml (200 kcal)/kg/day, four-hourly feeds (${p(105)}): ${daily} ml a day, about ${target} ml per feed.`);
    const tab = SAM_T.a56;
    if (inTable(tab, w0)) {
      const r = nearest(tab, w0);
      S.range = { min: r[3]!, max: r[4]!, dmin: r[5]!, dmax: r[6]! }; S.tableRow = { annex: "Annex 5-6", page: 135, kg: r[0]! };
      S.steps.push(`Annex 5-6 (${p(135)}), row ${r[0]} kg: ${r[3]}-${r[4]} ml per 4-hourly feed (${r[5]}-${r[6]} ml a day).`);
      if (r[0] === 9.6) S.cautions.push("Annex 5-6, 9.6 kg row: the printed daily minimum (1,140 ml) does not match 150 ml/kg/day (1,440 ml). Confirm before use.");
    }
    S.feed = { ml: target, dailyMl: daily };
    const sp = supply(MILK.F100, daily);
    S.protein = { low: r1(sp.prot), high: r1(sp.prot), perKg: [r1(sp.prot / w0), r1(sp.prot / w0)], basis: `protein in ${daily} ml F-100 (2.9 g per 100 ml, ${p(141)}); the guideline sets no separate protein target` };
    S.schedule = [
      `F-100 about ${target} ml every 4 hours (6 feeds)${S.range ? `; range ${S.range.min}-${S.range.max} ml per feed` : ""}.`,
      "After the feed, offer more if the child finishes quickly: the child may take as much F-100 as wanted (p. 105).",
      "Breast milk on demand before F-100. Feed by cup and saucer.",
    ];
    S.notes.push("Iron: start 3 mg/kg/day after 2 days on F-100; no iron in stabilisation or with RUTF (p. 100).", "Aim for weight gain > 10 g/kg/day (p. 105).");
  }
  S.ok = true; return S;
}

function infant(S: SamPlan, o: SamInput, w: number, oed: boolean): SamPlan {
  S.steps.push(`Infant pathway: under 6 months, or over 6 months and under 3.0 kg (${p(115)}). Always inpatient care; RUTF is not suitable under 6 months (${p(115)}).`);
  const bf = o.breastfed;
  if (bf !== "yes" && bf !== "no") { S.error = "Choose whether the infant is breastfed: the protocol differs."; S.missing.push("Breastfed"); return S; }
  S.breastfed = bf === "yes"; S.feedsPerDay = 8; S.interval = "3-hourly";
  if (S.breastfed) {
    S.steps.push(`Breastfed infant: breastfeed every 3 hours for at least 20 minutes; give therapeutic milk 30 minutes to 1 hour after a breastfeed, by supplementary suckling (${p(116)}).`);
    S.notes.push("The energy and protein the infant gets from breast milk are not known, so OfficialCare sets no total energy or protein target here. Enter targets if you need them.");
    if (oed) {
      S.product = MILK.F75; S.error = null;
      S.steps.push(`With oedema: F-75, then change to F-100-Diluted when the oedema has resolved (${p(116)}).`);
      S.cautions.push("The guideline gives no F-75 amount for breastfed infants with oedema. Enter the volume yourself.");
      S.schedule = ["Breastfeed every 3 hours for at least 20 minutes.", "F-75 by supplementary suckling: volume set by the clinician."];
      S.ok = true; S.feed = null; return S;
    }
    S.product = MILK.F100D;
    const b = band(SAM_T.a57, w);
    S.steps.push(`F-100-Diluted 130 ml/kg/day in 8 feeds (every 3 hours) (${p(116)}).`);
    if (b) {
      S.feed = { ml: b[2]!, dailyMl: b[2]! * 8 }; S.tableRow = { annex: "Annex 5-7", page: 136, kg: bandTxt(b) };
      S.steps.push(`Annex 5-7 (${p(136)}), ${bandTxt(b)}: ${b[2]} ml per feed (${b[2]! * 8} ml a day).`);
      if (b[0] === null) S.cautions.push("Annex 5-7 prints this first band as \"≥ 1.2 kg\"; read with the next band (1.3-1.5 kg) it means 1.2 kg or less.");
    } else {
      const d = r0(130 * w);
      S.feed = { ml: r5(d / 8), dailyMl: d };
      S.steps.push(`${w} kg is outside Annex 5-7 (up to 4.4 kg): 130 ml/kg/day = ${d} ml, / 8 feeds = ${r5(d / 8)} ml per feed.`);
      S.cautions.push("Weight outside Annex 5-7: volume calculated from 130 ml/kg/day. Check it.");
    }
    const sp = supply(MILK.F100D, S.feed.dailyMl);
    S.steps.push(`The F-100-Diluted supplies ${r0(sp.kcal)} kcal and ${r1(sp.prot)} g protein a day on top of breast milk (74 kcal and 2.1 g protein per 100 ml, ${p(141)}).`);
    S.schedule = ["Breastfeed every 3 hours for at least 20 minutes (more if the infant wants).", `F-100-Diluted ${S.feed.ml} ml by supplementary suckling, 30-60 minutes after the breastfeed (8 feeds a day).`];
    S.notes.push(
      "Do not increase the amount as the infant gains weight. If the infant loses weight for 3 days, is hungry and takes it all, add 5 ml per feed (p. 116).",
      "When the infant gains at least 10 g/day for 3 days: reduce by one quarter, then after 2-3 days to half; stop if gain continues; go back to 75% for 2-3 days if gain stops (p. 117).",
      "Mother: MUAC check (SFP if < 22.0 cm), at least 2,500 kcal and 2 litres of water a day, vitamin A 200,000 IU if within 8 weeks postpartum (p. 119).",
    );
    S.ok = true; return S;
  }
  // not breastfed
  let tab: Row[], an: string, pg: number, prod: Milk, txt: string;
  const ph = S.phase;
  if (ph === "stab") { prod = oed ? MILK.F75 : MILK.F100D; tab = SAM_T.a58; an = "Annex 5-8"; pg = 136; txt = `Stabilisation: ${oed ? "oedema, so F-75" : "wasting, so F-100-Diluted"}; never full-strength F-100 under 6 months (${p(120)}).`; }
  else if (ph === "trans") { prod = MILK.F100D; tab = SAM_T.a59; an = "Annex 5-9"; pg = 137; txt = `Transition: F-100-Diluted only; volume one-third more than in stabilisation (${p(121)}).`; }
  else { prod = MILK.F100D; tab = SAM_T.a510; an = "Annex 5-10"; pg = 137; txt = `Rehabilitation: F-100-Diluted only; twice the stabilisation volume per feed, 6-8 feeds a day (${p(122)}).`; }
  S.product = prod; S.steps.push("Infant not breastfed. " + txt);
  const b = band(tab, w);
  if (!b) { S.error = `${w} kg is outside ${an} (up to 4.4 kg): the guideline gives no volume for this weight. Enter the feed and targets yourself.`; S.cautions.push(S.error); return S; }
  S.tableRow = { annex: an, page: pg, kg: bandTxt(b) };
  const n = ph === "rehab" ? [6, 8] : [8, 8];
  S.feedsPerDay = ph === "rehab" ? "6-8" : 8; S.interval = ph === "rehab" ? "6-8 feeds a day" : "3-hourly";
  S.feed = { ml: b[2]!, dailyMl: b[2]! * n[0]!, dailyMlMax: b[2]! * n[1]! };
  S.steps.push(`${an} (${p(pg)}), ${bandTxt(b)}: ${b[2]} ml ${prod.n} per feed, ${ph === "rehab" ? "6 to 8 feeds a day (" + b[2]! * 6 + "-" + b[2]! * 8 + " ml)" : "8 feeds a day, every 3 hours (" + b[2]! * 8 + " ml)"}.`);
  const lo = supply(prod, b[2]! * n[0]!), hi = supply(prod, b[2]! * n[1]!);
  S.energy = { low: r0(lo.kcal), high: r0(hi.kcal), perKg: [r0(lo.kcal / w), r0(hi.kcal / w)], basis: `energy in the prescribed ${prod.n} (${prod.kcal} kcal per 100 ml, ${p(141)})` };
  S.protein = { low: r1(lo.prot), high: r1(hi.prot), perKg: [r1(lo.prot / w), r1(hi.prot / w)], basis: `protein in the prescribed ${prod.n} (${prod.prot} g per 100 ml, ${p(141)})` };
  S.notes.push("For infants the guideline gives feed volumes, not energy or protein targets: the targets shown are what the prescribed feed supplies.");
  S.schedule = [`${prod.n} ${b[2]} ml per feed, ${ph === "rehab" ? "6-8 feeds a day" : "every 3 hours, day and night (8 feeds)"}.`, "Feed by cup and saucer, or by NG tube (drip, not pumped) when needed in stabilisation (p. 120)."];
  if (ph === "stab") S.notes.push("Move to transition when appetite returns and oedema is lessening (+++ stays in stabilisation until ++) (p. 121).");
  if (ph === "trans") S.notes.push("Move to rehabilitation when the infant takes at least 90% of the transition feed, oedema has gone, after at least 2 days in transition (if wasted), with no other medical problems (p. 121).");
  if (ph === "rehab") S.notes.push("Discharge: weight-for-length z ≥ -2 and no oedema for 2 consecutive weeks, clinically well (p. 122).");
  S.notes.push("F-100-Diluted: 1 packet F-100 (114 g) in 675 ml water; or 35 ml water added to 100 ml prepared F-100 (135 ml) (pp. 117, 120).");
  S.ok = true; return S;
}

/** Text lines for the printable summary. */
export function samLines(S: SamPlan | null | undefined): string[] {
  if (!S) return [];
  const L = ["# SAM therapeutic feeding (Malawi CMAM Guidelines 2016)"];
  if (!S.ok) { L.push(S.error || "Not calculated.", ""); return L; }
  L.push("Phase: " + S.phaseLabel + (S.setting ? " | " + S.setting : "") + (S.group === "infant" ? " | infant pathway" + (S.breastfed ? " (breastfed)" : " (not breastfed)") : "") + " | product: " + (S.product ? S.product.n : "-"));
  S.schedule.forEach((x) => L.push("- " + x));
  S.steps.forEach((x) => L.push("   " + x));
  if (S.energy) L.push(`Energy target: ${S.energy.low === S.energy.high ? S.energy.low : S.energy.low + "-" + S.energy.high} kcal/day (${S.energy.basis})`);
  if (S.protein) L.push(`Protein: ${S.protein.low === S.protein.high ? S.protein.low : S.protein.low + "-" + S.protein.high} g/day (${S.protein.basis})`);
  if (S.fluid) L.push(`Liquid: ${S.fluid.mlPerDay} ml/day (${S.fluid.basis})`);
  S.cautions.forEach((x) => L.push("Caution: " + x));
  S.notes.forEach((x) => L.push("Note: " + x));
  L.push("");
  return L;
}


