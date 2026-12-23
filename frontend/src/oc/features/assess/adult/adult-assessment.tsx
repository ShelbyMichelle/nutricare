"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { copyText } from "@/oc/lib/share/copy-text";
import { printPage } from "@/oc/lib/share/print-page";
import { Button } from "@/oc/components/ui/button";
import { Card } from "@/oc/components/ui/card";
import { cn } from "@/oc/lib/cn";
import { useTemporaryAssessment } from "@/oc/lib/privacy/temporary";
import { setMealPlanHandoff } from "@/oc/lib/privacy/meal-plan-handoff";
import { useRouter } from "next/navigation";
import { assessAdult, espenProteinOptions, type AdultCard, type CardStatus } from "@/oc/lib/clinical/adult/engine";
import { CONTEXTS, ENERGY_ROWS, STRESS_ROWS } from "@/oc/lib/clinical/adult/tables";
import { emptyAdultForm, toAdultInput, type AdultField, type AdultFormState } from "@/oc/features/assess/adult/form-state";
import { RESULT_SECTIONS, NOTICE, summaryLines } from "@/oc/features/assess/adult/summary";
import { useCountWhenReady } from "@/oc/lib/usage/count";

type Opt = readonly [string, string];
const control =
  "w-full rounded-md border border-line-strong bg-white px-3 py-2.5 text-[15px] text-ink focus:border-brand-700 focus:outline-none focus:shadow-focus";

const STATUS: Record<CardStatus, { label: string; tone: string }> = {
  ok: { label: "Normal", tone: "bg-brand-50 text-brand-800" },
  attention: { label: "Note", tone: "bg-warning-soft text-warning" },
  risk: { label: "Attention", tone: "bg-danger-soft text-danger" },
  info: { label: "", tone: "" },
  blocked: { label: "Not calculated", tone: "bg-sunken text-ink-2" },
  needs_input: { label: "Needs input", tone: "bg-warning-soft text-warning" },
};

interface FieldCtx { s: AdultFormState; set: (f: AdultField) => (v: string) => void; placeholder: (f: AdultField) => string | undefined }
const Ctx = createContext<FieldCtx | null>(null);
const useField = () => useContext(Ctx)!;

function Num({ f, label, hint }: { f: AdultField; label: string; hint?: string }) {
  const { s, set, placeholder } = useField();
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={`a_${f}`}>
      {label}
      <input id={`a_${f}`} name={f} inputMode="decimal" type="text" autoComplete="off" value={s[f]}
        onChange={(e) => set(f)(e.target.value)} className={control} placeholder={placeholder(f)} />
      {hint ? <span className="text-xs font-normal text-ink-2">{hint}</span> : null}
    </label>
  );
}
function Text({ f, label }: { f: AdultField; label: string }) {
  const { s, set } = useField();
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={`a_${f}`}>
      {label}
      <input id={`a_${f}`} name={f} type="text" autoComplete="off" value={s[f]} onChange={(e) => set(f)(e.target.value)} className={control} />
    </label>
  );
}
function Sel({ f, label, opts, ph = "Select", hint }: { f: AdultField; label: string; opts: readonly Opt[]; ph?: string; hint?: string }) {
  const { s, set } = useField();
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={`a_${f}`}>
      {label}
      <select id={`a_${f}`} name={f} autoComplete="off" value={opts.some(([v]) => v === s[f]) ? s[f] : ""} onChange={(e) => set(f)(e.target.value)} className={control}>
        <option value="">{ph}</option>
        {opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
      {hint ? <span className="text-xs font-normal text-ink-2">{hint}</span> : null}
    </label>
  );
}

function Section({ title, open = false, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-lg border border-line bg-white shadow-e1 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer items-center justify-between px-5 py-4 font-semibold">
        {title}
        <span aria-hidden className="text-ink-3 transition-transform group-open:rotate-180">⌄</span>
      </summary>
      <div className="grid gap-4 border-t border-line px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </details>
  );
}

