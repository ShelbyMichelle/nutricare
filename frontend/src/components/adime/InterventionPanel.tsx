"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Calculator,
  CalendarClock,
  PencilLine,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import ModuleGuidanceBanner from "@/components/adime/ModuleGuidanceBanner";
import Field from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { hasErrors, validateIntervention } from "@/lib/adime-validation";
import type {
  AdimePatient,
  Intervention,
  PatientRecords,
  StructuredGoal,
} from "@/lib/adime-types";
import {
  appendPromptText,
  getEducationForConditions,
} from "@/lib/clinical-modules";
import { api } from "@/lib/entities";
import { fmtDate, fmtNumber, todayISO } from "@/lib/format";

const emptyGoal = (): StructuredGoal => ({
  id: crypto.randomUUID(),
  text: "",
  metric: "",
  target: "",
  timeframe: "",
});

const EMPTY = {
  diagnosis_id: "",
  intervention_date: todayISO(),
  goals: "",
  energy_kcal: "",
  protein_g: "",
  carb_g: "",
  fat_g: "",
  fluid_ml: "",
  calculation_notes: "",
  counselling_notes: "",
  meal_plan: "",
  exchanges: "",
  education_topics: "",
  feeding_plan: "",
  referral: "",
  responsible: "",
  follow_up_plan: "",
  review_date: "",
  status: "active",
};

type FormState = typeof EMPTY;

const toText = (v: unknown) => (v === null || v === undefined ? "" : String(v));

type InterventionPanelProps = {
  patientId: string;
  records: PatientRecords;
  patient?: AdimePatient | null;
};

