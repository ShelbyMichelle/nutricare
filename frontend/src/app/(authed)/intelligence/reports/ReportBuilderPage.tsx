"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Printer,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import TrendChart from "@/components/dashboard/TrendChart";
import ProgrammeFilters, {
  type ProgrammeFilterValues,
} from "@/components/intelligence/ProgrammeFilters";
import ScheduledReportsPanel from "@/components/intelligence/ScheduledReportsPanel";
import PrintReportShell, {
  ReportEmpty,
  ReportRow,
  ReportSection,
} from "@/components/reports/PrintReportShell";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import {
  buildProgrammeExcelXml,
  downloadTextFile,
} from "@/lib/programme-export";
import {
  REPORT_TYPES,
  type ProgrammeKpiSnapshot,
  type ReportType,
} from "@/lib/programme-metrics";

type ProgrammeEntity = {
  id: string;
  name: string;
  organization_name?: string | null;
  clinic_id?: string | null;
  district?: string | null;
};

type ClinicEntity = {
  id: string;
  name: string;
  district?: string | null;
};

async function fetchKpis(filters: ProgrammeFilterValues) {
  const params = new URLSearchParams();
  if (filters.programmeId) params.set("programme_id", filters.programmeId);
  if (filters.clinicId) params.set("clinic_id", filters.clinicId);
  if (filters.district) params.set("district", filters.district);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  const query = params.toString();
  const { offlineAwareRequest } = await import("@/lib/offline/sync");
  return offlineAwareRequest<ProgrammeKpiSnapshot>(
    `/api/programme-kpis${query ? `?${query}` : ""}`,
  );
}

