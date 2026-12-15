"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  ClipboardList,
  Gauge,
  PencilLine,
  Save,
  X,
} from "lucide-react";
import { toast } from "sonner";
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
import { hasErrors, validateEvaluation } from "@/lib/adime-validation";
import type {
  Evaluation,
  GoalOutcome,
  PatientRecords,
  StructuredGoal,
} from "@/lib/adime-types";
import { api } from "@/lib/entities";
import { fmtDate, fmtNumber, todayISO, TONE_CLASSES } from "@/lib/format";
import { cn } from "@/lib/utils";

const OUTCOMES = [
  { value: "met", label: "Goal met", tone: "green" as const },
  { value: "partially_met", label: "Partially met", tone: "yellow" as const },
  { value: "not_met", label: "Not met", tone: "red" as const },
  { value: "ongoing", label: "Still in progress", tone: "blue" as const },
];

const EMPTY = {
  intervention_id: "",
  evaluation_date: todayISO(),
  outcome: "partially_met",
  summary: "",
  barriers: "",
  intervention_changes: "",
  next_steps: "",
  next_review_date: "",
};

type FormState = typeof EMPTY;

const toText = (v: unknown) => (v === null || v === undefined ? "" : String(v));

type EvaluationPanelProps = {
  patientId: string;
  records: PatientRecords;
};

