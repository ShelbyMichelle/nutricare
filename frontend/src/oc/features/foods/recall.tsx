"use client";

import { useMemo, useState } from "react";
import { Button } from "@/oc/components/ui/button";
import { useTemporaryAssessment } from "@/oc/lib/privacy/temporary";
import { CUSTOM_CODES, itemNutrients, RECALL_MEALS, recallTotals, SUM_CODES, type CustomFood, type RecallItem } from "@/oc/lib/clinical/foods/engine";
import { fmt, type FoodTable } from "./use-food-table";
import { useCountWhenReady } from "@/oc/lib/usage/count";

const control =
  "w-full rounded-md border border-line-strong bg-white px-3 py-2 text-[15px] text-ink focus:border-brand-700 focus:outline-none focus:shadow-focus";

interface Row { id: number; meal: string; code: string; customId?: string; qty: string; measure: "g" | "ml" | "unit"; gramsPerUnit: string; unitName: string }

/**
 * 24-hour recall, calculated in the browser from the MFCT. Items live only in
 * page state; Reset, the idle lock and leaving the page clear them.
 */
export function Recall({ table }: { table: FoodTable }) {
  const [state, setState, reset] = useTemporaryAssessment<{ rows: Row[]; customs: CustomFood[] }>(() => ({ rows: [], customs: [] }));
  const rows = state.rows, customs = state.customs;
  const setRows = (fn: (p: Row[]) => Row[]) => setState((p) => ({ ...p, rows: fn(p.rows) }));
  const [own, setOwn] = useState<Record<string, string>>({});
  const [ownOpen, setOwnOpen] = useState(false);
  const ownNum = (k: string) => (own[k]?.trim() ? Number(own[k]!.replace(",", ".")) : null);
  const ownOk = !!own.name?.trim() && ownNum("ENERGY_KCAL") != null && CUSTOM_CODES.every((c) => ownNum(c) == null || (Number.isFinite(ownNum(c)) && (ownNum(c) as number) >= 0));
  const addOwn = () => {
    if (!ownOk) return;
    const per100 = Object.fromEntries(CUSTOM_CODES.map((c) => [c, ownNum(c)]));
    const name = own.name!.trim();
    setState((p) => { const id = "c" + Date.now(); return { customs: [...p.customs, { id, name, per100 }], rows: [...p.rows, { id: Date.now() + Math.random(), meal, code: id, customId: id, qty: "", measure: "g", gramsPerUnit: "", unitName: "" }] }; });
    setOwn({}); setOwnOpen(false);
  };
  const [q, setQ] = useState("");
  const [meal, setMeal] = useState<string>(RECALL_MEALS[0]);
  const hits = useMemo(() => (q.trim() ? table.index.searchFoods(q, { limit: 8 }) : []), [q, table]);

  const items: RecallItem[] = rows.map((r) => ({ meal: r.meal, src: r.customId ? "custom" : "mfct", customId: r.customId, code: r.code, qty: r.qty.trim() ? Number(r.qty.replace(",", ".")) : null, measure: r.measure, gramsPerUnit: r.gramsPerUnit.trim() ? Number(r.gramsPerUnit.replace(",", ".")) : null, unitName: r.unitName || undefined }));
  const T = recallTotals(items, customs, table.index.foodByCode);
  useCountWhenReady("recall", items.length > 0);
  const add = (code: string) => { setRows((p) => [...p, { id: Date.now() + Math.random(), meal, code, qty: "", measure: "g", gramsPerUnit: "", unitName: "" }]); setQ(""); };
  const upd = (id: number, patch: Partial<Row>) => setRows((p) => p.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const unit = (c: string) => table.nutrient(c)?.unit ?? "";
  const name = (c: string) => table.nutrient(c)?.name ?? c;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
        <p>The recall is calculated on this device and is not saved. Reset clears it.</p>
        <Button type="button" variant="secondary" size="sm" onClick={reset}>Reset recall</Button>
      </div>
      <div className="grid gap-3 rounded-lg border border-line bg-white p-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="rmeal">
          Meal
          <select id="rmeal" value={meal} onChange={(e) => setMeal(e.target.value)} className={control}>{RECALL_MEALS.map((m) => <option key={m}>{m}</option>)}</select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="rq">
          Add a food
          <input id="rq" type="search" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} className={control} placeholder="Search the food table" />
        </label>
        {hits.length ? (
          <ul className="divide-y divide-line rounded-md border border-line sm:col-span-2" aria-label="Foods to add">
            {hits.map((f) => <li key={f.code}><button type="button" onClick={() => add(f.code)} className="w-full px-3 py-2 text-left text-sm hover:bg-sunken">{f.name} <span className="text-xs text-ink-2">({f.code})</span></button></li>)}
          </ul>
        ) : null}
        <div className="sm:col-span-2">
          <button type="button" className="text-sm font-medium text-brand-700 underline" onClick={() => setOwnOpen((o) => !o)} aria-expanded={ownOpen}>Food not in the table? Add your own</button>
          {ownOpen ? (
            <div className="mt-3 grid gap-3 rounded-md border border-line p-3 sm:grid-cols-3">
              <p className="text-xs text-ink-2 sm:col-span-3">Type values per 100 g from a food label or another food table. They are used for this recall only and are not saved. Results show these foods as custom.</p>
              <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-3" htmlFor="own_name">Food name
                <input id="own_name" autoComplete="off" value={own.name ?? ""} onChange={(e) => setOwn((p) => ({ ...p, name: e.target.value }))} className={control} /></label>
              {CUSTOM_CODES.map((c) => (
                <label key={c} className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={`own_${c}`}>{name(c)} per 100 g ({unit(c)}){c === "ENERGY_KCAL" ? "" : ", optional"}
                  <input id={`own_${c}`} inputMode="decimal" autoComplete="off" value={own[c] ?? ""} onChange={(e) => setOwn((p) => ({ ...p, [c]: e.target.value }))} className={control} /></label>
              ))}
              <div className="sm:col-span-3"><Button type="button" size="sm" onClick={addOwn} disabled={!ownOk}>Add to {meal.toLowerCase()}</Button></div>
            </div>
          ) : null}
        </div>
      </div>

      {RECALL_MEALS.filter((m) => rows.some((r) => r.meal === m)).map((m) => (
        <section key={m} className="rounded-lg border border-line bg-white p-4" aria-label={m}>
          <h3 className="font-semibold">{m}</h3>
          <div className="mt-2 space-y-3">
            {rows.map((row, i) => ({ row, r: itemNutrients(items[i]!, customs, table.index.foodByCode) })).filter(({ row }) => row.meal === m).map(({ row, r }) => { return (
              <div key={row.id} className="grid gap-2 rounded-md bg-sunken p-3 text-sm sm:grid-cols-[1fr_6rem_7rem_auto]">
                <div><div className="font-medium">{r.ok ? r.name : r.name ?? row.code}</div>
                  <div className="text-xs text-ink-2">{r.ok ? `${fmt(r.grams)} g · ${r.amounts.ENERGY_KCAL != null ? Math.round(r.amounts.ENERGY_KCAL) : "–"} kcal · ${r.amounts.PROT != null ? fmt(r.amounts.PROT) : "–"} g protein${r.note ? ` · ${r.note}` : ""}` : <span className="text-warning">{r.error}</span>}</div></div>
                <input aria-label="Quantity" inputMode="decimal" autoComplete="off" value={row.qty} onChange={(e) => upd(row.id, { qty: e.target.value })} className={control} placeholder="Qty" />
                <select aria-label="Measure" value={row.measure} onChange={(e) => upd(row.id, { measure: e.target.value as Row["measure"] })} className={control}>
                  <option value="g">grams</option><option value="ml">mL</option><option value="unit">household measure</option>
                </select>
                <Button type="button" size="sm" variant="ghost" onClick={() => setRows((p) => p.filter((x) => x.id !== row.id))}>Remove</Button>
                {row.measure === "unit" ? <>
                  <input aria-label="Measure name" autoComplete="off" value={row.unitName} onChange={(e) => upd(row.id, { unitName: e.target.value })} className={control} placeholder="e.g. cup" />
                  <input aria-label="Grams in one measure" inputMode="decimal" autoComplete="off" value={row.gramsPerUnit} onChange={(e) => upd(row.id, { gramsPerUnit: e.target.value })} className={control} placeholder="g per measure" />
                </> : null}
              </div>
            ); })}
          </div>
        </section>
      ))}

      {T.count ? (
        <section className="rounded-lg border border-line bg-white p-4" aria-label="Day totals">
          <h3 className="font-semibold">Day totals ({T.count} items)</h3>
          <table className="mt-2 w-full text-sm"><tbody>
            {SUM_CODES.map((c) => { const t = T.day[c]; return (
              <tr key={c} className="border-t border-line"><td className="py-1.5 text-ink-2">{name(c)}</td><td className="py-1.5 text-right font-medium">{t.have ? `${fmt(t.total)} ${unit(c)}` : "no data"}</td>
                <td className="py-1.5 pl-3 text-xs text-warning">{t.miss ? `at least: ${t.miss} item${t.miss > 1 ? "s" : ""} without a value` : ""}</td></tr>
            ); })}
          </tbody></table>
          {T.customCount ? <p className="mt-2 text-xs text-ink-2">{T.customCount} custom food(s) use values you typed, not the Malawian food table.</p> : null}
          {T.mlCount ? <p className="mt-2 text-xs text-ink-2">mL counted as grams (1 mL = 1 g) for {T.mlCount} item(s).</p> : null}
        </section>
      ) : <p className="text-sm text-ink-2">Add the foods and drinks eaten in the last 24 hours, meal by meal.</p>}
    </div>
  );
}
