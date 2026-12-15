"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Pencil, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import AdequacyChart from "@/components/dietary/AdequacyChart";
import ReferenceStandardForm from "@/components/dietary/ReferenceStandardForm";
import FoodPicker from "@/components/foods/FoodPicker";
import NutrientTable from "@/components/foods/NutrientTable";
import PortionInput from "@/components/foods/PortionInput";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { referenceStandardsQuery, useFoodLibrary } from "@/hooks/useFoodLibrary";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate, todayISO } from "@/lib/format";
import {
  ADEQUACY_LABELS,
  ASSESSMENT_METHODS,
  FLUID_TARGET_METHODS,
  MEAL_SLOTS,
  PREPARATION_METHODS,
  adequacyRows,
  dietaryTotals,
  fluidIntakeMl,
  foodsById,
  labelOf,
  mealMacroSummary,
  resolvePortion,
  round,
  type AdequacyStatus,
  type FoodRecord,
  type ReferenceValue,
} from "@/lib/nutrients";
import { cn } from "@/lib/utils";

type DietaryAssessment = {
  id: string;
  patient_id: string;
  method?: string;
  recall_date?: string;
  entries?: Array<Record<string, unknown>>;
  original_entries?: Array<Record<string, unknown>>;
  corrected?: boolean;
  energy_target_kcal?: number | null;
  protein_target_g?: number | null;
  fluid_target_ml?: number | null;
  fluid_target_method?: string | null;
  frequency_notes?: string;
  reference_standard_id?: string;
  reference_name?: string;
  reference_source?: string;
  assumptions?: string;
  notes?: string;
  recorded_by?: string;
};

type ReferenceStandard = {
  id: string;
  name: string;
  applies_to?: string;
  source?: string;
  source_url?: string;
  notes?: string;
  values?: ReferenceValue[];
  active?: boolean;
};

type EntryFormRow = {
  key: string;
  food_id: string;
  food_name?: string;
  meal: string;
  eaten_at: string;
  preparation_method: string;
  amount: string;
  unit: string;
  method: string;
  counts_as_fluid: boolean;
};

type DietaryAssessmentPanelProps = {
  patientId: string;
  patient?: {
    dietitian_name?: string | null;
    age_years?: number | null;
    baseline_weight_kg?: number | null;
  } | null;
};

const rowKey = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const ENTRY_METHODS = [
  { value: "weighed", label: "Weighed" },
  { value: "household", label: "Household measure" },
  { value: "estimated", label: "Estimated portion" },
];

const STATUS_CLASS: Record<AdequacyStatus, string> = {
  below: "bg-amber-50 text-amber-900",
  within: "bg-emerald-50 text-emerald-900",
  above: "bg-sky-50 text-sky-900",
  unknown: "bg-muted text-muted-foreground",
};

function mapEntries(
  rows: Array<Record<string, unknown>> = [],
  foodIndex: Record<string, FoodRecord> = {},
): EntryFormRow[] {
  return rows.map((row) => {
    const foodId = String(row.food_id ?? "");
    const food = foodIndex[foodId];
    return {
      key: rowKey(),
      food_id: foodId,
      food_name: row.food_name ? String(row.food_name) : undefined,
      meal: String(row.meal ?? "snack"),
      eaten_at: String(row.eaten_at ?? ""),
      preparation_method: String(row.preparation_method ?? "as_eaten"),
      amount: String(row.amount ?? ""),
      unit: String(row.unit ?? "g"),
      method: String(row.method ?? "weighed"),
      counts_as_fluid:
        row.counts_as_fluid === true || row.counts_as_fluid === false
          ? Boolean(row.counts_as_fluid)
          : food?.food_group === "drinks",
    };
  });
}

function emptyForm() {
  return {
    id: null as string | null,
    method: "recall_24h",
    recall_date: todayISO(),
    entries: [] as EntryFormRow[],
    original_entries: [] as EntryFormRow[],
    corrected: false,
    energy_target_kcal: "",
    protein_target_g: "",
    fluid_target_ml: "",
    fluid_target_method: "none",
    frequency_notes: "",
    reference_standard_id: "",
    assumptions: "",
    notes: "",
    viewMode: "current" as "current" | "original",
  };
}