export default function EvaluationPanel({
  patientId,
  records,
}: EvaluationPanelProps) {
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);
  const interventions = records.interventions;
  const evaluations = records.evaluations ?? [];
  const activeIntervention =
    interventions.find((i) => i.status === "active") ??
    interventions[0] ??
    null;
  const latestObservation =
    records.monitoring[records.monitoring.length - 1] ?? null;

  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState<FormState>({
    ...EMPTY,
    intervention_id: activeIntervention?.id ?? "",
  });
  const [goalOutcomes, setGoalOutcomes] = useState<GoalOutcome[]>([]);
  const [outcomesBoundTo, setOutcomesBoundTo] = useState<string | null>(null);
  const [seenActiveId, setSeenActiveId] = useState(activeIntervention?.id ?? "");

  if (!editingId && (activeIntervention?.id ?? "") !== seenActiveId) {
    setSeenActiveId(activeIntervention?.id ?? "");
    if (!form.intervention_id && activeIntervention?.id) {
      setForm((f) => ({ ...f, intervention_id: activeIntervention.id }));
    }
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

  const target =
    interventions.find((i) => i.id === form.intervention_id) ?? null;
  const diagnosis = target
    ? records.diagnoses.find((d) => d.id === target.diagnosis_id)
    : null;

  const targetGoals: StructuredGoal[] = (
    target?.goals_structured?.length
      ? target.goals_structured
      : (target?.goals ?? "")
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .map((text) => ({
            id: `legacy-${text.slice(0, 24)}`,
            text,
          }))
  ) as StructuredGoal[];

  function syncGoalOutcomes(
    goals: StructuredGoal[],
    existing: GoalOutcome[] = [],
  ) {
    setGoalOutcomes(
      goals.map((g) => {
        const prev = existing.find((o) => o.goal_id === g.id);
        return {
          goal_id: g.id,
          status: prev?.status ?? "ongoing",
          note: prev?.note ?? "",
        };
      }),
    );
  }

  const boundKey = form.intervention_id || null;
  if (!editingId && boundKey !== outcomesBoundTo) {
    setOutcomesBoundTo(boundKey);
    syncGoalOutcomes(targetGoals);
  }

  function hintForGoal(goal: StructuredGoal) {
    if (!latestObservation) return null;
    const metric = (goal.metric ?? goal.text).toLowerCase();
    const bits: string[] = [];
    if (
      latestObservation.weight_kg != null &&
      (metric.includes("weight") || metric.includes("kg"))
    ) {
      bits.push(`latest weight ${fmtNumber(latestObservation.weight_kg)} kg`);
    }
    if (
      latestObservation.energy_adequacy_percent != null &&
      (metric.includes("energy") || metric.includes("kcal"))
    ) {
      bits.push(
        `energy ${Math.round(latestObservation.energy_adequacy_percent)}% of target`,
      );
    }
    if (
      latestObservation.protein_adequacy_percent != null &&
      metric.includes("protein")
    ) {
      bits.push(
        `protein ${Math.round(latestObservation.protein_adequacy_percent)}% of target`,
      );
    }
    return bits.length ? bits.join(" · ") : null;
  }

  function startEdit(record: Evaluation) {
    setEditingId(record.id);
    setErrors({});
    const next = { ...EMPTY } as FormState;
    (Object.keys(EMPTY) as Array<keyof FormState>).forEach((key) => {
      next[key] = toText(record[key as keyof Evaluation]);
    });
    next.evaluation_date = toText(record.evaluation_date) || todayISO();
    next.outcome = record.outcome ?? "partially_met";
    next.intervention_id = record.intervention_id ?? "";
    setForm(next);
    const linked =
      interventions.find((i) => i.id === record.intervention_id) ?? null;
    const goals = (
      linked?.goals_structured?.length
        ? linked.goals_structured
        : (linked?.goals ?? "")
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .map((text) => ({
              id: `legacy-${text.slice(0, 24)}`,
              text,
            }))
    ) as StructuredGoal[];
    syncGoalOutcomes(goals, record.goal_outcomes ?? []);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setEditingId(null);
    setErrors({});
    setForm({
      ...EMPTY,
      intervention_id: activeIntervention?.id ?? "",
      evaluation_date: todayISO(),
    });
    syncGoalOutcomes(
      (activeIntervention?.goals_structured as StructuredGoal[]) ?? [],
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const found = validateEvaluation(form);
    setErrors(found);
    if (hasErrors(found)) {
      toast.error("Check the highlighted fields before saving.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        patient_id: patientId,
        intervention_id: form.intervention_id || undefined,
        evaluation_date: form.evaluation_date,
        outcome: form.outcome,
        goal_outcomes: goalOutcomes.map((o) => ({
          goal_id: o.goal_id,
          status: o.status,
          note: o.note?.trim() || null,
        })),
        summary: form.summary,
        barriers: form.barriers,
        intervention_changes: form.intervention_changes,
        next_steps: form.next_steps,
        next_review_date: form.next_review_date || undefined,
      };
      if (editingId) await api.entities.Evaluation.update(editingId, payload);
      else await api.entities.Evaluation.create(payload);
      await queryClient.invalidateQueries({
        queryKey: ["patient-records", patientId],
      });
      toast.success(
        editingId
          ? "Evaluation updated"
          : "Evaluation saved to the record",
      );
      setEditingId(null);
      setErrors({});
      setForm({
        ...EMPTY,
        intervention_id: form.intervention_id,
        evaluation_date: todayISO(),
        outcome: form.outcome,
      });
      syncGoalOutcomes(targetGoals);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save the evaluation",
      );
    } finally {
      setBusy(false);
    }
  }

  if (interventions.length === 0) {
    return (
      <section className="surface flex flex-col items-center px-6 py-12 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-50 text-amber-700">
          <ClipboardList className="h-5 w-5" />
        </span>
        <h2 className="mt-3 text-lg font-semibold">Nothing to evaluate yet</h2>
        <p className="mt-1 max-w-md text-[13px] leading-relaxed text-muted-foreground">
          Evaluation compares the monitored outcome with an intervention&apos;s
          goals. Save the intervention first.
        </p>
        <Button asChild variant="outline" className="mt-4 rounded-xl bg-white">
          <Link href={`/patients/${patientId}/intervention`}>
            Go to intervention
          </Link>
        </Button>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <form ref={formRef} onSubmit={save} className="surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold">
              {editingId ? "Edit evaluation" : "Evaluation at this review"}
            </h2>
            <p className="text-[11.5px] text-muted-foreground">
              Compare the outcome with the goals you set, then plan the next
              visit.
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
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Intervention under review">
                <Select
                  value={form.intervention_id || undefined}
                  onValueChange={(v) => {
                    setForm((f) => ({ ...f, intervention_id: v }));
                    const linked = interventions.find((i) => i.id === v);
                    const goals = (
                      linked?.goals_structured?.length
                        ? linked.goals_structured
                        : (linked?.goals ?? "")
                            .split("\n")
                            .map((line) => line.trim())
                            .filter(Boolean)
                            .map((text) => ({
                              id: `legacy-${text.slice(0, 24)}`,
                              text,
                            }))
                    ) as StructuredGoal[];
                    syncGoalOutcomes(goals);
                  }}
                >
                <SelectTrigger className="soft-input">
                  <SelectValue placeholder="Select an intervention" />
                </SelectTrigger>
                <SelectContent>
                  {interventions.map((i) => (
                    <SelectItem key={i.id} value={i.id}>
                      {fmtDate(i.intervention_date)} ·{" "}
                      {i.energy_kcal
                        ? `${fmtNumber(i.energy_kcal, 0)} kcal`
                        : "no target"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field
              label="Evaluation date"
              unit="date"
              error={errors.evaluation_date}
            >
              <Input
                type="date"
                className="soft-input"
                value={form.evaluation_date}
                onChange={set("evaluation_date")}
              />
            </Field>
          </div>

          {target ? (
            <div className="rounded-xl bg-accent/40 p-3.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-wide text-primary/70">
                What is being measured
              </p>
              {targetGoals.length ? (
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12px] text-foreground">
                  {targetGoals.map((g) => (
                    <li key={g.id}>{g.text}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-[12px] text-foreground">
                  Goals: none recorded
                </p>
              )}
              <p className="mt-1 text-[11.5px] text-muted-foreground">
                Targets{" "}
                {target.energy_kcal
                  ? `${fmtNumber(target.energy_kcal, 0)} kcal`
                  : "—"}{" "}
                ·{" "}
                {target.protein_g
                  ? `${fmtNumber(target.protein_g)} g protein`
                  : "—"}
                {diagnosis ? ` · for “${diagnosis.problem}”` : ""}
              </p>
              {latestObservation ? (
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] font-medium text-primary">
                  <Gauge className="h-3.5 w-3.5" />
                  Latest monitoring{" "}
                  {fmtDate(latestObservation.observation_date)}:
                  {latestObservation.weight_kg
                    ? ` ${fmtNumber(latestObservation.weight_kg)} kg`
                    : ""}
                  {latestObservation.energy_adequacy_percent != null
                    ? ` · energy ${Math.round(latestObservation.energy_adequacy_percent)}% of target`
                    : ""}
                  {latestObservation.protein_adequacy_percent != null
                    ? ` · protein ${Math.round(latestObservation.protein_adequacy_percent)}% of target`
                    : ""}
                </p>
              ) : (
                <p className="mt-1.5 text-[11.5px] text-muted-foreground">
                  No monitoring observation recorded yet.
                </p>
              )}
            </div>
          ) : null}

          {targetGoals.length ? (
            <div className="space-y-2">
              <p className="text-[12.5px] font-medium">Per-goal status</p>
              <p className="text-[11px] text-muted-foreground">
                Set each goal manually. Monitoring hints are suggestions only.
              </p>
              {targetGoals.map((goal) => {
                const row =
                  goalOutcomes.find((o) => o.goal_id === goal.id) ?? {
                    goal_id: goal.id,
                    status: "ongoing",
                    note: "",
                  };
                const hint = hintForGoal(goal);
                return (
                  <div
                    key={goal.id}
                    className="space-y-2 rounded-xl border border-border/70 p-2.5"
                  >
                    <p className="text-[12.5px] font-medium">{goal.text}</p>
                    {hint ? (
                      <p className="text-[11px] text-muted-foreground">
                        Suggested from monitoring: {hint}
                      </p>
                    ) : null}
                    <div className="grid gap-2 sm:grid-cols-[0.9fr_1.1fr]">
                      <Select
                        value={row.status}
                        onValueChange={(v) =>
                          setGoalOutcomes((rows) => {
                            const exists = rows.some(
                              (o) => o.goal_id === goal.id,
                            );
                            if (!exists) {
                              return [
                                ...rows,
                                { goal_id: goal.id, status: v, note: "" },
                              ];
                            }
                            return rows.map((o) =>
                              o.goal_id === goal.id
                                ? { ...o, status: v }
                                : o,
                            );
                          })
                        }
                      >
                        <SelectTrigger className="soft-input">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {OUTCOMES.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        className="soft-input"
                        placeholder="Note (optional)"
                        value={row.note ?? ""}
                        onChange={(e) =>
                          setGoalOutcomes((rows) => {
                            const exists = rows.some(
                              (o) => o.goal_id === goal.id,
                            );
                            if (!exists) {
                              return [
                                ...rows,
                                {
                                  goal_id: goal.id,
                                  status: "ongoing",
                                  note: e.target.value,
                                },
                              ];
                            }
                            return rows.map((o) =>
                              o.goal_id === goal.id
                                ? { ...o, note: e.target.value }
                                : o,
                            );
                          })
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          <Field label="Overall outcome" error={errors.outcome}>
            <Select
              value={form.outcome}
              onValueChange={(v) => setForm((f) => ({ ...f, outcome: v }))}
            >
              <SelectTrigger className="soft-input">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OUTCOMES.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field
            label="Evaluation summary"
            error={errors.summary}
            hint="What the monitoring shows against the goals"
          >
            <Textarea
              className="min-h-[80px]"
              value={form.summary}
              onChange={set("summary")}
              placeholder="e.g. Weight up 1.4 kg over 6 weeks; energy adequacy 92% but protein intake still below target"
            />
          </Field>

          <div className="field-grid">
            <Field label="Barriers">
              <Textarea
                className="min-h-[70px]"
                value={form.barriers}
                onChange={set("barriers")}
                placeholder="e.g. household food shortage in January; nausea in the morning"
              />
            </Field>
            <Field label="Intervention changes">
              <Textarea
                className="min-h-[70px]"
                value={form.intervention_changes}
                onChange={set("intervention_changes")}
                placeholder="What changed in the plan since the last visit"
              />
            </Field>
            <Field label="Next steps">
              <Textarea
                className="min-h-[70px]"
                value={form.next_steps}
                onChange={set("next_steps")}
                placeholder="e.g. continue current plan, add egg at breakfast, review in 4 weeks"
              />
            </Field>
          </div>

          <Field
            label="Next review date (follow-up)"
            error={errors.next_review_date}
            hint="Appears on the patient timeline as the next follow-up"
          >
            <Input
              type="date"
              className="soft-input"
              value={form.next_review_date}
              onChange={set("next_review_date")}
            />
          </Field>
        </div>

        <div className="mt-4 flex flex-wrap justify-end gap-2">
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
                ? "Update evaluation"
                : "Save evaluation"}
          </Button>
        </div>
      </form>

      <section className="surface p-5">
        <h2 className="text-[16px] font-semibold">
          Evaluation history ({evaluations.length})
        </h2>
        <ul className="mt-3 space-y-2.5">
          {evaluations.map((e) => {
            const outcome = OUTCOMES.find((o) => o.value === e.outcome);
            const linked = interventions.find(
              (i) => i.id === e.intervention_id,
            );
            return (
              <li
                key={e.id}
                className={cn(
                  "rounded-xl border p-3.5",
                  editingId === e.id
                    ? "border-primary/40 bg-accent/30"
                    : "border-border/70",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1",
                        TONE_CLASSES[outcome?.tone ?? "gray"],
                      )}
                    >
                      {outcome?.label ?? e.outcome}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {fmtDate(e.evaluation_date)}
                    </span>
                    {linked ? (
                      <span className="text-[11px] text-muted-foreground">
                        · intervention {fmtDate(linked.intervention_date)}
                      </span>
                    ) : null}
                  </div>
                  {e.next_review_date ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10.5px] font-semibold text-primary">
                      <CalendarClock className="h-3 w-3" /> Next{" "}
                      {fmtDate(e.next_review_date)}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-[12.5px] leading-relaxed">{e.summary}</p>
                {(e.goal_outcomes ?? []).length ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(e.goal_outcomes ?? []).map((goal) => {
                      const meta = OUTCOMES.find((o) => o.value === goal.status);
                      return (
                        <span
                          key={`${e.id}-${goal.goal_id}`}
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1",
                            TONE_CLASSES[meta?.tone ?? "gray"],
                          )}
                        >
                          {meta?.label ?? goal.status}
                          {goal.note ? `: ${goal.note}` : ""}
                        </span>
                      );
                    })}
                  </div>
                ) : null}
                {e.barriers ? (
                  <p className="mt-1 text-[11.5px] text-muted-foreground">
                    Barriers: {e.barriers}
                  </p>
                ) : null}
                {e.intervention_changes ? (
                  <p className="mt-1 text-[11.5px] text-muted-foreground">
                    Changes: {e.intervention_changes}
                  </p>
                ) : null}
                {e.next_steps ? (
                  <p className="mt-1 text-[11.5px] text-muted-foreground">
                    Next: {e.next_steps}
                  </p>
                ) : null}
                <div className="mt-2 flex justify-end border-t border-border/60 pt-2">
                  {editingId === e.id ? (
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
                      onClick={() => startEdit(e)}
                    >
                      <PencilLine className="h-3.5 w-3.5" /> Edit
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
          {evaluations.length === 0 ? (
            <li className="py-2 text-[12.5px] text-muted-foreground">
              No evaluation recorded yet.
            </li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}
