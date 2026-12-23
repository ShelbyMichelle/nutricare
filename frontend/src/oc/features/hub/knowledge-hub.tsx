"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/oc/components/ui/button";
import { useTemporaryAssessment } from "@/oc/lib/privacy/temporary";
import { CALC_RUN, runCalculator, type CalcInput } from "@/oc/lib/clinical/hub/calculators";
import { LAB_TESTS, LAB_META, type Drug } from "@/oc/lib/clinical/labs/interpret";
import calcData from "@/oc/lib/data/hub/calculators.json";
import guideData from "@/oc/lib/data/hub/equation-guide.json";
import hubRefs from "@/oc/lib/data/hub/refs.json";
import drugsData from "@/oc/lib/data/labs/drugs.json";
import { TOPICS } from "@/oc/features/education/education-page";
import { control, ListSection, References, RefItem, type Ref } from "@/oc/features/knowledge/shared";
import { cn } from "@/oc/lib/cn";

type Inp = [string, string, string?, Record<string, string>?];
type HubEntry = { id: string; t: string; pop: string; stage: string[]; kw: string[]; inputs: string[]; formula: string; lim: string[]; src: Ref[]; status?: string; krause?: string; where: string };
type CalcMeta = { t: string; pop: string; stage: string[]; inputs: Inp[]; formula: string; lim: string[]; src: string[] };
type GuideRow = { n: string; f: string; when: string; ex: string; i: string; ref: string; where: string };
type Guide = { v: string[]; when: string; ex: Record<string, string>; i: string };

const C = calcData as unknown as { list: HubEntry[]; stages: Record<string, string>; calculators: Record<string, CalcMeta> };
const G = guideData as unknown as { equations: { h: string; r: GuideRow[] }[]; guide: Record<string, Guide> };
const REFS = hubRefs as unknown as Record<string, Ref>;
const DRUGS = drugsData as unknown as Drug[];
const LINK: Record<string, string> = { "Adult assessment": "/assessment/adult", "Child formulas": "/child-formulas" };

type Item = { key: string; kind: "topic" | "calc" | "lab" | "med"; title: string; sub: string; text: string; stage: string[] };
const KIND: Record<Item["kind"], string> = { topic: "Topic or diagnosis", calc: "Calculation", lab: "Lab test", med: "Medicine" };

const ITEMS: Item[] = [
  ...TOPICS.map((r) => ({ key: r.k, kind: "topic" as const, title: r.t, sub: r.n, text: [r.t, r.n, ...r.kw].join(" "), stage: r.ages.map((a) => (a === "paed" ? "child" : a)) })),
  ...C.list.map((e) => ({ key: e.id, kind: "calc" as const, title: e.t, sub: e.pop, text: [e.t, e.pop, e.formula, ...e.kw].join(" "), stage: e.stage })),
  ...Object.entries(LAB_TESTS).map(([k, T]) => ({ key: k, kind: "lab" as const, title: T.n, sub: LAB_META.groups[T.g] ?? "", text: T.n + " " + T.syn, stage: [] })),
  ...DRUGS.map((d) => ({ key: d.id, kind: "med" as const, title: d.n, sub: d.cls + " · " + d.nut.join(", "), text: [d.n, d.cls, d.syn, ...d.gen, ...d.nut].join(" "), stage: [] })),
];

/**
 * Knowledge hub: one search across education topics, calculations,
 * laboratory tests and medicines, and the hub-only calculators with their worked steps, limits
 * and references. Calculator inputs stay in page state and are never saved.
 */
