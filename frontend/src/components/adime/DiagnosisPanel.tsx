"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  PencilLine,
  RotateCcw,
  Save,
  X,
} from "lucide-react";
import { toast } from "sonner";
import Field from "@/components/forms/Field";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { hasErrors, validateDiagnosis } from "@/lib/adime-validation";
import type {
  Assessment,
  NutritionDiagnosis,
  PatientRecords,
} from "@/lib/adime-types";
import { api } from "@/lib/entities";
import { fmtDate, fmtNumber, todayISO, TONE_CLASSES } from "@/lib/format";

const DOMAINS = [
  { value: "intake", label: "Intake" },
  { value: "clinical", label: "Clinical" },
  { value: "behavioural", label: "Behavioural / environmental" },
  { value: "environmental", label: "Food and nutrient access" },
];

const PROBLEM_SUGGESTIONS = [
  "Inadequate energy intake",
  "Inadequate protein intake",
  "Excessive carbohydrate intake",
  "Unintended weight loss",
  "Overweight / obesity",
  "Altered nutrition-related laboratory values",
  "Poor appetite",
  "Limited food access",
];

const evidenceLine = (assessment: Assessment) => {
  const parts: string[] = [];
  if (assessment.weight_kg)
    parts.push(`weight ${fmtNumber(assessment.weight_kg)} kg`);
  if (assessment.bmi)
    parts.push(`BMI ${fmtNumber(assessment.bmi)} kg/m²`);
  if (assessment.muac_cm)
    parts.push(`MUAC ${fmtNumber(assessment.muac_cm)} cm`);
  if (assessment.percent_weight_change != null)
    parts.push(
      `${fmtNumber(assessment.percent_weight_change)}% weight change`,
    );
  if (assessment.clinical_findings)
    parts.push(assessment.clinical_findings.slice(0, 120));
  if (assessment.dietary_recall)
    parts.push(
      `24-hour recall: ${assessment.dietary_recall.slice(0, 120)}`,
    );
  return parts.length
    ? `${parts.join(", ")} (assessment ${fmtDate(assessment.assessment_date)})`
    : `Assessment of ${fmtDate(assessment.assessment_date)}`;
};

type DiagnosisPanelProps = {
  patientId: string;
  records: PatientRecords;
};

