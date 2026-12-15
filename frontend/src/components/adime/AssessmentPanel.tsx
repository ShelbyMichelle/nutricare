"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, PencilLine, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import AssessmentHistory from "@/components/adime/AssessmentHistory";
import ModuleGuidanceBanner from "@/components/adime/ModuleGuidanceBanner";
import Field from "@/components/forms/Field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { hasErrors, validateAssessment } from "@/lib/adime-validation";
import type {
  AdimePatient,
  Assessment,
  LabValue,
  PatientRecords,
} from "@/lib/adime-types";
import {
  TRAINING_DAY_OPTIONS,
  emptyAthleteSession,
  type AthleteSession,
} from "@/lib/athlete-profile";
import { getSuggestedLabsForConditions } from "@/lib/clinical-modules";
import { api } from "@/lib/entities";
import {
  displayAgeYears,
  fmtDate,
  fmtNumber,
  todayISO,
  TONE_CLASSES,
} from "@/lib/format";
import { calculate, getFormula } from "@/lib/formulas";
import {
  FENTON_LMS_AVAILABLE,
  computeVisitFentonZScores,
} from "@/lib/fenton-growth";
import {
  ageInCompletedMonths,
  computeVisitWhoZScores,
  isPretermGestation,
  WHO_AGE_MONTHS_MAX,
} from "@/lib/who-growth";

const emptyLab = (): LabValue => ({
  name: "",
  value: "",
  unit: "",
  date: todayISO(),
  reference_range: "",
  comment: "",
});

const LAB_PRESETS: Array<{ name: string; unit: string }> = [
  { name: "Haemoglobin", unit: "g/dL" },
  { name: "Glucose (fasting)", unit: "mmol/L" },
  { name: "HbA1c", unit: "%" },
  { name: "Creatinine", unit: "µmol/L" },
  { name: "Urea", unit: "mmol/L" },
  { name: "Sodium", unit: "mmol/L" },
  { name: "Potassium", unit: "mmol/L" },
  { name: "ALT", unit: "U/L" },
  { name: "AST", unit: "U/L" },
  { name: "Total cholesterol", unit: "mmol/L" },
  { name: "Triglycerides", unit: "mmol/L" },
];

const CLINICAL_FINDINGS = [
  { id: "oedema", label: "Oedema" },
  { id: "thrush", label: "Oral thrush" },
  { id: "dysphagia", label: "Dysphagia / swallowing difficulty" },
  { id: "diarrhoea", label: "Diarrhoea" },
  { id: "vomiting", label: "Vomiting" },
  { id: "pressure_injury", label: "Pressure injury" },
  { id: "reduced_mobility", label: "Reduced mobility" },
  { id: "wasting", label: "Visible wasting" },
] as const;

const EMPTY = {
  assessment_date: todayISO(),
  reason_for_visit: "",
  medical_history: "",
  medical_diagnosis: "",
  symptoms: "",
  weight_kg: "",
  height_cm: "",
  length_cm: "",
  muac_cm: "",
  head_circumference_cm: "",
  waist_cm: "",
  hip_cm: "",
  triceps_skinfold_mm: "",
  subscapular_skinfold_mm: "",
  usual_weight_kg: "",
  previous_weight_kg: "",
  weight_history: "",
  clinical_findings: "",
  medications: "",
  appetite: "good",
  allergies: "",
  preferences: "",
  food_availability: "",
  dietary_recall: "",
  usual_intake: "",
  food_frequency: "",
  dietary_restrictions: "",
  feeding_difficulties: "",
  nfpe_findings: "",
  social_context: "",
  supplements: "",
  notes: "",
  status: "completed",
};

type FormState = typeof EMPTY;

const toText = (v: unknown) => (v === null || v === undefined ? "" : String(v));

type AssessmentPanelProps = {
  patientId: string;
  records: PatientRecords;
  patient?: AdimePatient | null;
};

