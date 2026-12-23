/**
 * Meal-plan generator (MFCT foods only), ported unchanged from the original
 * app. Templates use cooked/as-eaten MFCT entries; tags drive restriction
 * filters. Portion limits are practical bounds chosen by OfficialCare, not
 * clinical values. Runs in the browser; plans are never stored.
 * One deliberate change from the original: a blank age is treated as adult
 * (the original gave toddler portions when age was blank).
 */
import { itemNutrients, type CustomFood, type Food, type RecallRow, SUM_CODES } from "./engine";
import { WF_VERSION } from "@/oc/lib/clinical/paediatric/care";

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export interface Template { name: string; staple: string; protein: string | null; extras: [string, number][]; tags: string[] }
const T = (name: string, staple: string, protein: string | null, extras: [string, number][], tags: string[]): Template => ({ name, staple, protein, extras: extras || [], tags });
export type Slot = "breakfast" | "main" | "snack";
export const TEMPL: Record<Slot, Template[]> = {
  breakfast: [
    T("Phala (maize porridge with groundnut flour) with boiled egg", "MW01_0030", "MW03_0013", [], ["egg", "groundnut"]),
    T("Bread with peanut butter and milk", "MW01_0004", "MW03_0059", [["MW02_0016", 15]], ["dairy", "groundnut", "wheat"]),
    T("Boiled sweet potato with milk", "MW01_0066", "MW03_0059", [], ["dairy"]),
    T("Boiled cassava with boiled groundnuts", "MW01_0010", "MW02_0015", [], ["groundnut"]),
    T("Cooked oats with milk", "MW01_0042", "MW03_0059", [], ["dairy"]),
  ],
  main: [
    T("Nsima with cowpeas (khobwe) and pumpkin leaves", "MW01_0031", "MW02_0008", [["MW04_0018", 75]], ["legume"]),
    T("Nsima with beef stew and Chinese cabbage", "MW01_0031", "MW03_0002", [["MW04_0003", 75]], ["meat"]),
    T("Rice with chicken stew and tomato", "MW01_0057", "MW03_0010", [["MW04_0036", 50]], ["meat"]),
    T("Nsima with green pigeon peas (nandolo) and amaranth (bonongwe)", "MW01_0031", "MW02_0018", [["MW04_0010", 75]], ["legume"]),
    T("Nsima with usipa stew (groundnut flour) and cassava leaves", "MW01_0031", "MW03_0055", [["MW04_0013", 75]], ["fish", "groundnut"]),
    T("Nsima with grilled chambo and okra stew", "MW01_0031", "MW03_0030", [["MW04_0029", 75]], ["fish"]),
    T("Nsima with boiled eggs and pumpkin leaves stew", "MW01_0031", "MW03_0013", [["MW04_0033", 75]], ["egg"]),
    T("Boiled plantain (matochi) with usipa stew", "MW01_0048", "MW03_0055", [], ["fish", "groundnut"]),
  ],
  snack: [
    T("Banana", "MW05_0004", null, [], []), T("Boiled groundnuts", "MW02_0015", null, [], ["groundnut"]), T("Milk", "MW03_0059", null, [], ["dairy"]),
    T("Mango", "MW05_0016", null, [], []), T("Boiled egg", "MW03_0013", null, [], ["egg"]), T("Avocado", "MW05_0002", null, [], []),
    T("Boiled sweet potato", "MW01_0066", null, [], []), T("Boiled green maize (dowe)", "MW01_0040", null, [], []), T("Orange", "MW05_0018", null, [], []),
  ],
};
export const PATTERNS: Record<string, [string, Slot, number][]> = {
  "3": [["Breakfast", "breakfast", 0.3], ["Lunch", "main", 0.35], ["Dinner", "main", 0.35]],
  "3+2": [["Breakfast", "breakfast", 0.25], ["Mid-morning snack", "snack", 0.1], ["Lunch", "main", 0.25], ["Afternoon snack", "snack", 0.1], ["Dinner", "main", 0.3]],
  "3+3": [["Breakfast", "breakfast", 0.2], ["Mid-morning snack", "snack", 0.1], ["Lunch", "main", 0.25], ["Afternoon snack", "snack", 0.1], ["Dinner", "main", 0.25], ["Evening snack", "snack", 0.1]],
};

