"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import PrintReportShell, {
  ReportEmpty,
  ReportRow,
  ReportSection,
} from "@/components/reports/PrintReportShell";
import { Checkbox } from "@/components/ui/checkbox";
import { asArray, usePatient, usePatientRecords } from "@/hooks/usePatientRecords";
import { useFoodLibrary } from "@/hooks/useFoodLibrary";
import { getModule } from "@/lib/clinical-modules";
import { api } from "@/lib/entities";
import { displayAgeYears, fmtDate, fmtNumber } from "@/lib/format";
import {
  adequacyRows,
  dietaryTotals,
  foodsById,
  type FoodRecord,
  type MealPlanItem,
  type ReferenceValue,
} from "@/lib/nutrients";

export const REPORT_SECTIONS = [
  { id: "adime", label: "ADIME summary" },
  { id: "follow_up", label: "Follow-up / evaluation" },
  { id: "dietary", label: "Dietary recall & nutrient adequacy" },
  { id: "meal_plan", label: "Meal plan" },
  { id: "progress", label: "Progress (monitoring)" },
] as const;

export type ReportSectionId = (typeof REPORT_SECTIONS)[number]["id"];

type DietaryAssessment = {
  id: string;
  recall_date?: string;
  method?: string;
  entries?: Array<Record<string, unknown>>;
  frequency_notes?: string | null;
  reference_standard_id?: string | null;
  reference_name?: string | null;
  notes?: string | null;
};

type MealPlanRow = {
  id: string;
  title?: string;
  patient_name?: string | null;
  day_count?: number | null;
  target_energy_kcal?: number | null;
  target_protein_g?: number | null;
  status?: string | null;
  notes?: string | null;
  meals?: MealPlanItem[];
  created_date?: string;
  created_at?: string;
};

type ShoppingListRow = {
  id: string;
  meal_plan_id?: string;
  title?: string;
  notes?: string | null;
  items?: Array<{
    name: string;
    total_g?: number | null;
    estimated_cost_mwk?: number | null;
  }>;
};

type ReferenceStandard = {
  id: string;
  name?: string;
  values?: ReferenceValue[];
};

function parseSectionsParam(raw: string | null): ReportSectionId[] | null {
  if (!raw?.trim()) return null;
  const allowed = new Set(REPORT_SECTIONS.map((s) => s.id));
  const ids = raw
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is ReportSectionId => allowed.has(s as ReportSectionId));
  return ids.length ? ids : null;
}