export default function AssessmentPanel({
  patientId,
  records,
  patient,
}: AssessmentPanelProps) {
  const queryClient = useQueryClient();
  const latest = records.assessments[0];
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const readOnly = !!viewingId && !editingId;
  const [labs, setLabs] = useState<LabValue[]>([emptyLab()]);
  const [findingChecks, setFindingChecks] = useState<Record<string, boolean>>(
    {},
  );
  const [athleteSession, setAthleteSession] = useState<AthleteSession>(
    emptyAthleteSession(),
  );
  const isSportsPatient = (patient?.conditions ?? []).includes("sports");
  const ageYearsForMuac = displayAgeYears({
    age_years: patient?.age_years,
    dob: patient?.dob,
  });
  const defaultMuacGroup =
    ageYearsForMuac != null && ageYearsForMuac < 5 ? "child_6_59" : "adult";
  const [muacGroup, setMuacGroup] = useState(defaultMuacGroup);
  const [form, setForm] = useState<FormState>({
    ...EMPTY,
    weight_kg: toText(patient?.baseline_weight_kg),
    height_cm: toText(patient?.baseline_height_cm),
  });

  const set = (key: keyof FormState) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined as unknown as string } : prev));
  };
  const num = (v: string) => (v === "" || v == null ? undefined : Number(v));

  useEffect(() => {
    if (editingId) return;
    setForm((f) => ({
      ...f,
      height_cm:
        f.height_cm ||
        toText(patient?.baseline_height_cm) ||
        toText(latest?.height_cm) ||
        "",
      previous_weight_kg:
        f.previous_weight_kg || toText(latest?.weight_kg) || "",
    }));
  }, [latest?.id, patient?.baseline_height_cm, editingId, latest?.height_cm, latest?.weight_kg]);

  const bmi = useMemo(() => {
    if (!form.weight_kg || !form.height_cm) return null;
    const formula = getFormula("bmi");
    if (!formula) return null;
    const res = calculate(formula, {
      weight: form.weight_kg,
      height: form.height_cm,
    });
    return res.error ? null : res;
  }, [form.weight_kg, form.height_cm]);

  const weightChange = useMemo(() => {
    if (!form.weight_kg || !form.previous_weight_kg) return null;
    const formula = getFormula("weight_change");
    if (!formula) return null;
    const res = calculate(formula, {
      current: form.weight_kg,
      previous: form.previous_weight_kg,
    });
    return res.error ? null : res;
  }, [form.weight_kg, form.previous_weight_kg]);

  const usualWeightLoss = useMemo(() => {
    if (!form.weight_kg || !form.usual_weight_kg) return null;
    const formula = getFormula("weight_loss_usual");
    if (!formula) return null;
    const res = calculate(formula, {
      usual: form.usual_weight_kg,
      current: form.weight_kg,
    });
    return res.error ? null : res;
  }, [form.weight_kg, form.usual_weight_kg]);

  const muacClass = useMemo(() => {
    if (!form.muac_cm) return null;
    const formula = getFormula("muac_classification");
    if (!formula) return null;
    const res = calculate(formula, {
      group: muacGroup,
      muac: form.muac_cm,
    });
    return res.error ? null : res;
  }, [form.muac_cm, muacGroup]);

  const ageMonths = useMemo(() => {
    if (patient?.dob) {
      return ageInCompletedMonths(
        patient.dob,
        form.assessment_date || todayISO(),
      );
    }
    if (patient?.age_years != null && Number.isFinite(patient.age_years)) {
      return Math.round(patient.age_years * 12);
    }
    return null;
  }, [patient?.dob, patient?.age_years, form.assessment_date]);

  const whoZResult = useMemo(() => {
    const toNum = (v: string) =>
      v === "" || v == null ? undefined : Number(v);
    return computeVisitWhoZScores({
      sex: patient?.sex,
      ageMonths,
      gestationalAgeWeeks: patient?.gestational_age_weeks,
      weightKg: toNum(form.weight_kg),
      lengthCm: toNum(form.length_cm),
      heightCm: toNum(form.height_cm),
      headCircumferenceCm: toNum(form.head_circumference_cm),
    });
  }, [
    patient?.sex,
    patient?.gestational_age_weeks,
    ageMonths,
    form.weight_kg,
    form.length_cm,
    form.height_cm,
    form.head_circumference_cm,
  ]);

  const fentonZResult = useMemo(() => {
    const toNum = (v: string) =>
      v === "" || v == null ? undefined : Number(v);
    return computeVisitFentonZScores({
      sex: patient?.sex,
      chronologicalMonths: ageMonths,
      gestationalAgeWeeks: patient?.gestational_age_weeks,
      weightKg: toNum(form.weight_kg),
      lengthCm: toNum(form.length_cm),
      heightCm: toNum(form.height_cm),
      headCircumferenceCm: toNum(form.head_circumference_cm),
    });
  }, [
    patient?.sex,
    patient?.gestational_age_weeks,
    ageMonths,
    form.weight_kg,
    form.length_cm,
    form.height_cm,
    form.head_circumference_cm,
  ]);

  const whoZScores = whoZResult.chips;
  const showWhoBlock =
    ageMonths != null &&
    ageMonths >= 0 &&
    ageMonths <= WHO_AGE_MONTHS_MAX &&
    !!patient?.sex;
  const showFentonNote =
    isPretermGestation(patient?.gestational_age_weeks) &&
    ageMonths != null &&
    ageMonths < 24;

  function syncFindingsText(nextChecks: Record<string, boolean>) {
    const phrases = CLINICAL_FINDINGS.filter((f) => nextChecks[f.id]).map(
      (f) => f.label,
    );
    setForm((f) => {
      let text = f.clinical_findings;
      for (const item of CLINICAL_FINDINGS) {
        const re = new RegExp(
          `(?:^|;\\s*)${item.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=;|$)`,
          "gi",
        );
        text = text.replace(re, "").replace(/^;\s*|;\s*$/g, "").trim();
        text = text.replace(/;\s*;/g, "; ").trim();
      }
      if (phrases.length) {
        text = text
          ? `${text.replace(/;?\s*$/, "")}; ${phrases.join("; ")}`
          : phrases.join("; ");
      }
      return { ...f, clinical_findings: text };
    });
  }

  function toggleFinding(id: string, checked: boolean) {
    const next = { ...findingChecks, [id]: checked };
    setFindingChecks(next);
    syncFindingsText(next);
  }

  function addLabPreset(preset: { name: string; unit: string }) {
    setLabs((rows) => {
      const blankIdx = rows.findIndex((r) => !r.name.trim());
      const row: LabValue = {
        name: preset.name,
        value: "",
        unit: preset.unit,
        date: todayISO(),
        reference_range: "",
        comment: "",
      };
      if (blankIdx >= 0) {
        return rows.map((r, i) => (i === blankIdx ? row : r));
      }
      return [...rows, row];
    });
  }

  function loadRecordIntoForm(record: Assessment) {
    const next = { ...EMPTY } as FormState;
    (Object.keys(EMPTY) as Array<keyof FormState>).forEach((key) => {
      next[key] = toText(record[key as keyof Assessment]);
    });
    next.assessment_date = toText(record.assessment_date) || todayISO();
    next.appetite = record.appetite ?? "good";
    next.status = record.status === "draft" ? "draft" : "completed";
    setForm(next);
    setLabs(
      record.labs?.length
        ? record.labs.map((l) => ({
            name: l.name ?? "",
            value: toText(l.value),
            unit: l.unit ?? "",
            date: l.date ?? todayISO(),
            reference_range: toText(l.reference_range),
            comment: toText(l.comment),
          }))
        : [emptyLab()],
    );
    const findingsLower = (record.clinical_findings ?? "").toLowerCase();
    setFindingChecks(
      Object.fromEntries(
        CLINICAL_FINDINGS.map((f) => [
          f.id,
          findingsLower.includes(f.label.toLowerCase()),
        ]),
      ),
    );
    setAthleteSession({
      ...emptyAthleteSession(),
      ...(record.athlete_session ?? {}),
    });
  }

  function startEdit(record: Assessment) {
    setViewingId(null);
    setEditingId(record.id);
    setErrors({});
    loadRecordIntoForm(record);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function startView(record: Assessment) {
    setEditingId(null);
    setViewingId(record.id);
    setErrors({});
    loadRecordIntoForm(record);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setEditingId(null);
    setViewingId(null);
    setErrors({});
    setLabs([emptyLab()]);
    setFindingChecks({});
    setAthleteSession(emptyAthleteSession());
    setForm({
      ...EMPTY,
      assessment_date: todayISO(),
      height_cm:
        toText(latest?.height_cm) || toText(patient?.baseline_height_cm) || "",
      previous_weight_kg: toText(latest?.weight_kg) || "",
    });
  }

  async function saveWithStatus(status: "draft" | "completed") {
    const found = validateAssessment(form);
    setErrors(found);
    if (status === "completed" && hasErrors(found)) {
      toast.error("Check the highlighted fields before saving.");
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (status === "draft" && !form.assessment_date) {
      toast.error("Add a consultation date before saving a draft.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        patient_id: patientId,
        assessment_date: form.assessment_date,
        reason_for_visit: form.reason_for_visit,
        medical_history: form.medical_history,
        medical_diagnosis: form.medical_diagnosis,
        symptoms: form.symptoms,
        weight_kg: num(form.weight_kg),
        height_cm: num(form.height_cm),
        length_cm: num(form.length_cm),
        bmi:
          bmi && bmi.value != null
            ? Number(bmi.value.toFixed(2))
            : undefined,
        muac_cm: num(form.muac_cm),
        head_circumference_cm: num(form.head_circumference_cm),
        waist_cm: num(form.waist_cm),
        hip_cm: num(form.hip_cm),
        triceps_skinfold_mm: num(form.triceps_skinfold_mm),
        subscapular_skinfold_mm: num(form.subscapular_skinfold_mm),
        usual_weight_kg: num(form.usual_weight_kg),
        previous_weight_kg: num(form.previous_weight_kg),
        percent_weight_change:
          weightChange && weightChange.value != null
            ? Number(weightChange.value.toFixed(2))
            : undefined,
        weight_history: form.weight_history,
        clinical_findings: form.clinical_findings,
        medications: form.medications,
        labs: labs.filter((l) => l.name.trim()),
        appetite: form.appetite,
        allergies: form.allergies,
        preferences: form.preferences,
        food_availability: form.food_availability,
        dietary_recall: form.dietary_recall,
        usual_intake: form.usual_intake,
        food_frequency: form.food_frequency,
        dietary_restrictions: form.dietary_restrictions,
        feeding_difficulties: form.feeding_difficulties,
        nfpe_findings: form.nfpe_findings,
        social_context: form.social_context,
        supplements: form.supplements,
        athlete_session: isSportsPatient ? athleteSession : {},
        notes: form.notes,
        status,
      };

      if (editingId) await api.entities.Assessment.update(editingId, payload);
      else await api.entities.Assessment.create(payload);

      await queryClient.invalidateQueries({
        queryKey: ["patient-records", patientId],
      });
      toast.success(
        status === "draft"
          ? editingId
            ? "Draft assessment updated"
            : "Draft assessment saved"
          : editingId
            ? "Assessment updated"
            : "Assessment saved to the record",
      );
      setEditingId(null);
      setViewingId(null);
      setErrors({});
      setLabs([emptyLab()]);
      setFindingChecks({});
      setAthleteSession(emptyAthleteSession());
      setForm({
        ...EMPTY,
        assessment_date: todayISO(),
        height_cm: form.height_cm,
        previous_weight_kg: form.weight_kg,
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save the assessment",
      );
    } finally {
      setBusy(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly) return;
    await saveWithStatus("completed");
  }

  const moduleLabs = getSuggestedLabsForConditions(patient?.conditions);
  const moduleLabNames = new Set(
    moduleLabs.map((l) => l.name.trim().toLowerCase()),
  );
  const generalLabPresets = LAB_PRESETS.filter(
    (preset) => !moduleLabNames.has(preset.name.trim().toLowerCase()),
  );

  return (
    <div className="space-y-4">
      <ModuleGuidanceBanner conditions={patient?.conditions} />
      <form ref={formRef} onSubmit={save} className="space-y-4">
        <div className="surface flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-primary">
              {readOnly ? (
                <Eye className="h-4 w-4" />
              ) : (
                <PencilLine className="h-4 w-4" />
              )}
            </span>
            <div>
              <h2 className="text-[15px] font-semibold">
                {readOnly
                  ? `Viewing assessment · ${fmtDate(form.assessment_date)}`
                  : editingId
                    ? `Editing assessment · ${fmtDate(form.assessment_date)}`
                    : "New assessment visit"}
              </h2>
              <p className="text-[11.5px] text-muted-foreground">
                {latest
                  ? `Previous visit ${fmtDate(latest.assessment_date)} · ${
                      latest.weight_kg
                        ? `${fmtNumber(latest.weight_kg)} kg`
                        : "no weight"
                    } · new follow-ups are added; earlier visits stay in the record.`
                  : "First visit for this patient. Saved assessments become the evidence for the nutrition diagnosis."}
              </p>
            </div>
          </div>
          {editingId || viewingId ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={cancelEdit}
              className="gap-1.5 rounded-lg bg-white"
            >
              <X className="h-3.5 w-3.5" />{" "}
              {readOnly ? "Close view" : "Cancel edit"}
            </Button>
          ) : null}
        </div>

        <fieldset disabled={readOnly} className="space-y-4 disabled:opacity-95">

        <section className="surface p-5">
          <h2 className="text-[16px] font-semibold">Consultation & clinical history</h2>
          <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
            <Field label="Consultation / assessment date" unit="date" error={errors.assessment_date}>
              <Input
                type="date"
                className="soft-input"
                value={form.assessment_date}
                onChange={set("assessment_date")}
              />
            </Field>
            <Field label="Reason for visit">
              <Input
                className="soft-input"
                value={form.reason_for_visit}
                onChange={set("reason_for_visit")}
                placeholder="e.g. weight loss, diabetes review"
              />
            </Field>
            <Field label="Medical diagnosis (clinical)">
              <Input
                className="soft-input"
                value={form.medical_diagnosis}
                onChange={set("medical_diagnosis")}
                placeholder="As documented by the treating team"
              />
            </Field>
            <Field label="Medications and supplements">
              <Textarea
                className="min-h-[70px]"
                value={form.medications}
                onChange={set("medications")}
              />
            </Field>
            <Field label="Medical history">
              <Textarea
                className="min-h-[70px]"
                value={form.medical_history}
                onChange={set("medical_history")}
              />
            </Field>
            <Field label="Relevant symptoms">
              <Textarea
                className="min-h-[70px]"
                value={form.symptoms}
                onChange={set("symptoms")}
              />
            </Field>
            <Field label="Allergies / intolerances">
              <Textarea
                className="min-h-[70px]"
                value={form.allergies}
                onChange={set("allergies")}
              />
            </Field>
            <Field label="Social / household context">
              <Textarea
                className="min-h-[70px]"
                value={form.social_context}
                onChange={set("social_context")}
                placeholder="Who cooks, food budget, support at home"
              />
            </Field>
          </div>
        </section>

        {isSportsPatient ? (
          <section className="surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold">Athlete session</h2>
              <span className="text-[11px] text-muted-foreground">
                Per-visit training context
              </span>
            </div>
            <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
              <Field label="Day type">
                <Select
                  value={athleteSession.training_day_type ?? ""}
                  onValueChange={(v) =>
                    setAthleteSession((s) => ({
                      ...s,
                      training_day_type: v as AthleteSession["training_day_type"],
                    }))
                  }
                >
                  <SelectTrigger className="soft-input">
                    <SelectValue placeholder="Select day type" />
                  </SelectTrigger>
                  <SelectContent>
                    {TRAINING_DAY_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Estimated sweat loss" unit="mL">
                <Input
                  type="number"
                  min={0}
                  step={50}
                  className="soft-input"
                  value={athleteSession.estimated_sweat_loss_ml ?? ""}
                  onChange={(e) =>
                    setAthleteSession((s) => ({
                      ...s,
                      estimated_sweat_loss_ml:
                        e.target.value === ""
                          ? null
                          : Number(e.target.value),
                    }))
                  }
                />
              </Field>
              <Field label="Session timing notes">
                <Textarea
                  className="min-h-[70px]"
                  value={athleteSession.session_timing_notes ?? ""}
                  onChange={(e) =>
                    setAthleteSession((s) => ({
                      ...s,
                      session_timing_notes: e.target.value,
                    }))
                  }
                  placeholder="Pre / intra / post meal and fluid timing"
                />
              </Field>
              <Field label="Periodization note">
                <Textarea
                  className="min-h-[70px]"
                  value={athleteSession.periodization_note ?? ""}
                  onChange={(e) =>
                    setAthleteSession((s) => ({
                      ...s,
                      periodization_note: e.target.value,
                    }))
                  }
                  placeholder="Base, build, peak, off-season"
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Fuelling notes">
                  <Textarea
                    className="min-h-[70px]"
                    value={athleteSession.fuelling_notes ?? ""}
                    onChange={(e) =>
                      setAthleteSession((s) => ({
                        ...s,
                        fuelling_notes: e.target.value,
                      }))
                    }
                    placeholder="What was eaten around the session; GI symptoms; supplement use"
                  />
                </Field>
              </div>
            </div>
          </section>
        ) : null}

        <section className="surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold">Anthropometry</h2>
            <span className="text-[11px] text-muted-foreground">
              Measured values · units shown on each field · dated by consultation date
            </span>
          </div>
          <div className="mt-4 grid gap-3.5 sm:grid-cols-3">
            <Field label="Weight" unit="kg" error={errors.weight_kg}>
              <Input
                type="number"
                step="0.1"
                className="soft-input"
                value={form.weight_kg}
                onChange={set("weight_kg")}
              />
            </Field>
            <Field label="Height" unit="cm" error={errors.height_cm}>
              <Input
                type="number"
                step="0.1"
                className="soft-input"
                value={form.height_cm}
                onChange={set("height_cm")}
              />
            </Field>
            <Field label="Length (under 2y)" unit="cm" error={errors.length_cm}>
              <Input
                type="number"
                step="0.1"
                className="soft-input"
                value={form.length_cm}
                onChange={set("length_cm")}
              />
            </Field>
            <Field label="MUAC" unit="cm" error={errors.muac_cm}>
              <Input
                type="number"
                step="0.1"
                className="soft-input"
                value={form.muac_cm}
                onChange={set("muac_cm")}
              />
            </Field>
            <Field
              label="MUAC group (display only)"
              hint="Chooses which formula cut-offs to show — not a diagnosis"
            >
              <Select value={muacGroup} onValueChange={setMuacGroup}>
                <SelectTrigger className="soft-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="child_6_59">Child 6–59 months</SelectItem>
                  <SelectItem value="plw">Pregnant / lactating</SelectItem>
                  <SelectItem value="adult">Non-pregnant adult</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field
              label="Head circumference"
              unit="cm"
              error={errors.head_circumference_cm}
            >
              <Input
                type="number"
                step="0.1"
                className="soft-input"
                value={form.head_circumference_cm}
                onChange={set("head_circumference_cm")}
              />
            </Field>
            <Field label="Waist" unit="cm" error={errors.waist_cm}>
              <Input
                type="number"
                step="0.1"
                className="soft-input"
                value={form.waist_cm}
                onChange={set("waist_cm")}
              />
            </Field>
            <Field label="Hip" unit="cm" error={errors.hip_cm}>
              <Input
                type="number"
                step="0.1"
                className="soft-input"
                value={form.hip_cm}
                onChange={set("hip_cm")}
              />
            </Field>
            <Field
              label="Triceps skinfold"
              unit="mm"
              error={errors.triceps_skinfold_mm}
            >
              <Input
                type="number"
                step="0.1"
                className="soft-input"
                value={form.triceps_skinfold_mm}
                onChange={set("triceps_skinfold_mm")}
              />
            </Field>
            <Field
              label="Subscapular skinfold"
              unit="mm"
              error={errors.subscapular_skinfold_mm}
            >
              <Input
                type="number"
                step="0.1"
                className="soft-input"
                value={form.subscapular_skinfold_mm}
                onChange={set("subscapular_skinfold_mm")}
              />
            </Field>
            <Field label="Usual weight" unit="kg" error={errors.usual_weight_kg}>
              <Input
                type="number"
                step="0.1"
                className="soft-input"
                value={form.usual_weight_kg}
                onChange={set("usual_weight_kg")}
              />
            </Field>
            <Field
              label="Previous weight"
              unit="kg"
              error={errors.previous_weight_kg}
              hint="Defaults to the weight from the last visit"
            >
              <Input
                type="number"
                step="0.1"
                className="soft-input"
                value={form.previous_weight_kg}
                onChange={set("previous_weight_kg")}
              />
            </Field>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl bg-accent/50 px-3.5 py-2.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-wide text-primary/70">
                BMI (calculated)
              </p>
              <p className="mt-0.5 text-[15px] font-semibold text-primary">
                {bmi ? `${fmtNumber(bmi.value)} kg/m²` : "Add weight and height"}
                {bmi?.interpretation ? (
                  <span className="ml-2 text-[11px] font-medium text-muted-foreground">
                    {bmi.interpretation.label}
                  </span>
                ) : null}
              </p>
            </div>
            <div className="rounded-xl bg-muted px-3.5 py-2.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                Weight change vs previous
              </p>
              <p className="mt-0.5 text-[15px] font-semibold text-foreground">
                {weightChange
                  ? `${weightChange.interpretation?.label} (${fmtNumber(weightChange.value)}%)`
                  : "Add previous weight"}
              </p>
            </div>
            <div className="rounded-xl bg-muted px-3.5 py-2.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                vs usual weight (display)
              </p>
              <p className="mt-0.5 text-[15px] font-semibold text-foreground">
                {usualWeightLoss
                  ? `${usualWeightLoss.interpretation?.label ?? ""} (${fmtNumber(usualWeightLoss.value)}%)`
                  : "Add usual and current weight"}
              </p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
                Formula library display only — not a screening score.
              </p>
            </div>
            <div className="rounded-xl bg-muted px-3.5 py-2.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                MUAC classification (display)
              </p>
              <p className="mt-0.5 text-[15px] font-semibold text-foreground">
                {muacClass
                  ? muacClass.interpretation?.label
                  : "Add MUAC to classify"}
              </p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
                {muacGroup === "child_6_59"
                  ? "WHO/UNICEF 6–59 month cut-offs from the formula library."
                  : "Adult/PLW bands follow common CMAM practice — confirm the national protocol. Not a diagnosis."}
              </p>
            </div>
          </div>
          {showWhoBlock ? (
            <div className="mt-3 rounded-xl border border-border/70 bg-accent/30 px-3.5 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-primary/70">
                  WHO growth Z-scores (0–19 years)
                </p>
                <span className="text-[11px] text-muted-foreground">
                  {whoZResult.usedCorrected
                    ? `${fmtNumber(whoZResult.lookupMonths, 1)} mo corrected`
                    : `${ageMonths ?? "—"} completed month${ageMonths === 1 ? "" : "s"}`}
                  {patient?.dob ? " from DOB" : " from age"}
                </span>
              </div>
              {whoZScores.length ? (
                <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {whoZScores.map((chip) => (
                    <div
                      key={chip.indicator}
                      className="rounded-lg bg-white/80 px-3 py-2 ring-1 ring-border/60"
                    >
                      <p className="text-[11px] font-medium text-muted-foreground">
                        {chip.label}
                      </p>
                      <p className="mt-0.5 text-[15px] font-semibold tabular-nums">
                        {fmtNumber(chip.z, 2)} Z
                      </p>
                      <span
                        className={`mt-1 inline-flex rounded-md px-1.5 py-0.5 text-[10.5px] font-medium ring-1 ${
                          TONE_CLASSES[chip.interpretation.tone]
                        }`}
                      >
                        {chip.interpretation.label}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-1.5 text-[12px] text-muted-foreground">
                  Enter weight, length/height and/or head circumference to
                  calculate WHO Z-scores from the bundled LMS tables.
                </p>
              )}
              {fentonZResult.chips.length ? (
                <div className="mt-3 border-t border-border/60 pt-3">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wide text-primary/70">
                    Fenton 2013 (PMA {fmtNumber(fentonZResult.pmaWeeks, 1)} wk)
                  </p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {fentonZResult.chips.map((chip) => (
                      <div
                        key={chip.indicator}
                        className="rounded-lg bg-white/80 px-3 py-2 ring-1 ring-border/60"
                      >
                        <p className="text-[11px] font-medium text-muted-foreground">
                          {chip.label}
                        </p>
                        <p className="mt-0.5 text-[15px] font-semibold tabular-nums">
                          {fmtNumber(chip.z, 2)} Z
                        </p>
                        <span
                          className={`mt-1 inline-flex rounded-md px-1.5 py-0.5 text-[10.5px] font-medium ring-1 ${
                            TONE_CLASSES[chip.interpretation.tone]
                          }`}
                        >
                          {chip.interpretation.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
              {showFentonNote && !FENTON_LMS_AVAILABLE ? (
                <p className="mt-2 text-[10.5px] leading-relaxed text-amber-800">
                  Preterm infant (GA {patient?.gestational_age_weeks} wk): WHO
                  uses corrected age under 24 months chronological. Fenton 2013
                  LMS tables are licence-gated — obtain a licence, place CSVs in{" "}
                  <code className="rounded bg-amber-100 px-1">tools/fenton-lms-raw</code>
                  , then run{" "}
                  <code className="rounded bg-amber-100 px-1">
                    node tools/build-fenton-lms.mjs
                  </code>
                  .
                </p>
              ) : null}
              <p className="mt-2 text-[10.5px] leading-relaxed text-muted-foreground">
                Display only — not a diagnosis. Prefer recumbent length under 2
                years and standing height thereafter. WFA to 10y; HFA/BMI to
                19y; HCFA to 60 mo; WFL 45–110 cm.
              </p>
            </div>
          ) : null}
          <Field
            className="mt-3.5"
            label="Weight history"
            hint="Pattern, timeframe and source of the reported weights"
          >
            <Textarea
              className="min-h-[64px]"
              value={form.weight_history}
              onChange={set("weight_history")}
            />
          </Field>
        </section>

        <section className="surface p-5">
          <h2 className="text-[16px] font-semibold">
            Biochemical data and clinical findings
          </h2>
          {moduleLabs.length ? (
            <div className="mt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Suggested for linked modules
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {moduleLabs.map((preset) => (
                  <Button
                    key={`module-${preset.name}`}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 rounded-lg border-emerald-200 bg-emerald-50/60 text-[11px] text-emerald-950"
                    onClick={() => addLabPreset(preset)}
                  >
                    + {preset.name}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          <div className={moduleLabs.length ? "mt-3" : "mt-3"}>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Common labs
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {generalLabPresets.map((preset) => (
                <Button
                  key={preset.name}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 rounded-lg text-[11px]"
                  onClick={() => addLabPreset(preset)}
                >
                  + {preset.name}
                </Button>
              ))}
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {labs.map((lab, i) => (
              <div
                key={i}
                className="space-y-2 rounded-xl border border-border/70 p-2.5"
              >
                <div className="grid gap-2 sm:grid-cols-[1.4fr_0.7fr_0.7fr_1fr_auto]">
                  <Input
                    placeholder="Test (e.g. Hb, creatinine)"
                    className="soft-input"
                    value={lab.name}
                    onChange={(e) =>
                      setLabs(
                        labs.map((l, idx) =>
                          idx === i ? { ...l, name: e.target.value } : l,
                        ),
                      )
                    }
                  />
                  <Input
                    placeholder="Value"
                    className="soft-input"
                    value={lab.value ?? ""}
                    onChange={(e) =>
                      setLabs(
                        labs.map((l, idx) =>
                          idx === i ? { ...l, value: e.target.value } : l,
                        ),
                      )
                    }
                  />
                  <Input
                    placeholder="Unit"
                    className="soft-input"
                    value={lab.unit ?? ""}
                    onChange={(e) =>
                      setLabs(
                        labs.map((l, idx) =>
                          idx === i ? { ...l, unit: e.target.value } : l,
                        ),
                      )
                    }
                  />
                  <Input
                    type="date"
                    className="soft-input"
                    value={lab.date ?? todayISO()}
                    onChange={(e) =>
                      setLabs(
                        labs.map((l, idx) =>
                          idx === i ? { ...l, date: e.target.value } : l,
                        ),
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setLabs(labs.filter((_, idx) => idx !== i))}
                    aria-label="Remove laboratory row"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    placeholder="Reference range (lab-reported)"
                    className="soft-input"
                    value={lab.reference_range ?? ""}
                    onChange={(e) =>
                      setLabs(
                        labs.map((l, idx) =>
                          idx === i
                            ? { ...l, reference_range: e.target.value }
                            : l,
                        ),
                      )
                    }
                  />
                  <Input
                    placeholder="Comment"
                    className="soft-input"
                    value={lab.comment ?? ""}
                    onChange={(e) =>
                      setLabs(
                        labs.map((l, idx) =>
                          idx === i ? { ...l, comment: e.target.value } : l,
                        ),
                      )
                    }
                  />
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 rounded-lg"
              onClick={() => setLabs([...labs, emptyLab()])}
            >
              <Plus className="h-3.5 w-3.5" /> Add laboratory value
            </Button>
          </div>
          <div className="mt-4">
            <p className="text-[12px] font-medium">Clinical findings checklist</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Adds labelled phrases into the findings text. Not a scored
              screening tool.
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {CLINICAL_FINDINGS.map((item) => (
                <label
                  key={item.id}
                  className="flex items-center gap-2 text-[12.5px]"
                >
                  <Checkbox
                    checked={!!findingChecks[item.id]}
                    onCheckedChange={(v) =>
                      toggleFinding(item.id, v === true)
                    }
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </div>
          <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
            <Field
              label="Clinical findings"
              hint="Editable free text — checklist phrases appear here"
            >
              <Textarea
                className="min-h-[80px]"
                value={form.clinical_findings}
                onChange={set("clinical_findings")}
              />
            </Field>
            <Field label="Appetite">
              <Select
                value={form.appetite}
                onValueChange={(v) => setForm((f) => ({ ...f, appetite: v }))}
              >
                <SelectTrigger className="soft-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="good">Good</SelectItem>
                  <SelectItem value="fair">Fair</SelectItem>
                  <SelectItem value="poor">Poor</SelectItem>
                  <SelectItem value="nil_by_mouth">Nil by mouth</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
        </section>

        <section className="surface p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <h2 className="text-[16px] font-semibold">Dietary assessment</h2>
            <Link
              href={`/patients/${patientId}/dietary`}
              className="text-[11.5px] font-semibold text-primary underline-offset-2 hover:underline"
            >
              Quantify this intake with the food database
            </Link>
          </div>
          <div className="mt-4 space-y-3.5">
            <Field
              label="24-hour recall"
              hint="Everything eaten and drunk yesterday, with household measures and times"
            >
              <Textarea
                className="min-h-[90px]"
                value={form.dietary_recall}
                onChange={set("dietary_recall")}
                placeholder="Breakfast (07:00): 1 cup thick porridge…"
              />
            </Field>
            <Field
              label="Usual intake"
              hint="Typical day or week when the patient is not ill"
            >
              <Textarea
                className="min-h-[70px]"
                value={form.usual_intake}
                onChange={set("usual_intake")}
              />
            </Field>
            <Field
              label="Food frequency"
              hint="How often key foods are eaten (daily, weekly, rarely)"
            >
              <Textarea
                className="min-h-[70px]"
                value={form.food_frequency}
                onChange={set("food_frequency")}
              />
            </Field>
            <div className="field-grid">
              <Field label="Food preferences and dislikes">
                <Textarea
                  className="min-h-[70px]"
                  value={form.preferences}
                  onChange={set("preferences")}
                />
              </Field>
              <Field
                label="Food availability and access"
                hint="What the household can buy, grow or reliably store"
              >
                <Textarea
                  className="min-h-[70px]"
                  value={form.food_availability}
                  onChange={set("food_availability")}
                />
              </Field>
              <Field label="Dietary restrictions">
                <Textarea
                  className="min-h-[70px]"
                  value={form.dietary_restrictions}
                  onChange={set("dietary_restrictions")}
                  placeholder="Religious, cultural, allergy or medical limits"
                />
              </Field>
              <Field label="Feeding difficulties">
                <Textarea
                  className="min-h-[70px]"
                  value={form.feeding_difficulties}
                  onChange={set("feeding_difficulties")}
                  placeholder="Chewing, swallowing, appetite, child feeding issues"
                />
              </Field>
            </div>
            <Field label="Nutrition-focused physical findings (NFPE)">
              <Textarea
                className="min-h-[70px]"
                value={form.nfpe_findings}
                onChange={set("nfpe_findings")}
                placeholder="Muscle / fat loss, oedema, oral cavity, skin, hair"
              />
            </Field>
            <Field label="Supplements and traditional remedies">
              <Textarea
                className="min-h-[60px]"
                value={form.supplements}
                onChange={set("supplements")}
              />
            </Field>
            <Field label="Assessment notes">
              <Textarea
                className="min-h-[60px]"
                value={form.notes}
                onChange={set("notes")}
              />
            </Field>
          </div>
        </section>
        </fieldset>

        <div className="flex flex-wrap justify-end gap-2">
          {editingId || viewingId ? (
            <Button
              type="button"
              variant="ghost"
              onClick={cancelEdit}
              disabled={busy}
            >
              {readOnly ? "Close" : "Cancel"}
            </Button>
          ) : null}
          {readOnly ? (
            <Button
              type="button"
              variant="outline"
              className="gap-2 rounded-xl"
              onClick={() => {
                const record = records.assessments.find((a) => a.id === viewingId);
                if (record) startEdit(record);
              }}
            >
              <PencilLine className="h-4 w-4" /> Edit this visit
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                className="gap-2 rounded-xl bg-white"
                onClick={() => saveWithStatus("draft")}
              >
                <Save className="h-4 w-4" />{" "}
                {busy ? "Saving…" : editingId ? "Update draft" : "Save draft"}
              </Button>
              <Button type="submit" disabled={busy} className="gap-2 rounded-xl">
                <Save className="h-4 w-4" />{" "}
                {busy
                  ? "Saving…"
                  : editingId
                    ? "Save completed assessment"
                    : "Save completed assessment"}
              </Button>
            </>
          )}
        </div>
      </form>

      <AssessmentHistory
        records={records.assessments}
        editingId={editingId}
        viewingId={viewingId}
        onEdit={startEdit}
        onView={startView}
        onCancel={cancelEdit}
      />
    </div>
  );
}
