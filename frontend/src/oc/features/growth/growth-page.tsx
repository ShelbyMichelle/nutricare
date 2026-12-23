"use client";

import { useMemo, useState, type ReactNode } from "react";
import { copyText } from "@/oc/lib/share/copy-text";
import { printPage } from "@/oc/lib/share/print-page";
import { Button } from "@/oc/components/ui/button";
import { Card } from "@/oc/components/ui/card";
import { useTemporaryAssessment } from "@/oc/lib/privacy/temporary";
import { childAge, emptyChildForm, type ChildField, type ChildFormState } from "@/oc/features/assess/child/form-state";
import { GROWTH_REF, growthFor, INDICATOR_NAME, resultLine } from "@/oc/features/assess/child/growth";
import { GrowthCharts } from "@/oc/features/growth/growth-charts";
import { classifyMuac } from "@/oc/lib/clinical/paediatric/muac";
import { DAYS_PER_MONTH } from "@/oc/lib/clinical/growth/dates";
import { useCountWhenReady } from "@/oc/lib/usage/count";

const control =
  "w-full rounded-md border border-line-strong bg-white px-3 py-2.5 text-[15px] text-ink focus:border-brand-700 focus:outline-none focus:shadow-focus";

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={id}>
      {label}
      {children}
      {hint ? <span className="text-xs font-normal text-ink-2">{hint}</span> : null}
    </label>
  );
}

const STATUS_STYLE: Record<string, string> = {
  calculated: "bg-white",
  implausible_check_measurement: "bg-warning-soft",
};

/**
 * WHO growth z-scores, percentiles and charts for one child, worked out on this
 * screen. Nothing is saved, so there is no history: press Reset for the next child.
 */
