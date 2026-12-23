"use client";

import { useMemo, useState } from "react";
import { printPage } from "@/oc/lib/share/print-page";
import { copyText } from "@/oc/lib/share/copy-text";
import { useCountWhenReady } from "@/oc/lib/usage/count";
import { Button } from "@/oc/components/ui/button";
import { useTemporaryAssessment } from "@/oc/lib/privacy/temporary";
import { checkEntry, interpretLab, LAB_META, LAB_TESTS, type DefStatus, type Drug, type LabEntry } from "@/oc/lib/clinical/labs/interpret";
import drugsData from "@/oc/lib/data/labs/drugs.json";
import refsData from "@/oc/lib/data/labs/refs.json";
import { control, ListSection, References, Tabs, type Ref } from "@/oc/features/knowledge/shared";
import { cn } from "@/oc/lib/cn";

const DRUGS = drugsData as unknown as Drug[];
const REFS = refsData as unknown as Record<string, Ref>;
export type LabsTab = "interp" | "drugs" | "tests" | "refs";
const TABS = [["interp", "Interpret a result"], ["drugs", "Drug–nutrient reference"], ["tests", "Lab test guide"], ["refs", "Safety and references"]] as const;

const num = (s: string): number | null => {
  const t = String(s ?? "").trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return isFinite(n) ? n : NaN;
};
const localToday = () => new Date().toLocaleDateString("en-CA");

/**
 * Labs and medicines: laboratory interpretation against the laboratory's own
 * range, drug–nutrient reference, test guide and safety rules. Everything
 * typed stays in page state; nothing is saved or sent.
 */
export function LabsPage({ initialTab = "interp", initialTest, initialDrug }: { initialTab?: LabsTab; initialTest?: string; initialDrug?: string }) {
  const [tab, setTab] = useState<LabsTab>(initialTab);
  const [interpTest, setInterpTest] = useState(initialTest && LAB_TESTS[initialTest] ? initialTest : "hb");
  const [interpKey, setInterpKey] = useState(0);
  return (
    <div className="space-y-4">
      <Tabs label="Labs and medicines" tabs={TABS} value={tab} onChange={setTab} />
      {tab === "interp" ? <Interpret key={interpKey} initialTest={interpTest} /> : null}
      {tab === "drugs" ? <DrugReference initialOpen={initialDrug} /> : null}
      {tab === "tests" ? <TestGuide onInterpret={(k) => { setInterpTest(k); setInterpKey((x) => x + 1); setTab("interp"); }} /> : null}
      {tab === "refs" ? <SafetyRefs /> : null}
    </div>
  );
}

type Form = {
  test: string; q: string; date: string; value: string; unit: string; unitOther: string; qual: string; refLo: string; refHi: string; critLo: string; critHi: string;
  labCrit: boolean; preg: string; conds: string[]; findings: string[]; findingOther: string; defStatus: string; ageY: string; ageM: string; sex: string;
  crpV: string; crpLo: string; crpHi: string; shown: boolean;
};
const blank = (test: string, keep?: Partial<Form>): Form => ({
  test, q: "", date: localToday(), value: "", unit: LAB_TESTS[test]!.u[0]!, unitOther: "", qual: "unk", refLo: "", refHi: "", critLo: "", critHi: "", labCrit: false,
  preg: "", conds: [], findings: [], findingOther: "", defStatus: "", ageY: "", ageM: "", sex: "", crpV: "", crpLo: "", crpHi: "", shown: false, ...keep,
});

function TestSelect({ id, value, filter, onChange }: { id: string; value: string; filter: string; onChange: (k: string) => void }) {
  const q = filter.toLowerCase().trim();
  const groups = Object.entries(LAB_META.groups).map(([g, gl]) => [gl, Object.entries(LAB_TESTS).filter(([k, T]) => T.g === g && (!q || k === value || (T.n + " " + T.syn).toLowerCase().includes(q)))] as const).filter(([, ks]) => ks.length);
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={control}>
      {groups.map(([gl, ks]) => <optgroup key={gl} label={gl}>{ks.map(([k, T]) => <option key={k} value={k}>{T.n}</option>)}</optgroup>)}
    </select>
  );
}