export default function DiagnosisPanel({
  patientId,
  records,
}: DiagnosisPanelProps) {
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);
  const assessments = records.assessments;
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [domain, setDomain] = useState("intake");
  const [assessmentId, setAssessmentId] = useState(assessments[0]?.id ?? "");
  const [problem, setProblem] = useState("");
  const [etiology, setEtiology] = useState("");
  const [signs, setSigns] = useState("");
  const [statement, setStatement] = useState("");
  const [edited, setEdited] = useState(false);

  const selectedAssessment =
    assessments.find((a) => a.id === assessmentId) ?? null;

  const preview = useMemo(() => {
    const p = problem.trim() || "…";
    const e = etiology.trim() || "…";
    const s = signs.trim() || "…";
    return `${p} related to ${e} as evidenced by ${s}.`;
  }, [problem, etiology, signs]);

  const finalStatement = edited ? statement : preview;

  function startEdit(record: NutritionDiagnosis) {
    setEditingId(record.id);
    setErrors({});
    setDomain(record.domain ?? "intake");
    setAssessmentId(record.assessment_id ?? assessments[0]?.id ?? "");
    setProblem(record.problem ?? "");
    setEtiology(record.etiology ?? "");
    setSigns(record.signs ?? "");
    setStatement(record.statement ?? "");
    setEdited(true);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setEditingId(null);
    setErrors({});
    setDomain("intake");
    setAssessmentId(assessments[0]?.id ?? "");
    setProblem("");
    setEtiology("");
    setSigns("");
    setStatement("");
    setEdited(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const found = validateDiagnosis({
      assessment_id: assessmentId,
      problem,
      etiology,
      signs,
      statement: finalStatement,
    });
    setErrors(found);
    if (hasErrors(found)) {
      toast.error("Check the highlighted fields before saving.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        patient_id: patientId,
        assessment_id: assessmentId,
        domain,
        problem: problem.trim(),
        etiology: etiology.trim(),
        signs: signs.trim(),
        statement: finalStatement.trim(),
      };
      if (editingId) {
        await api.entities.NutritionDiagnosis.update(editingId, payload);
      } else {
        await api.entities.NutritionDiagnosis.create({
          ...payload,
          status: "active",
          diagnosed_on: todayISO(),
        });
      }
      await queryClient.invalidateQueries({
        queryKey: ["patient-records", patientId],
      });
      toast.success(
        editingId ? "Diagnosis updated" : "Nutrition diagnosis saved",
      );
      cancelEdit();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save the diagnosis",
      );
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(diagnosis: NutritionDiagnosis, status: string) {
    try {
      await api.entities.NutritionDiagnosis.update(diagnosis.id, {
        status,
        resolved_on: status === "resolved" ? todayISO() : undefined,
      });
      await queryClient.invalidateQueries({
        queryKey: ["patient-records", patientId],
      });
      toast.success(status === "resolved" ? "Marked resolved" : "Reopened");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update the diagnosis",
      );
    }
  }

  if (assessments.length === 0) {
    return (
      <div className="surface flex flex-col items-center px-6 py-12 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-50 text-amber-700">
          <AlertTriangle className="h-5 w-5" />
        </span>
        <h2 className="mt-3 text-lg font-semibold">
          A diagnosis needs assessment evidence
        </h2>
        <p className="mt-1 max-w-md text-[13px] leading-relaxed text-muted-foreground">
          Record the assessment first: the PES statement&apos;s signs and
          symptoms are drawn from it, and every diagnosis is linked to the
          assessment that supports it.
        </p>
        <Button asChild className="mt-4 gap-1.5 rounded-xl">
          <Link href={`/patients/${patientId}`}>
            <ClipboardList className="h-4 w-4" /> Go to assessment
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form ref={formRef} onSubmit={save} className="surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold">
              {editingId ? "Edit nutrition diagnosis" : "PES builder"}
            </h2>
            <p className="text-[11.5px] text-muted-foreground">
              Problem · Aetiology · Signs linked to a saved assessment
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
            <Field label="Domain">
              <Select value={domain} onValueChange={setDomain}>
                <SelectTrigger className="soft-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOMAINS.map((d) => (
                    <SelectItem key={d.value} value={d.value}>
                      {d.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field
              label="Assessment evidence"
              error={errors.assessment_id}
              hint="Every diagnosis is tied to the assessment it comes from"
            >
              <Select value={assessmentId} onValueChange={setAssessmentId}>
                <SelectTrigger className="soft-input">
                  <SelectValue placeholder="Select an assessment" />
                </SelectTrigger>
                <SelectContent>
                  {assessments.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {fmtDate(a.assessment_date)} ·{" "}
                      {a.weight_kg
                        ? `${fmtNumber(a.weight_kg)} kg`
                        : "no weight"}
                      {a.bmi ? ` · BMI ${fmtNumber(a.bmi)}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          {selectedAssessment ? (
            <Alert className="border-primary/20 bg-accent/40">
              <AlertDescription className="text-[12px] leading-relaxed text-primary">
                Evidence from {fmtDate(selectedAssessment.assessment_date)}:{" "}
                {evidenceLine(selectedAssessment)}
                <button
                  type="button"
                  onClick={() => setSigns(evidenceLine(selectedAssessment))}
                  className="ml-2 font-semibold underline underline-offset-2"
                >
                  Use as signs and symptoms
                </button>
              </AlertDescription>
            </Alert>
          ) : null}

          <Field
            label="Problem (P)"
            error={errors.problem}
            hint="Use standard terminology for the nutrition problem you identified"
          >
            <Input
              className="soft-input"
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              placeholder="e.g. Inadequate energy intake"
            />
          </Field>
          <div className="flex flex-wrap gap-1.5">
            {PROBLEM_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setProblem(s)}
                className="rounded-full border border-border px-2.5 py-0.5 text-[11px] text-muted-foreground transition hover:border-primary/30 hover:text-primary"
              >
                {s}
              </button>
            ))}
          </div>

          <Field
            label="Aetiology (E)"
            error={errors.etiology}
            hint="What is causing the problem in this patient"
          >
            <Input
              className="soft-input"
              value={etiology}
              onChange={(e) => setEtiology(e.target.value)}
              placeholder="e.g. reduced appetite secondary to illness"
            />
          </Field>
          <Field
            label="Signs and symptoms (S)"
            error={errors.signs}
            hint="Evidence from the assessment, not a repeat of the problem"
          >
            <Textarea
              className="min-h-[60px]"
              value={signs}
              onChange={(e) => setSigns(e.target.value)}
              placeholder="e.g. weight loss of 8% in 3 months and a 24-hour recall below estimated needs"
            />
          </Field>
        </div>

        <div className="mt-4 rounded-xl border border-primary/15 bg-accent/40 p-3.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-wide text-primary/70">
            Statement preview
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-foreground">
            {preview}
          </p>
        </div>

        <Field
          className="mt-3.5"
          label="Final statement (editable)"
          error={errors.statement}
          hint="Edit freely: the statement is your clinical judgement, not a template output"
        >
          <Textarea
            className="min-h-[70px]"
            value={finalStatement}
            onChange={(e) => {
              setEdited(true);
              setStatement(e.target.value);
            }}
          />
        </Field>

        <div className="mt-4 flex justify-end gap-2">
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
                ? "Update diagnosis"
                : "Save diagnosis"}
          </Button>
        </div>
      </form>

      <section className="surface p-5">
        <h2 className="text-[16px] font-semibold">
          Diagnosis history ({records.diagnoses.length})
        </h2>
        <ul className="mt-3 space-y-2.5">
          {records.diagnoses.map((d) => {
            const evidence = assessments.find((a) => a.id === d.assessment_id);
            return (
              <li
                key={d.id}
                className={`rounded-xl border p-3.5 ${
                  editingId === d.id
                    ? "border-primary/40 bg-accent/30"
                    : "border-border/70"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1 ${
                        d.status === "active"
                          ? TONE_CLASSES.red
                          : TONE_CLASSES.green
                      }`}
                    >
                      {d.status}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {d.domain} · {fmtDate(d.diagnosed_on)}
                      {d.resolved_on
                        ? ` · resolved ${fmtDate(d.resolved_on)}`
                        : ""}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="gap-1.5 text-[11.5px]"
                    onClick={() =>
                      setStatus(
                        d,
                        d.status === "active" ? "resolved" : "active",
                      )
                    }
                  >
                    {d.status === "active" ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark resolved
                      </>
                    ) : (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" /> Reopen
                      </>
                    )}
                  </Button>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed">{d.statement}</p>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  P: {d.problem} · E: {d.etiology || "—"} · S: {d.signs || "—"}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
                  <p className="text-[11px] text-muted-foreground">
                    Evidence:{" "}
                    {evidence
                      ? `assessment of ${fmtDate(evidence.assessment_date)}`
                      : d.assessment_id
                        ? "linked assessment unavailable"
                        : "not linked to an assessment"}
                  </p>
                  {editingId === d.id ? (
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
                      onClick={() => startEdit(d)}
                    >
                      <PencilLine className="h-3.5 w-3.5" /> Edit
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
          {records.diagnoses.length === 0 ? (
            <li className="py-2 text-[12.5px] text-muted-foreground">
              No nutrition diagnosis recorded yet.
            </li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}
