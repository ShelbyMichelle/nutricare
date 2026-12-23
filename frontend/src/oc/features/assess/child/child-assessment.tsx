"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { copyText } from "@/oc/lib/share/copy-text";
import { printPage } from "@/oc/lib/share/print-page";
import { Button } from "@/oc/components/ui/button";
import { Card } from "@/oc/components/ui/card";
import { cn } from "@/oc/lib/cn";
import { useTemporaryAssessment } from "@/oc/lib/privacy/temporary";
import { hollidaySegar, paedRequirements, pctMet, PAED_DX, suggestPaedDx } from "@/oc/lib/clinical/paediatric/care";
import { ACTIVITY_FACTORS, STRESS_FACTORS } from "@/oc/lib/clinical/paediatric/formulas";
import { PHASES } from "@/oc/lib/clinical/paediatric/sam";
import { setMealPlanHandoff } from "@/oc/lib/privacy/meal-plan-handoff";
import { useRouter } from "next/navigation";
import { espghanPn, PN_PHASES, type PnPhase } from "@/oc/lib/clinical/paediatric/espghan";
import { classifyMuac } from "@/oc/lib/clinical/paediatric/muac";
import { GROWTH_REF, growthFor, resultLine } from "@/oc/features/assess/child/growth";
import { MuacTape } from "@/oc/features/assess/child/muac-tape";
import { DAYS_PER_MONTH } from "@/oc/lib/clinical/growth/dates";
import { childAge, emptyChildForm, oedemaPresent, toPaedInput, type ChildField, type ChildFormState } from "./form-state";
import { ageText, CHILD_NOTICE, childSummaryLines, type Block } from "./summary";
import { useCountWhenReady } from "@/oc/lib/usage/count";

type Opt = readonly [string, string];
const control =
  "w-full rounded-md border border-line-strong bg-white px-3 py-2.5 text-[15px] text-ink focus:border-brand-700 focus:outline-none focus:shadow-focus";

interface FieldCtx { s: ChildFormState; set: (f: ChildField) => (v: string) => void }
const Ctx = createContext<FieldCtx | null>(null);
const useField = () => useContext(Ctx)!;