export function GrowthPage() {
  const [s, setS, reset] = useTemporaryAssessment<ChildFormState>(emptyChildForm);
  const [copied, setCopied] = useState<string | null>(null);
  const set = (f: ChildField) => (v: string) => setS((p) => ({ ...p, [f]: v }));
  const age = useMemo(() => childAge(s), [s]);
  const out = useMemo(() => growthFor(s, age), [s, age]);
  useCountWhenReady("growth", out.kind === "ok");

  const text = (f: ChildField, label: string, hint?: string) => (
    <Field id={`g_${f}`} label={label} hint={hint}>
      <input id={`g_${f}`} name={f} type="text" inputMode="decimal" autoComplete="off" value={s[f]} onChange={(e) => set(f)(e.target.value)} className={control} />
    </Field>
  );
  const date = (f: ChildField, label: string, hint?: string) => (
    <Field id={`g_${f}`} label={label} hint={hint}>
      <input id={`g_${f}`} name={f} type="date" autoComplete="off" value={s[f]} onChange={(e) => set(f)(e.target.value)} className={control} />
    </Field>
  );
  const select = (f: ChildField, label: string, opts: readonly (readonly [string, string])[], ph: string) => (
    <Field id={`g_${f}`} label={label}>
      <select id={`g_${f}`} name={f} autoComplete="off" value={s[f]} onChange={(e) => set(f)(e.target.value)} className={control}>
        <option value="">{ph}</option>
        {opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </Field>
  );

  const months = age.days != null ? age.days / DAYS_PER_MONTH : null;
  const muacCm = s.muacCm.trim() ? Number(s.muacCm.replace(",", ".")) : null;
  const muac = months != null && muacCm != null ? classifyMuac(muacCm, months, s.oedema === "+" || s.oedema === "++" || s.oedema === "+++") : null;

  const lines =
    out.kind === "ok"
      ? [
          "# OfficialCare WHO growth assessment",
          "Not saved by OfficialCare. Keep this in your facility's own record if needed.",
          `Assessment date ${s.assessmentDate}; sex ${s.sex}; age ${Math.floor(out.assessment.ageMonthsUsed)} months${out.approximateAge ? " (as typed, approximate)" : ""}`,
          ...out.assessment.results.map(resultLine),
          ...out.assessment.warnings.map((w) => `Note: ${w}`),
          `Reference: ${GROWTH_REF}`,
        ]
      : [];
  async function copySummary() {
    setCopied((await copyText(lines.join("\n"))) ? "Summary copied. OfficialCare has not saved it." : "Copy is not available in this browser. Use Print instead.");
  }

  return (
    <form autoComplete="off" onSubmit={(e) => e.preventDefault()} className="space-y-4 print:space-y-2" aria-label="WHO growth assessment">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900 print:hidden">
        <p>Nothing you enter here is saved or sent anywhere. It is cleared when you press Reset, leave this page, sign out, or the screen locks.</p>
        <Button type="button" variant="secondary" size="sm" onClick={() => { reset(); setCopied(null); }}>Reset assessment</Button>
      </div>

      <Card className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:hidden">
        {select("sex", "Sex", [["M", "Boy"], ["F", "Girl"]], "Select")}
        {date("dob", "Date of birth", "Gives the exact age. Leave blank if unknown.")}
        {date("assessmentDate", "Assessment date")}
        {text("ageMonths", "Age in completed months (if no date of birth)")}
        {text("weightKg", "Weight (kg)")}
        {text("heightCm", "Length or height (cm)", "Length lying down under 2 years, height standing from 2 years.")}
        {select("position", "How was it measured?", [["recumbent", "Lying down (length)"], ["standing", "Standing (height)"]], "Not recorded")}
        {text("headCm", "Head circumference (cm)", "Optional, under 5 years.")}
        {text("muacCm", "MUAC (cm)", "Optional.")}
        {select("oedema", "Bilateral pitting oedema", [["none", "None"], ["+", "+ (feet)"], ["++", "++ (feet and legs)"], ["+++", "+++ (generalised)"]], "Not checked")}
        {text("gaWeeks", "Gestational age at birth (weeks)", "Optional. Born before 37 weeks: corrected age is used until 24 months.")}
      </Card>

      {out.kind !== "ok" ? (
        <Card role="status" className="text-sm text-ink-2">{out.message}</Card>
      ) : (
        <>
          <Card aria-live="polite" className="space-y-2">
            <h2 className="font-serif text-lg font-semibold">Summary</h2>
            <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              <dt className="text-ink-3">Stunting</dt><dd>{out.assessment.summary.stunting ?? "Not assessed"}</dd>
              <dt className="text-ink-3">Wasting</dt><dd>{out.assessment.summary.wasting ?? "Not assessed"}</dd>
              <dt className="text-ink-3">Underweight</dt><dd>{out.assessment.summary.underweight ?? "Not assessed"}</dd>
              <dt className="text-ink-3">Overweight</dt><dd>{out.assessment.summary.overweight ?? "Not assessed"}</dd>
              {muac?.ok ? (<><dt className="text-ink-3">MUAC (CMAM 2016)</dt><dd>{muac.label}</dd></>) : null}
            </dl>
            {out.approximateAge ? <p className="text-xs text-ink-2">Age is from completed months as typed, so z-scores are approximate. Enter the date of birth for exact values.</p> : null}
            {out.assessment.warnings.map((w) => <p key={w} className="rounded-md bg-warning-soft px-3 py-2 text-sm">{w}</p>)}
          </Card>

          <Card className="space-y-3">
            <h2 className="font-serif text-lg font-semibold">Z-scores and percentiles</h2>
            <ul className="divide-y divide-line">
              {out.assessment.results.map((r) => (
                <li key={r.indicator} className={`py-2 text-sm ${STATUS_STYLE[r.status] ?? ""}`}>
                  <span className="font-medium">{INDICATOR_NAME[r.indicator] ?? r.indicator}</span>
                  <span className="block text-ink-2">{resultLine(r).replace(`${INDICATOR_NAME[r.indicator] ?? r.indicator}: `, "")}</span>
                  {r.message && r.status === "implausible_check_measurement" ? <span className="block text-xs text-warning">{r.message}</span> : null}
                </li>
              ))}
            </ul>
            <p className="text-xs text-ink-2">Reference: {GROWTH_REF}</p>
          </Card>

          {s.sex === "M" || s.sex === "F" ? <GrowthCharts sex={s.sex} assessment={out.assessment} /> : null}

          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <Button type="button" onClick={printPage}>Print</Button>
            <Button type="button" variant="secondary" onClick={copySummary}>Copy summary</Button>
            {copied ? <span role="status" className="text-sm text-ink-2">{copied}</span> : null}
          </div>
          <p className="text-xs text-ink-2">Calculated values are clinical decision-support outputs and need clinical review. Credit: World Health Organization growth standards.</p>
        </>
      )}
    </form>
  );
}
