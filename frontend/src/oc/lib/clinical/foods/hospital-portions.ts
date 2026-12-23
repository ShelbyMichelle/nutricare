/**
 * Hospital serving sizes from the Queen Elizabeth Central Hospital (QECH)
 * kitchen portion list and food ration scale, supplied by the owner on
 * 22 Dec 2026. Only the served weights come from QECH. Every nutrient value is
 * worked out here from the Malawian Food Composition Table 2019 (MFCT), so the
 * figures always match the food table used by the rest of the app.
 *
 * Checked against MFCT on 22 Dec 2026:
 * - Nsima, rice, beans, cabbage and egg rows on the QECH sheet match MFCT
 *   (its carbohydrate column is total carbohydrate, which includes fibre).
 * - Chicken: the sheet gives 93.91 kcal for 63 g; MFCT chicken stew gives
 *   157 kcal/100 g, so 63 g is 98.9 kcal. Corrected here.
 * - Phala (degermed) had no values: worked out from the ration scale, 50 g of
 *   degermed maize flour made into 377 g of phala, without sugar.
 * - Milk 250 mL had no values: worked out with 1 mL counted as 1 g.
 * - Likuni phala and beef had no served weight, so they are not listed.
 */
export interface HospitalPortion {
  key: string;
  label: string;
  /** Served weight in grams (or mL for milk). */
  grams: number;
  unit: string;
  /** MFCT food the served portion is. */
  code: string;
  /** When the served food is not in MFCT, its nutrients come from these raw ingredients. */
  recipe?: { code: string; grams: number }[];
  note?: string;
}

export const QECH_SOURCE = "Serving sizes: Queen Elizabeth Central Hospital kitchen portion list and food ration scale. Nutrients: Malawian Food Composition Table 2019.";

export const HOSPITAL_PORTIONS: HospitalPortion[] = [
  { key: "nsima", label: "Nsima (degermed maize flour)", grams: 441, unit: "441 g", code: "MW01_0031" },
  { key: "rice", label: "Rice, white, cooked", grams: 210, unit: "210 g", code: "MW01_0057" },
  { key: "phala", label: "Phala (degermed maize flour, no sugar)", grams: 377, unit: "377 g", code: "", recipe: [{ code: "MW01_0018", grams: 50 }], note: "Values from the 50 g of flour on the ration scale. Add 80 kcal and 20 g carbohydrate if the 20 g sugar ration goes into it." },
  { key: "beans", label: "Beans (bean stew)", grams: 106, unit: "106 g", code: "MW02_0003" },
  { key: "cabbage", label: "Cabbage (boiled)", grams: 200, unit: "200 g", code: "MW04_0003" },
  { key: "chicken", label: "Chicken (stew)", grams: 63, unit: "63 g", code: "MW03_0010", note: "Corrected: 63 g of chicken stew gives 98.9 kcal, not 93.91 kcal." },
  { key: "egg", label: "Egg, boiled", grams: 50, unit: "1 egg (50 g)", code: "MW03_0013" },
  { key: "milk", label: "Milk, whole", grams: 250, unit: "250 mL", code: "MW03_0059", note: "1 mL counted as 1 g." },
];

/** Points for the kitchen to confirm: the served portions and the ration scale do not agree. */
export const QECH_CHECKS = [
  "Eggs: the ration scale gives 2 eggs, the portion list 1 egg (50 g).",
  "Milk: the ration scale gives 50 mL, the portion list 250 mL.",
  "Rice: 150 g of raw rice on the ration scale cooks to much more than the 210 g served portion, so 210 g is likely one serving, not the whole ration.",
  "Nsima: 150 g of flour on the ration scale makes more than the 441 g served portion (441 g of nsima holds about 87 g of flour).",
];

type Lookup = (code: string) => { nutrients: Record<string, { value: number | null } | undefined> } | undefined;
const KEYS = ["ENERGY_KCAL", "CHO_AVAIL", "CHO_TOT", "PROT", "FAT"] as const;
export type PortionNutrients = Record<(typeof KEYS)[number], number | null>;

/** Nutrients in one hospital portion, from MFCT. */
export function portionNutrients(p: HospitalPortion, foodByCode: Lookup): PortionNutrients {
  const parts = p.recipe ?? [{ code: p.code, grams: p.grams }];
  const out = {} as PortionNutrients;
  for (const k of KEYS) {
    let sum = 0, ok = true;
    for (const r of parts) { const v = foodByCode(r.code)?.nutrients[k]?.value; if (v == null) ok = false; else sum += (v * r.grams) / 100; }
    out[k] = ok ? Math.round(sum * 10) / 10 : null;
  }
  return out;
}

const BY_CODE = new Map(HOSPITAL_PORTIONS.filter((p) => p.code && !p.recipe).map((p) => [p.code, p]));

/** "About 1½ hospital portions" for a planned weight of a food that has a QECH portion. */
export function inHospitalPortions(code: string, grams: number): string | null {
  const p = BY_CODE.get(code);
  if (!p || !(grams > 0)) return null;
  const n = Math.round((grams / p.grams) * 4) / 4; // nearest quarter
  const whole = Math.floor(n), frac = n - whole;
  const f = frac === 0.25 ? "¼" : frac === 0.5 ? "½" : frac === 0.75 ? "¾" : "";
  if (n === 0) return `less than ¼ of a hospital portion (QECH portion ${p.unit})`;
  const txt = `${whole || ""}${f}`;
  if (p.key === "egg") return `about ${txt} egg${n > 1 ? "s" : ""}`;
  return `about ${txt} hospital portion${n > 1 ? "s" : ""} (QECH portion ${p.unit})`;
}
