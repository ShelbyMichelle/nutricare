"use client";

import { useEffect, useState } from "react";
import { forgetMealPlanHandoff, peekMealPlanHandoff } from "@/oc/lib/privacy/meal-plan-handoff";
import { copyText } from "@/oc/lib/share/copy-text";
import { printPage } from "@/oc/lib/share/print-page";
import { Button } from "@/oc/components/ui/button";
import { useTemporaryAssessment } from "@/oc/lib/privacy/temporary";
import { pctMet } from "@/oc/lib/clinical/paediatric/care";
import { SUM_CODES } from "@/oc/lib/clinical/foods/engine";
import type { Plan, Prefs } from "@/oc/lib/clinical/foods/meal-plan";
import { HOSPITAL_PORTIONS, QECH_CHECKS, QECH_SOURCE, inHospitalPortions, portionNutrients } from "@/oc/lib/clinical/foods/hospital-portions";
import { fmt, useFoodTable, type FoodTable } from "./use-food-table";
import { useCountWhenReady } from "@/oc/lib/usage/count";

const control =
  "w-full rounded-md border border-line-strong bg-white px-3 py-2.5 text-[15px] text-ink focus:border-brand-700 focus:outline-none focus:shadow-focus";

interface Form { energy: string; protein: string; pattern: string; age: string; avoid: string; noMeat: boolean; noFish: boolean; noEgg: boolean; noDairy: boolean; noGroundnut: boolean }
const emptyForm = (): Form => ({ energy: "", protein: "", pattern: "3+2", age: "", avoid: "", noMeat: false, noFish: false, noEgg: false, noDairy: false, noGroundnut: false });
const formFromHandoff = (): Form => { const h = peekMealPlanHandoff(); return h ? { ...emptyForm(), energy: String(h.energyKcal), protein: String(h.proteinG), age: h.ageYears != null ? String(h.ageYears) : "" } : emptyForm(); };
const num = (v: string) => (v.trim() ? Number(v.replace(",", ".")) : null);

export function MealPlanPage() {
  const { table, error } = useFoodTable();
  if (error) return <p role="alert" className="text-danger">{error}</p>;
  if (!table) return <p role="status" className="text-ink-2">Loading the Malawian Food Composition Table…</p>;
  return <MealPlanner table={table} />;
}

