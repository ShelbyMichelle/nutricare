"use client";

import { useMemo } from "react";
import { Button } from "@/oc/components/ui/button";
import { useTemporaryAssessment } from "@/oc/lib/privacy/temporary";
import { ACTIVITY_FACTORS, proteinAspen, proteinIom2005, ree, STRESS_FACTORS, tee } from "@/oc/lib/clinical/paediatric/formulas";
import { REFS } from "@/oc/lib/clinical/paediatric/care";
import { parseNumber } from "@/oc/features/assess/adult/form-state";
import { useCountWhenReady } from "@/oc/lib/usage/count";

const FIELDS = ["sex", "years", "months", "weightKg", "heightCm", "eq", "dose", "why", "kind", "cat", "factor", "ovKcal", "ovReason"] as const;
type F = (typeof FIELDS)[number];
type State = Record<F, string>;
const empty = (): State => ({ ...(Object.fromEntries(FIELDS.map((f) => [f, ""])) as State), eq: "schofield1985", kind: "stress" });

const control =
  "w-full rounded-md border border-line-strong bg-white px-3 py-2.5 text-[15px] text-ink focus:border-brand-700 focus:outline-none focus:shadow-focus";
const pretty = (k: string) => k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/**
 * Paediatric formula calculators (REE, TEE with one factor, protein by IOM 2005
 * and ASPEN), ported from the original formulas tab. Inputs stay in page state
 * and are cleared on Reset, idle lock and leaving the page.
 */