export default function ReportBuilderPage() {
  const { role, isAdmin } = useWorkspace();
  const allowed =
    isAdmin || role === "clinic_admin" || role === "professional" || role === "admin";

  const [filters, setFilters] = useState<ProgrammeFilterValues>({
    programmeId: "",
    clinicId: "",
    district: "",
    from: "",
    to: "",
  });
  const [reportType, setReportType] =
    useState<ReportType>("programme_performance");
  const [generated, setGenerated] = useState<ProgrammeKpiSnapshot | null>(null);

  const programmes = useQuery({
    queryKey: ["programmes"],
    enabled: allowed,
    queryFn: async () =>
      asArray(await api.entities.Programme.list("name")) as ProgrammeEntity[],
  });
  const clinics = useQuery({
    queryKey: ["clinics", "intelligence"],
    enabled: allowed,
    queryFn: async () =>
      asArray(await api.entities.Clinic.list("name")) as ClinicEntity[],
  });

  const districts = useMemo(() => {
    const set = new Set<string>();
    for (const clinic of clinics.data ?? []) {
      if (clinic.district?.trim()) set.add(clinic.district.trim());
    }
    for (const programme of programmes.data ?? []) {
      if (programme.district?.trim()) set.add(programme.district.trim());
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [clinics.data, programmes.data]);

  if (!allowed) {
    return (
      <div className="surface px-5 py-12 text-center text-[13px]">
        NGO report generation is available to clinic administrators, dietitians
        and platform administrators.
      </div>
    );
  }

  async function generate() {
    try {
      const snapshot = await fetchKpis(filters);
      setGenerated(snapshot);
      toast.success("Report generated");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not generate report",
      );
    }
  }

  function exportExcel() {
    if (!generated) return;
    const xml = buildProgrammeExcelXml(generated, reportType);
    const slug = (generated.programme?.name || "programme")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    downloadTextFile(
      `nutricare-${slug || "report"}-${generated.as_of}.xls`,
      xml,
      "application/vnd.ms-excel",
    );
  }

  const showPerformance =
    reportType === "programme_performance" || reportType === "donor_pack";
  const showScreening =
    reportType === "screening_nutrition" || reportType === "donor_pack";
  const showActivities =
    reportType === "activities_followup" || reportType === "donor_pack";

  return (
    <div className="space-y-4">
      <Link
        href="/intelligence"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-primary print:hidden"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Programme performance
      </Link>

      <header className="print:hidden">
        <p className="label-xs">NGO reporting</p>
        <h1 className="mt-1 text-[22px] font-semibold leading-tight sm:text-[26px]">
          Automatic report builder
        </h1>
        <p className="mt-1 max-w-2xl text-[13px] text-muted-foreground">
          CommCare-style builder: choose programme, period, district or
          facility and report type. Export PDF (print) or Excel without manual
          tallying.
        </p>
      </header>

      <section className="surface space-y-3 p-4 print:hidden">
        <ProgrammeFilters
          values={filters}
          onChange={(patch) =>
            setFilters((current) => ({ ...current, ...patch }))
          }
          programmes={programmes.data ?? []}
          clinics={clinics.data ?? []}
          districts={districts}
        />
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <div className="space-y-1">
            <Label>Report type</Label>
            <Select
              value={reportType}
              onValueChange={(value) => setReportType(value as ReportType)}
            >
              <SelectTrigger className="soft-input">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REPORT_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={() => void generate()}>Generate report</Button>
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              disabled={!generated}
              onClick={() => window.print()}
            >
              <Printer className="h-3.5 w-3.5" /> PDF
            </Button>
            <Button
              variant="outline"
              disabled={!generated}
              onClick={exportExcel}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </Button>
          </div>
        </div>
      </section>

      <ScheduledReportsPanel
        programmes={programmes.data ?? []}
        clinics={clinics.data ?? []}
        districts={districts}
        defaultFilters={{
          programmeId: filters.programmeId,
          clinicId: filters.clinicId,
          district: filters.district,
          reportType,
        }}
      />

      {generated ? (
        <PrintReportShell
          title="NutriCare programme report"
          subtitle={
            REPORT_TYPES.find((item) => item.value === reportType)?.label
          }
          identityLines={[
            generated.programme?.name
              ? `Programme: ${generated.programme.name}`
              : "Programme: caseload overview",
            generated.programme?.organization_name
              ? `Organisation: ${generated.programme.organization_name}`
              : null,
            generated.filters.district
              ? `District: ${generated.filters.district}`
              : null,
            generated.filters.clinic_id
              ? `Facility id: ${generated.filters.clinic_id}`
              : null,
            `Period: ${generated.period.from || "start"} → ${generated.period.to || "today"}`,
            `Generated: ${generated.as_of}`,
          ].filter(Boolean) as string[]}
          backHref="/intelligence"
          backLabel="Back to intelligence"
          toolbarExtra={
            <Button size="sm" variant="outline" onClick={exportExcel}>
              <Download className="h-3.5 w-3.5" /> Excel
            </Button>
          }
          disclaimer={
            <>
              <p>
                Figures are derived from NutriCare clinical records (patients,
                assessments, interventions and appointments) for the selected
                scope. MUAC malnutrition flags use WHO/UNICEF under-5 cut-offs
                where age is available. This report supports donor and NGO
                programme review; it is not a clinical prescription.
              </p>
              <p className="mt-1">
                Inspired by UNICEF NutriDash and CommCare report patterns ·
                NutriCare
              </p>
            </>
          }
        >
          {showPerformance ? (
            <ReportSection title="Beneficiaries & target achievement">
              {generated.kpis.length ? (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground">
                        <th className="py-1.5 pr-2 font-medium">Indicator</th>
                        <th className="py-1.5 pr-2 font-medium">Actual</th>
                        <th className="py-1.5 pr-2 font-medium">Target</th>
                        <th className="py-1.5 font-medium">Achievement</th>
                      </tr>
                    </thead>
                    <tbody>
                      {generated.kpis.map((kpi) => (
                        <tr key={kpi.key} className="border-b border-border/60">
                          <td className="py-1.5 pr-2">{kpi.label}</td>
                          <td className="py-1.5 pr-2 font-semibold">
                            {kpi.actual}
                          </td>
                          <td className="py-1.5 pr-2">
                            {kpi.target ?? "—"}
                          </td>
                          <td className="py-1.5">
                            {kpi.achievement_percent != null
                              ? `${kpi.achievement_percent}%`
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ReportEmpty message="No indicators available." />
              )}
              {generated.charts.target_vs_actual.length ? (
                <div className="mt-4 h-[240px] print:break-inside-avoid">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={generated.charts.target_vs_actual}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="metric" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 11 }} width={40} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="actual" fill="hsl(158 46% 24%)" name="Actual" />
                      <Bar dataKey="target" fill="hsl(158 30% 70%)" name="Target" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : null}
            </ReportSection>
          ) : null}

          <ReportSection title="Disaggregation (sex / age / district)" pageBreak>
            {(["by_sex", "by_age", "by_district"] as const).map((key) => {
              const rows = generated.disaggregation[key];
              const title =
                key === "by_sex"
                  ? "By sex"
                  : key === "by_age"
                    ? "By age band"
                    : "By district";
              return (
                <div key={key} className="mt-3">
                  <p className="text-[12px] font-semibold">{title}</p>
                  {rows.length ? (
                    <table className="mt-1 w-full text-left text-[11.5px]">
                      <thead>
                        <tr className="border-b border-border text-muted-foreground">
                          <th className="py-1 pr-2 font-medium">Group</th>
                          <th className="py-1 pr-2 font-medium">Registered</th>
                          <th className="py-1 pr-2 font-medium">Screened</th>
                          <th className="py-1 pr-2 font-medium">Malnutrition</th>
                          <th className="py-1 font-medium">Interventions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row) => (
                          <tr
                            key={row.key}
                            className="border-b border-border/60"
                          >
                            <td className="py-1 pr-2">{row.label}</td>
                            <td className="py-1 pr-2">{row.beneficiaries}</td>
                            <td className="py-1 pr-2">{row.children_screened}</td>
                            <td className="py-1 pr-2">{row.malnutrition_cases}</td>
                            <td className="py-1">{row.interventions}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <ReportEmpty message="No rows." />
                  )}
                </div>
              );
            })}
          </ReportSection>

          {showScreening ? (
            <ReportSection title="Nutrition indicators" pageBreak>
              <ReportRow
                label="Children screened"
                value={
                  generated.kpis.find((kpi) => kpi.key === "children_screened")
                    ?.actual
                }
              />
              <ReportRow
                label="Malnutrition cases"
                value={
                  generated.kpis.find((kpi) => kpi.key === "malnutrition_cases")
                    ?.actual
                }
              />
              <ReportRow
                label="SAM MUAC events"
                value={generated.malnutrition_breakdown.sam_muac}
              />
              <ReportRow
                label="MAM MUAC events"
                value={generated.malnutrition_breakdown.mam_muac}
              />
              <ReportRow
                label="Condition/diagnosis flags"
                value={generated.malnutrition_breakdown.diagnosis_or_condition}
              />
              {generated.charts.monthly_screenings.length ? (
                <div className="mt-4">
                  <TrendChart
                    data={generated.charts.monthly_screenings}
                    dataKey="count"
                  />
                </div>
              ) : null}
            </ReportSection>
          ) : null}

          {showActivities ? (
            <ReportSection title="Activities completed" pageBreak>
              <ReportRow
                label="Assessments completed"
                value={generated.activities.assessments_completed}
              />
              <ReportRow
                label="Interventions logged"
                value={generated.activities.interventions_logged}
              />
              <ReportRow
                label="Follow-ups completed"
                value={generated.activities.appointments_completed}
              />
              <ReportRow
                label="Appointments scheduled"
                value={generated.activities.appointments_scheduled}
              />
              <ReportRow
                label="Follow-ups overdue"
                value={
                  generated.kpis.find((kpi) => kpi.key === "followups_overdue")
                    ?.actual
                }
              />
              {generated.charts.monthly_registrations.length ? (
                <div className="mt-4">
                  <p className="mb-2 text-[12px] font-medium">
                    Monthly registrations
                  </p>
                  <TrendChart
                    data={generated.charts.monthly_registrations}
                    dataKey="count"
                  />
                </div>
              ) : null}
            </ReportSection>
          ) : null}

          {(generated.programme?.challenges ||
            generated.programme?.recommendations) &&
          (reportType === "donor_pack" ||
            reportType === "programme_performance") ? (
            <ReportSection title="Challenges & recommendations" pageBreak>
              <ReportRow
                label="Challenges"
                value={generated.programme?.challenges}
              />
              <ReportRow
                label="Recommendations"
                value={generated.programme?.recommendations}
              />
            </ReportSection>
          ) : null}
        </PrintReportShell>
      ) : (
        <p className="surface p-6 text-center text-[13px] text-muted-foreground print:hidden">
          Select filters and generate a report to preview tables, charts and
          exports.
        </p>
      )}
    </div>
  );
}