export default function ReportPage({ patientId }: { patientId: string }) {
  const searchParams = useSearchParams();
  const fromQuery = parseSectionsParam(searchParams.get("sections"));
  const [selected, setSelected] = useState<Record<ReportSectionId, boolean>>(
    () => {
      const initial = Object.fromEntries(
        REPORT_SECTIONS.map((s) => [
          s.id,
          fromQuery ? fromQuery.includes(s.id) : true,
        ]),
      ) as Record<ReportSectionId, boolean>;
      return initial;
    },
  );

  const patientQuery = usePatient(patientId);
  const recordsQuery = usePatientRecords(patientId);
  const { foods } = useFoodLibrary();
  const foodIndex = useMemo(() => foodsById(foods as FoodRecord[]), [foods]);

  const dietaryQuery = useQuery({
    queryKey: ["dietary-assessments", "report", patientId],
    enabled: !!patientId,
    queryFn: async () =>
      asArray(
        await api.entities.DietaryAssessment.filter({ patient_id: patientId }),
      ) as DietaryAssessment[],
  });
  const mealPlansQuery = useQuery({
    queryKey: ["meal-plans", "report", patientId],
    enabled: !!patientId,
    queryFn: async () =>
      asArray(
        await api.entities.MealPlan.filter({ patient_id: patientId }),
      ) as MealPlanRow[],
  });
  const standardsQuery = useQuery({
    queryKey: ["reference-standards", "report"],
    queryFn: async () =>
      asArray(
        await api.entities.ReferenceStandard.list(),
      ) as ReferenceStandard[],
  });

  const patient = patientQuery.data;
  const records = recordsQuery.data;
  const latestDietary = useMemo(() => {
    const rows = [...(dietaryQuery.data ?? [])].sort(
      (a, b) =>
        new Date(b.recall_date ?? 0).getTime() -
        new Date(a.recall_date ?? 0).getTime(),
    );
    return rows[0] ?? null;
  }, [dietaryQuery.data]);
  const latestMealPlan = useMemo(() => {
    const rows = [...(mealPlansQuery.data ?? [])].sort(
      (a, b) =>
        new Date(String(b.created_date ?? b.created_at ?? 0)).getTime() -
        new Date(String(a.created_date ?? a.created_at ?? 0)).getTime(),
    );
    return rows[0] ?? null;
  }, [mealPlansQuery.data]);

  const shoppingQuery = useQuery({
    queryKey: ["shopping-lists", "report", latestMealPlan?.id],
    enabled: !!latestMealPlan?.id,
    queryFn: async () =>
      asArray(
        await api.entities.ShoppingList.filter({
          meal_plan_id: latestMealPlan!.id,
        }),
      ) as ShoppingListRow[],
  });

  const dietaryAdequacy = useMemo(() => {
    if (!latestDietary) return [];
    const entries = (latestDietary.entries ?? []).map((row) => ({
      food_id: String(row.food_id ?? ""),
      food_name: row.food_name ? String(row.food_name) : undefined,
      meal: String(row.meal ?? "snack"),
      grams: Number(row.grams) || 0,
      food: foodIndex[String(row.food_id ?? "")],
    }));
    const totals = dietaryTotals(entries, foodIndex);
    const standard =
      standardsQuery.data?.find(
        (s) => s.id === latestDietary.reference_standard_id,
      ) ?? null;
    if (!standard?.values?.length) return [];
    return adequacyRows(totals.day.values, standard.values);
  }, [latestDietary, foodIndex, standardsQuery.data]);

  if (
    patientQuery.isLoading ||
    recordsQuery.isLoading ||
    dietaryQuery.isLoading ||
    mealPlansQuery.isLoading
  ) {
    return <div className="surface h-56 animate-pulse" />;
  }
  if (!patient || !records) {
    return (
      <p className="text-sm text-muted-foreground">
        This record is not available.
      </p>
    );
  }

  const latestAssessment = records.assessments[0];
  const activeDiagnosis = records.diagnoses.find((d) => d.status === "active");
  const intervention = records.interventions[0];
  const first = records.monitoring[0];
  const last = records.monitoring[records.monitoring.length - 1];
  const shopping = shoppingQuery.data?.[0] ?? null;

  const enabledOrder = REPORT_SECTIONS.filter((s) => selected[s.id]).map(
    (s) => s.id,
  );
  const pageBreakFor = (id: ReportSectionId) =>
    enabledOrder.includes(id) && enabledOrder[0] !== id;

  function toggle(id: ReportSectionId, checked: boolean) {
    setSelected((prev) => ({ ...prev, [id]: checked }));
  }

  return (
    <PrintReportShell
      title="NutriCare nutrition report pack"
      identityLines={[
        patient.full_name,
        patient.mrn ? `MRN ${patient.mrn}` : "",
        patient.clinic_name ?? "",
      ].filter(Boolean)}
      backHref={`/patients/${patientId}`}
      backLabel="Patient record"
      toolbarExtra={
        <div className="flex flex-wrap gap-3 rounded-xl border border-border bg-white px-3 py-2">
          {REPORT_SECTIONS.map((s) => (
            <label
              key={s.id}
              className="flex items-center gap-1.5 text-[11.5px] font-medium"
            >
              <Checkbox
                checked={selected[s.id]}
                onCheckedChange={(v) => toggle(s.id, v === true)}
              />
              {s.label}
            </label>
          ))}
        </div>
      }
    >
      {enabledOrder.length === 0 ? (
        <p className="py-6 text-[13px] text-muted-foreground print:hidden">
          Select at least one section to include in the print pack.
        </p>
      ) : null}

      {selected.adime ? (
        <>
          <ReportSection title="Patient" pageBreak={pageBreakFor("adime")}>
            <ReportRow label="Name" value={patient.full_name} />
            <ReportRow label="Record number" value={patient.mrn} />
            <ReportRow
              label="Age / sex"
              value={`${displayAgeYears(patient) ?? "—"} years · ${patient.sex}`}
            />
            <ReportRow label="District" value={patient.district} />
            <ReportRow
              label="Conditions"
              value={(patient.conditions ?? [])
                .map((c) => getModule(c)?.name ?? c)
                .join(", ")}
            />
            <ReportRow label="Dietitian" value={patient.dietitian_name} />
          </ReportSection>

          <ReportSection title="Assessment">
            {latestAssessment ? (
              <>
                <ReportRow
                  label="Date"
                  value={fmtDate(latestAssessment.assessment_date)}
                />
                <ReportRow
                  label="Weight / height"
                  value={`${fmtNumber(latestAssessment.weight_kg)} kg · ${fmtNumber(latestAssessment.height_cm)} cm`}
                />
                <ReportRow
                  label="BMI"
                  value={
                    latestAssessment.bmi
                      ? `${fmtNumber(latestAssessment.bmi)} kg/m²`
                      : null
                  }
                />
                <ReportRow
                  label="MUAC"
                  value={
                    latestAssessment.muac_cm
                      ? `${fmtNumber(latestAssessment.muac_cm)} cm`
                      : null
                  }
                />
                <ReportRow
                  label="Waist / hip"
                  value={
                    latestAssessment.waist_cm
                      ? `${fmtNumber(latestAssessment.waist_cm)} / ${fmtNumber(latestAssessment.hip_cm)} cm`
                      : null
                  }
                />
                <ReportRow
                  label="Weight change"
                  value={
                    latestAssessment.percent_weight_change != null
                      ? `${fmtNumber(latestAssessment.percent_weight_change)}%`
                      : null
                  }
                />
                <ReportRow
                  label="Appetite"
                  value={latestAssessment.appetite?.replace(/_/g, " ")}
                />
                <ReportRow
                  label="Clinical findings"
                  value={latestAssessment.clinical_findings}
                />
                <ReportRow
                  label="Medications"
                  value={latestAssessment.medications}
                />
                <ReportRow label="Allergies" value={latestAssessment.allergies} />
                <ReportRow
                  label="24-hour recall"
                  value={latestAssessment.dietary_recall}
                />
                <ReportRow
                  label="Food frequency"
                  value={latestAssessment.food_frequency}
                />
                <ReportRow
                  label="Laboratory values"
                  value={(latestAssessment.labs ?? [])
                    .map((l) => `${l.name}: ${l.value} ${l.unit}`)
                    .join("; ")}
                />
              </>
            ) : (
              <ReportEmpty message="No assessment recorded." />
            )}
          </ReportSection>

          <ReportSection title="Nutrition diagnosis">
            {activeDiagnosis ? (
              <>
                <ReportRow label="PES statement" value={activeDiagnosis.statement} />
                <ReportRow label="Domain" value={activeDiagnosis.domain} />
                <ReportRow
                  label="Diagnosed"
                  value={fmtDate(activeDiagnosis.diagnosed_on)}
                />
              </>
            ) : (
              <ReportEmpty message="No active nutrition diagnosis." />
            )}
          </ReportSection>

          <ReportSection title="Intervention">
            {intervention ? (
              <>
                <ReportRow
                  label="Date"
                  value={fmtDate(intervention.intervention_date)}
                />
                <ReportRow
                  label="Goals"
                  value={
                    intervention.goals_structured?.length
                      ? intervention.goals_structured
                          .map((g) => {
                            const bits = [g.text];
                            if (g.metric) bits.push(`metric: ${g.metric}`);
                            if (g.target) bits.push(`target: ${g.target}`);
                            if (g.timeframe)
                              bits.push(`timeframe: ${g.timeframe}`);
                            return bits.join(" · ");
                          })
                          .join("\n")
                      : intervention.goals
                  }
                />
                <ReportRow
                  label="Targets"
                  value={[
                    intervention.energy_kcal
                      ? `${fmtNumber(intervention.energy_kcal, 0)} kcal`
                      : null,
                    intervention.protein_g
                      ? `${fmtNumber(intervention.protein_g)} g protein`
                      : null,
                    intervention.carb_g
                      ? `${fmtNumber(intervention.carb_g)} g carbohydrate`
                      : null,
                    intervention.fat_g
                      ? `${fmtNumber(intervention.fat_g)} g fat`
                      : null,
                    intervention.fluid_ml
                      ? `${fmtNumber(intervention.fluid_ml, 0)} mL fluid`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
                <ReportRow
                  label="Calculation notes"
                  value={intervention.calculation_notes}
                />
                <ReportRow
                  label="Counselling"
                  value={intervention.counselling_notes}
                />
                <ReportRow label="Meal plan" value={intervention.meal_plan} />
                <ReportRow label="Exchanges" value={intervention.exchanges} />
                <ReportRow
                  label="Education"
                  value={intervention.education_topics}
                />
                <ReportRow
                  label="Follow-up"
                  value={intervention.follow_up_plan}
                />
              </>
            ) : (
              <ReportEmpty message="No intervention recorded." />
            )}
          </ReportSection>

          <ReportSection title="Monitoring snapshot">
            {records.monitoring.length ? (
              <>
                <ReportRow
                  label="Baseline → latest weight"
                  value={`${fmtNumber(first?.weight_kg)} kg → ${fmtNumber(last?.weight_kg)} kg`}
                />
                <ReportRow
                  label="Baseline → latest BMI"
                  value={`${fmtNumber(first?.bmi)} → ${fmtNumber(last?.bmi)} kg/m²`}
                />
                <ReportRow
                  label="MUAC"
                  value={`${fmtNumber(first?.muac_cm)} → ${fmtNumber(last?.muac_cm)} cm`}
                />
                <ReportRow
                  label="Energy adequacy"
                  value={
                    last?.energy_adequacy_percent != null
                      ? `${Math.round(last.energy_adequacy_percent)}% of target`
                      : null
                  }
                />
              </>
            ) : (
              <ReportEmpty message="No monitoring observations recorded." />
            )}
          </ReportSection>
        </>
      ) : null}

      {selected.follow_up ? (
        <ReportSection
          title="Follow-up / evaluation"
          pageBreak={pageBreakFor("follow_up")}
        >
          {records.evaluations.length ? (
            records.evaluations.map((ev) => {
              const linked = records.interventions.find(
                (i) => i.id === ev.intervention_id,
              );
              const goalLines = (ev.goal_outcomes ?? [])
                .map((o) => {
                  const goal =
                    linked?.goals_structured?.find((g) => g.id === o.goal_id)
                      ?.text ?? o.goal_id;
                  return `${goal}: ${String(o.status).replace(/_/g, " ")}${
                    o.note ? ` (${o.note})` : ""
                  }`;
                })
                .join("\n");
              return (
                <div key={ev.id} className="mb-3 border-b border-border/50 pb-2">
                  <ReportRow
                    label="Date"
                    value={fmtDate(ev.evaluation_date)}
                  />
                  <ReportRow label="Overall outcome" value={ev.outcome} />
                  <ReportRow label="Per-goal status" value={goalLines || null} />
                  <ReportRow label="Summary" value={ev.summary} />
                  <ReportRow label="Barriers" value={ev.barriers} />
                  <ReportRow label="Next steps" value={ev.next_steps} />
                  <ReportRow
                    label="Next review"
                    value={fmtDate(ev.next_review_date)}
                  />
                </div>
              );
            })
          ) : (
            <ReportEmpty message="No data recorded." />
          )}
        </ReportSection>
      ) : null}

      {selected.dietary ? (
        <ReportSection
          title="Dietary recall & nutrient adequacy"
          pageBreak={pageBreakFor("dietary")}
        >
          {latestDietary ? (
            <>
              <ReportRow
                label="Recall date"
                value={fmtDate(latestDietary.recall_date)}
              />
              <ReportRow
                label="Method"
                value={latestDietary.method?.replace(/_/g, " ")}
              />
              <ReportRow
                label="Reference"
                value={latestDietary.reference_name}
              />
              <ReportRow
                label="Frequency notes"
                value={latestDietary.frequency_notes}
              />
              <ReportRow label="Notes" value={latestDietary.notes} />
              {(latestDietary.entries ?? []).length ? (
                <div className="mt-2 overflow-hidden rounded-lg border border-border">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-muted/70 text-[10px] uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-2 py-1.5">Meal</th>
                        <th className="px-2 py-1.5">Food</th>
                        <th className="px-2 py-1.5">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(latestDietary.entries ?? []).map((row, idx) => (
                        <tr
                          key={`${String(row.food_id ?? idx)}-${idx}`}
                          className="border-t border-border/60"
                        >
                          <td className="px-2 py-1.5 capitalize">
                            {String(row.meal ?? "—")}
                          </td>
                          <td className="px-2 py-1.5">
                            {String(
                              row.food_name ??
                                foodIndex[String(row.food_id ?? "")]?.name ??
                                "—",
                            )}
                          </td>
                          <td className="px-2 py-1.5">
                            {row.grams != null
                              ? `${fmtNumber(Number(row.grams))} g`
                              : row.amount != null
                                ? `${row.amount} ${row.unit ?? ""}`
                                : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ReportEmpty message="No recall entries recorded." />
              )}
              {dietaryAdequacy.length ? (
                <div className="mt-3 overflow-hidden rounded-lg border border-border">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-muted/70 text-[10px] uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-2 py-1.5">Nutrient</th>
                        <th className="px-2 py-1.5">Intake</th>
                        <th className="px-2 py-1.5">Reference</th>
                        <th className="px-2 py-1.5">%</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dietaryAdequacy.map((row) => (
                        <tr key={row.key} className="border-t border-border/60">
                          <td className="px-2 py-1.5">{row.label}</td>
                          <td className="px-2 py-1.5">
                            {row.actual != null
                              ? `${fmtNumber(row.actual)} ${row.unit}`
                              : "—"}
                          </td>
                          <td className="px-2 py-1.5">
                            {row.reference != null
                              ? `${fmtNumber(row.reference)} ${row.unit}`
                              : "—"}
                          </td>
                          <td className="px-2 py-1.5">
                            {row.percent != null
                              ? `${Math.round(row.percent)}%`
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </>
          ) : (
            <ReportEmpty message="No data recorded." />
          )}
        </ReportSection>
      ) : null}

      {selected.meal_plan ? (
        <ReportSection
          title="Meal plan"
          pageBreak={pageBreakFor("meal_plan")}
        >
          {latestMealPlan ? (
            <>
              <ReportRow label="Title" value={latestMealPlan.title} />
              <ReportRow label="Status" value={latestMealPlan.status} />
              <ReportRow
                label="Days"
                value={
                  latestMealPlan.day_count != null
                    ? String(latestMealPlan.day_count)
                    : null
                }
              />
              <ReportRow
                label="Targets"
                value={[
                  latestMealPlan.target_energy_kcal != null
                    ? `${fmtNumber(latestMealPlan.target_energy_kcal, 0)} kcal`
                    : null,
                  latestMealPlan.target_protein_g != null
                    ? `${fmtNumber(latestMealPlan.target_protein_g)} g protein`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
              <ReportRow label="Notes" value={latestMealPlan.notes} />
              {(latestMealPlan.meals ?? []).length ? (
                <div className="mt-2 overflow-hidden rounded-lg border border-border">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-muted/70 text-[10px] uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-2 py-1.5">Day</th>
                        <th className="px-2 py-1.5">Slot</th>
                        <th className="px-2 py-1.5">Item</th>
                        <th className="px-2 py-1.5">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(latestMealPlan.meals ?? []).map((item, idx) => (
                        <tr
                          key={`${item.id ?? idx}-${idx}`}
                          className="border-t border-border/60"
                        >
                          <td className="px-2 py-1.5">
                            {item.day != null ? String(item.day) : "1"}
                          </td>
                          <td className="px-2 py-1.5 capitalize">
                            {item.slot ?? "—"}
                          </td>
                          <td className="px-2 py-1.5">
                            {item.name ?? item.food_name ?? "—"}
                          </td>
                          <td className="px-2 py-1.5">
                            {item.grams != null
                              ? `${fmtNumber(Number(item.grams))} g`
                              : item.servings != null
                                ? `${item.servings} serving(s)`
                                : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ReportEmpty message="Meal plan has no items yet." />
              )}
              {shopping?.items?.length ? (
                <>
                  <h3 className="mt-3 text-[12px] font-semibold">
                    Shopping list
                    {shopping.title ? ` · ${shopping.title}` : ""}
                  </h3>
                  <ReportRow label="Notes" value={shopping.notes} />
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[11.5px]">
                    {shopping.items.map((item, idx) => (
                      <li key={`${item.name}-${idx}`}>
                        {item.name}
                        {item.total_g != null
                          ? ` · ${fmtNumber(item.total_g)} g`
                          : ""}
                        {item.estimated_cost_mwk != null
                          ? ` · ~${fmtNumber(item.estimated_cost_mwk, 0)} MWK`
                          : ""}
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </>
          ) : (
            <ReportEmpty message="No data recorded." />
          )}
        </ReportSection>
      ) : null}

      {selected.progress ? (
        <ReportSection
          title="Progress (monitoring series)"
          pageBreak={pageBreakFor("progress")}
        >
          {records.monitoring.length ? (
            <div className="mt-2 overflow-hidden rounded-lg border border-border">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-muted/70 text-[10px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-2 py-1.5">Date</th>
                    <th className="px-2 py-1.5">Weight</th>
                    <th className="px-2 py-1.5">BMI</th>
                    <th className="px-2 py-1.5">MUAC</th>
                    <th className="px-2 py-1.5">Energy %</th>
                    <th className="px-2 py-1.5">Protein %</th>
                  </tr>
                </thead>
                <tbody>
                  {records.monitoring.map((r) => (
                    <tr key={r.id} className="border-t border-border/60">
                      <td className="px-2 py-1.5">
                        {fmtDate(r.observation_date)}
                      </td>
                      <td className="px-2 py-1.5">{r.weight_kg ?? "—"}</td>
                      <td className="px-2 py-1.5">{r.bmi ?? "—"}</td>
                      <td className="px-2 py-1.5">{r.muac_cm ?? "—"}</td>
                      <td className="px-2 py-1.5">
                        {r.energy_adequacy_percent != null
                          ? `${Math.round(r.energy_adequacy_percent)}%`
                          : "—"}
                      </td>
                      <td className="px-2 py-1.5">
                        {r.protein_adequacy_percent != null
                          ? `${Math.round(r.protein_adequacy_percent)}%`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ReportEmpty message="No data recorded." />
          )}
        </ReportSection>
      ) : null}

    </PrintReportShell>
  );
}