export function AdultAssessment() {
  const [s, setS, reset] = useTemporaryAssessment<AdultFormState>(emptyAdultForm);
  const [copied, setCopied] = useState<string | null>(null);
  const set = (f: AdultField) => (v: string) => setS((prev) => ({ ...prev, [f]: v }));

  const input = useMemo(() => toAdultInput(s), [s]);
  const R = useMemo(() => assessAdult(input), [input]);
  const router = useRouter();
  const ctx = CONTEXTS.find((c) => c.key === input.context) ?? null;
  const method = input.energyMethod ?? R.suggestions.energyMethod;
  const energyRows = ctx && ctx.energy.length ? ENERGY_ROWS.filter((r) => ctx.energy.includes(r.key)) : ENERGY_ROWS;
  const stressRows = ctx && ctx.stress.length ? STRESS_ROWS.filter((r) => ctx.stress.includes(r.key)) : STRESS_ROWS;
  const stressRow = STRESS_ROWS.find((r) => r.key === input.stressKey);
  const T = R.targets;

  function placeholderFor(f: AdultField): string | undefined {
    if (f === "stressFactor" && stressRow) return `${stressRow.low}-${stressRow.high}`;
    if (f === "activityFactor") return input.extras?.activity === "bedridden" ? "1.1-1.2" : "1.2-1.45";
    if (f === "approvedEnergyKcal" && T.energy?.calculated != null) return `Calculated: ${Math.round(T.energy.calculated)}`;
    if (f === "approvedProteinG" && T.protein?.calculated != null) return `Calculated: ${Math.round(T.protein.calculated * 10) / 10}`;
    return undefined;
  }

  const summaryText = () => summaryLines(input, s.assessmentDate, R, s.pes).join("\n");
  async function copySummary() {
    setCopied((await copyText(summaryText())) ? "Summary copied. OfficialCare has not saved it." : "Copy is not available in this browser. Use Print instead.");
  }
  function clearAll() {
    reset();
    setCopied(null);
  }
  const addPes = (pes: string) => setS((p) => ({ ...p, pes: p.pes ? `${p.pes}\n${pes}` : pes }));

  const card = (id: string) => R.cards.find((c) => c.id === id)!;
  useCountWhenReady("adult", card("bmi").status !== "needs_input");
  const adimeLines = ["bmi", "gwg", "wtchange", "muac", "ibw", "ubw"].map((id) => R.cards.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c && c.status !== "needs_input").map((c) => `${c.title}: ${c.value}`);
  if (s.dxText.trim() || ctx) adimeLines.unshift(`Diagnosis: ${s.dxText.trim() || "-"}${ctx ? ` | category: ${ctx.label}` : ""}`);
  const ec = card("energy"), pc = card("protein"), fl = card("fluid"), cho = card("cho"), fat = card("fat");
  if (ec.value || pc.value) adimeLines.push(`Estimated requirements: energy ${ec.value || "-"}; protein ${pc.value || "-"}${fl.value ? `; fluid ${fl.value}` : ""}`);

  return (
    <Ctx.Provider value={{ s, set, placeholder: placeholderFor }}>
    <form autoComplete="off" onSubmit={(e) => e.preventDefault()} className="space-y-4 print:space-y-2" aria-label="Adult nutrition assessment">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900 print:hidden">
        <p>Nothing you enter here is saved or sent anywhere. It is cleared when you press Reset, leave this page, sign out, or the screen locks.</p>
        <Button type="button" variant="secondary" size="sm" onClick={clearAll}>Reset assessment</Button>
      </div>

      <div className="space-y-3 print:hidden">
        <Section title="Patient information" open>
          <Num f="ageYears" label="Age (years)" />
          <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="a_assessmentDate">
            Assessment date
            <input id="a_assessmentDate" type="date" autoComplete="off" value={s.assessmentDate} onChange={(e) => set("assessmentDate")(e.target.value)} className={control} />
          </label>
          <Sel f="sex" label="Sex" opts={[["M", "Male"], ["F", "Female"]]} />
          {input.sex === "F" && <Sel f="lifeStage" label="Pregnancy / lactation" opts={[["pregnant", "Pregnant"], ["lactating", "Lactating"]]} ph="Neither" />}
          {input.sex === "F" && input.lifeStage === "pregnant" && <Num f="prePregnancyWeightKg" label="Weight before pregnancy (kg)" />}
          {input.sex === "F" && input.lifeStage === "pregnant" && <Num f="pregnancyWeeks" label="Weeks of pregnancy" />}
          <Sel f="setting" label="Care setting" opts={[["hospital", "Hospital ward"], ["outpatient", "Outpatient or community"]]} ph="Hospital ward (default)" />
          <Text f="dxText" label="Medical diagnosis (as recorded)" />
          <Sel f="context" label="Clinical category used for requirements" opts={CONTEXTS.map((c) => [c.key, c.label] as const)} ph="Not listed / general" />
          <Num f="heightCm" label="Height (cm)" />
          <Num f="weightKg" label="Weight (kg)" />
        </Section>

        <Section title="Anthropometric assessment">
          <Num f="muacCm" label="MUAC (cm)" />
          <Num f="waistCm" label="Waist circumference (cm)" />
          <Num f="usualWeightKg" label="Usual weight (kg)" />
          {input.usualWeightKg !== null && <Sel f="usualTimeframe" label="Weight change over" opts={[["1w", "1 week"], ["1m", "1 month"], ["3m", "3 months"], ["6m", "6 months"]]} />}
          <Num f="ibwKg" label="Ideal body weight (kg)" hint="Enter your validated IBW: the manual gives no equation." />
          <details className="col-span-full rounded-md border border-line px-4 py-3">
            <summary className="cursor-pointer text-sm font-medium">Height or weight cannot be measured?</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Num f="kneeHeightCm" label="Knee height (cm)" />
              <Num f="demiSpanCm" label="Demi-span (cm)" />
              <Num f="ulnaCm" label="Ulna length (cm)" />
              <Num f="calfCm" label="Calf circumference (cm)" />
              <Num f="subscapularMm" label="Subscapular skinfold (mm)" />
              <Sel f="equationGroup" label="Equation group (as printed in the source)" opts={[["black", "Black"], ["white", "White"]]} ph="Select if using knee height" />
            </div>
          </details>
        </Section>

        <Section title="Clinical information">
          <Sel f="oedema" label="Oedema" opts={[["mild", "Mild"], ["moderate", "Moderate"], ["severe", "Severe"]]} ph="None" />
          <Sel f="ascites" label="Ascites" opts={[["minimal", "Minimal"], ["moderate", "Moderate"], ["severe", "Severe"]]} ph="None" />
          <Sel f="weightBasis" label="Weight used for calculations" ph="Auto (actual unless oedema/ascites)"
            opts={[["actual", "Actual weight"], ["dry", "Dry weight (oedema/ascites removed)"], ["ibw", "Ideal body weight"], ["adjusted25", "Adjusted weight, 25%"], ["adjusted50", "Adjusted weight, 50%"]]} />
          {input.weightBasis && input.weightBasis !== "actual" && <Text f="basisReason" label="Reason for this weight" />}
          <Sel f="energyMethod" label="Energy method" ph="Suggested for this setting" opts={[["harris_stress", "Harris-Benedict x stress factor"], ["weight_based", "Weight-based, by condition"]]} />
          {method === "weight_based" ? (
            <Sel f="energyRowKey" label="Condition for weight-based energy" ph="Automatic / none"
              opts={energyRows.map((r) => [r.key, `${r.label}: ${r.low === r.high ? r.low : `${r.low}-${r.high}`} kcal/kg`] as const)} />
          ) : (
            <>
              <Sel f="stressKey" label="Stress condition" ph="Automatic / none"
                opts={[...stressRows.map((r) => [r.key, `${r.label}: ${r.low === r.high ? r.low : `${r.low}-${r.high}`}`] as const), ["custom", "Other: enter your own factor: 0.5-2.5"] as const]} />
              <Num f="stressFactor" label="Stress factor" hint="Blank = OfficialCare picks it (single source value, or midpoint of the range)." />
              <Text f="stressReason" label="Reason for your factor (needed outside the source range)" />
            </>
          )}
          <Sel f="proteinCategory" label="Clinical stress for protein" ph="Automatic (OfficialCare suggests)" opts={[["0", "0 - Normal"], ["1", "1 - Mild"], ["2", "2 - Moderate"], ["3", "3 - Severe"]]} />
          <Sel f="espenProteinKey" label="ESPEN protein recommendation (optional; replaces the stress category)" ph="None: use the stress category"
            opts={espenProteinOptions(input.context).map((o) => [o.key, o.label] as const)} />
          <details className="col-span-full rounded-md border border-line px-4 py-3">
            <summary className="cursor-pointer text-sm font-medium">Optional energy adjustments</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={s.ventilated === "true"} onChange={(e) => set("ventilated")(e.target.checked ? "true" : "")} className="h-4 w-4" />
                Ventilated (x0.95)
              </label>
              <Num f="tempC" label="Body temperature (C)" hint="+/-13% per degree from 37 C" />
              <Num f="sedation" label="Sedation factor (0.75-1.00)" />
              <Sel f="activity" label="Activity" ph="None" opts={[["bedridden", "Bedridden and awake"], ["restless", "Very restless"]]} />
              {input.extras?.activity && <Num f="activityFactor" label="Activity factor" />}
            </div>
          </details>
          <details className="col-span-full rounded-md border border-line px-4 py-3">
            <summary className="cursor-pointer text-sm font-medium">Laboratory and intake details</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Num f="glucoseMmol" label="Blood glucose (mmol/L)" />
              <Num f="urineVolumeL" label="24-h urine volume (L)" />
              <Num f="urineUreaMmolL" label="Urinary urea (mmol/L)" />
              <Num f="proteinIntakeG" label="Protein intake, same 24 h (g)" />
              <Num f="serumKmmol" label="Serum potassium (mmol/L)" />
              <Num f="fluidIntakeMl" label="Total fluid intake (mL)" />
              <Num f="fluidOutputMl" label="Total fluid output (mL)" />
              <Num f="propofolMlPerDay" label="Propofol (mL/day)" />
              <Sel f="macroContext" label="Carbohydrate : fat ratio of non-protein energy" ph="Suggested from the glucose value"
                opts={[["normal", "70 : 30"], ["glucose_intolerance", "60 : 40 (glucose above 10 mmol/L)"], ["respiratory", "50 : 50 (respiratory failure, high pCO2)"]]} />
            </div>
          </details>
        </Section>
      </div>

      <section aria-labelledby="req-h" className="space-y-3">
        <h2 id="req-h" className="font-serif text-xl font-semibold">Nutrition requirements</h2>
        <p className="text-sm text-ink-2 print:hidden">
          OfficialCare calculates energy and protein automatically and updates them as you type. Review the result; to change it, type your own value below (leave blank to keep the calculation).
        </p>
        <div className="grid gap-4 sm:grid-cols-2 print:hidden">
          <Num f="approvedEnergyKcal" label="Change energy (kcal/day, optional)" />
          <Num f="approvedProteinG" label="Change protein (g/day, optional)" />
        </div>
        <p className="text-sm" role="status" aria-live="polite">
          {T.energy || T.protein
            ? `Used for this assessment: energy ${T.energy ? `${T.energy.value.toLocaleString("en-US")} kcal/day (${T.energy.src})` : "not yet calculated"}; protein ${T.protein ? `${T.protein.value} g/day (${T.protein.src})` : "not yet calculated"}.`
            : "OfficialCare calculates energy and protein once age, sex, height and weight are entered."}
        </p>
        {R.errors.map((e) => <p key={e} role="alert" className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">{e}</p>)}
        {R.warnings.map((w) => <p key={w} className="rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning">{w}</p>)}

        {RESULT_SECTIONS.map((sec) => {
          const cs = R.cards.filter((c) => sec.ids.includes(c.id) && c.status !== "needs_input");
          if (!cs.length) return null;
          return (
            <div key={sec.title} className="space-y-2">
              <h3 className="font-semibold">{sec.title}</h3>
              {cs.map((c) => <ResultCard key={c.id} c={c} />)}
            </div>
          );
        })}

        {R.needs.length > 0 && (
          <details className="rounded-lg border border-line bg-white px-4 py-3 print:hidden">
            <summary className="cursor-pointer font-medium">Still needed to complete the assessment <span className="ml-2 rounded-full bg-warning-soft px-2 py-0.5 text-xs text-warning">{R.needs.length}</span></summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{R.needs.map((n) => <li key={n}>{n}</li>)}</ul>
          </details>
        )}
        <details className="rounded-lg border border-line bg-white px-4 py-3 print:hidden">
          <summary className="cursor-pointer font-medium">Calculation limits <span className="ml-2 rounded-full bg-sunken px-2 py-0.5 text-xs">{R.issues.length}</span></summary>
          <ul className="mt-2 space-y-1 text-sm text-ink-2">
            {R.issues.map((i) => <li key={i.id}><b className="text-ink">{i.area}: </b>{i.issue} {i.action}{i.blocking ? " [not calculated]" : ""}</li>)}
          </ul>
        </details>
      </section>

      <Card className="space-y-4">
        <h2 className="font-serif text-xl font-semibold">Nutrition Care Process (ADIME)</h2>
        <div>
          <h3 className="font-semibold">A: Assessment</h3>
          {adimeLines.length ? <ul className="mt-1 list-disc pl-5 text-sm">{adimeLines.map((l) => <li key={l}>{l}</li>)}</ul> : <p className="text-sm text-ink-2">Anthropometric results will appear here automatically.</p>}
        </div>
        <div>
          <h3 className="font-semibold">D: Diagnosis (suggestions for your review)</h3>
          {!R.diagnoses.length && <p className="text-sm text-ink-2">No nutrition problems suggested from the data entered.</p>}
          <div className="mt-2 space-y-2">
            {R.diagnoses.map((d) => (
              <div key={d.pes} className="rounded-md border border-line bg-surface-2 p-3 text-sm">
                <p className="font-medium">{d.problem}</p>
                <p className="text-ink-2">Evidence: {d.evidence.join("; ")}</p>
                <p className="mt-1">{d.pes}</p>
                <button type="button" className="mt-1 text-sm font-medium text-brand-700 underline print:hidden" onClick={() => addPes(d.pes)}>Add to my PES statement</button>
              </div>
            ))}
          </div>
          <label htmlFor="a_pes" className="mt-3 flex flex-col gap-1.5 text-sm font-medium">
            Your PES statement(s)
            <textarea id="a_pes" rows={3} autoComplete="off" value={s.pes} onChange={(e) => set("pes")(e.target.value)} className={control} />
          </label>
        </div>
        <div>
          <h3 className="font-semibold">I: Intervention</h3>
          {T.energy && T.protein ? (
            <ul className="mt-1 list-disc pl-5 text-sm">
              <li>Energy target {T.energy.value} kcal/day ({T.energy.src}), protein {T.protein.value} g/day ({T.protein.src})</li>
              {cho.value ? <li>Carbohydrate {cho.value}, fat {fat.value}</li> : null}
              {fl.value ? <li>Fluid estimate {fl.value}{fl.status === "attention" ? " (needs clinical decision)" : ""}</li> : null}
            </ul>
          ) : <p className="text-sm text-ink-2">Energy and protein appear here once OfficialCare can calculate them (age, sex, height and weight needed).</p>}
        </div>
        <div>
          <h3 className="font-semibold">M: Monitoring</h3>
          <p className="text-sm text-ink-2">OfficialCare keeps no patient records, so it cannot compare visits. Record the values to re-check in your facility&apos;s own record.</p>
        </div>
      </Card>
      <p className="text-xs text-ink-2">{NOTICE}</p>
      <div className="flex flex-wrap gap-3 print:hidden">
        <Button type="button" onClick={printPage}>Print</Button>
        <Button type="button" variant="secondary" onClick={copySummary}>Copy summary</Button>
        {R.targets.energy && R.targets.protein ? (
          <Button type="button" variant="secondary" onClick={() => { setMealPlanHandoff({ energyKcal: R.targets.energy!.value, proteinG: R.targets.protein!.value, ageYears: input.ageYears ?? null, from: "adult" }); router.push("/meal-plan"); }}>Make a meal plan</Button>
        ) : null}
        <Button type="button" variant="ghost" onClick={clearAll}>Reset assessment</Button>
      </div>
      {copied && <p role="status" className="text-sm text-ink-2">{copied}</p>}
    </form>
    </Ctx.Provider>
  );
}

function ResultCard({ c }: { c: AdultCard }) {
  const st = STATUS[c.status];
  return (
    <details className="rounded-lg border border-line bg-white shadow-e1 print:shadow-none" open={false}>
      <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
        <span className="font-medium">{c.title}</span>
        <span className="text-ink">{c.value || ""}</span>
        {st.label ? <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", st.tone)}>{st.label}</span> : null}
        {c.flags.length > 0 && c.status !== "blocked" ? (
          <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">{c.flags.length} note{c.flags.length > 1 ? "s" : ""}</span>
        ) : null}
      </summary>
      <div className="space-y-2 border-t border-line px-4 py-3 text-sm">
        {c.flags.length > 0 && <ul className="list-disc space-y-1 pl-5 text-warning">{c.flags.map((f) => <li key={f}>{f}</li>)}</ul>}
        {c.formula && <p><b>Formula: </b>{c.formula}</p>}
        {c.steps.length > 0 && <ul className="list-disc space-y-1 pl-5 text-ink-2">{c.steps.map((x) => <li key={x}>{x}</li>)}</ul>}
        {Object.keys(c.inputs).length > 0 && (
          <p className="text-ink-2"><b className="text-ink">Inputs used: </b>{Object.entries(c.inputs).map(([k, v]) => `${k} = ${v === null || v === undefined ? "-" : String(v)}`).join(", ")}</p>
        )}
        <div>
          <b>References: </b>
          {c.refs && c.refs.length ? (
            <ul className="list-disc space-y-1 pl-5">{c.refs.map((r) => <li key={r.text} className={r.verify ? "text-warning" : ""}>{r.text}</li>)}</ul>
          ) : c.reference}
        </div>
        {c.notes.length > 0 && <ul className="list-disc space-y-1 pl-5 text-ink-2">{c.notes.map((x) => <li key={x}>{x}</li>)}</ul>}
      </div>
    </details>
  );
}
