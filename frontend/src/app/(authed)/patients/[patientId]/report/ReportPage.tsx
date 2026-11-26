"use client";

import { type ReactNode } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePatient, usePatientRecords } from "@/hooks/usePatientRecords";
import { getModule } from "@/lib/clinical-modules";
import { fmtDate, fmtNumber } from "@/lib/format";

function Row({
  label,
  value,
}: {
  label: string;
  value?: ReactNode;
}) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <div className="flex gap-2 border-b border-border/60 py-1.5 text-[12px]">
      <span className="w-44 shrink-0 font-medium text-muted-foreground">
        {label}
      </span>
      <span className="flex-1 whitespace-pre-line">{value}</span>
    </div>
  );
}

export default function ReportPage({ patientId }: { patientId: string }) {
  const patientQuery = usePatient(patientId);
  const recordsQuery = usePatientRecords(patientId);
  const patient = patientQuery.data;
  const records = recordsQuery.data;

  if (patientQuery.isLoading || recordsQuery.isLoading) {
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

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <p className="text-[12px] text-muted-foreground">
          Use your browser&apos;s print dialog and choose “Save as PDF”.
        </p>
        <Button onClick={() => window.print()} className="gap-2 rounded-xl">
          <Printer className="h-4 w-4" /> Print / Save as PDF
        </Button>
      </div>

      <article className="surface p-6 print:border-0 print:shadow-none">
        <header className="flex items-start justify-between border-b border-border pb-4">
          <div>
            <h1 className="font-display text-[24px] font-semibold text-primary">
              NutriCare nutrition report
            </h1>
            <p className="text-[11.5px] text-muted-foreground">
              Clinical decision support summary · not a medical prescription
            </p>
          </div>
          <div className="text-right text-[11px] text-muted-foreground">
            <p>Generated {fmtDate(new Date().toISOString())}</p>
            <p>{patient.clinic_name}</p>
          </div>
        </header>

        <section className="mt-4">
          <h2 className="text-[13px] font-semibold uppercase tracking-wide text-primary">
            Patient
          </h2>
          <Row label="Name" value={patient.full_name} />
          <Row label="Record number" value={patient.mrn} />
          <Row
            label="Age / sex"
            value={`${patient.age_years ?? "—"} years · ${patient.sex}`}
          />
          <Row label="District" value={patient.district} />
          <Row
            label="Conditions"
            value={(patient.conditions ?? [])
              .map((c) => getModule(c)?.name ?? c)
              .join(", ")}
          />
          <Row label="Dietitian" value={patient.dietitian_name} />
        </section>

        <section className="mt-5">
          <h2 className="text-[13px] font-semibold uppercase tracking-wide text-primary">
            Assessment
          </h2>
          {latestAssessment ? (
            <>
              <Row
                label="Date"
                value={fmtDate(latestAssessment.assessment_date)}
              />
              <Row
                label="Weight / height"
                value={`${fmtNumber(latestAssessment.weight_kg)} kg · ${fmtNumber(latestAssessment.height_cm)} cm`}
              />
              <Row
                label="BMI"
                value={
                  latestAssessment.bmi
                    ? `${fmtNumber(latestAssessment.bmi)} kg/m²`
                    : null
                }
              />
              <Row
                label="MUAC"
                value={
                  latestAssessment.muac_cm
                    ? `${fmtNumber(latestAssessment.muac_cm)} cm`
                    : null
                }
              />
              <Row
                label="Waist / hip"
                value={
                  latestAssessment.waist_cm
                    ? `${fmtNumber(latestAssessment.waist_cm)} / ${fmtNumber(latestAssessment.hip_cm)} cm`
                    : null
                }
              />
              <Row
                label="Weight change"
                value={
                  latestAssessment.percent_weight_change != null
                    ? `${fmtNumber(latestAssessment.percent_weight_change)}%`
                    : null
                }
              />
              <Row
                label="Appetite"
                value={latestAssessment.appetite?.replace(/_/g, " ")}
              />
              <Row
                label="Clinical findings"
                value={latestAssessment.clinical_findings}
              />
              <Row label="Medications" value={latestAssessment.medications} />
              <Row label="Allergies" value={latestAssessment.allergies} />
              <Row
                label="24-hour recall"
                value={latestAssessment.dietary_recall}
              />
              <Row
                label="Food frequency"
                value={latestAssessment.food_frequency}
              />
              <Row
                label="Laboratory values"
                value={(latestAssessment.labs ?? [])
                  .map((l) => `${l.name}: ${l.value} ${l.unit}`)
                  .join("; ")}
              />
            </>
          ) : (
            <p className="py-2 text-[12px] text-muted-foreground">
              No assessment recorded.
            </p>
          )}
        </section>

        <section className="mt-5">
          <h2 className="text-[13px] font-semibold uppercase tracking-wide text-primary">
            Nutrition diagnosis
          </h2>
          {activeDiagnosis ? (
            <>
              <Row label="PES statement" value={activeDiagnosis.statement} />
              <Row label="Domain" value={activeDiagnosis.domain} />
              <Row
                label="Diagnosed"
                value={fmtDate(activeDiagnosis.diagnosed_on)}
              />
            </>
          ) : (
            <p className="py-2 text-[12px] text-muted-foreground">
              No active nutrition diagnosis.
            </p>
          )}
        </section>

        <section className="mt-5">
          <h2 className="text-[13px] font-semibold uppercase tracking-wide text-primary">
            Intervention
          </h2>
          {intervention ? (
            <>
              <Row
                label="Date"
                value={fmtDate(intervention.intervention_date)}
              />
              <Row label="Goals" value={intervention.goals} />
              <Row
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
              <Row
                label="Calculation notes"
                value={intervention.calculation_notes}
              />
              <Row label="Counselling" value={intervention.counselling_notes} />
              <Row label="Meal plan" value={intervention.meal_plan} />
              <Row label="Exchanges" value={intervention.exchanges} />
              <Row label="Education" value={intervention.education_topics} />
              <Row label="Follow-up" value={intervention.follow_up_plan} />
            </>
          ) : (
            <p className="py-2 text-[12px] text-muted-foreground">
              No intervention recorded.
            </p>
          )}
        </section>

        <section className="mt-5">
          <h2 className="text-[13px] font-semibold uppercase tracking-wide text-primary">
            Monitoring and evaluation
          </h2>
          {records.monitoring.length ? (
            <>
              <Row
                label="Baseline → latest weight"
                value={`${fmtNumber(first?.weight_kg)} kg → ${fmtNumber(last?.weight_kg)} kg`}
              />
              <Row
                label="Baseline → latest BMI"
                value={`${fmtNumber(first?.bmi)} → ${fmtNumber(last?.bmi)} kg/m²`}
              />
              <Row
                label="MUAC"
                value={`${fmtNumber(first?.muac_cm)} → ${fmtNumber(last?.muac_cm)} cm`}
              />
              <Row
                label="Energy adequacy"
                value={
                  last?.energy_adequacy_percent != null
                    ? `${Math.round(last.energy_adequacy_percent)}% of target`
                    : null
                }
              />
              <div className="mt-2 overflow-hidden rounded-lg border border-border">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-muted/70 text-[10px] uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-2 py-1.5">Date</th>
                      <th className="px-2 py-1.5">Weight</th>
                      <th className="px-2 py-1.5">BMI</th>
                      <th className="px-2 py-1.5">MUAC</th>
                      <th className="px-2 py-1.5">Adequacy</th>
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
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="py-2 text-[12px] text-muted-foreground">
              No monitoring observations recorded.
            </p>
          )}
        </section>

        <footer className="mt-6 border-t border-border pt-3 text-[10.5px] leading-relaxed text-muted-foreground">
          <p>
            Values are recorded by the treating professional. Formulas used are
            listed in the NutriCare formula library with their published
            references. NutriCare does not prescribe intravenous fluids,
            enteral or parenteral nutrition, medicines or treatment.
          </p>
          <p className="mt-1">NutriCare · Developed by Apatsa Kabondo</p>
        </footer>
      </article>
    </div>
  );
}