function Interpret({ initialTest }: { initialTest: string }) {
  const init = useMemo(() => () => blank(initialTest), [initialTest]);
  const [d, setD, reset] = useTemporaryAssessment<Form>(init);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const T = LAB_TESTS[d.test]!;
  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => setD((p) => ({ ...p, [k]: v }));
  const pick = (k: string) => setD((o) => blank(k, { date: o.date, preg: o.preg, conds: o.conds, ageY: o.ageY, ageM: o.ageM, sex: o.sex, crpV: o.crpV, crpLo: o.crpLo, crpHi: o.crpHi, q: o.q }));
  const toggle = (k: "conds" | "findings", v: string, all: string[]) => setD((p) => { const s = new Set(p[k]); if (s.has(v)) s.delete(v); else s.add(v); return { ...p, [k]: all.filter((x) => s.has(x)) }; });

  const ageYears = d.ageY.trim() || d.ageM.trim() ? (num(d.ageY) ?? 0) + (num(d.ageM) ?? 0) / 12 : null;
  const draft = { date: d.date, value: num(d.value), unit: d.unit === "other" ? d.unitOther.trim() : d.unit, refLo: num(d.refLo), refHi: num(d.refHi), critLo: num(d.critLo), critHi: num(d.critHi) };
  const ageErr = ageYears != null && (!isFinite(ageYears) || ageYears < 0 || ageYears > 120) ? "Check the age." : "";
  const crp = num(d.crpV);
  const err = checkEntry(draft, localToday()) || ageErr || (crp != null && (!isFinite(crp) || crp < 0) ? "Enter CRP as a number." : "");
  const O = d.shown && !err
    ? interpretLab({
      test: d.test, value: draft.value!, unit: draft.unit, date: d.date, qual: T.timing ? d.qual : null, refLo: draft.refLo, refHi: draft.refHi, critLo: draft.critLo, critHi: draft.critHi,
      labCritical: d.labCrit, preg: d.preg as LabEntry["preg"], conds: d.conds, findings: d.findings, findingOther: d.findingOther.trim() || null, defStatus: d.defStatus as DefStatus,
      ageYears, sex: d.sex as LabEntry["sex"], crp: crp != null && isFinite(crp) ? { value: crp, unit: "mg/L", refLo: num(d.crpLo), refHi: num(d.crpHi) } : null,
    })
    : null;
  useCountWhenReady("labs", O != null);

  const input = (k: keyof Form, label: string, hint?: string, props: Record<string, string> = {}) => (
    <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={`ln_${k}`}>
      {label}
      <input id={`ln_${k}`} type="text" inputMode="decimal" autoComplete="off" value={d[k] as string} onChange={(e) => set(k)(e.target.value as never)} className={control} {...props} />
      {hint ? <span className="text-xs font-normal text-ink-2">{hint}</span> : null}
    </label>
  );

  return (
    <form autoComplete="off" onSubmit={(e) => e.preventDefault()} className="space-y-4" aria-label="Interpret a laboratory result">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900 print:hidden">
        <p>Uses only the reference range printed by the laboratory. Nothing entered is saved.</p>
        <Button type="button" variant="secondary" size="sm" onClick={() => { reset(); setMsg(""); }}>Reset</Button>
      </div>
      <section className="space-y-4 rounded-lg border border-line bg-white p-5 shadow-e1">
        <h3 className="font-semibold">Laboratory result</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ln_q">
            Find a test
            <input id="ln_q" type="search" autoComplete="off" value={d.q} onChange={(e) => set("q")(e.target.value)} className={control} placeholder="e.g. ferritin, B12, potassium" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ln_t">
            Laboratory investigation
            <TestSelect id="ln_t" value={d.test} filter={d.q} onChange={pick} />
          </label>
          {input("date", "Date of sample", undefined, { type: "date", inputMode: "none", max: localToday() })}
          {input("value", "Result (as reported)")}
          <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ln_unit">
            Unit
            <select id="ln_unit" value={d.unit} onChange={(e) => set("unit")(e.target.value)} className={control}>
              {T.u.map((u) => <option key={u} value={u}>{u}</option>)}
              <option value="other">Other unit (type it)</option>
            </select>
            {d.unit === "other" ? <input aria-label="Unit as printed" maxLength={20} value={d.unitOther} onChange={(e) => set("unitOther")(e.target.value)} className={control} placeholder="Unit as printed" /> : null}
          </label>
          {T.timing ? (
            <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ln_qual">
              Sample timing
              <select id="ln_qual" value={d.qual} onChange={(e) => set("qual")(e.target.value)} className={control}>
                {Object.entries(LAB_META.glucoseTiming).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
          ) : null}
        </div>
        <h3 className="font-semibold">Laboratory reference range (from the report)</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {input("refLo", "Reference low")}
          {input("refHi", "Reference high")}
        </div>
        <details className="rounded-md border border-line p-3">
          <summary className="cursor-pointer text-sm font-medium">Critical-value policy (optional)</summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {input("critLo", "Laboratory critical low")}
            {input("critHi", "Laboratory critical high")}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d.labCrit} onChange={(e) => set("labCrit")(e.target.checked)} className="size-5" />The laboratory flagged this result as critical or urgent</label>
          </div>
          <p className="mt-2 text-xs text-ink-2">Enter limits only from your laboratory’s critical-value policy. OfficialCare has no built-in critical thresholds.</p>
        </details>
        <h3 className="font-semibold">About the person tested (for this interpretation only)</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {input("ageY", "Age: years", "Optional")}
          {input("ageM", "+ months", "Optional")}
          <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ln_sex">
            Sex
            <select id="ln_sex" value={d.sex} onChange={(e) => set("sex")(e.target.value)} className={control}>
              <option value="">Not recorded</option><option value="F">Female</option><option value="M">Male</option>
            </select>
          </label>
          {d.sex !== "M" ? (
            <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ln_preg">
              Pregnancy status
              <select id="ln_preg" value={d.preg} onChange={(e) => set("preg")(e.target.value)} className={control}>
                <option value="">Not recorded</option><option value="yes">Pregnant</option><option value="no">Not pregnant</option>
              </select>
            </label>
          ) : null}
          {input("crpV", "CRP from the same sample (mg/L)", "Optional: helps interpret iron, zinc, albumin and vitamins")}
          {input("crpLo", "CRP reference low")}
          {input("crpHi", "CRP reference high")}
        </div>
        <fieldset className="rounded-md border border-line p-3">
          <legend className="px-1 text-sm font-medium">Clinical context at the time of the test (changes the cautions shown)</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {Object.entries(LAB_META.contexts).map(([k, l]) => (
              <label key={k} className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 size-5" checked={d.conds.includes(k)} onChange={() => toggle("conds", k, Object.keys(LAB_META.contexts))} />{l}</label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={() => { if (err) { setMsg(err); return; } setMsg(""); set("shown")(true); setTimeout(() => document.getElementById("ln_result")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }}>Show interpretation</Button>
          <span role="status" className={cn("text-sm", msg ? "text-danger" : "text-ink-2")}>{msg || (d.shown && err ? err : "Enter the value and units exactly as printed on the laboratory report.")}</span>
        </div>
      </section>

      {O ? (
        <section id="ln_result" aria-label="Interpretation" className="space-y-3 rounded-lg border border-line bg-white p-5 shadow-e1">
          <h3 className="text-lg font-semibold">Interpretation: {T.n}</h3>
          {O.crit ? <div role="alert" className="rounded-md border border-danger bg-danger-soft p-3 text-sm"><b>Critical result. </b>{O.critTxt}</div> : null}
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span className={cn("rounded px-2 py-0.5 text-xs font-semibold", O.pos === "in" ? "bg-brand-50 text-brand-900" : O.pos === "none" ? "bg-sunken text-ink" : "bg-warning-soft text-ink")}>{LAB_META.positions[O.pos]}</span>
            <span>{O.posTxt}</span>
          </p>
          <ListSection title="What this may mean (possible, not confirmed)" items={O.may} />
          <p className="text-sm"><b>What this result cannot establish: </b>{T.cannot}</p>
          <ListSection title="Interpret with care" items={O.cav} tone="caution" />
          {T.mw ? <p className="rounded-md bg-brand-50 p-3 text-sm text-brand-900">{T.mw}</p> : null}
          <fieldset className="rounded-md border border-line p-3">
            <legend className="px-1 text-sm font-medium">Supporting assessment findings (tick what you have confirmed)</legend>
            <div className="grid gap-2">
              {T.ask.map((q) => <label key={q} className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 size-5" checked={d.findings.includes(q)} onChange={() => toggle("findings", q, T.ask)} />{q}</label>)}
              <input aria-label="Other finding (optional)" maxLength={160} value={d.findingOther} onChange={(e) => set("findingOther")(e.target.value)} className={control} placeholder="Other finding (optional)" />
            </div>
          </fieldset>
          {T.def ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="text-sm"><h4 className="font-semibold">Deficiency status</h4>
                <p>{O.def ? LAB_META.deficiency[O.def as "possible"] : "Not assessed: the result is not below the laboratory range."}</p>
                {O.def === "possible" ? <p className="text-xs text-ink-2">A single result is a screening finding. Confirmation needs the clinical picture, inflammation status and, where indicated, confirmatory tests.</p> : null}
              </div>
              <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ln_def">
                Deficiency status (your review)
                <select id="ln_def" value={d.defStatus} onChange={(e) => set("defStatus")(e.target.value)} className={control}>
                  <option value="">{O.pos === "low" ? "Possible (default for a low result)" : "Not assessed"}</option>
                  {Object.entries(LAB_META.deficiency).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </label>
            </div>
          ) : null}
          <div className="rounded-md border border-brand-200 p-3 text-sm">
            <h4 className="font-semibold">Nutrition diagnosis (PES) suggestion</h4>
            {O.dx ? <><p className="mt-1">{O.dx.pes}</p><p className="mt-1 text-xs text-ink-2">Suggestion for your review: confirm the problem and complete the etiology before use.</p></> : <p className="mt-1 text-ink-2">{O.dxWhy}</p>}
          </div>
          <ListSection title="Nutrition intervention considerations" items={T.act} />
          <ListSection title="Monitoring and evaluation indicators" items={T.mon} />
          <ListSection title="Clinician, pharmacist or prescriber referral" items={T.refer} tone="refer" />
          <p className="text-xs text-ink-2">OfficialCare does not recommend starting, stopping or changing any prescription medicine or high-dose supplement.</p>
          <References ids={O.refs} refs={REFS} />
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button type="button" variant="secondary" size="sm" onClick={printPage}>Print</Button>
            <Button type="button" variant="secondary" size="sm" onClick={async () => setCopied((await copyText([`${T.n}: ${O.posTxt}`, ...O.may.map((x) => "- " + x), O.dx ? "PES (for review): " + O.dx.pes : ""].filter(Boolean).join("\n"))) ? "Summary copied. OfficialCare has not saved it." : "Copy is not available in this browser. Use Print instead.")}>Copy summary</Button>
          </div>
          {copied ? <p role="status" className="text-sm text-ink-2 print:hidden">{copied}</p> : null}
        </section>
      ) : null}
    </form>
  );
}

function DrugReference({ initialOpen }: { initialOpen?: string }) {
  const [q, setQ] = useState("");
  const [cls, setCls] = useState("");
  const [nut, setNut] = useState("");
  const classes = useMemo(() => [...new Set(DRUGS.map((d) => d.cls))].sort(), []);
  const nutrients = useMemo(() => [...new Set(DRUGS.flatMap((d) => d.nut))].sort(), []);
  const s = q.toLowerCase().trim();
  const list = DRUGS.filter((d) => (!cls || d.cls === cls) && (!nut || d.nut.includes(nut)) && (!s || [d.n, d.cls, d.syn, ...d.gen, ...d.nut, ...(LAB_META.aliases[d.id] || [])].join(" ").toLowerCase().includes(s)));
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ln_dq">Search<input id="ln_dq" type="search" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} className={control} placeholder="Generic name, drug class or nutrient" /></label>
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ln_dc">Drug class<select id="ln_dc" value={cls} onChange={(e) => setCls(e.target.value)} className={control}><option value="">All classes</option>{classes.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ln_dn">Nutrient<select id="ln_dn" value={nut} onChange={(e) => setNut(e.target.value)} className={control}><option value="">All nutrients</option>{nutrients.map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      <p className="rounded-md bg-warning-soft/60 p-3 text-sm">Possible interactions only: verify the exact medicine and product, dose and formulation. Do not stop foods or medicines on the basis of this list; consult the prescriber or pharmacist before changing medicines, supplements, feed schedules or diet.</p>
      <p className="text-sm text-ink-2" role="status">{list.length} of {DRUGS.length} entries</p>
      {list.map((D) => (
        <details key={D.id} open={D.id === initialOpen} className="rounded-lg border border-line bg-white p-4 shadow-e1">
          <summary className="cursor-pointer"><b>{D.n}</b> <span className="text-sm text-ink-2">· {D.cls}</span> <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">{D.nut.map((n) => <span key={n} className="rounded bg-brand-50 px-1.5 py-0.5 text-[11px] text-brand-900">{n}</span>)}</span></summary>
          <div className="mt-3 space-y-2 text-sm">
            <p className="text-ink-2">Generic names: {D.gen.join(", ")}</p>
            {D.itype ? <p><b>Interaction type: </b>{D.itype}</p> : null}
            <p><b>Mechanism: </b>{D.mech}</p>
            <p><b>Possible deficiency or toxicity risk: </b>{D.risk}</p>
            {D.food ? <p><b>Food and timing: </b>{D.food}</p> : null}
            <ListSection title="Nutrition assessment questions" items={D.ask} />
            <ListSection title="Nutrition management considerations" items={D.care} />
            <ListSection title="Monitoring" items={D.mon} />
            <ListSection title="When pharmacist or prescriber review is needed" items={D.refer} tone="refer" />
            {D.popc ? <p className="text-ink-2"><b>Special populations: </b>{D.popc}</p> : null}
            {D.mw ? <p className="rounded-md bg-brand-50 p-3 text-brand-900">{D.mw}</p> : null}
            <ListSection title="Needs verification" items={D.verify} tone="verify" />
            <References ids={D.refs} refs={REFS} />
          </div>
        </details>
      ))}
    </div>
  );
}

function TestGuide({ onInterpret }: { onInterpret: (k: string) => void }) {
  const [q, setQ] = useState("");
  const [g, setG] = useState("");
  const s = q.toLowerCase().trim();
  const list = Object.entries(LAB_TESTS).filter(([, T]) => (!g || T.g === g) && (!s || (T.n + " " + T.syn).toLowerCase().includes(s)));
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ln_tq">Search<input id="ln_tq" type="search" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} className={control} placeholder="Search tests" /></label>
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="ln_tg">Group<select id="ln_tg" value={g} onChange={(e) => setG(e.target.value)} className={control}><option value="">All groups</option>{Object.entries(LAB_META.groups).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      </div>
      <p className="text-sm text-ink-2">OfficialCare holds no reference intervals: always use the range printed by the reporting laboratory.</p>
      <p className="text-sm text-ink-2" role="status">{list.length} tests</p>
      {list.map(([k, T]) => (
        <details key={k} className="rounded-lg border border-line bg-white p-4 shadow-e1">
          <summary className="cursor-pointer"><b>{T.n}</b> <span className="text-sm text-ink-2">· {LAB_META.groups[T.g]} · units: {T.u.join(", ")}</span></summary>
          <div className="mt-3 space-y-2 text-sm">
            <ListSection title="If below the laboratory range, it may mean" items={T.low} />
            <ListSection title="If above the laboratory range, it may mean" items={T.high} />
            <p><b>Cannot establish: </b>{T.cannot}</p>
            <ListSection title="Interpret with care" items={T.conf} tone="caution" />
            {T.mw ? <p className="rounded-md bg-brand-50 p-3 text-brand-900">{T.mw}</p> : null}
            <ListSection title="Nutrition assessment questions" items={T.ask} />
            <ListSection title="Nutrition intervention considerations" items={T.act} />
            <ListSection title="Monitoring" items={T.mon} />
            <ListSection title="Referral" items={T.refer} tone="refer" />
            <p className="text-ink-2"><b>Nutrition diagnosis: </b>{T.dx ? `A PES suggestion ("${Object.values(T.dx)[0]}") is offered only when the result is outside the laboratory range and a supporting assessment finding is recorded.` : T.nodx}</p>
            <References ids={T.refs} refs={REFS} />
            <Button type="button" variant="secondary" size="sm" onClick={() => onInterpret(k)}>Interpret a {T.n} result</Button>
          </div>
        </details>
      ))}
    </div>
  );
}

function SafetyRefs() {
  const ver = [
    ...DRUGS.flatMap((d) => (d.verify || []).map((v) => d.n + ": " + v)),
    ...Object.values(LAB_TESTS).filter((T) => T.mw).map((T) => T.n + ": " + T.mw),
    ...DRUGS.filter((d) => d.mw).map((d) => d.n + ": " + d.mw),
  ];
  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-line bg-white p-5 shadow-e1"><h3 className="font-semibold">Clinical safety rules applied</h3><ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">{LAB_META.safety.map((s) => <li key={s}>{s}</li>)}</ol></section>
      <section className="rounded-lg border border-line bg-white p-5 shadow-e1"><h3 className="font-semibold">Items needing verification or local clinical confirmation</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{ver.map((v, i) => <li key={i}>{v}</li>)}</ul>
        <p className="mt-2 text-xs text-ink-2">Sources marked “Needs verification” could not be opened when the content was checked (10 Dec 2026); statements relying only on them should be confirmed before local use.</p></section>
      <section className="rounded-lg border border-line bg-white p-5 shadow-e1"><References ids={Object.keys(REFS)} refs={REFS} /></section>
    </div>
  );
}