function MealPlanner({ table }: { table: FoodTable }) {
  // Targets carried from the assessment result (memory only): read on arrival, then forgotten.
  const [f, setF, resetForm] = useTemporaryAssessment<Form>(formFromHandoff);
  const [carried] = useState(() => peekMealPlanHandoff());
  useEffect(() => { forgetMealPlanHandoff(); }, []);
  const [state, setState, resetPlan] = useTemporaryAssessment<{ plan: Plan | null; flags: string[]; error: string | null }>(() => ({ plan: null, flags: [], error: null }));
  const [copied, setCopied] = useState<string | null>(null);
  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => setF((p) => ({ ...p, [k]: v }));
  const ageYears = num(f.age);
  const prefs: Prefs = { noMeat: f.noMeat, noFish: f.noFish, noEgg: f.noEgg, noDairy: f.noDairy, noGroundnut: f.noGroundnut, avoid: f.avoid };

  function generate() {
    const r = table.planner.generatePlan({ energyKcal: num(f.energy), proteinG: num(f.protein), pattern: f.pattern, prefs, ageYears, ageMonths: ageYears != null ? ageYears * 12 : null, seed: 0 });
    setState(r.ok ? { plan: r.plan, flags: r.flags, error: null } : { plan: null, flags: [], error: r.error });
  }
  const plan = state.plan;
  useCountWhenReady("mealPlan", plan != null);
  const totals = plan ? table.planner.planTotals(plan) : null;
  const setGrams = (mi: number, ii: number, g: string) => setState((s) => {
    if (!s.plan) return s;
    const p = JSON.parse(JSON.stringify(s.plan)) as Plan;
    const v = Number(g.replace(",", "."));
    if (v > 0 && v <= 5000) p.meals[mi]!.items[ii]!.grams = v;
    return { ...s, plan: p };
  });
  const name = (code: string) => table.index.foodByCode(code)?.name ?? code;

  const text = () => {
    if (!plan || !totals) return "";
    const L = ["# OfficialCare meal plan (suggested, for review)", "Not saved by OfficialCare.", `Targets: ${plan.targets.energyKcal} kcal/day, ${plan.targets.proteinG} g protein/day`, ""];
    plan.meals.forEach((m, i) => { L.push(`## ${m.name}${m.template ? `: ${m.template}` : ""}`); m.items.forEach((it) => { const hp = inHospitalPortions(it.code, it.grams); L.push(`- ${name(it.code)}: ${it.grams} g${hp ? ` (${hp})` : ""}`); }); const t = totals.meals[i]!.tot; L.push(`  ${Math.round(t.ENERGY_KCAL.total)} kcal, ${fmt(t.PROT.total)} g protein${t.CHO_AVAIL?.have ? `, ${fmt(t.CHO_AVAIL.total)} g carbohydrate` : ""}`, ""); });
    L.push(`Day: ${Math.round(totals.day.ENERGY_KCAL.total)} kcal, ${fmt(totals.day.PROT.total)} g protein`, "", ...state.flags.map((x) => `Note: ${x}`), "", "Food values: Malawian Food Composition Table 2019 (MAFOODS).");
    return L.join("\n");
  };
  async function copy() {
    setCopied((await copyText(text())) ? "Plan copied. OfficialCare has not saved it." : "Copy is not available in this browser. Use Print instead.");
  }
  function clearAll() { resetForm(); resetPlan(); setCopied(null); }

  const match = plan ? table.planner.planMatch(plan) : null;
  const metE = totals && plan ? pctMet(totals.day.ENERGY_KCAL.total, { low: plan.targets.energyKcal, high: plan.targets.energyKcal }) : null;
  const metP = totals && plan ? pctMet(totals.day.PROT.total, { low: plan.targets.proteinG, high: plan.targets.proteinG }) : null;

  return (
    <form autoComplete="off" onSubmit={(e) => { e.preventDefault(); generate(); }} className="space-y-4" aria-label="Meal plan">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900 print:hidden">
        <p>The plan is built on this device from Malawian foods and is not saved. Reset clears it.</p>
        <Button type="button" variant="secondary" size="sm" onClick={clearAll}>Reset</Button>
      </div>
      <div className="grid gap-4 rounded-lg border border-line bg-white p-5 shadow-e1 sm:grid-cols-2 lg:grid-cols-3 print:hidden">
        {carried && f.energy === String(carried.energyKcal) ? <p className="text-sm text-brand-900 sm:col-span-2 lg:col-span-3">Targets carried from the {carried.from} assessment. Check them, edit if your target is different, then make the plan.</p> : null}
        <Field id="mp_e" label="Energy target (kcal/day)" value={f.energy} onChange={set("energy")} hint="From the adult or child assessment." />
        <Field id="mp_p" label="Protein target (g/day)" value={f.protein} onChange={set("protein")} />
        <Field id="mp_a" label="Age (years)" value={f.age} onChange={set("age")} hint="Sets portion limits for children." />
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="mp_pat">
          Meal pattern
          <select id="mp_pat" value={f.pattern} onChange={(e) => set("pattern")(e.target.value)} className={control}>
            <option value="3">3 meals</option><option value="3+2">3 meals + 2 snacks</option><option value="3+3">3 meals + 3 snacks</option>
          </select>
        </label>
        <Field id="mp_av" label="Foods to avoid (comma separated)" value={f.avoid} onChange={set("avoid")} text />
        <fieldset className="flex flex-wrap gap-x-4 gap-y-2 text-sm sm:col-span-2 lg:col-span-3">
          <legend className="mb-1 font-medium">Leave out</legend>
          {([["noMeat", "Meat"], ["noFish", "Fish"], ["noEgg", "Eggs"], ["noDairy", "Milk"], ["noGroundnut", "Groundnuts"]] as const).map(([k, l]) => (
            <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={f[k]} onChange={(e) => set(k)(e.target.checked)} /> {l}</label>
          ))}
        </fieldset>
        <div className="sm:col-span-2 lg:col-span-3"><Button type="submit">{plan ? "Make a new plan" : "Make a meal plan"}</Button></div>
      </div>
      {state.error ? <p role="alert" className="rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning">{state.error}</p> : null}

      {plan && totals ? (
        <section className="space-y-3" aria-label="Suggested plan">
          <h2 className="font-serif text-xl font-semibold">Suggested plan</h2>
          {state.flags.map((x) => <p key={x} className="text-sm text-ink-2">{x}</p>)}
          {plan.meals.map((m, mi) => (
            <div key={m.name} className="rounded-lg border border-line bg-white p-4 shadow-e1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-semibold">{m.name}{m.template ? <span className="font-normal text-ink-2">: {m.template}</span> : null}</h3>
                <Button type="button" size="sm" variant="ghost" className="print:hidden" onClick={() => setState((s) => (s.plan ? { ...s, plan: table.planner.regenerateMeal(s.plan, mi, prefs, ageYears) } : s))}>Another option</Button>
              </div>
              {m.note ? <p className="text-sm text-warning">{m.note}</p> : null}
              <ul className="mt-2 space-y-2 text-sm">
                {m.items.map((it, ii) => (
                  <li key={`${it.code}-${ii}`} className="flex flex-wrap items-center gap-2">
                    <input aria-label={`Grams of ${name(it.code)}`} inputMode="decimal" className="w-20 rounded-md border border-line-strong px-2 py-1 text-sm" defaultValue={it.grams} onBlur={(e) => setGrams(mi, ii, e.target.value)} />
                    <span>g {name(it.code)}</span>
                    {inHospitalPortions(it.code, it.grams) ? <span className="w-full pl-[5.5rem] text-xs text-ink-2">{inHospitalPortions(it.code, it.grams)}</span> : null}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-ink-2">{Math.round(totals.meals[mi]!.tot.ENERGY_KCAL.total)} kcal · {fmt(totals.meals[mi]!.tot.PROT.total)} g protein · {totals.meals[mi]!.tot.CHO_AVAIL?.have ? `${fmt(totals.meals[mi]!.tot.CHO_AVAIL.total)} g carbohydrate` : "carbohydrate: no data"}</p>
            </div>
          ))}
          <div className="rounded-lg border border-line bg-white p-4">
            <h3 className="font-semibold">Day totals</h3>
            <table className="mt-2 w-full text-sm"><tbody>
              {SUM_CODES.map((c) => { const t = totals.day[c]; const n = table.nutrient(c); return (
                <tr key={c} className="border-t border-line"><td className="py-1.5 text-ink-2">{n?.name}</td><td className="py-1.5 text-right font-medium">{t.have ? `${fmt(t.total)} ${n?.unit}` : "no data"}</td><td className="py-1.5 pl-3 text-xs text-warning">{t.miss ? "at least (some foods have no value)" : ""}</td></tr>
              ); })}
            </tbody></table>
            <p className="mt-2 text-sm">{metE?.ok ? `Energy: ${Math.round(metE.pct)}% of target. ` : ""}{metP?.ok ? `Protein: ${Math.round(metP.pct)}% of target.` : ""}</p>
            {match?.notes.length ? <ul role="note" className="mt-2 list-disc space-y-1 rounded-md bg-warning-soft p-3 pl-7 text-sm">{match.notes.map((x) => <li key={x}>{x}</li>)}</ul> : null}
          </div>
          <div className="flex flex-wrap gap-3 print:hidden">
            <Button type="button" onClick={printPage}>Print</Button>
            <Button type="button" variant="secondary" onClick={copy}>Copy plan</Button>
          </div>
          {copied ? <p role="status" className="text-sm text-ink-2">{copied}</p> : null}
        </section>
      ) : null}
      <HospitalPortionsTable table={table} />
      <p className="text-xs text-ink-2">Food values: Malawian Food Composition Table 2019 (MAFOODS). Portion limits are practical bounds set by OfficialCare, not clinical values.</p>
    </form>
  );
}

function Field({ id, label, value, onChange, hint, text }: { id: string; label: string; value: string; onChange: (v: string) => void; hint?: string; text?: boolean }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={id}>
      {label}
      <input id={id} type="text" inputMode={text ? "text" : "decimal"} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} className={control} />
      {hint ? <span className="text-xs font-normal text-ink-2">{hint}</span> : null}
    </label>
  );
}

function HospitalPortionsTable({ table }: { table: FoodTable }) {
  const v = (x: number | null) => (x == null ? "-" : fmt(x));
  return (
    <details className="rounded-lg border border-line bg-white p-4 text-sm print:hidden">
      <summary className="cursor-pointer font-semibold">Hospital portion sizes (QECH)</summary>
      <p className="mt-2 text-ink-2">One served portion of each food, with its nutrients worked out from the Malawian food table. Planned amounts above are also shown in these portions.</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left">
          <thead><tr className="text-xs text-ink-2"><th className="py-1.5 pr-2">Food</th><th className="pr-2">Portion</th><th className="pr-2 text-right">Energy (kcal)</th><th className="pr-2 text-right">Carbohydrate (g)</th><th className="pr-2 text-right">Protein (g)</th><th className="text-right">Fat (g)</th></tr></thead>
          <tbody>
            {HOSPITAL_PORTIONS.map((p) => { const n = portionNutrients(p, table.index.foodByCode); return (
              <tr key={p.key} className="border-t border-line align-top">
                <td className="py-1.5 pr-2">{p.label}{p.note ? <div className="text-xs text-ink-2">{p.note}</div> : null}</td>
                <td className="pr-2">{p.unit}</td>
                <td className="pr-2 text-right">{v(n.ENERGY_KCAL)}</td>
                <td className="pr-2 text-right">{v(n.CHO_AVAIL)}</td>
                <td className="pr-2 text-right">{v(n.PROT)}</td>
                <td className="text-right">{v(n.FAT)}</td>
              </tr>
            ); })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-ink-2">Carbohydrate is available carbohydrate (without fibre), as used for carbohydrate counting.</p>
      <h4 className="mt-3 font-semibold">To confirm with the kitchen</h4>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-2">{QECH_CHECKS.map((c) => <li key={c}>{c}</li>)}</ul>
      <p className="mt-2 text-xs text-ink-2">{QECH_SOURCE}</p>
    </details>
  );
}
