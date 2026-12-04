"use client";

import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PencilLine, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import ModuleGuidanceBanner from "@/components/adime/ModuleGuidanceBanner";
import GrowthChart from "@/components/charts/GrowthChart";
import TrendLines from "@/components/charts/TrendLines";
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
import { hasErrors, validateObservation } from "@/lib/adime-validation";
import type {
  AdimePatient,
  MonitoringRecord,
  PatientRecords,
} from "@/lib/adime-types";
import {
  appendPromptText,
  getMonitoringPromptsForConditions,
} from "@/lib/clinical-modules";
import { api } from "@/lib/entities";
import { fmtDate, fmtNumber, todayISO } from "@/lib/format";
import { calculate, getFormula } from "@/lib/formulas";
import {
  ageInCompletedMonths,
  normalizeGrowthSex,
  whoLookupAgeMonths,
  WHO_AGE_MONTHS_MAX,
} from "@/lib/who-growth";

const RANGES = [
  { value: "3", label: "Last 3 months" },
  { value: "6", label: "Last 6 months" },
  { value: "12", label: "Last 12 months" },
  { value: "all", label: "All observations" },
];

type MonitoringPanelProps = {
  patientId: string;
  records: PatientRecords;
  patient?: AdimePatient | null;
};

export default function MonitoringPanel({
  patientId,
  records,
  patient,
}: MonitoringPanelProps) {
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);
  const [range, setRange] = useState("6");
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const target =
    records.interventions.find((i) => i.status === "active") ??
    records.interventions[0];
  const latestAssessment = records.assessments[0];

  const [form, setForm] = useState({
    observation_date: todayISO(),
    weight_kg: "",
    height_cm: String(
      latestAssessment?.height_cm ?? patient?.baseline_height_cm ?? "",
    ),
    muac_cm: "",
    energy_intake_kcal: "",
    protein_intake_g: "",
    clinical_note: "",
    adverse_events: "",
  });

  const set = (key: keyof typeof form) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((prev) =>
      prev[key] ? { ...prev, [key]: undefined as unknown as string } : prev,
    );
  };

  const bmi =
    form.weight_kg && form.height_cm
      ? Number(form.weight_kg) / (Number(form.height_cm) / 100) ** 2
      : null;
  const energyAdequacy =
    form.energy_intake_kcal && target?.energy_kcal
      ? (Number(form.energy_intake_kcal) / target.energy_kcal) * 100
      : null;
  const proteinAdequacy =
    form.protein_intake_g && target?.protein_g
      ? (Number(form.protein_intake_g) / target.protein_g) * 100
      : null;

  const filtered = useMemo(() => {
    const rows = records.monitoring;
    if (range === "all") return rows;
    const cutoff = Date.now() - Number(range) * 30 * 86400000;
    return rows.filter(
      (r) => new Date(r.observation_date).getTime() >= cutoff,
    );
  }, [records.monitoring, range]);

  const baselineWeight =
    filtered.find((r) => r.weight_kg != null)?.weight_kg ?? null;
  const changeFormula = getFormula("weight_change");
  const chartData = filtered.map((r) => {
    const change =
      baselineWeight && r.weight_kg != null && changeFormula
        ? calculate(changeFormula, {
            current: String(r.weight_kg),
            previous: String(baselineWeight),
          })
        : null;
    return {
      label: fmtDate(r.observation_date, { year: undefined }),
      weight: r.weight_kg ?? null,
      height: r.height_cm ?? null,
      bmi: r.bmi != null ? Number(r.bmi.toFixed(1)) : null,
      muac: r.muac_cm ?? null,
      change:
        change && !change.error && change.value != null
          ? Number(change.value.toFixed(1))
          : null,
      energy:
        r.energy_adequacy_percent != null
          ? Math.round(r.energy_adequacy_percent)
          : null,
      protein:
        r.protein_adequacy_percent != null
          ? Math.round(r.protein_adequacy_percent)
          : null,
    };
  });

  const baseline = filtered[0];
  const latest = filtered[filtered.length - 1];

  const growthSex = normalizeGrowthSex(patient?.sex);
  const plotAgeMonths = (asOf: string | null | undefined) => {
    const chrono = ageInCompletedMonths(patient?.dob, asOf);
    return whoLookupAgeMonths({
      chronologicalMonths: chrono,
      gestationalAgeWeeks: patient?.gestational_age_weeks,
    }).months;
  };

  const growthWeightPoints = useMemo(() => {
    if (!patient?.dob) return [];
    const fromAssessments = records.assessments.flatMap((a) => {
      if (a.weight_kg == null) return [];
      const ageMonths = plotAgeMonths(a.assessment_date);
      if (ageMonths == null || ageMonths > WHO_AGE_MONTHS_MAX) return [];
      return [
        {
          ageMonths,
          value: a.weight_kg,
          label: fmtDate(a.assessment_date),
        },
      ];
    });
    const fromMonitoring = records.monitoring.flatMap((m) => {
      if (m.weight_kg == null) return [];
      const ageMonths = plotAgeMonths(m.observation_date);
      if (ageMonths == null || ageMonths > WHO_AGE_MONTHS_MAX) return [];
      return [
        {
          ageMonths,
          value: m.weight_kg,
          label: fmtDate(m.observation_date),
        },
      ];
    });
    return [...fromAssessments, ...fromMonitoring].sort(
      (a, b) => a.ageMonths - b.ageMonths,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- plotAgeMonths closes over patient
  }, [patient?.dob, patient?.gestational_age_weeks, records.assessments, records.monitoring]);

  const growthLengthPoints = useMemo(() => {
    if (!patient?.dob) return [];
    return records.assessments
      .flatMap((a) => {
        const length =
          a.length_cm != null && a.length_cm > 0
            ? a.length_cm
            : a.height_cm != null && a.height_cm > 0
              ? a.height_cm
              : null;
        if (length == null) return [];
        const ageMonths = plotAgeMonths(a.assessment_date);
        if (ageMonths == null || ageMonths > WHO_AGE_MONTHS_MAX) return [];
        return [
          {
            ageMonths,
            value: length,
            label: fmtDate(a.assessment_date),
          },
        ];
      })
      .sort((a, b) => a.ageMonths - b.ageMonths);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient?.dob, patient?.gestational_age_weeks, records.assessments]);

  const growthBmiPoints = useMemo(() => {
    if (!patient?.dob) return [];
    const fromAssessments = records.assessments.flatMap((a) => {
      const ageMonths = plotAgeMonths(a.assessment_date);
      if (ageMonths == null || ageMonths > WHO_AGE_MONTHS_MAX) return [];
      let bmi = a.bmi ?? null;
      if (bmi == null && a.weight_kg != null) {
        const length =
          a.length_cm != null && a.length_cm > 0
            ? a.length_cm
            : a.height_cm != null && a.height_cm > 0
              ? a.height_cm
              : null;
        if (length != null && length > 0) {
          bmi = a.weight_kg / (length / 100) ** 2;
        }
      }
      if (bmi == null || !(bmi > 0)) return [];
      return [
        {
          ageMonths,
          value: bmi,
          label: fmtDate(a.assessment_date),
        },
      ];
    });
    const fromMonitoring = records.monitoring.flatMap((m) => {
      if (m.bmi == null || !(m.bmi > 0)) return [];
      const ageMonths = plotAgeMonths(m.observation_date);
      if (ageMonths == null || ageMonths > WHO_AGE_MONTHS_MAX) return [];
      return [
        {
          ageMonths,
          value: m.bmi,
          label: fmtDate(m.observation_date),
        },
      ];
    });
    return [...fromAssessments, ...fromMonitoring].sort(
      (a, b) => a.ageMonths - b.ageMonths,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient?.dob, patient?.gestational_age_weeks, records.assessments, records.monitoring]);

  const growthHeadPoints = useMemo(() => {
    if (!patient?.dob) return [];
    return records.assessments
      .flatMap((a) => {
        if (a.head_circumference_cm == null || !(a.head_circumference_cm > 0)) {
          return [];
        }
        const ageMonths = plotAgeMonths(a.assessment_date);
        if (ageMonths == null || ageMonths > WHO_AGE_MONTHS_MAX) return [];
        return [
          {
            ageMonths,
            value: a.head_circumference_cm,
            label: fmtDate(a.assessment_date),
          },
        ];
      })
      .sort((a, b) => a.ageMonths - b.ageMonths);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient?.dob, patient?.gestational_age_weeks, records.assessments]);

  const growthEligible = useMemo(() => {
    if (!growthSex || !patient?.dob) return false;
    const months = ageInCompletedMonths(patient.dob, todayISO());
    return months != null && months <= WHO_AGE_MONTHS_MAX + 12;
  }, [growthSex, patient?.dob]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const found = validateObservation(form);
    setErrors(found);
    if (hasErrors(found)) {
      toast.error("Check the highlighted fields before saving.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        patient_id: patientId,
        observation_date: form.observation_date,
        weight_kg: form.weight_kg ? Number(form.weight_kg) : undefined,
        height_cm: form.height_cm ? Number(form.height_cm) : undefined,
        bmi: bmi ? Number(bmi.toFixed(2)) : undefined,
        muac_cm: form.muac_cm ? Number(form.muac_cm) : undefined,
        energy_intake_kcal: form.energy_intake_kcal
          ? Number(form.energy_intake_kcal)
          : undefined,
        protein_intake_g: form.protein_intake_g
          ? Number(form.protein_intake_g)
          : undefined,
        energy_adequacy_percent: energyAdequacy
          ? Number(energyAdequacy.toFixed(1))
          : undefined,
        protein_adequacy_percent: proteinAdequacy
          ? Number(proteinAdequacy.toFixed(1))
          : undefined,
        clinical_note: form.clinical_note,
        adverse_events: form.adverse_events,
      };
      if (editingId)
        await api.entities.MonitoringRecord.update(editingId, payload);
      else await api.entities.MonitoringRecord.create(payload);

      await queryClient.invalidateQueries({
        queryKey: ["patient-records", patientId],
      });
      toast.success(editingId ? "Observation updated" : "Observation saved");
      setEditingId(null);
      setErrors({});
      setForm({
        ...form,
        observation_date: todayISO(),
        weight_kg: "",
        muac_cm: "",
        energy_intake_kcal: "",
        protein_intake_g: "",
        clinical_note: "",
        adverse_events: "",
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save the observation",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(record: MonitoringRecord) {
    try {
      await api.entities.MonitoringRecord.delete(record.id);
      await queryClient.invalidateQueries({
        queryKey: ["patient-records", patientId],
      });
      toast.success("Observation removed");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not remove the observation",
      );
    }
  }

  function startEdit(record: MonitoringRecord) {
    setEditingId(record.id);
    setErrors({});
    setForm({
      observation_date: record.observation_date ?? todayISO(),
      weight_kg: record.weight_kg != null ? String(record.weight_kg) : "",
      height_cm: record.height_cm != null ? String(record.height_cm) : "",
      muac_cm: record.muac_cm != null ? String(record.muac_cm) : "",
      energy_intake_kcal:
        record.energy_intake_kcal != null
          ? String(record.energy_intake_kcal)
          : "",
      protein_intake_g:
        record.protein_intake_g != null ? String(record.protein_intake_g) : "",
      clinical_note: record.clinical_note ?? "",
      adverse_events: record.adverse_events ?? "",
    });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setEditingId(null);
    setErrors({});
    setForm({
      observation_date: todayISO(),
      weight_kg: "",
      height_cm: String(
        latestAssessment?.height_cm ?? patient?.baseline_height_cm ?? "",
      ),
      muac_cm: "",
      energy_intake_kcal: "",
      protein_intake_g: "",
      clinical_note: "",
      adverse_events: "",
    });
  }

  const monitoringPrompts = getMonitoringPromptsForConditions(
    patient?.conditions,
  );

  return (
    <div className="space-y-4">
      <ModuleGuidanceBanner conditions={patient?.conditions} compact />
      <section className="surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold">
              {editingId
                ? `Editing observation · ${fmtDate(form.observation_date)}`
                : "Add a dated observation"}
            </h2>
            <p className="text-[11.5px] text-muted-foreground">
              Adequacy uses the active intervention targets
              {target
                ? ` (${fmtNumber(target.energy_kcal, 0)} kcal, ${fmtNumber(target.protein_g)} g protein)`
                : " — none set yet"}
              .
            </p>
          </div>
          <div className="flex items-center gap-2">
            {editingId ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={cancelEdit}
                className="h-9 gap-1.5 rounded-xl bg-white"
              >
                <X className="h-3.5 w-3.5" /> Cancel
              </Button>
            ) : null}
            <Select value={range} onValueChange={setRange}>
              <SelectTrigger className="h-9 w-[160px] rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RANGES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <form ref={formRef} onSubmit={save} className="mt-4 space-y-3.5">
          <div className="grid gap-3.5 sm:grid-cols-4">
            <Field
              label="Date"
              unit="date"
              error={errors.observation_date}
            >
              <Input
                type="date"
                className="soft-input"
                value={form.observation_date}
                onChange={set("observation_date")}
              />
            </Field>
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
              label="Energy intake"
              unit="kcal"
              error={errors.energy_intake_kcal}
            >
              <Input
                type="number"
                className="soft-input"
                value={form.energy_intake_kcal}
                onChange={set("energy_intake_kcal")}
              />
            </Field>
            <Field
              label="Protein intake"
              unit="g"
              error={errors.protein_intake_g}
            >
              <Input
                type="number"
                className="soft-input"
                value={form.protein_intake_g}
                onChange={set("protein_intake_g")}
              />
            </Field>
            <Field label="BMI (calculated)" unit="kg/m²">
              <div className="flex h-11 items-center rounded-xl bg-muted px-3.5 text-sm font-semibold">
                {bmi ? fmtNumber(bmi) : "—"}
              </div>
            </Field>
            <Field label="Adequacy (calculated)" unit="% energy / protein">
              <div className="flex h-11 items-center rounded-xl bg-muted px-3.5 text-sm font-semibold">
                {energyAdequacy ? `${Math.round(energyAdequacy)}%` : "—"} /{" "}
                {proteinAdequacy ? `${Math.round(proteinAdequacy)}%` : "—"}
              </div>
            </Field>
          </div>
          {monitoringPrompts.length ? (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Module monitoring prompts
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Adds labelled phrases into the clinical note. Not scored
                protocols.
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {monitoringPrompts.map((prompt) => (
                  <Button
                    key={prompt}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 rounded-lg border-emerald-200 bg-emerald-50/60 text-[11px] text-emerald-950"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        clinical_note: appendPromptText(f.clinical_note, prompt),
                      }))
                    }
                  >
                    + {prompt}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          <div className="field-grid">
            <Field label="Clinical note">
              <Textarea
                className="min-h-[60px]"
                value={form.clinical_note}
                onChange={set("clinical_note")}
              />
            </Field>
            <Field label="Adverse events / tolerability">
              <Textarea
                className="min-h-[60px]"
                value={form.adverse_events}
                onChange={set("adverse_events")}
              />
            </Field>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={busy} className="gap-2 rounded-xl">
              <Plus className="h-4 w-4" />{" "}
              {busy
                ? "Saving…"
                : editingId
                  ? "Update observation"
                  : "Save observation"}
            </Button>
          </div>
        </form>
      </section>

      {filtered.length > 0 ? (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <ComparisonCard
            label="Weight"
            unit="kg"
            first={baseline?.weight_kg}
            last={latest?.weight_kg}
            digits={1}
          />
          <ComparisonCard
            label="BMI"
            unit="kg/m²"
            first={baseline?.bmi}
            last={latest?.bmi}
            digits={1}
          />
          <ComparisonCard
            label="Height"
            unit="cm"
            first={baseline?.height_cm}
            last={latest?.height_cm}
            digits={1}
          />
          <ComparisonCard
            label="MUAC"
            unit="cm"
            first={baseline?.muac_cm}
            last={latest?.muac_cm}
            digits={1}
          />
          <ComparisonCard
            label="Energy adequacy"
            unit="%"
            first={baseline?.energy_adequacy_percent}
            last={latest?.energy_adequacy_percent}
            digits={0}
          />
          <ComparisonCard
            label="Protein adequacy"
            unit="%"
            first={baseline?.protein_adequacy_percent}
            last={latest?.protein_adequacy_percent}
            digits={0}
          />
        </section>
      ) : null}

      <section className="grid gap-3 lg:grid-cols-2">
        <ChartCard
          title="Weight"
          subtitle="kg over time"
          show={chartData.some((d) => d.weight != null)}
        >
          <TrendLines
            data={chartData}
            unit="kg"
            series={[
              { key: "weight", label: "Weight", color: "hsl(158 46% 24%)" },
            ]}
          />
        </ChartCard>
        <ChartCard
          title="Body mass index"
          subtitle="kg/m² over time"
          show={chartData.some((d) => d.bmi != null)}
        >
          <TrendLines
            data={chartData}
            unit="kg/m²"
            series={[
              { key: "bmi", label: "BMI", color: "hsl(168 44% 40%)" },
            ]}
          />
        </ChartCard>
        <ChartCard
          title="Height"
          subtitle="cm over time"
          show={chartData.some((d) => d.height != null)}
        >
          <TrendLines
            data={chartData}
            unit="cm"
            series={[
              { key: "height", label: "Height", color: "hsl(198 40% 42%)" },
            ]}
          />
        </ChartCard>
        <ChartCard
          title="MUAC"
          subtitle="cm over time"
          show={chartData.some((d) => d.muac != null)}
        >
          <TrendLines
            data={chartData}
            unit="cm"
            series={[
              { key: "muac", label: "MUAC", color: "hsl(142 36% 45%)" },
            ]}
          />
        </ChartCard>
        <ChartCard
          title="Change from baseline"
          subtitle="% weight change"
          show={chartData.some((d) => d.change != null)}
        >
          <TrendLines
            data={chartData}
            unit="%"
            series={[
              {
                key: "change",
                label: "Weight change",
                color: "hsl(270 30% 50%)",
              },
            ]}
          />
        </ChartCard>
        {growthEligible && growthSex ? (
          <div className="surface p-4 lg:col-span-2">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h3 className="text-[14px] font-semibold">
                WHO growth chart (0–19 years)
              </h3>
              <span className="text-[10.5px] text-muted-foreground">
                Assessments + observations vs LMS curves
              </span>
            </div>
            <GrowthChart
              sex={growthSex}
              weightPoints={growthWeightPoints}
              lengthPoints={growthLengthPoints}
              bmiPoints={growthBmiPoints}
              headPoints={growthHeadPoints}
            />
          </div>
        ) : (
          <div className="surface p-4">
            <div className="mb-1 flex items-baseline justify-between">
              <h3 className="text-[14px] font-semibold">Growth indicators</h3>
              <span className="text-[10.5px] text-muted-foreground">
                WHO 0–19 years
              </span>
            </div>
            <div className="space-y-2 text-[12px] leading-relaxed text-muted-foreground">
              <p>
                WHO weight- (to 10y), length/height- and BMI-for-age (to 19y),
                and head circumference (to 60 mo) charts plot here when the
                patient has a date of birth and sex. Live Z-scores also appear
                on Assessment. Set gestational age at registration for preterm
                corrected-age WHO scoring.
              </p>
              <p>
                Fenton 2013 LMS tables are licence-gated and enable when you
                run the Fenton build after obtaining a licence.
              </p>
            </div>
          </div>
        )}
        <ChartCard
          title="Nutrient adequacy"
          subtitle="% of intervention target"
          show={chartData.some((d) => d.energy != null || d.protein != null)}
        >
          <TrendLines
            data={chartData}
            unit="%"
            series={[
              { key: "energy", label: "Energy", color: "hsl(42 74% 52%)" },
              { key: "protein", label: "Protein", color: "hsl(12 66% 56%)" },
            ]}
          />
        </ChartCard>
      </section>

      <section className="surface p-5">
        <h2 className="text-[16px] font-semibold">
          Observation log ({filtered.length})
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-[12px]">
            <thead>
              <tr className="border-b border-border/70 text-[10.5px] uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-3 font-semibold">Date</th>
                <th className="py-2 pr-3 font-semibold">Weight</th>
                <th className="py-2 pr-3 font-semibold">BMI</th>
                <th className="py-2 pr-3 font-semibold">MUAC</th>
                <th className="py-2 pr-3 font-semibold">Energy</th>
                <th className="py-2 pr-3 font-semibold">Protein</th>
                <th className="py-2 pr-3 font-semibold">Adequacy</th>
                <th className="py-2 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {[...filtered].reverse().map((r) => (
                <tr
                  key={r.id}
                  className={`border-b border-border/50 ${
                    editingId === r.id ? "bg-accent/40" : ""
                  }`}
                >
                  <td className="py-2 pr-3 font-medium">
                    {fmtDate(r.observation_date)}
                  </td>
                  <td className="py-2 pr-3">
                    {r.weight_kg ? `${fmtNumber(r.weight_kg)} kg` : "—"}
                  </td>
                  <td className="py-2 pr-3">
                    {r.bmi ? fmtNumber(r.bmi) : "—"}
                  </td>
                  <td className="py-2 pr-3">
                    {r.muac_cm ? `${fmtNumber(r.muac_cm)} cm` : "—"}
                  </td>
                  <td className="py-2 pr-3">
                    {r.energy_intake_kcal
                      ? `${fmtNumber(r.energy_intake_kcal, 0)} kcal`
                      : "—"}
                  </td>
                  <td className="py-2 pr-3">
                    {r.protein_intake_g
                      ? `${fmtNumber(r.protein_intake_g)} g`
                      : "—"}
                  </td>
                  <td className="py-2 pr-3">
                    {r.energy_adequacy_percent != null
                      ? `${Math.round(r.energy_adequacy_percent)}%`
                      : "—"}
                    {r.protein_adequacy_percent != null
                      ? ` / ${Math.round(r.protein_adequacy_percent)}%`
                      : ""}
                  </td>
                  <td className="py-2 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => startEdit(r)}
                        aria-label="Edit observation"
                      >
                        <PencilLine className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => remove(r)}
                        aria-label="Delete observation"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-4 text-muted-foreground">
                    No observations in this period.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  show,
  children,
}: {
  title: string;
  subtitle: string;
  show: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="surface p-4">
      <div className="mb-1 flex items-baseline justify-between">
        <h3 className="text-[14px] font-semibold">{title}</h3>
        <span className="text-[10.5px] text-muted-foreground">{subtitle}</span>
      </div>
      {show ? (
        children
      ) : (
        <p className="grid h-[190px] place-items-center text-[12px] text-muted-foreground">
          No data in this period.
        </p>
      )}
    </div>
  );
}

function ComparisonCard({
  label,
  unit,
  first,
  last,
  digits,
}: {
  label: string;
  unit: string;
  first?: number | null;
  last?: number | null;
  digits: number;
}) {
  const delta =
    first != null && last != null ? Number(last) - Number(first) : null;
  return (
    <div className="surface p-4">
      <p className="label-xs">{label} · baseline vs latest</p>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="font-display text-[22px] font-semibold">
          {first != null ? fmtNumber(first, digits) : "—"}
        </span>
        <span className="text-[11px] text-muted-foreground">{unit}</span>
        <span className="mx-1 text-muted-foreground">→</span>
        <span className="font-display text-[22px] font-semibold">
          {last != null ? fmtNumber(last, digits) : "—"}
        </span>
        <span className="text-[11px] text-muted-foreground">{unit}</span>
      </div>
      <p
        className={`mt-1 text-[11.5px] font-medium ${
          delta == null
            ? "text-muted-foreground"
            : delta < 0
              ? "text-amber-700"
              : delta > 0
                ? "text-emerald-700"
                : "text-muted-foreground"
        }`}
      >
        {delta == null
          ? "Not enough observations"
          : `${delta > 0 ? "+" : ""}${fmtNumber(delta, digits)} ${unit} change`}
      </p>
    </div>
  );
}