export default function InterventionPanel({
  patientId,
  records,
  patient,
}: InterventionPanelProps) {
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);
  const latestAssessment = records.assessments[0];
  const activeDiagnosis =
    records.diagnoses.find((d) => d.status === "active") ??
    records.diagnoses[0];
  const weight =
    latestAssessment?.weight_kg ?? patient?.baseline_weight_kg ?? "";

  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [proteinPerKg, setProteinPerKg] = useState("0.83");
  const [structuredGoals, setStructuredGoals] = useState<StructuredGoal[]>([
    emptyGoal(),
    emptyGoal(),
  ]);
  const [form, setForm] = useState<FormState>({ ...EMPTY });

  function goalsTextFromStructured(rows: StructuredGoal[]) {
    return rows
      .map((g) => g.text.trim())
      .filter(Boolean)
      .join("\n");
  }

  const set = (key: keyof FormState) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((prev) =>
      prev[key] ? { ...prev, [key]: undefined as unknown as string } : prev,
    );
  };
  const num = (v: string) => (v === "" || v == null ? undefined : Number(v));

  useEffect(() => {
    if (editingId) return;
    setForm((f) => ({
      ...f,
      diagnosis_id: f.diagnosis_id || activeDiagnosis?.id || "",
    }));
  }, [activeDiagnosis?.id, editingId]);

  const macroEnergy = useMemo(() => {
    const p = Number(form.protein_g || 0);
    const c = Number(form.carb_g || 0);
    const f = Number(form.fat_g || 0);
    if (!p && !c && !f) return null;
    const total = p * 4 + c * 4 + f * 9;
    return {
      total,
      pct: {
        p: total ? Math.round(((p * 4) / total) * 100) : 0,
        c: total ? Math.round(((c * 4) / total) * 100) : 0,
        f: total ? Math.round(((f * 9) / total) * 100) : 0,
      },
      target: Number(form.energy_kcal || 0),
    };
  }, [form.protein_g, form.carb_g, form.fat_g, form.energy_kcal]);

  const proteinFromKg =
    weight && proteinPerKg ? Number(weight) * Number(proteinPerKg) : null;

  function startEdit(record: Intervention) {
    setEditingId(record.id);
    setErrors({});
    const next = { ...EMPTY } as FormState;
    (Object.keys(EMPTY) as Array<keyof FormState>).forEach((key) => {
      next[key] = toText(record[key as keyof Intervention]);
    });
    next.intervention_date = toText(record.intervention_date) || todayISO();
    next.status = record.status ?? "active";
    setForm(next);
    const structured = (record.goals_structured ?? []).filter((g) =>
      g.text?.trim(),
    );
    if (structured.length) {
      setStructuredGoals(
        structured.map((g) => ({
          id: g.id || crypto.randomUUID(),
          text: g.text ?? "",
          metric: g.metric ?? "",
          target: g.target ?? "",
          timeframe: g.timeframe ?? "",
        })),
      );
    } else if (record.goals?.trim()) {
      setStructuredGoals(
        record.goals
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, 5)
          .map((text) => ({
            id: crypto.randomUUID(),
            text,
            metric: "",
            target: "",
            timeframe: "",
          })),
      );
    } else {
      setStructuredGoals([emptyGoal(), emptyGoal()]);
    }
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setEditingId(null);
    setErrors({});
    setStructuredGoals([emptyGoal(), emptyGoal()]);
    setForm({
      ...EMPTY,
      diagnosis_id: activeDiagnosis?.id ?? "",
      intervention_date: todayISO(),
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const cleanedGoals = structuredGoals
      .map((g) => ({
        ...g,
        text: g.text.trim(),
        metric: g.metric?.trim() || null,
        target: g.target?.trim() || null,
        timeframe: g.timeframe?.trim() || null,
      }))
      .filter((g) => g.text);
    const goalsText =
      goalsTextFromStructured(cleanedGoals) || form.goals.trim();
    const found = validateIntervention({ ...form, goals: goalsText });
    setErrors(found);
    if (hasErrors(found)) {
      toast.error("Check the highlighted fields before saving.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        patient_id: patientId,
        diagnosis_id: form.diagnosis_id || undefined,
        intervention_date: form.intervention_date,
        goals: goalsText,
        goals_structured: cleanedGoals,
        energy_kcal: num(form.energy_kcal),
        protein_g: num(form.protein_g),
        carb_g: num(form.carb_g),
        fat_g: num(form.fat_g),
        fluid_ml: num(form.fluid_ml),
        calculation_notes: form.calculation_notes,
        counselling_notes: form.counselling_notes,
        meal_plan: form.meal_plan,
        exchanges: form.exchanges,
        education_topics: form.education_topics,
        feeding_plan: form.feeding_plan,
        referral: form.referral,
        responsible: form.responsible,
        follow_up_plan: form.follow_up_plan,
        review_date: form.review_date || undefined,
        status: form.status || "active",
      };
      if (editingId) await api.entities.Intervention.update(editingId, payload);
      else await api.entities.Intervention.create(payload);
      await queryClient.invalidateQueries({
        queryKey: ["patient-records", patientId],
      });
      toast.success(
        editingId ? "Intervention updated" : "Intervention saved",
      );
      setEditingId(null);
      setErrors({});
      setStructuredGoals([emptyGoal(), emptyGoal()]);
      setForm({
        ...EMPTY,
        diagnosis_id: form.diagnosis_id,
        intervention_date: todayISO(),
        energy_kcal: form.energy_kcal,
        protein_g: form.protein_g,
        carb_g: form.carb_g,
        fat_g: form.fat_g,
        fluid_ml: form.fluid_ml,
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save the intervention",
      );
    } finally {
      setBusy(false);
    }
  }

  const educationTopics = getEducationForConditions(patient?.conditions);

  return (
    <div className="space-y-4">
      <ModuleGuidanceBanner conditions={patient?.conditions} compact />
      <form ref={formRef} onSubmit={save} className="space-y-4">
        <section className="surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold">
                {editingId
                  ? "Edit intervention"
                  : "Goals and calculated targets"}
              </h2>
              <p className="mt-1 text-[11.5px] text-muted-foreground">
                Every number here is entered or calculated by you. The app does
                not prescribe energy, protein, fluid or treatment.
              </p>
            </div>
            {editingId ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={cancelEdit}
                className="gap-1.5 rounded-lg bg-white"
              >
                <X className="h-3.5 w-3.5" /> Cancel edit
              </Button>
            ) : null}
          </div>
          <div className="mt-4 space-y-3.5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-[12.5px] font-medium">Structured goals</p>
                  <p className="text-[11px] text-muted-foreground">
                    2–5 measurable goals. Free-text goals field stays in sync
                    for reports.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-lg"
                  disabled={structuredGoals.length >= 5}
                  onClick={() =>
                    setStructuredGoals((rows) => [...rows, emptyGoal()])
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> Add goal
                </Button>
              </div>
              {errors.goals ? (
                <p className="text-[11px] text-destructive">{errors.goals}</p>
              ) : null}
              {structuredGoals.map((goal, idx) => (
                <div
                  key={goal.id}
                  className="space-y-2 rounded-xl border border-border/70 p-2.5"
                >
                  <div className="flex gap-2">
                    <Input
                      className="soft-input flex-1"
                      placeholder={`Goal ${idx + 1} e.g. Gain 2 kg over 8 weeks`}
                      value={goal.text}
                      onChange={(e) =>
                        setStructuredGoals((rows) =>
                          rows.map((g) =>
                            g.id === goal.id
                              ? { ...g, text: e.target.value }
                              : g,
                          ),
                        )
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={structuredGoals.length <= 1}
                      onClick={() =>
                        setStructuredGoals((rows) =>
                          rows.filter((g) => g.id !== goal.id),
                        )
                      }
                      aria-label="Remove goal"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      className="soft-input"
                      placeholder="Metric (optional)"
                      value={goal.metric ?? ""}
                      onChange={(e) =>
                        setStructuredGoals((rows) =>
                          rows.map((g) =>
                            g.id === goal.id
                              ? { ...g, metric: e.target.value }
                              : g,
                          ),
                        )
                      }
                    />
                    <Input
                      className="soft-input"
                      placeholder="Target (optional)"
                      value={goal.target ?? ""}
                      onChange={(e) =>
                        setStructuredGoals((rows) =>
                          rows.map((g) =>
                            g.id === goal.id
                              ? { ...g, target: e.target.value }
                              : g,
                          ),
                        )
                      }
                    />
                    <Input
                      className="soft-input"
                      placeholder="Timeframe (optional)"
                      value={goal.timeframe ?? ""}
                      onChange={(e) =>
                        setStructuredGoals((rows) =>
                          rows.map((g) =>
                            g.id === goal.id
                              ? { ...g, timeframe: e.target.value }
                              : g,
                          ),
                        )
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field
                label="Linked diagnosis"
                hint="The intervention addresses this diagnosis"
              >
                <Select
                  value={form.diagnosis_id || undefined}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, diagnosis_id: v }))
                  }
                >
                  <SelectTrigger className="soft-input">
                    <SelectValue placeholder="No diagnosis recorded yet" />
                  </SelectTrigger>
                  <SelectContent>
                    {records.diagnoses.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.problem}{" "}
                        {d.status === "resolved" ? "(resolved)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field
                label="Intervention date"
                unit="date"
                error={errors.intervention_date}
              >
                <Input
                  type="date"
                  className="soft-input"
                  value={form.intervention_date}
                  onChange={set("intervention_date")}
                />
              </Field>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-3">
              <Field
                label="Energy target"
                unit="kcal/day"
                error={errors.energy_kcal}
              >
                <Input
                  type="number"
                  className="soft-input"
                  value={form.energy_kcal}
                  onChange={set("energy_kcal")}
                />
              </Field>
              <Field label="Protein" unit="g/day" error={errors.protein_g}>
                <Input
                  type="number"
                  className="soft-input"
                  value={form.protein_g}
                  onChange={set("protein_g")}
                />
              </Field>
              <Field label="Fluid" unit="mL/day" error={errors.fluid_ml}>
                <Input
                  type="number"
                  className="soft-input"
                  value={form.fluid_ml}
                  onChange={set("fluid_ml")}
                />
              </Field>
              <Field label="Carbohydrate" unit="g/day" error={errors.carb_g}>
                <Input
                  type="number"
                  className="soft-input"
                  value={form.carb_g}
                  onChange={set("carb_g")}
                />
              </Field>
              <Field label="Fat" unit="g/day" error={errors.fat_g}>
                <Input
                  type="number"
                  className="soft-input"
                  value={form.fat_g}
                  onChange={set("fat_g")}
                />
              </Field>
              <Field
                label="Review date (follow-up)"
                error={errors.review_date}
                hint="Shown on the patient timeline"
              >
                <Input
                  type="date"
                  className="soft-input"
                  value={form.review_date}
                  onChange={set("review_date")}
                />
              </Field>
            </div>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl bg-accent/50 p-3.5">
              <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-primary/70">
                <Calculator className="h-3.5 w-3.5" /> Protein from body weight
              </p>
              <div className="mt-2 flex items-center gap-2">
                <Input
                  type="number"
                  step="0.01"
                  value={proteinPerKg}
                  onChange={(e) => setProteinPerKg(e.target.value)}
                  className="h-9 w-24 rounded-lg bg-white text-sm"
                  aria-label="Grams of protein per kilogram"
                />
                <span className="text-[11.5px] text-muted-foreground">
                  g/kg × {weight ? `${fmtNumber(weight)} kg` : "no weight"}
                </span>
              </div>
              <p className="mt-1.5 text-[13px] font-semibold text-primary">
                {proteinFromKg
                  ? `${fmtNumber(proteinFromKg)} g/day`
                  : "Record a weight first"}
              </p>
              <p className="mt-1 text-[10.5px] leading-snug text-muted-foreground">
                0.83 g/kg is the healthy adult safe intake (WHO/FAO/UNU 2007).
                Disease-specific targets are your clinical decision, not an app
                default.
              </p>
            </div>
            <div className="rounded-xl bg-muted p-3.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                Energy from macronutrients
              </p>
              <p className="mt-1.5 text-[13px] font-semibold text-foreground">
                {macroEnergy
                  ? `${fmtNumber(macroEnergy.total)} kcal`
                  : "Enter carbohydrate, protein and fat"}
              </p>
              {macroEnergy ? (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Protein {macroEnergy.pct.p}% · carbohydrate{" "}
                  {macroEnergy.pct.c}% · fat {macroEnergy.pct.f}%
                  {macroEnergy.target
                    ? ` · target ${fmtNumber(macroEnergy.target)} kcal`
                    : ""}
                </p>
              ) : null}
              <p className="mt-1 text-[10.5px] leading-snug text-muted-foreground">
                Atwater factors 4/4/9 kcal per gram.
              </p>
            </div>
          </div>

          <Field
            className="mt-3.5"
            label="Calculation notes"
            hint="Which equation, activity assumption and body weight you used"
          >
            <Textarea
              className="min-h-[60px]"
              value={form.calculation_notes}
              onChange={set("calculation_notes")}
              placeholder="e.g. Mifflin–St Jeor REE × 1.3 activity factor, using current weight"
            />
          </Field>
        </section>

        <section className="surface p-5">
          <h2 className="text-[16px] font-semibold">
            Counselling, meal plan and education
          </h2>
          <div className="mt-4 space-y-3.5">
            <Field label="Counselling notes">
              <Textarea
                className="min-h-[80px]"
                value={form.counselling_notes}
                onChange={set("counselling_notes")}
              />
            </Field>
            <Field
              label="Meal plan"
              hint="Local foods, household measures, meal pattern"
            >
              <Textarea
                className="min-h-[90px]"
                value={form.meal_plan}
                onChange={set("meal_plan")}
                placeholder="Breakfast: 1 cup thick porridge with groundnut flour…"
              />
            </Field>
            <div className="field-grid">
              <Field
                label="Food exchanges"
                hint="Exchange groups and portions agreed with the patient"
              >
                <Textarea
                  className="min-h-[70px]"
                  value={form.exchanges}
                  onChange={set("exchanges")}
                />
              </Field>
              <Field
                label="Education topics"
                hint={
                  educationTopics.length
                    ? "Tap a condition topic to add it. Full articles open from the patient education panel and library — not sports-only."
                    : undefined
                }
              >
                {educationTopics.length ? (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {educationTopics.map((topic) => (
                      <Button
                        key={topic}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 rounded-lg border-emerald-200 bg-emerald-50/60 text-[11px] text-emerald-950"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            education_topics: appendPromptText(
                              f.education_topics,
                              topic,
                            ),
                          }))
                        }
                      >
                        + {topic}
                      </Button>
                    ))}
                  </div>
                ) : null}
                <Textarea
                  className="min-h-[70px]"
                  value={form.education_topics}
                  onChange={set("education_topics")}
                  placeholder={
                    educationTopics.length
                      ? educationTopics.slice(0, 3).join("; ")
                      : undefined
                  }
                />
              </Field>
            </div>
            <div className="field-grid">
              <Field label="Feeding plan">
                <Textarea
                  className="min-h-[60px]"
                  value={form.feeding_plan}
                  onChange={set("feeding_plan")}
                  placeholder="Oral, enteral or ward feeding instructions"
                />
              </Field>
              <Field label="Referral">
                <Textarea
                  className="min-h-[60px]"
                  value={form.referral}
                  onChange={set("referral")}
                  placeholder="e.g. speech therapy, social support, clinic"
                />
              </Field>
              <Field label="Responsible clinician / team">
                <Input
                  className="soft-input"
                  value={form.responsible}
                  onChange={set("responsible")}
                  placeholder="Who owns follow-through"
                />
              </Field>
              <Field label="Status">
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}
                >
                  <SelectTrigger className="soft-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="superseded">Superseded</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="Follow-up plan">
              <Textarea
                className="min-h-[60px]"
                value={form.follow_up_plan}
                onChange={set("follow_up_plan")}
              />
            </Field>
          </div>
        </section>

        <div className="flex flex-wrap justify-end gap-2">
          {editingId ? (
            <Button
              type="button"
              variant="ghost"
              onClick={cancelEdit}
              disabled={busy}
            >
              Cancel
            </Button>
          ) : null}
          <Button type="submit" disabled={busy} className="gap-2 rounded-xl">
            <Save className="h-4 w-4" />{" "}
            {busy
              ? "Saving…"
              : editingId
                ? "Update intervention"
                : "Save intervention"}
          </Button>
        </div>
      </form>

      <section className="surface p-5">
        <h2 className="text-[16px] font-semibold">
          Intervention history ({records.interventions.length})
        </h2>
        <ul className="mt-3 space-y-2.5">
          {records.interventions.map((i) => {
            const diagnosis = records.diagnoses.find(
              (d) => d.id === i.diagnosis_id,
            );
            const due =
              i.review_date && i.status === "active" ? i.review_date : null;
            return (
              <li
                key={i.id}
                className={`rounded-xl border p-3.5 ${
                  editingId === i.id
                    ? "border-primary/40 bg-accent/30"
                    : "border-border/70"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold">
                    {fmtDate(i.intervention_date)}
                  </p>
                  <div className="flex items-center gap-2">
                    {due ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10.5px] font-semibold text-primary">
                        <CalendarClock className="h-3 w-3" /> Review{" "}
                        {fmtDate(due)}
                      </span>
                    ) : null}
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {i.status}
                    </span>
                  </div>
                </div>
                <p className="mt-1 text-[11.5px] text-muted-foreground">
                  {i.energy_kcal
                    ? `${fmtNumber(i.energy_kcal, 0)} kcal`
                    : "no energy target"}{" "}
                  ·{" "}
                  {i.protein_g
                    ? `${fmtNumber(i.protein_g)} g protein`
                    : "no protein target"}
                  {i.fluid_ml
                    ? ` · ${fmtNumber(i.fluid_ml, 0)} mL fluid`
                    : ""}
                  {diagnosis ? ` · for “${diagnosis.problem}”` : ""}
                </p>
                {i.goals ? (
                  <p className="mt-1.5 text-[12.5px]">{i.goals}</p>
                ) : null}
                {i.meal_plan ? (
                  <p className="mt-1 line-clamp-2 text-[11.5px] text-muted-foreground">
                    Plan: {i.meal_plan}
                  </p>
                ) : null}
                <div className="mt-2 flex flex-wrap justify-end gap-2 border-t border-border/60 pt-2">
                  {editingId === i.id ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-[11.5px]"
                      onClick={cancelEdit}
                    >
                      Stop editing
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5 rounded-lg bg-white text-[11.5px]"
                      onClick={() => startEdit(i)}
                    >
                      <PencilLine className="h-3.5 w-3.5" /> Edit
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
          {records.interventions.length === 0 ? (
            <li className="py-2 text-[12.5px] text-muted-foreground">
              No intervention recorded yet.
            </li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}