function Num({ f, label, hint, placeholder }: { f: ChildField; label: string; hint?: string; placeholder?: string }) {
  const { s, set } = useField();
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={`c_${f}`}>
      {label}
      <input id={`c_${f}`} name={f} inputMode="decimal" type="text" autoComplete="off" value={s[f]} placeholder={placeholder}
        onChange={(e) => set(f)(e.target.value)} className={control} />
      {hint ? <span className="text-xs font-normal text-ink-2">{hint}</span> : null}
    </label>
  );
}
function Text({ f, label, hint }: { f: ChildField; label: string; hint?: string }) {
  const { s, set } = useField();
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={`c_${f}`}>
      {label}
      <input id={`c_${f}`} name={f} type="text" autoComplete="off" value={s[f]} onChange={(e) => set(f)(e.target.value)} className={control} />
      {hint ? <span className="text-xs font-normal text-ink-2">{hint}</span> : null}
    </label>
  );
}
function DateField({ f, label, hint }: { f: ChildField; label: string; hint?: string }) {
  const { s, set } = useField();
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={`c_${f}`}>
      {label}
      <input id={`c_${f}`} name={f} type="date" autoComplete="off" value={s[f]} onChange={(e) => set(f)(e.target.value)} className={control} />
      {hint ? <span className="text-xs font-normal text-ink-2">{hint}</span> : null}
    </label>
  );
}
function Sel({ f, label, opts, ph = "Select", hint }: { f: ChildField; label: string; opts: readonly Opt[]; ph?: string; hint?: string }) {
  const { s, set } = useField();
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor={`c_${f}`}>
      {label}
      <select id={`c_${f}`} name={f} autoComplete="off" value={opts.some(([v]) => v === s[f]) ? s[f] : ""} onChange={(e) => set(f)(e.target.value)} className={control}>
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

const pretty = (k: string) => k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export function ChildAssessment() {
  const [s, setS, reset] = useTemporaryAssessment<ChildFormState>(emptyChildForm);
  const [copied, setCopied] = useState<string | null>(null);
  const set = (f: ChildField) => (v: string) => setS((prev) => ({ ...prev, [f]: v }));

  const age = useMemo(() => childAge(s), [s]);
  const months = age.days != null ? age.days / DAYS_PER_MONTH : null;
  const input = useMemo(() => toPaedInput(s, age), [s, age]);
  const muacCm = s.muacCm.trim() ? Number(s.muacCm.replace(",", ".")) : null;
  const muac = useMemo(() => classifyMuac(muacCm, months, oedemaPresent(s)), [muacCm, months, s]);
  const R = useMemo(() => paedRequirements({ ...input, samSigns: muac.ok && muac.cls === "sam" }), [input, muac]);
  const router = useRouter();
  // Family-food meal plan only from 6 months, and not for preterm feeds or SAM therapeutic feeding.
  const planE = R.energy.ok ? (typeof R.energy.kcal === "number" ? R.energy.kcal : Math.round(((R.energy.low as number) + (R.energy.high as number)) / 2)) : null;
  const planP = R.protein.ok ? (typeof R.protein.g === "number" ? R.protein.g : Math.round((((R.protein.low as number) + (R.protein.high as number)) / 2) * 10) / 10) : null;
  const canPlan = planE != null && planP != null && Number.isFinite(planE) && Number.isFinite(planP) && !R.preterm && !R.sam && !(muac.ok && muac.cls === "sam") && age.days != null && age.days >= 183;
  const fluid = useMemo(() => (input.weightKg != null ? hollidaySegar(input.weightKg, age.days ?? undefined) : null), [input.weightKg, age.days]);
  const dx = PAED_DX.find((d) => d.key === s.dx) ?? null;
  const suggested = suggestPaedDx(s.dxText);
  const factorRange = dx?.kind === "stress" && dx.cat ? STRESS_FACTORS[dx.cat] : dx?.kind === "activity" && s.activity ? ACTIVITY_FACTORS[s.activity] : undefined;

  const energyReq = R.energy.ok ? { low: R.energy.low as number, high: R.energy.high as number } : null;
  const proteinReq = R.protein.ok ? { low: R.protein.low as number, high: R.protein.high as number } : null;
  const intakeK = s.intakeKcal.trim() ? Number(s.intakeKcal.replace(",", ".")) : null;
  const intakeP = s.intakeProteinG.trim() ? Number(s.intakeProteinG.replace(",", ".")) : null;
  const metE = intakeK != null && energyReq ? pctMet(intakeK, energyReq) : null;
  const metP = intakeP != null && proteinReq ? pctMet(intakeP, proteinReq) : null;

  const blocks: Block[] = [];
  blocks.push({ id: "age", title: "Age", value: ageText(age), status: age.error ? "risk" : age.days == null ? "needs" : "info", lines: age.error ? [age.error] : age.source === "months" ? ["Age from completed months as typed (approximate). Enter the date of birth for an exact age."] : [] });
  blocks.push(muac.ok
    ? { id: "muac", title: "MUAC and oedema", value: muac.label, status: muac.cls === "none" ? "ok" : muac.cls === "mam" ? "attention" : "risk", lines: [`Cut-offs for ${muac.cutoffs}.`, ...(muac.oedema ? ["Bilateral pitting oedema is severe acute malnutrition whatever the MUAC (CMAM 2016, p. 17)."] : [])], refs: [muac.source] }
    : { id: "muac", title: "MUAC and oedema", value: "", status: "needs", lines: [muac.reason] });
  const growth = growthFor(s, age);
  useCountWhenReady("child", growth.kind === "ok" || muac.ok || R.energy.ok);
  blocks.push(growth.kind === "ok"
    ? { id: "growth", title: "Growth z-scores (WHO)", value: [growth.assessment.summary.wasting, growth.assessment.summary.stunting, growth.assessment.summary.underweight].filter(Boolean).join("; ") || "See results", status: growth.assessment.results.some((r) => r.interpretation && r.interpretation.severity >= 2) ? "risk" : "ok", lines: [...growth.assessment.results.map(resultLine), ...growth.assessment.warnings, ...(growth.approximateAge ? ["Age is from completed months as typed, so z-scores are approximate."] : []), "Open the Growth page for percentile charts."], refs: [GROWTH_REF] }
    : { id: "growth", title: "Growth z-scores (WHO)", value: "", status: "needs", lines: [growth.message] });
  blocks.push(R.energy.ok
    ? { id: "energy", title: "Energy", value: R.energy.low === R.energy.high ? `${Number(R.energy.low).toLocaleString("en-US")} kcal/day` : `${R.energy.low}-${R.energy.high} kcal/day`, status: "info", lines: (R.energy.steps as string[]) ?? [], formula: R.energy.formula as string | undefined, refs: ((R.energy.refs as { text: string }[]) ?? []).map((r) => r.text) }
    : { id: "energy", title: "Energy", value: "", status: R.energy.manualOnly ? "info" : "needs", lines: [String(R.energy.error ?? "Not calculated yet.")] });
  blocks.push(R.protein.ok
    ? { id: "protein", title: "Protein", value: R.protein.low === R.protein.high ? `${R.protein.low} g/day` : `${R.protein.low}-${R.protein.high} g/day`, status: "info", lines: [...((R.protein.steps as string[]) ?? []), ...((R.protein.notes as string[]) ?? [])], refs: ((R.protein.refs as { text: string }[]) ?? []).map((r) => r.text) }
    : { id: "protein", title: "Protein", value: "", status: R.protein.manualOnly ? "info" : "needs", lines: [String(R.protein.error ?? "Not calculated yet.")] });
  if (R.preterm) {
    const P = R.preterm;
    blocks.push({ id: "fluid", title: "Fluid (preterm, enteral)", value: `${P.fluid.low}-${P.fluid.high} mL/day`, status: "info", lines: [...P.fluid.steps, "Feeding plan, fortifier and volumes are set with the neonatal team."], formula: "Fluid = weight (kg) x 150-180 mL/kg/day", refs: [P.ref] });
    blocks.push({ id: "preterm", title: "Preterm feeding guide (ESPGHAN 2022)", value: `postmenstrual age ${Math.floor(P.pma)} weeks`, status: "attention", lines: P.notes, refs: [P.ref] });
  } else if (fluid) blocks.push(fluid.ok
    ? { id: "fluid", title: "Maintenance fluid (Holliday-Segar)", value: `${Math.round(fluid.mlPerDay)} mL/day (${Math.round(fluid.mlPerHour * 10) / 10} mL/h)`, status: "attention", lines: [...fluid.steps, ...fluid.flags], formula: fluid.formula, refs: [fluid.ref.text] }
    : { id: "fluid", title: "Maintenance fluid (Holliday-Segar)", value: "", status: "needs", lines: [fluid.error] });
  if (R.sam) blocks.push(R.sam.ok
    ? { id: "sam", title: `SAM feeding: ${R.sam.phaseLabel}`, value: R.sam.product ? R.sam.product.n : "", status: "attention", lines: [...R.sam.schedule, ...R.sam.steps, ...R.sam.cautions.map((c) => `Caution: ${c}`), ...R.sam.notes], refs: [R.sam.ref.text] }
    : { id: "sam", title: "SAM feeding", value: "", status: "needs", lines: [R.sam.error ?? "Not calculated yet."] });
  const pnPhase = PN_PHASES.find(([k]) => k === s.pnPhase)?.[0] as PnPhase | undefined;
  if (pnPhase) {
    const pn = espghanPn({ ageDays: age.days, weightKg: input.weightKg ?? null, phase: pnPhase });
    blocks.push(pn.ok && pn.energy && pn.aminoAcids
      ? {
          id: "pn",
          title: "Parenteral nutrition guide (ESPGHAN 2018)",
          value: `${pn.energy.kcal[0]}-${pn.energy.kcal[1]} kcal/day`,
          status: "info",
          lines: [
            `For a child on parenteral (intravenous) nutrition. Energy ${pn.energy.perKg[0]}-${pn.energy.perKg[1]} kcal/kg/day x ${input.weightKg} kg = ${pn.energy.kcal[0]}-${pn.energy.kcal[1]} kcal/day. ${pn.energy.basis}`,
            `Amino acids: ${pn.aminoAcids.text}${pn.aminoAcids.g ? ` = ${pn.aminoAcids.g[0]}-${pn.aminoAcids.g[1]} g/day` : ""}. ${pn.aminoAcids.basis}`,
            ...pn.notes,
            "Shown beside the results above; it does not change them. Follow your unit’s parenteral nutrition protocol.",
          ],
          refs: pn.refs,
        }
      : { id: "pn", title: "Parenteral nutrition guide (ESPGHAN 2018)", value: "", status: "needs", lines: [pn.error ?? "Not calculated yet."] });
  }
  for (const [id, title, met] of [["met_e", "Energy intake compared with requirement", metE], ["met_p", "Protein intake compared with requirement", metP]] as const) {
    if (!met) continue;
    blocks.push(met.ok
      ? { id, title, value: `${Math.round(met.pct)}% (${met.status === "below" ? "below" : met.status === "above" ? "above" : "meeting"})`, status: met.status === "meeting" ? "ok" : "attention", lines: [met.rule] }
      : { id, title, value: "", status: "needs", lines: [met.error] });
  }

  const summaryText = () => childSummaryLines(s, age, blocks, R.flags).join("\n");
  async function copySummary() {
    setCopied((await copyText(summaryText())) ? "Summary copied. OfficialCare has not saved it." : "Copy is not available in this browser. Use Print instead.");
  }
  function clearAll() {
    reset();
    setCopied(null);
  }


  return (
    <Ctx.Provider value={{ s, set }}>
      <form autoComplete="off" onSubmit={(e) => e.preventDefault()} className="space-y-4 print:space-y-2" aria-label="Child nutrition assessment">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900 print:hidden">
          <p>Nothing you enter here is saved or sent anywhere. It is cleared when you press Reset, leave this page, sign out, or the screen locks.</p>
          <Button type="button" variant="secondary" size="sm" onClick={clearAll}>Reset assessment</Button>
        </div>

        <div className="space-y-3 print:hidden">
          <Section title="Child information" open>
            <DateField f="dob" label="Date of birth" hint="Gives the exact age. Leave blank if unknown." />
            <DateField f="assessmentDate" label="Assessment date" />
            <Num f="ageMonths" label="Age in completed months (if no date of birth)" />
            <Sel f="sex" label="Sex" opts={[["M", "Male"], ["F", "Female"]]} />
            <Text f="dxText" label="Medical diagnosis (as recorded)" hint={suggested && suggested !== s.dx ? `Suggested category: ${PAED_DX.find((d) => d.key === suggested)?.label}` : undefined} />
            <Sel f="dx" label="Clinical category" opts={PAED_DX.map((d) => [d.key, d.label] as const)} hint={dx?.note} />
          </Section>
          <Section title="Measurements" open>
            <Num f="weightKg" label="Weight (kg)" />
            <Num f="heightCm" label="Length or height (cm)" hint="Used for the Schofield equation." />
            <Sel f="position" label="How length or height was measured" opts={[["recumbent", "Lying down (length)"], ["standing", "Standing (height)"]]} ph="Not recorded" hint="Used for WHO growth z-scores." />
            <Num f="headCm" label="Head circumference (cm)" hint="Optional, under 5 years." />
            <Num f="gaWeeks" label="Gestational age at birth (weeks)" hint="Optional. Born before 37 weeks: corrected age is used until 24 months." />
            <Num f="birthWeightKg" label="Birth weight (kg)" hint="Optional. Used for preterm babies." />
            <Num f="muacCm" label="MUAC (cm)" />
            <Sel f="oedema" label="Bilateral pitting oedema" opts={[["none", "None"], ["+", "+ (feet)"], ["++", "++ (feet and legs)"], ["+++", "+++ (generalised)"]]} ph="Not checked" />
            <MuacTape muacCm={muacCm} ageMonths={months} />
          </Section>
          {dx && dx.kind !== "sam" && dx.kind !== "none" ? (
            <Section title="Energy and protein choices" open>
              {dx.key === "burn" ? <Num f="tbsa" label="Burn size (% total body surface area)" hint="Uses the Galveston burn formula and burn protein range." /> : null}
              {dx.kind === "activity" ? <Sel f="activity" label="Activity level" opts={Object.keys(ACTIVITY_FACTORS).map((k) => [k, pretty(k)] as const)} /> : null}
              <Num f="factor" label={dx.kind === "stress" ? "Stress factor" : "Activity factor"} placeholder={factorRange ? `${factorRange[0]}-${factorRange[1]}` : undefined} hint="Leave blank to use the midpoint of the source range." />
              <Text f="factorReason" label="Reason (needed for a factor outside the range)" />
              {dx.protein === "aspen" ? <>
                <Num f="aspenDose" label="Protein dose (g/kg/day)" hint="Leave blank to use the midpoint of the ASPEN range." />
                <Text f="aspenReason" label="Reason for the protein dose" />
              </> : null}
            </Section>
          ) : null}
          {dx?.kind === "sam" ? (
            <Section title="SAM feeding (Malawi CMAM 2016)" open>
              <Sel f="samPhase" label="Phase" opts={PHASES.map(([k, l]) => [k, l] as const)} ph="Stabilisation (Phase 1)" />
              <Sel f="samFreq" label="Feeds (stabilisation)" opts={[["2", "Every 2 hours (12 feeds)"], ["3", "Every 3 hours (8 feeds)"], ["4", "Every 4 hours (6 feeds)"]]} ph="Every 2 hours (12 feeds)" />
              <Sel f="samProd" label="Product (transition and rehabilitation)" opts={[["rutf", "RUTF"], ["f100", "F-100"]]} />
              <Sel f="samBreastfed" label="Infant breastfed" opts={[["yes", "Yes"], ["no", "No"]]} />
              <Num f="samDay1Kg" label="Day 1 weight (kg), if different" />
            </Section>
          ) : null}
          <Section title="Parenteral nutrition (optional)">
            <Sel f="pnPhase" label="Child on parenteral (intravenous) nutrition" opts={PN_PHASES} ph="Not on parenteral nutrition" hint="Adds the ESPGHAN 2018 energy and amino acid guide to the results." />
          </Section>
          <Section title="Intake (optional)">
            <Num f="intakeKcal" label="Energy intake (kcal/day)" />
            <Num f="intakeProteinG" label="Protein intake (g/day)" />
          </Section>
        </div>

        <section className="space-y-3" aria-label="Results">
          <h2 className="font-serif text-xl font-semibold">Results</h2>
          {R.flags.map((f) => <p key={f} className="rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning">{f}</p>)}
          {blocks.map((b) => <ResultBlock key={b.id} b={b} />)}
        </section>

        <Card className="space-y-3">
          <h2 className="font-serif text-xl font-semibold">Nutrition diagnosis (your own statement)</h2>
          <label htmlFor="c_pes" className="flex flex-col gap-1.5 text-sm font-medium">
            PES statement(s)
            <textarea id="c_pes" rows={3} autoComplete="off" value={s.pes} onChange={(e) => set("pes")(e.target.value)} className={control} />
          </label>
          <p className="text-sm text-ink-2">OfficialCare keeps no patient records, so it cannot compare visits. Record the values to re-check in your facility&apos;s own record.</p>
        </Card>
        <p className="text-xs text-ink-2">{CHILD_NOTICE}</p>
        <div className="flex flex-wrap gap-3 print:hidden">
          <Button type="button" onClick={printPage}>Print</Button>
          <Button type="button" variant="secondary" onClick={copySummary}>Copy summary</Button>
          {canPlan ? (
            <Button type="button" variant="secondary" onClick={() => { setMealPlanHandoff({ energyKcal: planE!, proteinG: planP!, ageYears: Math.floor((age.days as number) / 365.25 * 10) / 10, from: "child" }); router.push("/meal-plan"); }}>Make a meal plan</Button>
          ) : null}
          <Button type="button" variant="ghost" onClick={clearAll}>Reset assessment</Button>
        </div>
        {copied && <p role="status" className="text-sm text-ink-2">{copied}</p>}
      </form>
    </Ctx.Provider>
  );
}

const TONE: Record<Block["status"], { label: string; tone: string }> = {
  ok: { label: "Normal", tone: "bg-brand-50 text-brand-800" },
  attention: { label: "Note", tone: "bg-warning-soft text-warning" },
  risk: { label: "Attention", tone: "bg-danger-soft text-danger" },
  info: { label: "", tone: "" },
  needs: { label: "Needs input", tone: "bg-sunken text-ink-2" },
};

function ResultBlock({ b }: { b: Block }) {
  const t = TONE[b.status];
  return (
    <details className="rounded-lg border border-line bg-white shadow-e1 print:shadow-none" open={b.status === "needs" || b.id === "sam"}>
      <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
        <span className="font-medium">{b.title}</span>
        <span className="text-ink">{b.value}</span>
        {t.label ? <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", t.tone)}>{t.label}</span> : null}
      </summary>
      <div className="space-y-2 border-t border-line px-4 py-3 text-sm">
        {b.formula ? <p><b>Formula: </b>{b.formula}</p> : null}
        {b.lines.length ? <ul className="list-disc space-y-1 pl-5 text-ink-2">{b.lines.map((x, i) => <li key={i}>{x}</li>)}</ul> : null}
        {b.refs?.length ? <div><b>References: </b><ul className="list-disc space-y-1 pl-5">{b.refs.map((r) => <li key={r}>{r}</li>)}</ul></div> : null}
      </div>
    </details>
  );
}