const DEFAULT_ASSUMPTION =
  "Nutrient values from MFCT/MAFOODS food records where provenance is mafoods_2019 (or other cited sources on each food). Grams from weighed amounts or recorded household portion weights. Fluid intake counts beverages/fluid sources only — not food moisture. Estimated portions are clinician/patient estimates. Adequacy percentages are decision-support only, not a diagnosis.";

export default function DietaryAssessmentPanel({
  patientId,
  patient,
}: DietaryAssessmentPanelProps) {
  const queryClient = useQueryClient();
  const { isAdmin } = useWorkspace();
  const { foods, portionsByFood, isLoading } = useFoodLibrary();
  const foodIndex = foodsById(foods);
  const standards = useQuery({
    ...referenceStandardsQuery,
    select: (items) => items as unknown as ReferenceStandard[],
  });
  const standardsList = (standards.data ?? []).filter((s) => s.active !== false);
  const interventions = useQuery({
    queryKey: ["dietary-interventions", patientId],
    queryFn: async () =>
      (await api.entities.Intervention.filter(
        { patient_id: patientId },
        { sort: "-intervention_date" },
      )) as Array<{
        id: string;
        status?: string | null;
        energy_kcal?: number | null;
        protein_g?: number | null;
        fluid_ml?: number | null;
      }>,
  });
  const activeIntervention =
    (interventions.data ?? []).find((i) => i.status === "active") ??
    (interventions.data ?? [])[0] ??
    null;

  const [standardOpen, setStandardOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const records = useQuery({
    queryKey: ["dietary-assessments", patientId],
    queryFn: async () =>
      (await api.entities.DietaryAssessment.filter(
        { patient_id: patientId },
        { sort: "-recall_date" },
      )) as DietaryAssessment[],
  });

  const displayEntries =
    form.viewMode === "original" && form.original_entries.length
      ? form.original_entries
      : form.entries;
  const readOnlyOriginal =
    form.viewMode === "original" && form.original_entries.length > 0;

  const liveEntries = displayEntries.map((row) => {
    const food = foodIndex[row.food_id];
    const resolved = resolvePortion({
      food,
      portions: portionsByFood[row.food_id] ?? [],
      amount: row.amount,
      unit: row.unit ?? "g",
    });
    return {
      ...row,
      food,
      grams: resolved.grams ?? 0,
      error: resolved.error,
      unit_label: resolved.unitLabel,
      counts_as_fluid: row.counts_as_fluid,
      portion_source: (portionsByFood[row.food_id] ?? []).find(
        (p) => p.id === row.unit,
      )?.source,
    };
  });

  const totals = useMemo(
    () => dietaryTotals(liveEntries, foodIndex),
    [liveEntries, foodIndex],
  );
  const fluidMl = useMemo(
    () => fluidIntakeMl(liveEntries, foodIndex),
    [liveEntries, foodIndex],
  );

  const selectedStandard =
    standardsList.find((s) => s.id === form.reference_standard_id) ?? null;

  const targetValues = useMemo(() => {
    const values: ReferenceValue[] = [...(selectedStandard?.values ?? [])];
    const energy = Number(form.energy_target_kcal);
    const protein = Number(form.protein_target_g);
    const fluid = Number(form.fluid_target_ml);
    const upsert = (key: string, amount: number, unit: string) => {
      const idx = values.findIndex((v) => v.key === key);
      if (idx >= 0) values[idx] = { ...values[idx], amount, unit };
      else values.push({ key, amount, unit });
    };
    if (Number.isFinite(energy) && energy > 0) {
      upsert("energy_kcal", energy, "kcal");
    }
    if (Number.isFinite(protein) && protein > 0) {
      upsert("protein_g", protein, "g");
    }
    if (
      form.fluid_target_method !== "none" &&
      Number.isFinite(fluid) &&
      fluid > 0
    ) {
      upsert("fluid_ml", fluid, "ml");
    }
    return values;
  }, [
    selectedStandard,
    form.energy_target_kcal,
    form.protein_target_g,
    form.fluid_target_ml,
    form.fluid_target_method,
  ]);

  const adequacy = useMemo(() => {
    if (!targetValues.length) return [];
    const dayValues = {
      ...totals.day.values,
      fluid_ml: fluidMl,
    } as Record<string, number | null | undefined>;
    return adequacyRows(dayValues as never, targetValues);
  }, [targetValues, totals, fluidMl]);

  const showsFrequencyNotes = [
    "food_frequency",
    "diet_history",
    "meal_frequency",
  ].includes(form.method);

  function addFood(food: FoodRecord) {
    if (readOnlyOriginal) return;
    setForm((current) => ({
      ...current,
      entries: [
        ...current.entries,
        {
          key: rowKey(),
          food_id: food.id,
          food_name: food.name,
          meal: "breakfast",
          eaten_at: "",
          preparation_method: "as_eaten",
          amount: "100",
          unit: "g",
          method: "weighed",
          counts_as_fluid: food.food_group === "drinks",
        },
      ],
    }));
  }

  function updateEntry(key: string, patch: Partial<EntryFormRow>) {
    if (readOnlyOriginal) return;
    setForm((current) => ({
      ...current,
      entries: current.entries.map((row) =>
        row.key === key ? { ...row, ...patch } : row,
      ),
    }));
  }

  function removeEntry(key: string) {
    if (readOnlyOriginal) return;
    setForm((current) => ({
      ...current,
      entries: current.entries.filter((row) => row.key !== key),
    }));
  }

  function applyInterventionTargets() {
    if (!activeIntervention) {
      toast.error("No intervention prescription found for this patient.");
      return;
    }
    setForm((current) => ({
      ...current,
      energy_target_kcal:
        activeIntervention.energy_kcal != null
          ? String(activeIntervention.energy_kcal)
          : current.energy_target_kcal,
      protein_target_g:
        activeIntervention.protein_g != null
          ? String(activeIntervention.protein_g)
          : current.protein_target_g,
      fluid_target_ml:
        activeIntervention.fluid_ml != null
          ? String(activeIntervention.fluid_ml)
          : current.fluid_target_ml,
      fluid_target_method:
        activeIntervention.fluid_ml != null
          ? "intervention"
          : current.fluid_target_method,
    }));
    toast.success("Loaded targets from the active intervention");
  }

  async function save() {
    if (readOnlyOriginal) {
      toast.error("Switch to the corrected/current view before saving.");
      return;
    }
    if (!form.entries.length && !form.frequency_notes.trim()) {
      toast.error("Record at least one food, or write the frequency/history notes.");
      return;
    }

    setBusy(true);
    try {
      const savedEntries = liveEntries
        .filter((row) => row.food)
        .map((row) => ({
          food_id: row.food_id,
          food_name: row.food?.name,
          meal: row.meal,
          eaten_at: row.eaten_at || null,
          preparation_method: row.preparation_method || "as_eaten",
          amount: Number(row.amount) || 0,
          unit: row.unit,
          unit_label: row.unit_label,
          grams: row.grams || null,
          method: row.method,
          counts_as_fluid: !!row.counts_as_fluid,
          portion_source: row.portion_source ?? null,
        }));

      const payload = {
        patient_id: patientId,
        method: form.method,
        recall_date: form.recall_date,
        entries: savedEntries,
        energy_target_kcal: form.energy_target_kcal
          ? Number(form.energy_target_kcal)
          : null,
        protein_target_g: form.protein_target_g
          ? Number(form.protein_target_g)
          : null,
        fluid_target_ml: form.fluid_target_ml
          ? Number(form.fluid_target_ml)
          : null,
        fluid_target_method: form.fluid_target_method,
        frequency_notes: form.frequency_notes || undefined,
        reference_standard_id: selectedStandard?.id,
        reference_name: selectedStandard?.name,
        reference_source: selectedStandard?.source,
        assumptions: form.assumptions.trim() || DEFAULT_ASSUMPTION,
        notes: form.notes || undefined,
        recorded_by: patient?.dietitian_name ?? undefined,
      };

      if (form.id) {
        await api.entities.DietaryAssessment.update(form.id, payload);
      } else {
        await api.entities.DietaryAssessment.create({
          ...payload,
          original_entries: savedEntries,
          corrected: false,
        });
      }

      await queryClient.invalidateQueries({
        queryKey: ["dietary-assessments", patientId],
      });
      toast.success(
        form.id
          ? "Dietary assessment saved (original recall kept when corrected)"
          : "Dietary assessment saved",
      );
      setForm(emptyForm());
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save the assessment",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (
      !window.confirm(
        "Delete this dietary assessment? Prefer correcting the recall so the original remains.",
      )
    ) {
      return;
    }
    try {
      await api.entities.DietaryAssessment.delete(id);
      await queryClient.invalidateQueries({
        queryKey: ["dietary-assessments", patientId],
      });
      if (form.id === id) setForm(emptyForm());
      toast.success("Assessment deleted");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not delete the assessment",
      );
    }
  }

  function load(record: DietaryAssessment) {
    setForm({
      id: record.id,
      method: record.method ?? "recall_24h",
      recall_date: record.recall_date ?? todayISO(),
      entries: mapEntries(record.entries, foodIndex),
      original_entries: mapEntries(record.original_entries, foodIndex),
      corrected: !!record.corrected,
      energy_target_kcal:
        record.energy_target_kcal != null
          ? String(record.energy_target_kcal)
          : "",
      protein_target_g:
        record.protein_target_g != null ? String(record.protein_target_g) : "",
      fluid_target_ml:
        record.fluid_target_ml != null ? String(record.fluid_target_ml) : "",
      fluid_target_method: record.fluid_target_method ?? "none",
      frequency_notes: record.frequency_notes ?? "",
      reference_standard_id: record.reference_standard_id ?? "",
      assumptions: record.assumptions ?? "",
      notes: record.notes ?? "",
      viewMode: "current",
    });
  }

  if (isLoading) return <div className="surface h-40 animate-pulse" />;

  const dayMacros = mealMacroSummary(totals.day);

  return (
    <div className="space-y-4">
      <section className="surface space-y-2.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold">24-hour dietary recall</h2>
            <p className="mt-0.5 text-[11.5px] text-muted-foreground">
              Enter each food or drink with meal time, preparation, amount and
              portion. Nutrients use MFCT/MAFOODS values per 100&nbsp;g edible
              portion: (edible g ÷ 100) × nutrient value.
            </p>
          </div>
          {form.id ? (
            <Button size="sm" variant="ghost" onClick={() => setForm(emptyForm())}>
              <X className="h-3.5 w-3.5" /> New
            </Button>
          ) : null}
        </div>

        {form.id && form.original_entries.length ? (
          <div className="flex flex-wrap gap-2 rounded-xl bg-muted/50 p-2">
            <Button
              type="button"
              size="sm"
              variant={form.viewMode === "current" ? "default" : "outline"}
              className="rounded-lg"
              onClick={() =>
                setForm((f) => ({ ...f, viewMode: "current" }))
              }
            >
              {form.corrected ? "Corrected recall" : "Current recall"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={form.viewMode === "original" ? "default" : "outline"}
              className="rounded-lg"
              onClick={() =>
                setForm((f) => ({ ...f, viewMode: "original" }))
              }
            >
              Original recall
            </Button>
            {readOnlyOriginal ? (
              <span className="self-center text-[11px] text-muted-foreground">
                Original is read-only. Switch to corrected to edit portions.
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Method</Label>
            <Select
              value={form.method}
              onValueChange={(value) =>
                setForm((f) => ({ ...f, method: value }))
              }
              disabled={readOnlyOriginal}
            >
              <SelectTrigger className="soft-input">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ASSESSMENT_METHODS.map((method) => (
                  <SelectItem key={method.value} value={method.value}>
                    {method.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Date of intake</Label>
            <Input
              type="date"
              className="soft-input"
              value={form.recall_date}
              disabled={readOnlyOriginal}
              onChange={(e) =>
                setForm((f) => ({ ...f, recall_date: e.target.value }))
              }
            />
          </div>
        </div>

        {showsFrequencyNotes ? (
          <div className="space-y-1">
            <Label>Frequency / history notes</Label>
            <Textarea
              className="min-h-[70px]"
              value={form.frequency_notes}
              disabled={readOnlyOriginal}
              onChange={(e) =>
                setForm((f) => ({ ...f, frequency_notes: e.target.value }))
              }
            />
          </div>
        ) : null}
      </section>

      <section className="surface space-y-2.5 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-semibold">Requirements for comparison</h2>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-lg"
            onClick={applyInterventionTargets}
            disabled={readOnlyOriginal}
          >
            Use intervention targets
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Select a published reference standard and/or enter prescribed estimates.
          Fluid targets use an explicit method — never assumed from one formula
          for every diagnosis or age.
        </p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="space-y-1 sm:col-span-2">
            <div className="flex items-baseline justify-between">
              <Label>Reference standard</Label>
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => setStandardOpen(true)}
                  className="text-[11.5px] font-semibold text-primary underline-offset-2 hover:underline"
                >
                  Add a standard
                </button>
              ) : null}
            </div>
            <Select
              value={form.reference_standard_id || "none"}
              disabled={readOnlyOriginal}
              onValueChange={(value) =>
                setForm((f) => ({
                  ...f,
                  reference_standard_id: value === "none" ? "" : value,
                }))
              }
            >
              <SelectTrigger className="soft-input">
                <SelectValue placeholder="Select standard" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No reference selected</SelectItem>
                {standardsList.map((standard) => (
                  <SelectItem key={standard.id} value={standard.id}>
                    {standard.name}
                    {standard.applies_to ? ` · ${standard.applies_to}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Energy requirement (kcal)</Label>
            <Input
              type="number"
              className="soft-input"
              value={form.energy_target_kcal}
              disabled={readOnlyOriginal}
              onChange={(e) =>
                setForm((f) => ({ ...f, energy_target_kcal: e.target.value }))
              }
              placeholder="Prescribed or estimated"
            />
          </div>
          <div className="space-y-1">
            <Label>Protein requirement (g)</Label>
            <Input
              type="number"
              className="soft-input"
              value={form.protein_target_g}
              disabled={readOnlyOriginal}
              onChange={(e) =>
                setForm((f) => ({ ...f, protein_target_g: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Fluid target method</Label>
            <Select
              value={form.fluid_target_method}
              disabled={readOnlyOriginal}
              onValueChange={(value) =>
                setForm((f) => ({ ...f, fluid_target_method: value }))
              }
            >
              <SelectTrigger className="soft-input">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FLUID_TARGET_METHODS.map((method) => (
                  <SelectItem key={method.value} value={method.value}>
                    {method.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Fluid target (ml)</Label>
            <Input
              type="number"
              className="soft-input"
              value={form.fluid_target_ml}
              disabled={
                readOnlyOriginal || form.fluid_target_method === "none"
              }
              onChange={(e) =>
                setForm((f) => ({ ...f, fluid_target_ml: e.target.value }))
              }
              placeholder="Entered after method selected"
            />
          </div>
        </div>
      </section>

      <section className="surface space-y-2.5 p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold">Foods & drinks recorded</h2>
          <span className="text-[11px] text-muted-foreground">
            Day · {dayMacros.energy_kcal == null ? "—" : `${round(dayMacros.energy_kcal, 0)} kcal`}
            {" · "}
            {dayMacros.protein_g == null ? "—" : `${round(dayMacros.protein_g, 1)} g protein`}
            {" · "}
            fluid {fluidMl == null ? "—" : `${round(fluidMl, 0)} ml`}
          </span>
        </div>
        {!readOnlyOriginal ? (
          <FoodPicker
            foods={foods}
            onSelect={addFood}
            placeholder="Search MFCT/MAFOODS foods and add to the recall"
          />
        ) : null}

        {liveEntries.length ? (
          <div className="space-y-3">
            {MEAL_SLOTS.map((slot) => {
              const items = liveEntries.filter((row) => row.meal === slot.value);
              if (!items.length) return null;
              const slotTotals = totals.slots.find(
                (item) => item.value === slot.value,
              )?.totals;
              const macros = mealMacroSummary(slotTotals ?? {});
              const slotFluid = fluidIntakeMl(items, foodIndex);
              return (
                <div key={slot.value}>
                  <div className="flex flex-wrap items-baseline justify-between gap-1">
                    <p className="text-[12.5px] font-semibold">{slot.label}</p>
                    <span className="text-[10.5px] text-muted-foreground">
                      {macros.energy_kcal == null
                        ? "—"
                        : `${round(macros.energy_kcal, 0)} kcal`}
                      {" · "}
                      P {macros.protein_g == null ? "—" : round(macros.protein_g, 1)}
                      {" · "}
                      CHO {macros.carb_g == null ? "—" : round(macros.carb_g, 1)}
                      {" · "}
                      Fat {macros.fat_g == null ? "—" : round(macros.fat_g, 1)}
                      {" · "}
                      Fluid {slotFluid == null ? "—" : `${round(slotFluid, 0)} ml`}
                    </span>
                  </div>
                  <ul className="mt-1.5 space-y-2">
                    {items.map((row) => (
                      <li
                        key={row.key}
                        className="rounded-xl border border-border/70 p-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[12.5px] font-medium">
                              {row.food?.name ?? row.food_name}
                            </p>
                            {row.food?.provenance === "mafoods_2019" ? (
                              <p className="text-[10.5px] text-emerald-800">
                                MFCT/MAFOODS ·{" "}
                                {row.food.local_names || row.food.food_code || "cited"}
                              </p>
                            ) : null}
                            {row.portion_source ? (
                              <p className="text-[10.5px] text-muted-foreground">
                                Portion table: {row.portion_source}
                              </p>
                            ) : null}
                          </div>
                          {!readOnlyOriginal ? (
                            <button
                              type="button"
                              onClick={() => removeEntry(row.key)}
                              className="rounded p-1 text-muted-foreground hover:bg-accent"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                        <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                          <PortionInput
                            food={row.food}
                            portions={portionsByFood[row.food_id] ?? []}
                            amount={row.amount}
                            unit={row.unit ?? "g"}
                            onAmount={(value) =>
                              updateEntry(row.key, { amount: value })
                            }
                            onUnit={(value) =>
                              updateEntry(row.key, { unit: value })
                            }
                          />
                          <div className="grid grid-cols-2 gap-1.5">
                            <Select
                              value={row.meal}
                              disabled={readOnlyOriginal}
                              onValueChange={(value) =>
                                updateEntry(row.key, { meal: value })
                              }
                            >
                              <SelectTrigger className="h-10 rounded-xl text-[12px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {MEAL_SLOTS.map((item) => (
                                  <SelectItem key={item.value} value={item.value}>
                                    {item.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Input
                              type="time"
                              className="h-10 rounded-xl text-[12px]"
                              value={row.eaten_at}
                              disabled={readOnlyOriginal}
                              onChange={(e) =>
                                updateEntry(row.key, {
                                  eaten_at: e.target.value,
                                })
                              }
                              aria-label="Meal time"
                            />
                            <Select
                              value={row.preparation_method}
                              disabled={readOnlyOriginal}
                              onValueChange={(value) =>
                                updateEntry(row.key, {
                                  preparation_method: value,
                                })
                              }
                            >
                              <SelectTrigger className="h-10 rounded-xl text-[12px]">
                                <SelectValue placeholder="Preparation" />
                              </SelectTrigger>
                              <SelectContent>
                                {PREPARATION_METHODS.map((method) => (
                                  <SelectItem
                                    key={method.value}
                                    value={method.value}
                                  >
                                    {method.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Select
                              value={row.method}
                              disabled={readOnlyOriginal}
                              onValueChange={(value) =>
                                updateEntry(row.key, { method: value })
                              }
                            >
                              <SelectTrigger className="h-10 rounded-xl text-[12px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {ENTRY_METHODS.map((method) => (
                                  <SelectItem
                                    key={method.value}
                                    value={method.value}
                                  >
                                    {method.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <label className="mt-2 flex items-center gap-2 text-[11.5px] text-muted-foreground">
                          <Checkbox
                            checked={!!row.counts_as_fluid}
                            disabled={readOnlyOriginal}
                            onCheckedChange={(v) =>
                              updateEntry(row.key, {
                                counts_as_fluid: v === true,
                              })
                            }
                          />
                          Count as fluid intake (beverage / fluid source — not
                          food moisture)
                        </label>
                        {row.error ? (
                          <p className="mt-1 text-[11px] text-amber-800">
                            {row.error}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-[12px] text-muted-foreground">
            Add each food or drink with portion. Household measures convert to
            grams only when a recorded portion weight exists.
          </p>
        )}
      </section>

      <section className="surface space-y-3 p-4">
        <h2 className="text-[15px] font-semibold">Full-day estimated intake</h2>
        <div className="grid gap-2 sm:grid-cols-5">
          {[
            {
              label: "Energy",
              value: dayMacros.energy_kcal,
              unit: "kcal",
            },
            { label: "Protein", value: dayMacros.protein_g, unit: "g" },
            { label: "Carbohydrate", value: dayMacros.carb_g, unit: "g" },
            { label: "Fat", value: dayMacros.fat_g, unit: "g" },
            { label: "Fluid", value: fluidMl, unit: "ml" },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-xl border border-border/70 px-3 py-2"
            >
              <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                {card.label}
              </p>
              <p className="mt-0.5 text-[15px] font-semibold tabular-nums">
                {card.value == null ? "—" : round(card.value, card.unit === "kcal" || card.unit === "ml" ? 0 : 1)}{" "}
                <span className="text-[11px] font-medium text-muted-foreground">
                  {card.unit}
                </span>
              </p>
            </div>
          ))}
        </div>
        <NutrientTable
          values={totals.day.values}
          missing={totals.day.missing}
          compact
        />
        <p className="text-[11px] text-muted-foreground">
          Fluid above is beverage/fluid-source intake only. Food moisture is
          shown in the nutrient table separately and is not used as the fluid
          adequacy numerator.
        </p>
      </section>

      {adequacy.length ? (
        <section className="surface space-y-3 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <h2 className="text-[15px] font-semibold">
              Intake vs requirement
            </h2>
            <span className="text-[10.5px] text-muted-foreground">
              Example: Energy 1,450 / 1,800 kcal = 80.6% (illustrative)
            </span>
          </div>
          <AdequacyChart rows={adequacy} />
          <div className="overflow-x-auto scrollbar-slim">
            <table className="w-full min-w-[520px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-border text-[11px] text-muted-foreground">
                  <th className="py-1.5 pr-2">Nutrient</th>
                  <th className="px-2 py-1.5 text-right">Intake</th>
                  <th className="px-2 py-1.5 text-right">Target</th>
                  <th className="px-2 py-1.5 text-right">Difference</th>
                  <th className="px-2 py-1.5 text-right">%</th>
                  <th className="px-2 py-1.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {adequacy.map((row) => (
                  <tr
                    key={row.key}
                    className="border-b border-border/60 last:border-0"
                  >
                    <td className="py-1.5 pr-2">{row.label}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">
                      {row.actual == null
                        ? "—"
                        : `${round(
                            row.actual,
                            row.unit === "kcal" ||
                              row.unit === "mg" ||
                              row.unit === "ml"
                              ? 0
                              : 1,
                          )} ${row.unit}`}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums text-muted-foreground">
                      {row.reference} {row.unit}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums">
                      {row.difference == null
                        ? "—"
                        : `${row.difference > 0 ? "+" : ""}${round(
                            row.difference,
                            row.unit === "kcal" || row.unit === "ml" ? 0 : 1,
                          )} ${row.unit}`}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums font-semibold">
                      {row.percent == null
                        ? "—"
                        : `${round(row.percent, 1)}%`}
                    </td>
                    <td className="px-2 py-1.5">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10.5px] font-medium",
                          STATUS_CLASS[row.status],
                        )}
                      >
                        {ADEQUACY_LABELS[row.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="rounded-xl bg-secondary/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
            Adequacy percentages are decision-support for a qualified
            professional. They are not an automatic diagnosis. Review targets,
            missing composition data and clinical context before interpreting
            results. Fluid formulas in the library never prescribe IV fluids.
          </p>
        </section>
      ) : (
        <section className="surface p-4 text-[12px] text-muted-foreground">
          Select a reference standard and/or enter energy, protein and fluid
          targets to see intake beside requirement, difference and %.
        </section>
      )}

      <section className="surface space-y-2.5 p-4">
        <div className="space-y-1">
          <Label>Data source and assumptions</Label>
          <Textarea
            className="min-h-[70px]"
            value={form.assumptions}
            disabled={readOnlyOriginal}
            onChange={(e) =>
              setForm((f) => ({ ...f, assumptions: e.target.value }))
            }
            placeholder={DEFAULT_ASSUMPTION}
          />
        </div>
        <div className="space-y-1">
          <Label>Clinical notes</Label>
          <Textarea
            className="min-h-[60px]"
            value={form.notes}
            disabled={readOnlyOriginal}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            placeholder="Appetite, chewing, access, who provided the recall"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={save}
            disabled={busy || readOnlyOriginal}
          >
            <Save className="h-3.5 w-3.5" />{" "}
            {busy
              ? "Saving…"
              : form.id
                ? "Save corrected / updated recall"
                : "Save assessment"}
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href={`/patients/${patientId}/intervention`}>
              Take to intervention
            </Link>
          </Button>
        </div>
      </section>

      <section className="surface p-4">
        <h2 className="text-[15px] font-semibold">Saved assessments</h2>
        {records.isLoading ? (
          <div className="mt-2 h-16 animate-pulse rounded-xl bg-muted" />
        ) : (records.data ?? []).length ? (
          <ul className="mt-2 divide-y divide-border/70">
            {(records.data ?? []).map((record) => {
              const recordFoods = Object.fromEntries(
                foods.map((food) => [food.id, food]),
              );
              const recordTotals = dietaryTotals(
                (record.entries ?? []) as Array<{
                  food_id: string;
                  grams?: number | null;
                  meal?: string;
                }>,
                recordFoods,
              );
              return (
                <li
                  key={record.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-medium">
                      {fmtDate(record.recall_date)} ·{" "}
                      {labelOf(
                        [...ASSESSMENT_METHODS],
                        record.method,
                        "Assessment",
                      )}
                      {record.corrected ? " · corrected" : ""}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {(record.entries ?? []).length} foods ·{" "}
                      {recordTotals.day.values.energy_kcal == null
                        ? "energy not calculable"
                        : `${round(recordTotals.day.values.energy_kcal, 0)} kcal`}
                      {record.reference_name
                        ? ` · compared with ${record.reference_name}`
                        : ""}
                      {(record.original_entries ?? []).length
                        ? " · original retained"
                        : ""}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => load(record)}
                      aria-label="Open assessment"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => remove(record.id)}
                      aria-label="Delete assessment"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <ClipboardList className="h-3.5 w-3.5" /> Nothing recorded yet for this
            patient.
          </p>
        )}
      </section>

      {isAdmin ? (
        <ReferenceStandardForm
          open={standardOpen}
          onOpenChange={setStandardOpen}
          onSaved={() => {
            void standards.refetch();
          }}
        />
      ) : null}
    </div>
  );
}
