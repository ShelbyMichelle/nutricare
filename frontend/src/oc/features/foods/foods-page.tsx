"use client";

import { useMemo, useState } from "react";
import { cn } from "@/oc/lib/cn";
import { useTemporaryAssessment } from "@/oc/lib/privacy/temporary";
import type { Food } from "@/oc/lib/clinical/foods/engine";
import { FLAG_TEXT, fmt, useFoodTable, type FoodTable } from "./use-food-table";
import { Recall } from "./recall";

const control =
  "w-full rounded-md border border-line-strong bg-white px-3 py-2.5 text-[15px] text-ink focus:border-brand-700 focus:outline-none focus:shadow-focus";

const SECT: [string, string[]][] = [
  ["Energy and macronutrients", ["MOIS", "ENERGY_KCAL", "ENERGY_KJ", "PROT", "FAT", "SAFA", "MUFA", "PUFA", "CHOL", "CHO_TOT", "CHO_AVAIL", "SUGAR_TOT", "SUGAR_ADDED", "FIBER", "STARCH", "ASH", "N"]],
  ["Minerals", ["CA", "FE", "MG", "P", "K", "NA", "ZN", "CU", "MN", "I", "SE"]],
  ["Vitamins and other", ["VITA_RAE", "VITA_RE", "THIA", "RIBO", "NIAC", "VITB6", "FOLATE", "VITB12", "PANTO", "BIOT", "VITC", "VITD", "VITE", "PHYTATE"]],
];
const KEYN = ["ENERGY_KCAL", "PROT", "FAT", "CHO_AVAIL", "FIBER", "CA", "FE", "ZN", "VITA_RAE", "FOLATE", "VITB12", "VITC"];

export function FoodsPage() {
  const { table, error } = useFoodTable();
  const [tab, setTab] = useState<"search" | "recall">("search");
  if (error) return <p role="alert" className="text-danger">{error}</p>;
  if (!table) return <p role="status" className="text-ink-2">Loading the Malawian Food Composition Table…</p>;
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Foods" className="flex gap-2 border-b border-line">
        {([["search", "Food search"], ["recall", "24-hour recall"]] as const).map(([k, l]) => (
          <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}
            className={cn("-mb-px border-b-2 px-3 py-2 text-sm font-medium", tab === k ? "border-brand-700 text-brand-800" : "border-transparent text-ink-2")}>{l}</button>
        ))}
      </div>
      {tab === "search" ? <FoodSearch table={table} /> : <Recall table={table} />}
      <SourceNote table={table} />
    </div>
  );
}

function FoodSearch({ table }: { table: FoodTable }) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const results = useMemo(() => (q.trim() ? table.index.searchFoods(q, { group: group || undefined, limit: 25 }) : group ? table.foods.filter((f) => f.group === group).slice(0, 25) : []), [q, group, table]);
  const food = open ? table.index.foodByCode(open) ?? null : null;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="fq">
            Search foods
            <input id="fq" type="search" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} className={control} placeholder="e.g. chinangwa, usipa, mango" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="fg">
            Food group
            <select id="fg" value={group} onChange={(e) => setGroup(e.target.value)} className={control}>
              <option value="">All groups</option>
              {table.groups.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </label>
        </div>
        {!q.trim() && !group ? <p className="text-sm text-ink-2">Type an English or local name, for example chinangwa, maize, usipa or mango, or choose a group. {table.foods.length} foods.</p>
          : !results.length ? <p className="text-sm text-ink-2">No match in the Malawian Food Composition Table.</p>
          : (
            <ul className="divide-y divide-line rounded-lg border border-line bg-white" aria-label="Search results">
              {results.map((f) => (
                <li key={f.code}>
                  <button type="button" onClick={() => setOpen(f.code)} className={cn("w-full px-4 py-3 text-left text-sm hover:bg-sunken", open === f.code && "bg-brand-50")}>
                    <span className="font-medium text-ink">{f.name}</span>
                    <span className="block text-xs text-ink-2">{f.code} · {f.group} · {f.nutrients.ENERGY_KCAL?.value ?? "–"} kcal, {f.nutrients.PROT?.value ?? "–"} g protein per 100 g</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
      </div>
      <div>{food ? <FoodDetail key={food.code} food={food} table={table} /> : <p className="text-sm text-ink-2">Choose a food to see its nutrients and work out a portion.</p>}</div>
    </div>
  );
}

function FoodDetail({ food, table }: { food: Food; table: FoodTable }) {
  const [g, setG] = useTemporaryAssessment(() => "100");
  const grams = Number(g.replace(",", "."));
  const okG = grams > 0 && grams <= 5000;
  const val = (code: string) => {
    const v = food.nutrients[code];
    if (!v || v.value === null) return { text: "no data", note: "" };
    const amt = okG ? (v.value * grams) / 100 : v.value;
    return { text: fmt(amt), note: [v.flag ? FLAG_TEXT[v.flag] ?? v.flag : "", v.crude ? "crude value" : ""].filter(Boolean).join(", ") };
  };
  return (
    <article className="space-y-3 rounded-lg border border-line bg-white p-4 shadow-e1" aria-label={food.name}>
      <header>
        <h2 className="font-serif text-xl font-semibold">{food.name}</h2>
        <p className="text-xs text-ink-2">{food.code} · {food.group}{food.localNames.length ? ` · Local names: ${food.localNames.join(", ")}` : ""}{food.page ? ` · MFCT 2019 p. ${food.page}` : ""}</p>
      </header>
      <label className="flex max-w-[12rem] flex-col gap-1.5 text-sm font-medium" htmlFor="fgrams">
        Portion (g)
        <input id="fgrams" inputMode="decimal" type="text" autoComplete="off" value={g} onChange={(e) => setG(e.target.value)} className={control} />
      </label>
      {!okG ? <p role="alert" className="text-sm text-warning">Enter grams between 1 and 5000. Values below are per 100 g.</p> : null}
      <div className="grid gap-2 sm:grid-cols-3">
        {KEYN.slice(0, 6).map((c) => { const n = table.nutrient(c)!; const v = val(c); return (
          <div key={c} className="rounded-md bg-sunken px-3 py-2"><div className="text-xs text-ink-2">{n.name}</div><div className="font-semibold">{v.text}{v.text !== "no data" ? ` ${n.unit}` : ""}</div></div>
        ); })}
      </div>
      {SECT.map(([title, codes]) => (
        <details key={title} open={title === "Energy and macronutrients"} className="rounded-md border border-line">
          <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">{title} {okG ? `(in ${grams} g)` : "(per 100 g)"}</summary>
          <table className="w-full text-sm"><tbody>
            {codes.map((c) => { const n = table.nutrient(c); if (!n) return null; const v = val(c); return (
              <tr key={c} className="border-t border-line"><td className="px-3 py-1.5 text-ink-2">{n.name}</td><td className="px-3 py-1.5 text-right font-medium">{v.text}{v.text !== "no data" ? ` ${n.unit}` : ""}</td><td className="px-3 py-1.5 text-xs text-warning">{v.note}</td></tr>
            ); })}
          </tbody></table>
        </details>
      ))}
      <p className="text-xs text-ink-2">&quot;No data&quot; means the table has no reliable value. It is never counted as zero.</p>
    </article>
  );
}

function SourceNote({ table }: { table: FoodTable }) {
  return (
    <p className="text-xs text-ink-2">
      Source: {table.meta.title}, {table.meta.publisher} ({table.meta.year}). Values {table.meta.basis}. {table.meta.disclaimer}
    </p>
  );
}
