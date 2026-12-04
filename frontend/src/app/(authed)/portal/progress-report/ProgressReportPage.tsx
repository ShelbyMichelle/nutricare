"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import PremiumGate from "@/components/PremiumGate";
import PrintReportShell, {
  ReportEmpty,
  ReportRow,
  ReportSection,
} from "@/components/reports/PrintReportShell";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate, fmtNumber } from "@/lib/format";
import type { CarePlan } from "@/lib/patient-types";

type WeightLog = {
  id: string;
  log_date: string;
  weight_kg: number;
};

type FoodLog = {
  id: string;
  log_date?: string;
  energy_kcal?: number | null;
};

type WaterLog = {
  id: string;
  log_date?: string;
  volume_ml?: number | null;
};

type LinkedPatient = {
  id: string;
  patient_user_email?: string | null;
  baseline_height_cm?: number | null;
};

export default function ProgressReportPage() {
  const { user, profile } = useWorkspace();

  const weightsQuery = useQuery({
    queryKey: ["weight-logs", user?.email],
    enabled: !!user,
    queryFn: async () =>
      asArray(
        await api.entities.WeightLog.filter({ user_email: user!.email }),
      ) as WeightLog[],
  });
  const foodQuery = useQuery({
    queryKey: ["food-logs", user?.email],
    enabled: !!user,
    queryFn: async () =>
      asArray(
        await api.entities.FoodLog.filter({ user_email: user!.email }),
      ) as FoodLog[],
  });
  const waterQuery = useQuery({
    queryKey: ["water-logs", user?.email],
    enabled: !!user,
    queryFn: async () =>
      asArray(
        await api.entities.HydrationLog.filter({ user_email: user!.email }),
      ) as WaterLog[],
  });
  const plansQuery = useQuery({
    queryKey: ["care-plans", user?.email],
    enabled: !!user,
    queryFn: async () =>
      asArray(
        await api.entities.CarePlan.filter({
          patient_user_email: user!.email,
        }),
      ) as CarePlan[],
  });
  const linkedPatientQuery = useQuery({
    queryKey: ["patients", "self", user?.email],
    enabled: !!user,
    queryFn: async () =>
      asArray(await api.entities.Patient.list()) as LinkedPatient[],
  });

  const heightCm =
    (linkedPatientQuery.data ?? []).find(
      (p) =>
        (p.patient_user_email ?? "").toLowerCase() ===
        (user?.email ?? "").toLowerCase(),
    )?.baseline_height_cm ?? null;

  const weights = useMemo(
    () =>
      [...(weightsQuery.data ?? [])].sort(
        (a, b) =>
          new Date(a.log_date).getTime() - new Date(b.log_date).getTime(),
      ),
    [weightsQuery.data],
  );

  const energyByDay = useMemo(() => {
    const byDate: Record<string, number> = {};
    for (const l of foodQuery.data ?? []) {
      const key = (l.log_date ?? "").slice(0, 10);
      if (!key) continue;
      byDate[key] = (byDate[key] ?? 0) + (Number(l.energy_kcal) || 0);
    }
    return Object.entries(byDate).sort(([a], [b]) => (a < b ? -1 : 1));
  }, [foodQuery.data]);

  const waterByDay = useMemo(() => {
    const byDate: Record<string, number> = {};
    for (const l of waterQuery.data ?? []) {
      const key = (l.log_date ?? "").slice(0, 10);
      if (!key) continue;
      byDate[key] = (byDate[key] ?? 0) + (Number(l.volume_ml) || 0);
    }
    return Object.entries(byDate).sort(([a], [b]) => (a < b ? -1 : 1));
  }, [waterQuery.data]);

  const plan = (plansQuery.data ?? []).find((p) => p.shared !== false);
  const displayName = profile?.full_name || user?.full_name || user?.email;

  if (
    weightsQuery.isLoading ||
    foodQuery.isLoading ||
    waterQuery.isLoading
  ) {
    return <div className="surface h-56 animate-pulse" />;
  }

  return (
    <PremiumGate title="Premium care portal">
      <PrintReportShell
        title="My progress report"
        subtitle="Personal log summary · not a clinical chart copy"
        identityLines={[displayName ?? "", user?.email ?? ""].filter(Boolean)}
        backHref="/portal"
        backLabel="My care"
        disclaimer={
          <>
            <p>
              This is your own food, water and weight log. It is general
              nutrition information and does not diagnose or replace advice from
              your dietitian or clinic.
            </p>
            <p className="mt-1">NutriCare · Developed by Apatsa Kabondo</p>
          </>
        }
      >
        <ReportSection title="Care plan targets">
          {plan ? (
            <>
              <ReportRow label="Plan" value={plan.title} />
              <ReportRow
                label="Energy"
                value={
                  plan.energy_target_kcal != null
                    ? `${fmtNumber(plan.energy_target_kcal, 0)} kcal`
                    : null
                }
              />
              <ReportRow
                label="Protein"
                value={
                  plan.protein_target_g != null
                    ? `${fmtNumber(plan.protein_target_g)} g`
                    : null
                }
              />
              <ReportRow
                label="Fluid"
                value={
                  plan.fluid_target_ml != null
                    ? `${fmtNumber(plan.fluid_target_ml, 0)} mL`
                    : null
                }
              />
            </>
          ) : (
            <ReportEmpty message="No shared care plan targets yet." />
          )}
        </ReportSection>

        <ReportSection title="Weight log" pageBreak>
          {weights.length ? (
            <div className="mt-2 overflow-hidden rounded-lg border border-border">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-muted/70 text-[10px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-2 py-1.5">Date</th>
                    <th className="px-2 py-1.5">Weight (kg)</th>
                    <th className="px-2 py-1.5">BMI</th>
                  </tr>
                </thead>
                <tbody>
                  {weights.map((w) => {
                    const bmi =
                      heightCm && w.weight_kg
                        ? Number(
                            (
                              Number(w.weight_kg) /
                              (Number(heightCm) / 100) ** 2
                            ).toFixed(1),
                          )
                        : null;
                    return (
                      <tr key={w.id} className="border-t border-border/60">
                        <td className="px-2 py-1.5">{fmtDate(w.log_date)}</td>
                        <td className="px-2 py-1.5">
                          {fmtNumber(w.weight_kg)}
                        </td>
                        <td className="px-2 py-1.5">
                          {bmi != null ? fmtNumber(bmi) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <ReportEmpty message="No weight entries recorded." />
          )}
          {!heightCm ? (
            <p className="mt-2 text-[11px] text-muted-foreground">
              BMI needs a height on your linked clinical record.
            </p>
          ) : null}
        </ReportSection>

        <ReportSection title="Energy logged by day" pageBreak>
          {energyByDay.length ? (
            <div className="mt-2 overflow-hidden rounded-lg border border-border">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-muted/70 text-[10px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-2 py-1.5">Date</th>
                    <th className="px-2 py-1.5">Energy (kcal)</th>
                  </tr>
                </thead>
                <tbody>
                  {energyByDay.map(([day, kcal]) => (
                    <tr key={day} className="border-t border-border/60">
                      <td className="px-2 py-1.5">{fmtDate(day)}</td>
                      <td className="px-2 py-1.5">{fmtNumber(kcal, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ReportEmpty message="No food log energy recorded." />
          )}
        </ReportSection>

        <ReportSection title="Water logged by day" pageBreak>
          {waterByDay.length ? (
            <div className="mt-2 overflow-hidden rounded-lg border border-border">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-muted/70 text-[10px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-2 py-1.5">Date</th>
                    <th className="px-2 py-1.5">Volume (mL)</th>
                  </tr>
                </thead>
                <tbody>
                  {waterByDay.map(([day, ml]) => (
                    <tr key={day} className="border-t border-border/60">
                      <td className="px-2 py-1.5">{fmtDate(day)}</td>
                      <td className="px-2 py-1.5">{fmtNumber(ml, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ReportEmpty message="No water log entries recorded." />
          )}
        </ReportSection>
      </PrintReportShell>
    </PremiumGate>
  );
}