export interface Prefs { noMeat?: boolean; noFish?: boolean; noEgg?: boolean; noDairy?: boolean; noGroundnut?: boolean; avoid?: string }
export interface PlanItem { src: "mfct"; code: string; grams: number }
export interface PlanMeal { name: string; slot: Slot; share: number; variant: number; template?: string; items: PlanItem[]; note?: string }
export interface Plan { pattern: string; seed: number; meals: PlanMeal[]; targets: { energyKcal: number; proteinG: number }; generatedAt: string; wfVersion: string }
export interface PlanRequest { energyKcal: number | null; proteinG: number | null; pattern: string; prefs?: Prefs; ageYears?: number | null; ageMonths?: number | null; contextKey?: string | null; seed?: number }
export type PlanResult = { ok: false; error: string } | { ok: true; plan: Plan; flags: string[] };

type Lookup = (code: string) => Food | undefined;

export function createMealPlanner(foodByCode: Lookup) {
  function bounds(ageYears: number | null | undefined): [number, number, number] {
    if (!isNum(ageYears) || ageYears >= 19) return [700, 250, 300];
    if (ageYears < 2) return [200, 60, 150];
    if (ageYears < 6) return [350, 100, 200];
    if (ageYears < 12) return [500, 150, 250];
    return [650, 200, 300];
  }
  const v100 = (code: string, k: string) => { const f = foodByCode(code); const v = f && f.nutrients[k]; return v && v.value !== null ? v.value : 0; };
  const r5 = (x: number) => Math.max(5, Math.round(x / 5) * 5);
  function blocked(t: Template, prefs?: Prefs) {
    const P = prefs || {}, tags = t.tags;
    if (P.noMeat && tags.includes("meat")) return true;
    if (P.noFish && tags.includes("fish")) return true;
    if (P.noEgg && tags.includes("egg")) return true;
    if (P.noDairy && tags.includes("dairy")) return true;
    if (P.noGroundnut && tags.includes("groundnut")) return true;
    const terms = (P.avoid || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (!terms.length) return false;
    const codes = [t.staple, t.protein, ...t.extras.map((e) => e[0])].filter(Boolean) as string[];
    return codes.some((c) => { const f = foodByCode(c)!; const hay = (f.name + " " + f.localNames.join(" ") + " " + t.name).toLowerCase(); return terms.some((x) => hay.includes(x)); });
  }
  /** Fit one meal: solve staple and protein-food grams so energy and protein approach the meal's share (Gauss-Seidel, clamped). */
  function fitMeal(t: Template, Et: number, Pt: number, ageYears: number | null | undefined): { code: string; grams: number }[] {
    const [smax, pmax, snmax] = bounds(ageYears);
    // Deviation from the original: a blank age is treated as adult. The original compared null < 6
    // (true in JavaScript), so a blank age gave toddler portions.
    const age = isNum(ageYears) ? ageYears : 99;
    const ex = t.extras.map(([c, g]) => ({ code: c, grams: age < 6 ? Math.round(g * 0.5) : g }));
    const Ex = ex.reduce((a, e) => a + (v100(e.code, "ENERGY_KCAL") * e.grams) / 100, 0), Px = ex.reduce((a, e) => a + (v100(e.code, "PROT") * e.grams) / 100, 0);
    if (!t.protein) { const e = v100(t.staple, "ENERGY_KCAL") / 100; const g = Math.min(snmax, Math.max(20, e > 0 ? Et / e : 0)); return [{ code: t.staple, grams: r5(g) }]; }
    const es = v100(t.staple, "ENERGY_KCAL") / 100, ps = v100(t.staple, "PROT") / 100, ep = v100(t.protein, "ENERGY_KCAL") / 100, pp = v100(t.protein, "PROT") / 100;
    let s = 0, p = 0;
    const pmin = age < 2 ? 15 : age < 6 ? 20 : age < 12 ? 30 : 40, smin = age < 2 ? 30 : age < 6 ? 50 : 80;
    for (let k = 0; k < 6; k++) {
      p = Math.min(pmax, Math.max(pmin, pp > 0 ? (Pt - Px - ps * s) / pp : pmin));
      s = Math.min(smax, Math.max(smin, es > 0 ? (Et - Ex - ep * p) / es : smin));
    }
    return [{ code: t.staple, grams: r5(s) }, { code: t.protein, grams: r5(p) }, ...ex];
  }
  const eligible = (slot: Slot, prefs?: Prefs) => TEMPL[slot].filter((t) => !blocked(t, prefs));
  function buildMeal(name: string, slot: Slot, share: number, targets: Plan["targets"], prefs: Prefs | undefined, ageYears: number | null | undefined, variant: number): PlanMeal {
    const list = eligible(slot, prefs);
    if (!list.length) return { name, slot, share, items: [], variant: 0, note: "No template fits the restrictions for this meal: add foods manually." };
    const t = list[((variant % list.length) + list.length) % list.length]!;
    return { name, slot, share, variant, template: t.name, items: fitMeal(t, targets.energyKcal * share, targets.proteinG * share, ageYears).map((x) => ({ src: "mfct" as const, code: x.code, grams: x.grams })) };
  }
  const mealPE = (m: PlanMeal) => m.items.reduce((a, it) => [a[0]! + (v100(it.code, "ENERGY_KCAL") * it.grams) / 100, a[1]! + (v100(it.code, "PROT") * it.grams) / 100], [0, 0]);
  /**
   * Day-level protein balance (OfficialCare addition, not in the original app). Snacks are sized for
   * energy only, so the day's protein could miss the target. The shortfall or excess is shared out
   * over the meals that have a protein food, in proportion to their share, and those meals are
   * re-fitted (energy share unchanged). Portion limits still apply, so the result is reported, not forced.
   */
  function balanceProtein(meals: PlanMeal[], targets: Plan["targets"], ageYears: number | null | undefined, only?: number) {
    for (let pass = 0; pass < 3; pass++) {
      const dayP = meals.reduce((a, m) => a + mealPE(m)[1]!, 0), gap = targets.proteinG - dayP;
      if (Math.abs(gap) <= targets.proteinG * 0.03) return;
      const adj = meals.map((m, i) => ({ m, i, t: m.slot && m.template ? TEMPL[m.slot].find((x) => x.name === m.template) : undefined })).filter((x) => x.t?.protein && (only == null || x.i === only));
      const shareSum = adj.reduce((a, x) => a + x.m.share, 0);
      if (!adj.length || !shareSum) return;
      for (const x of adj) {
        const curP = mealPE(x.m)[1]!, Pt = Math.max(0, curP + (gap * x.m.share) / shareSum);
        meals[x.i] = { ...x.m, items: fitMeal(x.t!, targets.energyKcal * x.m.share, Pt, ageYears).map((y) => ({ src: "mfct" as const, code: y.code, grams: y.grams })) };
      }
    }
  }
  function generatePlan(o: PlanRequest, now = new Date()): PlanResult {
    if (!isNum(o.energyKcal) || !isNum(o.proteinG)) return { ok: false, error: "Energy and protein requirements (single values) are needed first. Where the calculation gives a range, enter your target." };
    if (isNum(o.ageMonths) && o.ageMonths < 6) return { ok: false, error: "Meal plans are not generated for infants under 6 months. Breastfeeding (or the prescribed infant formula) is the feed; record intake in the recall instead." };
    if (!(o.energyKcal >= 300 && o.energyKcal <= 5000)) return { ok: false, error: "Energy target must be 300-5000 kcal/day for a generated plan." };
    const pat = PATTERNS[o.pattern] || PATTERNS["3+2"]!, seed = o.seed || 0, targets = { energyKcal: o.energyKcal, proteinG: o.proteinG };
    const meals = pat.map(([n, slot, share], i) => buildMeal(n, slot, share, targets, o.prefs, o.ageYears, seed + (slot === "main" && n === "Dinner" ? 3 : 0) + (slot === "snack" ? i : 0)));
    balanceProtein(meals, targets, o.ageYears);
    const flags = [
      "Suggested plan for review. Portions are in grams, sized to the energy and protein targets; where the QECH hospital kitchen has a standard portion, the amount is also shown in hospital portions. The clinician edits and approves it.",
      "Meal shares of the daily target (for example breakfast 25%) are a OfficialCare starting split, not a clinical recommendation.",
    ];
    if (isNum(o.ageMonths) && o.ageMonths < 24) flags.push("Child under 2 years: plan complements continued breastfeeding. Adjust texture and consistency (mashed, soft) and portion sizes to the child.");
    const cx = o.contextKey;
    if (cx && !["general", "healthy"].includes(cx)) flags.push("Diagnosis-specific diet changes (for example protein, sodium, potassium, phosphate, fluid or carbohydrate distribution) are NOT applied automatically: the supplied references give no food-level rules. Review the plan for this diagnosis.");
    return { ok: true, plan: { pattern: o.pattern, seed, meals, targets, generatedAt: now.toISOString(), wfVersion: WF_VERSION }, flags };
  }
  function regenerateMeal(plan: Plan, idx: number, prefs: Prefs | undefined, ageYears: number | null | undefined): Plan {
    const m = plan.meals[idx];
    if (!m || !m.slot) return plan;
    const nm = buildMeal(m.name, m.slot, m.share, plan.targets, prefs, ageYears, (m.variant || 0) + 1);
    const p = JSON.parse(JSON.stringify(plan)) as Plan;
    p.meals[idx] = nm;
    balanceProtein(p.meals, plan.targets, ageYears, idx);
    return p;
  }
  function planTotals(plan: Plan, customs?: CustomFood[]) {
    const meals = plan.meals.map((m) => { const rows = m.items.map((it) => itemNutrients({ meal: m.name, src: "mfct", code: it.code, qty: it.grams, measure: "g" }, customs, foodByCode)); return { name: m.name, rows, tot: sumRows(rows) }; });
    return { meals, day: sumRows(meals.flatMap((m) => m.rows)) };
  }
  /** How close the plan is to the targets, with a note when portion limits stop it matching (OfficialCare addition). */
  function planMatch(plan: Plan, customs?: CustomFood[]) {
    const d = planTotals(plan, customs).day, e = d.ENERGY_KCAL.total, p = d.PROT.total;
    const pe = Math.round((e / plan.targets.energyKcal) * 100), pp = Math.round((p / plan.targets.proteinG) * 100);
    const notes: string[] = [];
    if (pe < 90 || pe > 110) notes.push(`Energy is ${pe}% of the target. The portion limits for this age stop the plan matching exactly: add a meal or snack, or change foods.`);
    if (pp < 90) notes.push(`Protein is ${pp}% of the target. Add a protein food (egg, milk, beans, fish, meat or groundnuts) or choose meals with more protein.`);
    if (pp > 110) notes.push(`Protein is ${pp}% of the target because the staple food and the smallest portions of the protein foods already give this much. Reduce a protein food portion if needed.`);
    return { energyKcal: Math.round(e), proteinG: Math.round(p * 10) / 10, energyPct: pe, proteinPct: pp, notes };
  }
  return { generatePlan, regenerateMeal, planTotals, planMatch };
}

function sumRows(rows: RecallRow[]) {
  const t = {} as Record<(typeof SUM_CODES)[number], { total: number; have: number; miss: number; complete: boolean }>;
  for (const k of SUM_CODES) {
    let v = 0, have = 0, miss = 0;
    for (const r of rows) { if (!r.ok) continue; const a = r.amounts[k]; if (a === null) miss++; else { have++; v += a; } }
    t[k] = { total: v, have, miss, complete: miss === 0 && have > 0 };
  }
  return t;
}
