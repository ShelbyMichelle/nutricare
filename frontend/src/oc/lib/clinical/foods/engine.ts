/**
 * Malawian Food Composition Table 2019 (MAFOODS) engine, ported unchanged from
 * the original app: search, per-portion nutrients, totals that never treat
 * missing data as zero, and the 24-hour recall. Values are per 100 g edible portion.
 * The food table ships with the app (src/lib/data/foods/mfct-2019.json), not the database.
 */

export interface NutrientValue { raw?: string; flag: string | null; value: number | null; origin?: string; crude: boolean }
export interface Food { code: string; group: string; name: string; localNames: string[]; referenceId?: string; page?: number; nutrients: Record<string, NutrientValue | undefined> }
export interface NutrientDef { code: string; name: string; unit: string; order: number }

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’`]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

export function createFoodIndex(foods: Food[], nutrients: NutrientDef[]) {
  const INDEX = foods.map((f) => ({ f, text: norm(f.name + " " + f.code + " " + f.group), local: norm(f.localNames.join(" ")) }));
  const byCode = new Map(foods.map((f) => [f.code, f]));
  const foodByCode = (code: string) => byCode.get(code);

  /** English names, local Malawian names and codes; all words must match; local-name and prefix hits rank higher. */
  function searchFoods(query: string, opts: { group?: string; limit?: number } = {}): Food[] {
    const toks = norm(query).split(" ").filter(Boolean);
    if (!toks.length) return [];
    const res: { f: Food; score: number }[] = [];
    for (const { f, text, local } of INDEX) {
      if (opts.group && f.group !== opts.group) continue;
      if (!toks.every((t) => text.includes(t))) continue;
      let score = 0;
      for (const t of toks) {
        if (local.split(" ").some((w) => w.startsWith(t))) score += 3;
        if (text.startsWith(t)) score += 2;
        if (text.split(" ").some((w) => w === t)) score += 1;
      }
      res.push({ f, score });
    }
    return res.sort((a, b) => b.score - a.score || a.f.name.localeCompare(b.f.name)).slice(0, opts.limit ?? 30).map((r) => r.f);
  }

  /** Nutrients in a portion of `grams`. A nutrient with no table value is null, never 0. */
  function portion(food: Food, grams: number) {
    if (!(grams > 0 && grams <= 5000)) throw new RangeError("grams must be between 0 and 5000");
    return nutrients.map((n) => {
      const v = food.nutrients[n.code];
      return { code: n.code, unit: n.unit, flag: v?.flag ?? null, crude: v?.crude ?? false, amount: v && v.value !== null ? (v.value * grams) / 100 : null };
    });
  }

  /** Missing values are excluded from the total and reported (a total can be a minimum, not a full figure). */
  function totals(items: { food: Food; grams: number }[]) {
    return nutrients.map((n) => {
      let total = 0, have = 0, miss = 0, assumed = 0, low = 0;
      for (const { food, grams } of items) {
        const p = portion(food, grams).find((x) => x.code === n.code)!;
        if (p.amount === null) { miss++; continue; }
        have++; total += p.amount;
        if (p.flag === "assumed") assumed++;
        if (p.flag === "low_confidence" || p.flag === "proximate_check_failed") low++;
      }
      return { code: n.code, unit: n.unit, total, foodsWithValue: have, foodsMissing: miss, assumed, lowConfidence: low, complete: miss === 0 && items.length > 0 };
    });
  }
  return { foodByCode, searchFoods, portion, totals };
}

// ---------- 24-hour recall ----------
export const RECALL_MEALS = ["Breakfast", "Mid-morning snack", "Lunch", "Afternoon snack", "Dinner", "Evening snack", "Other foods and drinks"] as const;
export const SUM_CODES = ["ENERGY_KCAL", "PROT", "FAT", "CHO_AVAIL", "FIBER", "CA", "FE", "ZN", "VITA_RAE", "VITC"] as const;
export const CUSTOM_CODES = ["ENERGY_KCAL", "PROT", "FAT", "CHO_AVAIL", "FIBER"] as const;
type SumCode = (typeof SUM_CODES)[number];
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export interface RecallItem {
  meal: string;
  src: "mfct" | "custom";
  code?: string;
  customId?: string;
  qty: number | null;
  measure: "g" | "ml" | "unit" | "";
  gramsPerUnit?: number | null;
  unitName?: string;
}
export interface CustomFood { id: string; name: string; per100: Partial<Record<SumCode, number | null>> }

/** Household measures use clinician-entered grams per unit (MFCT holds no portion weights). */
export function itemGrams(it: RecallItem): { grams: number; note?: string } | { error: string } {
  if (!isNum(it.qty) || !(it.qty > 0)) return { error: "Enter a quantity above 0." };
  if (it.measure === "g") return { grams: it.qty };
  if (it.measure === "ml") return { grams: it.qty, note: "mL counted as grams (1 mL = 1 g); MFCT values are per 100 g." };
  if (it.measure === "unit") {
    if (!isNum(it.gramsPerUnit) || !(it.gramsPerUnit > 0)) return { error: "Enter the grams in one " + (it.unitName || "household measure") + "." };
    return { grams: it.qty * it.gramsPerUnit };
  }
  return { error: "Choose a measure." };
}

type Lookup = (code: string) => Food | undefined;
function per100(it: RecallItem, customs: CustomFood[] | undefined, foodByCode: Lookup) {
  if (it.src === "custom") {
    const c = (customs || []).find((x) => x.id === it.customId);
    if (!c) return null;
    return { name: c.name + " (custom, not MFCT)", source: "Custom entry", values: Object.fromEntries(SUM_CODES.map((k) => [k, isNum(c.per100?.[k]) ? c.per100[k] : null])) as Record<SumCode, number | null> };
  }
  const f = it.code ? foodByCode(it.code) : undefined;
  if (!f) return null;
  return { name: f.name, source: "MFCT 2019 " + f.code, values: Object.fromEntries(SUM_CODES.map((k) => { const v = f.nutrients[k]; return [k, v && v.value !== null ? v.value : null]; })) as Record<SumCode, number | null> };
}

export type RecallRow =
  | { ok: true; it: RecallItem; name: string; source: string; custom: boolean; grams: number; note: string | null; amounts: Record<SumCode, number | null> }
  | { ok: false; it: RecallItem; error: string; name?: string };

export function itemNutrients(it: RecallItem, customs: CustomFood[] | undefined, foodByCode: Lookup): RecallRow {
  const g = itemGrams(it), p = per100(it, customs, foodByCode);
  if (!p) return { ok: false, it, error: "Food not found (deleted custom food or unknown MFCT code)." };
  if ("error" in g) return { ok: false, it, error: g.error, name: p.name };
  return {
    ok: true, it, name: p.name, source: p.source, custom: it.src === "custom", grams: g.grams, note: g.note || null,
    amounts: Object.fromEntries(SUM_CODES.map((k) => [k, p.values[k] === null ? null : (p.values[k] as number) * g.grams / 100])) as Record<SumCode, number | null>,
  };
}

function sumItems(rows: RecallRow[]) {
  const t = {} as Record<SumCode, { total: number; have: number; miss: number; complete: boolean }>;
  for (const k of SUM_CODES) {
    let v = 0, have = 0, miss = 0;
    for (const r of rows) { if (!r.ok) continue; const a = r.amounts[k]; if (a === null) miss++; else { have++; v += a; } }
    t[k] = { total: v, have, miss, complete: miss === 0 && have > 0 };
  }
  return t;
}

export function recallTotals(items: RecallItem[], customs: CustomFood[] | undefined, foodByCode: Lookup) {
  const rows = (items || []).map((it) => itemNutrients(it, customs, foodByCode));
  const meals = RECALL_MEALS.map((m) => { const r = rows.filter((x) => x.it.meal === m); return { meal: m, rows: r, tot: sumItems(r) }; });
  const ok = rows.filter((r): r is Extract<RecallRow, { ok: true }> => r.ok);
  return { meals, day: sumItems(rows), count: ok.length, errors: rows.filter((r) => !r.ok).length, customCount: ok.filter((r) => r.custom).length, mlCount: ok.filter((r) => r.note).length };
}