export function ChildFormulas() {
  const [s, setS, reset] = useTemporaryAssessment<State>(empty);
  const set = (f: F) => (v: string) => setS((p) => ({ ...p, [f]: v, ...(f === "kind" ? { cat: "", factor: "" } : {}) }));
  const n = (f: F) => parseNumber(s[f]);
  const age = n("years") != null || n("months") != null ? (n("years") ?? 0) + (n("months") ?? 0) / 12 : null;
  const w = n("weightKg"), h = n("heightCm");
  const table = s.kind === "stress" ? STRESS_FACTORS : ACTIVITY_FACTORS;
  const ready = (s.sex === "M" || s.sex === "F") && age != null && w != null;

  const out = useMemo(() => {
    if (!ready) return null;
    const p1 = proteinIom2005(w!, age!);
    const p2 = proteinAspen(w!, age!, n("dose") ?? undefined, s.why || undefined);
    const r = ree(s.eq as "schofield1985" | "who1985", s.sex, age!, w!, h ?? undefined);
    const t = r.ok && s.cat && n("factor") != null
      ? tee({ reeKcal: r.reeKcalPerDay, kind: s.kind as "stress" | "activity", category: s.cat, factor: n("factor")!, override: n("ovKcal") != null ? { kcal: n("ovKcal")!, reason: s.ovReason } : undefined })
      : null;
    return { p1, p2, r, t };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s, ready]);
  useCountWhenReady("formulas", out != null);

  const input = (f: F, label: string, hint?: string, type = "decimal") => (
    <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={`f_${f}`}>
      {label}
      <input id={`f_${f}`} type="text" inputMode={type === "text" ? "text" : "decimal"} autoComplete="off" value={s[f]} onChange={(e) => set(f)(e.target.value)} className={control} />
      {hint ? <span className="text-xs font-normal text-ink-2">{hint}</span> : null}
    </label>
  );
  const select = (f: F, label: string, opts: [string, string][], ph?: string) => (
    <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={`f_${f}`}>
      {label}
      <select id={`f_${f}`} autoComplete="off" value={s[f]} onChange={(e) => set(f)(e.target.value)} className={control}>
        {ph ? <option value="">{ph}</option> : null}
        {opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );

  return (
    <form autoComplete="off" onSubmit={(e) => e.preventDefault()} className="space-y-4" aria-label="Child formulas">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900 print:hidden">
        <p>Factors are never applied automatically: choose one, and record a reason for any override. Nothing entered is saved.</p>
        <Button type="button" variant="secondary" size="sm" onClick={reset}>Reset</Button>
      </div>
      <div className="grid gap-4 rounded-lg border border-line bg-white p-5 shadow-e1 sm:grid-cols-2 lg:grid-cols-3">
        {select("sex", "Sex", [["M", "Male"], ["F", "Female"]], "Select")}
        {input("years", "Age: years")}
        {input("months", "+ months")}
        {input("weightKg", "Weight (kg)")}
        {input("heightCm", "Height (cm)", "Schofield only")}
        {select("eq", "REE equation", [["schofield1985", "Schofield (1985)"], ["who1985", "WHO (1985)"]])}
        {input("dose", "ASPEN dose chosen (g/kg/day)", "For age bands with a range")}
        {input("why", "Reason for that dose", undefined, "text")}
        {select("kind", "Energy factor type", [["stress", "Stress factor (hospitalised / metabolic stress)"], ["activity", "Activity factor (healthy children)"]])}
        {select("cat", "Condition / activity level", Object.entries(table).map(([k, r]) => [k, `${pretty(k)} (${r[0] === r[1] ? r[0] : `${r[0]}-${r[1]}`})`]), "Select (required)")}
        {input("factor", "Factor value (within range)")}
        {input("ovKcal", "Override TEE (kcal/day, optional)")}
        {input("ovReason", "Reason for override", undefined, "text")}
      </div>

      <section aria-label="Results" className="space-y-3">
        {!out ? <p className="text-sm text-ink-2" role="status">Enter sex, age and weight to calculate.</p> : <>
          <Result title="Protein, healthy children (IOM 2005)" ok={out.p1.ok} error={!out.p1.ok ? out.p1.error : ""} rows={out.p1.ok ? [["Band", out.p1.ageBand], ["Value", `${out.p1.gPerKg} g/kg/day`], ["Estimated protein", `${out.p1.proteinGPerDay} g/day`]] : []} note={out.p1.ok ? out.p1.note : undefined} refText={REFS.iom2005!.text} />
          <Result title="Protein, sick children (ASPEN)" ok={out.p2.ok} error={!out.p2.ok ? out.p2.error : ""} rows={out.p2.ok ? [["Band", out.p2.ageBand], ["Dose", `${out.p2.gPerKg} g/kg/day`], ["Estimated protein", `${out.p2.proteinGPerDay} g/day`]] : []} note="Ranges (under 2 years: 2-3 g/kg/day; 2 to under 13 years: 1.5-2 g/kg/day) need a dose chosen and a reason recorded." refText={REFS.aspen!.text} />
          <Result title="Resting energy (REE)" ok={out.r.ok} error={!out.r.ok ? out.r.error : ""} rows={out.r.ok ? [["Equation", out.r.equation], ["Age band / sex", `${out.r.ageBand} / ${out.r.sex === "M" ? "male" : "female"}`], ["Working", out.r.equationText], ["REE", `${out.r.reeKcalPerDay} kcal/day`]] : []} refText={s.eq === "schofield1985" ? REFS.schofield!.text : REFS.who1985!.text} />
          {out.t ? (
            <Result title={`Total energy (TEE) = REE x one ${s.kind} factor`} ok={out.t.ok} error={!out.t.ok ? out.t.error : ""} rows={out.t.ok ? [["Factor", `${pretty(out.t.category)} ${out.t.factor} (allowed ${out.t.factorRange[0]}-${out.t.factorRange[1]})`], ["Calculated TEE", `${out.t.calculatedTeeKcalPerDay} kcal/day`], [`Final TEE${out.t.overridden ? " (professional override)" : ""}`, `${out.t.finalTeeKcalPerDay} kcal/day`]] : []} refText={REFS.paedFactors!.text} />
          ) : <p className="text-sm text-ink-2">Choose a condition or activity level and a factor to calculate total energy.</p>}
        </>}
      </section>
      <p className="text-xs text-ink-2">Calculated values are clinical decision-support outputs, not prescriptions. Review against your unit protocol and clinical judgement.</p>
    </form>
  );
}

function Result({ title, ok, error, rows, note, refText }: { title: string; ok: boolean; error: string; rows: [string, string][]; note?: string; refText: string }) {
  return (
    <div className="rounded-lg border border-line bg-white p-4 text-sm shadow-e1">
      <h3 className="font-semibold">{title}</h3>
      {ok ? <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[max-content_1fr]">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-ink-2">{k}</dt><dd className="font-medium text-ink">{v}</dd></div>)}</dl>
        : <p role="alert" className="mt-2 text-warning">{error}</p>}
      {note ? <p className="mt-2 text-xs text-ink-2">{note}</p> : null}
      <p className="mt-2 text-xs text-ink-3">Reference: {refText}</p>
    </div>
  );
}