export function KnowledgeHub() {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [stage, setStage] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = useMemo(() => ITEMS.filter((it) => (!kind || it.kind === kind) && (!stage || it.stage.includes(stage)) && words.every((w) => it.text.toLowerCase().includes(w))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q, kind, stage]);
  const entry = open ? C.list.find((e) => e.id === open) ?? null : null;

  if (entry) return <EntryView entry={entry} onBack={() => setOpen(null)} />;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="kh_q">Search
          <input id="kh_q" type="search" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} className={control} placeholder="e.g. Penn State, ferritin, metformin, amputation" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="kh_k">Type
          <select id="kh_k" value={kind} onChange={(e) => setKind(e.target.value)} className={control}><option value="">Everything</option>{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="kh_s">Who it is for
          <select id="kh_s" value={stage} onChange={(e) => setStage(e.target.value)} className={control}><option value="">Everyone</option>{Object.entries(C.stages).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
      </div>
      <p className="text-sm text-ink-2" role="status">{list.length} results</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {list.map((it) => {
          const body = (
            <>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-800">{KIND[it.kind]}</span>
              <span className="block font-semibold text-ink">{it.title}</span>
              <span className="block text-sm text-ink-2">{it.sub}</span>
            </>
          );
          const cls = "block h-full w-full rounded-lg border border-line bg-white p-4 text-left shadow-e1 hover:border-brand-300";
          return (
            <li key={it.kind + it.key}>
              {it.kind === "calc" ? <button type="button" className={cls} onClick={() => { setOpen(it.key); window.scrollTo(0, 0); }}>{body}</button>
                : <Link className={cls} href={it.kind === "topic" ? `/education?topic=${it.key}` : it.kind === "lab" ? `/labs?test=${it.key}` : `/labs?drug=${it.key}`}>{body}</Link>}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-ink-2">Calculated values are decision support, not prescriptions.</p>
    </div>
  );
}

function EntryView({ entry, onBack }: { entry: HubEntry; onBack: () => void }) {
  const runnable = !!CALC_RUN[entry.id];
  return (
    <div className="space-y-4">
      <Button type="button" variant="ghost" size="sm" onClick={onBack}>← Back to the Knowledge hub</Button>
      <section className="space-y-2 rounded-lg border border-line bg-white p-5 shadow-e1">
        <h2 className="text-xl font-semibold">{entry.t}</h2>
        <p className="text-sm"><b>For: </b>{entry.pop}</p>
        <p className="text-sm"><b>Formula: </b>{entry.formula}</p>
        {entry.status ? <p className="text-xs text-ink-2">{entry.status}</p> : null}
        {entry.krause ? <p className="text-xs text-ink-2">Textbook cross-reference: Krause’s Food & the Nutrition Care Process, {entry.krause}</p> : null}
      </section>
      {runnable ? <Calculator id={entry.id} /> : entry.id === "crguide" ? <EquationGuide /> : (
        <section className="rounded-lg border border-line bg-white p-5 text-sm shadow-e1">
          <p>This calculation is done on the {entry.where} page, with its calculation trace and source.</p>
          {LINK[entry.where] ? <Link href={LINK[entry.where]!} className="mt-2 inline-block font-medium text-brand-800 underline">Open {entry.where}</Link> : null}
        </section>
      )}
      <ListSection title="Limitations" items={entry.lim} tone="caution" />
      {entry.src.length ? <div className="text-xs text-ink-2"><h4 className="text-sm font-semibold text-ink">References</h4><ol className="mt-1 list-decimal space-y-1 pl-5">{entry.src.map((r, i) => <RefItem key={i} r={r} />)}</ol></div> : null}
    </div>
  );
}

function Calculator({ id }: { id: string }) {
  const meta = C.calculators[id]!;
  const guide = G.guide[id];
  const init = useMemo(() => () => ({} as CalcInput), []);
  const [d, setD, reset] = useTemporaryAssessment<CalcInput>(init);
  const filled = Object.values(d).some((v) => v !== "" && v !== false && v != null);
  const out = filled ? runCalculator(id, d) : null;
  return (
    <form autoComplete="off" onSubmit={(e) => e.preventDefault()} className="space-y-4" aria-label={meta.t}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
        <p>Nothing entered is saved.</p>
        <div className="flex gap-2">
          {guide?.ex ? <Button type="button" variant="secondary" size="sm" onClick={() => setD({ ...guide.ex })}>Fill the worked example</Button> : null}
          <Button type="button" variant="secondary" size="sm" onClick={reset}>Reset</Button>
        </div>
      </div>
      <div className="grid gap-4 rounded-lg border border-line bg-white p-5 shadow-e1 sm:grid-cols-2">
        {meta.inputs.map(([k, label, kind, opts]) => kind === "chk" ? (
          <label key={k} className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" className="mt-0.5 size-5" checked={!!d[k]} onChange={(e) => setD((p) => ({ ...p, [k]: e.target.checked }))} />{label}</label>
        ) : kind === "sel" ? (
          <label key={k} className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={`kc_${k}`}>{label}
            <select id={`kc_${k}`} value={(d[k] as string) ?? ""} onChange={(e) => setD((p) => ({ ...p, [k]: e.target.value }))} className={control}>
              <option value="">Select</option>{Object.entries(opts!).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </label>
        ) : (
          <label key={k} className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={`kc_${k}`}>{label}
            <input id={`kc_${k}`} type="text" inputMode="decimal" autoComplete="off" value={(d[k] as string) ?? ""} onChange={(e) => setD((p) => ({ ...p, [k]: e.target.value }))} className={control} />
          </label>
        ))}
      </div>
      <section aria-label="Result" className="rounded-lg border border-line bg-white p-5 text-sm shadow-e1">
        {!out ? <p className="text-ink-2" role="status">Enter the values to calculate.</p> : "err" in out ? <p role="alert" className="text-warning">{out.err}</p> : (
          <div className="space-y-3">
            {out.main ? <p className="text-2xl font-semibold text-brand-900">{out.main.v.toLocaleString("en-GB")} <span className="text-base font-medium">{out.main.unit}</span></p> : null}
            <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[max-content_1fr]">{out.res.map(([k, v]) => <div key={k} className="contents"><dt className="text-ink-2">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
            {out.warn?.length ? <div role="alert" className="rounded-md bg-warning-soft p-3"><ul className="list-disc pl-5">{out.warn.map((w) => <li key={w}>{w}</li>)}</ul></div> : null}
            <ListSection title="How it was calculated" items={out.steps} tone="caution" />
          </div>
        )}
      </section>
      {guide ? (
        <section className="space-y-2 rounded-lg border border-line bg-white p-5 text-sm shadow-e1">
          <h3 className="font-semibold">When to use it</h3><p>{guide.when}</p>
          <ListSection title="Variables" items={guide.v} />
          <p><b>Interpreting the result: </b>{guide.i}</p>
        </section>
      ) : null}
      <References ids={meta.src} refs={REFS} />
    </form>
  );
}

function EquationGuide() {
  return (
    <div className="space-y-4">
      {G.equations.map((sec) => (
        <section key={sec.h} className="space-y-3 rounded-lg border border-line bg-white p-5 shadow-e1">
          <h3 className="text-lg font-semibold">{sec.h}</h3>
          {sec.r.map((r) => (
            <div key={r.n} className={cn("space-y-1 border-t border-line pt-3 text-sm first:border-0 first:pt-0")}>
              <h4 className="font-semibold">{r.n}</h4>
              <p><b>Formula: </b>{r.f}</p>
              <p><b>When: </b>{r.when}</p>
              <p><b>Worked example: </b>{r.ex}</p>
              <p><b>Interpretation: </b>{r.i}</p>
              <p className="text-xs text-ink-2">Reference: {r.ref} · Where in OfficialCare: {r.where}</p>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
