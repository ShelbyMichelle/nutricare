"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ClipboardList,
  Pencil,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import AdequacyChart from "@/components/dietary/AdequacyChart";
import ReferenceStandardForm from "@/components/dietary/ReferenceStandardForm";
import FoodPicker from "@/components/foods/FoodPicker";
import NutrientTable from "@/components/foods/NutrientTable";
import PortionInput from "@/components/foods/PortionInput";
import { Button } from "@/components/ui/button";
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
  MEAL_SLOTS,
  adequacyRows,
  dietaryTotals,
  foodsById,
  labelOf,
  metaOf,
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
  amount: string;
  unit: string;
  method: string;
};

type DietaryAssessmentPanelProps = {
  patientId: string;
  patient?: {
    dietitian_name?: string | null;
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

function emptyForm() {
  return {
    id: null as string | null,
    method: "recall_24h",
    recall_date: todayISO(),
    entries: [] as EntryFormRow[],
    frequency_notes: "",
    reference_standard_id: "",
    assumptions: "",
    notes: "",
  };
}

const DEFAULT_ASSUMPTION =
  "Nutrient values taken from this app's food database records, each with its own cited source; grams converted using recorded household weights where used; portions marked estimated are the patient's or clinician's estimate.";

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

  const set =
    (key: "recall_date" | "frequency_notes" | "assumptions" | "notes") =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((current) => ({ ...current, [key]: event.target.value }));

  const setValue =
    (key: "method" | "reference_standard_id") => (value: string) =>
      setForm((current) => ({ ...current, [key]: value }));

  const liveEntries = form.entries.map((row) => {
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
    };
  });

  const totals = useMemo(
    () => dietaryTotals(liveEntries, foodIndex),
    [liveEntries, foodIndex],
  );
  const selectedStandard =
    standardsList.find((s) => s.id === form.reference_standard_id) ?? null;
  const adequacy = useMemo(
    () =>
      selectedStandard
        ? adequacyRows(totals.day.values, selectedStandard.values ?? [])
        : [],
    [selectedStandard, totals],
  );
  const showsFrequencyNotes = [
    "food_frequency",
    "diet_history",
    "meal_frequency",
  ].includes(form.method);

  function addFood(food: FoodRecord) {
    setForm((current) => ({
      ...current,
      entries: [
        ...current.entries,
        {
          key: rowKey(),
          food_id: food.id,
          food_name: food.name,
          meal: "breakfast",
          amount: "100",
          unit: "g",
          method: "weighed",
        },
      ],
    }));
  }

  function updateEntry(key: string, patch: Partial<EntryFormRow>) {
    setForm((current) => ({
      ...current,
      entries: current.entries.map((row) =>
        row.key === key ? { ...row, ...patch } : row,
      ),
    }));
  }

  function removeEntry(key: string) {
    setForm((current) => ({
      ...current,
      entries: current.entries.filter((row) => row.key !== key),
    }));
  }

  async function save() {
    if (!form.entries.length && !form.frequency_notes.trim()) {
      toast.error("Record at least one food, or write the frequency/history notes.");
      return;
    }

    setBusy(true);
    try {
      const payload = {
        patient_id: patientId,
        method: form.method,
        recall_date: form.recall_date,
        entries: liveEntries
          .filter((row) => row.food)
          .map((row) => ({
            food_id: row.food_id,
            food_name: row.food?.name,
            meal: row.meal,
            amount: Number(row.amount) || 0,
            unit: row.unit,
            unit_label: row.unit_label,
            grams: row.grams || null,
            method: row.method,
          })),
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
        await api.entities.DietaryAssessment.create(payload);
      }

      await queryClient.invalidateQueries({
        queryKey: ["dietary-assessments", patientId],
      });
      toast.success(form.id ? "Dietary assessment updated" : "Dietary assessment saved");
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
    if (!window.confirm("Delete this dietary assessment?")) return;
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
      entries: (record.entries ?? []).map((row) => ({
        key: rowKey(),
        food_id: String(row.food_id ?? ""),
        food_name: row.food_name ? String(row.food_name) : undefined,
        meal: String(row.meal ?? "other"),
        amount: String(row.amount ?? ""),
        unit: String(row.unit ?? "g"),
        method: String(row.method ?? "weighed"),
      })),
      frequency_notes: record.frequency_notes ?? "",
      reference_standard_id: record.reference_standard_id ?? "",
      assumptions: record.assumptions ?? "",
      notes: record.notes ?? "",
    });
  }

  if (isLoading) return <div className="surface h-40 animate-pulse" />;

  return (
    <div className="space-y-4">
      <section className="surface space-y-2.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold">Dietary intake</h2>
            <p className="mt-0.5 text-[11.5px] text-muted-foreground">
              Record what was eaten with portions, then compare the calculated
              intake with a reference standard you select and cite.
            </p>
          </div>
          {form.id ? (
            <Button size="sm" variant="ghost" onClick={() => setForm(emptyForm())}>
              <X className="h-3.5 w-3.5" /> New
            </Button>
          ) : null}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Method</Label>
            <Select value={form.method} onValueChange={setValue("method")}>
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
              onChange={set("recall_date")}
            />
          </div>
        </div>

        {showsFrequencyNotes ? (
          <div className="space-y-1">
            <Label>Frequency / history notes</Label>
            <Textarea
              className="min-h-[70px]"
              value={form.frequency_notes}
              onChange={set("frequency_notes")}
              placeholder="How often each food group is eaten, meal pattern, changes in appetite or access"
            />
          </div>
        ) : null}

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <Label>Reference standard for comparison</Label>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => setStandardOpen(true)}
                className="text-[11.5px] font-semibold text-primary underline-offset-2 hover:underline"
              >
                Add a standard
              </button>
            ) : (
              <span className="text-[11px] text-muted-foreground">
                Ask an administrator to add standards
              </span>
            )}
          </div>
          <Select
            value={form.reference_standard_id || "none"}
            onValueChange={(value) =>
              setValue("reference_standard_id")(value === "none" ? "" : value)
            }
          >
            <SelectTrigger className="soft-input">
              <SelectValue placeholder="Select the standard you are using" />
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
          {selectedStandard ? (
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Citation: {selectedStandard.source}
              {selectedStandard.source_url ? " · link recorded" : ""}.{" "}
              {selectedStandard.notes}
            </p>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              No standard selected, so percentage adequacy is not calculated.
              Requirements differ by age, sex, pregnancy and condition: choose or
              add the one your clinic uses.
            </p>
          )}
        </div>
      </section>

      <section className="surface space-y-2.5 p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold">Foods recorded</h2>
          <span className="text-[11px] text-muted-foreground">
            Energy{" "}
            {totals.day.values.energy_kcal == null
              ? "not calculable"
              : `${round(totals.day.values.energy_kcal, 0)} kcal`}
          </span>
        </div>
        <FoodPicker
          foods={foods}
          onSelect={addFood}
          placeholder="Search a food and add it to the recall"
        />

        {liveEntries.length ? (
          <div className="space-y-3">
            {MEAL_SLOTS.map((slot) => {
              const items = liveEntries.filter((row) => row.meal === slot.value);
              if (!items.length) return null;
              const slotTotals = totals.slots.find(
                (item) => item.value === slot.value,
              )?.totals;
              return (
                <div key={slot.value}>
                  <div className="flex items-baseline justify-between">
                    <p className="text-[12.5px] font-semibold">{slot.label}</p>
                    <span className="text-[10.5px] text-muted-foreground">
                      {slotTotals?.values.energy_kcal == null
                        ? "energy not calculable"
                        : `${round(slotTotals.values.energy_kcal, 0)} kcal`}
                    </span>
                  </div>
                  <ul className="mt-1.5 space-y-2">
                    {items.map((row) => (
                      <li
                        key={row.key}
                        className="rounded-xl border border-border/70 p-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[12.5px] font-medium">
                            {row.food?.name ?? row.food_name}
                          </p>
                          <button
                            type="button"
                            onClick={() => removeEntry(row.key)}
                            className="rounded p-1 text-muted-foreground hover:bg-accent"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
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
                          <div className="flex gap-1.5">
                            <Select
                              value={row.meal}
                              onValueChange={(value) =>
                                updateEntry(row.key, { meal: value })
                              }
                            >
                              <SelectTrigger className="h-10 flex-1 rounded-xl text-[12px]">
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
                            <Select
                              value={row.method}
                              onValueChange={(value) =>
                                updateEntry(row.key, { method: value })
                              }
                            >
                              <SelectTrigger className="h-10 flex-1 rounded-xl text-[12px]">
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
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-[12px] text-muted-foreground">
            Add each food and its portion. Grams are only filled in from a measured
            weight or a recorded household measure.
          </p>
        )}

        {totals.unlinked.length ? (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11.5px] text-amber-900">
            {totals.unlinked.length} food line
            {totals.unlinked.length === 1 ? "" : "s"} no longer match the database
            and were left out.
          </p>
        ) : null}
      </section>

      <section className="surface space-y-3 p-4">
        <h2 className="text-[15px] font-semibold">Estimated intake</h2>
        <NutrientTable
          values={totals.day.values}
          missing={totals.day.missing}
          compact
        />
        {totals.day.missing.length ? (
          <ul className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11.5px] leading-relaxed text-amber-900">
            {totals.day.missing.map((item) => (
              <li key={item.key} className="flex gap-1.5">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  No total for {metaOf(item.key).label}: not recorded for{" "}
                  {item.sources.slice(0, 2).join(", ")}
                  {item.sources.length > 2
                    ? ` and ${item.sources.length - 2} more`
                    : ""}
                  .
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {selectedStandard ? (
        <section className="surface space-y-3 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <h2 className="text-[15px] font-semibold">
              Adequacy against {selectedStandard.name}
            </h2>
            <span className="text-[10.5px] text-muted-foreground">
              Below &lt;80% · within 80–120% · above &gt;120%
            </span>
          </div>
          {adequacy.length ? (
            <>
              <AdequacyChart rows={adequacy} />
              <div className="overflow-x-auto scrollbar-slim">
                <table className="w-full min-w-[420px] text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-border text-[11px] text-muted-foreground">
                      <th className="py-1.5 pr-2">Nutrient</th>
                      <th className="px-2 py-1.5 text-right">Intake</th>
                      <th className="px-2 py-1.5 text-right">Reference</th>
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
                                row.unit === "kcal" || row.unit === "mg" ? 0 : 1,
                              )} ${row.unit}`}
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums text-muted-foreground">
                          {row.reference} {row.unit}
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums font-semibold">
                          {row.percent == null
                            ? "—"
                            : `${round(row.percent, 0)}%`}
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
            </>
          ) : (
            <p className="rounded-xl border border-dashed border-border p-3 text-[11.5px] text-muted-foreground">
              This standard has no values overlapping the recorded nutrients.
            </p>
          )}
          <p className="rounded-xl bg-secondary/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
            Adequacy compares one assessment with one standard. It is not a
            diagnosis: a low intake can reflect a short recall, seasonality or
            missing composition data, and a nutrient deficiency needs clinical and
            biochemical assessment. Record the standard&apos;s source with any
            conclusion.
          </p>
        </section>
      ) : null}

      <section className="surface space-y-2.5 p-4">
        <div className="space-y-1">
          <Label>Data source and assumptions for this calculation</Label>
          <Textarea
            className="min-h-[70px]"
            value={form.assumptions}
            onChange={set("assumptions")}
            placeholder={DEFAULT_ASSUMPTION}
          />
        </div>
        <div className="space-y-1">
          <Label>Clinical notes</Label>
          <Textarea
            className="min-h-[60px]"
            value={form.notes}
            onChange={set("notes")}
            placeholder="Appetite, chewing, access, who provided the recall"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={save} disabled={busy}>
            <Save className="h-3.5 w-3.5" />{" "}
            {busy
              ? "Saving…"
              : form.id
                ? "Update assessment"
                : "Save assessment"}
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href={`/patients/${patientId}/intervention`}>
              Take to intervention
            </Link>
          </Button>
          <Button asChild size="sm" variant="ghost">
            <Link href={`/meal-plans/new?patientId=${patientId}`}>
              Build a meal plan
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
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {(record.entries ?? []).length} foods ·{" "}
                      {recordTotals.day.values.energy_kcal == null
                        ? "energy not calculable"
                        : `${round(recordTotals.day.values.energy_kcal, 0)} kcal`}
                      {record.reference_name
                        ? ` · compared with ${record.reference_name}`
                        : " · no reference recorded"}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => load(record)}
                      aria-label="Edit assessment"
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
