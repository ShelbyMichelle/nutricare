"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  FileBarChart2,
  Plus,
  Target,
  Users,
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
import StatCard from "@/components/dashboard/StatCard";
import TrendChart from "@/components/dashboard/TrendChart";
import ProgrammeFilters, {
  type ProgrammeFilterValues,
} from "@/components/intelligence/ProgrammeFilters";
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
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import {
  PROGRAMME_METRIC_KEYS,
  PROGRAMME_METRIC_LABELS,
  type ProgrammeKpiSnapshot,
} from "@/lib/programme-metrics";

type ProgrammeEntity = {
  id: string;
  name: string;
  organization_name?: string | null;
  clinic_id?: string | null;
  district?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  challenges?: string | null;
  recommendations?: string | null;
  status?: string | null;
};

type ClinicEntity = {
  id: string;
  name: string;
  district?: string | null;
};

type TargetEntity = {
  id: string;
  programme_id: string;
  metric_key: string;
  label: string;
  target_value: number;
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

function DisaggregationTable({
  title,
  rows,
}: {
  title: string;
  rows: ProgrammeKpiSnapshot["disaggregation"]["by_sex"];
}) {
  if (!rows.length) {
    return (
      <p className="text-[12px] text-muted-foreground">
        {title}: no rows in this period.
      </p>
    );
  }
  return (
    <div>
      <p className="mb-1 text-[12px] font-semibold">{title}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[11.5px]">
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
              <tr key={row.key} className="border-b border-border/60">
                <td className="py-1 pr-2">{row.label}</td>
                <td className="py-1 pr-2">{row.beneficiaries}</td>
                <td className="py-1 pr-2">{row.children_screened}</td>
                <td className="py-1 pr-2">{row.malnutrition_cases}</td>
                <td className="py-1">{row.interventions}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function IntelligencePage() {
  const queryClient = useQueryClient();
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
  const [busy, setBusy] = useState(false);
  const [programmeForm, setProgrammeForm] = useState({
    name: "",
    organization_name: "",
    district: "",
    clinic_id: "",
    start_date: "",
    challenges: "",
    recommendations: "",
  });
  const [targetForm, setTargetForm] = useState({
    metric_key: "beneficiaries_registered",
    label: PROGRAMME_METRIC_LABELS.beneficiaries_registered,
    target_value: "",
  });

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
  const kpis = useQuery({
    queryKey: ["programme-kpis", filters],
    enabled: allowed,
    queryFn: () => fetchKpis(filters),
  });
  const targets = useQuery({
    queryKey: ["programme-targets", filters.programmeId],
    enabled: allowed && !!filters.programmeId,
    queryFn: async () =>
      asArray(
        await api.entities.ProgrammeTarget.filter({
          programme_id: filters.programmeId,
        }),
      ) as TargetEntity[],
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

  useEffect(() => {
    const selected = (programmes.data ?? []).find(
      (programme) => programme.id === filters.programmeId,
    );
    if (!selected) return;
    setProgrammeForm((current) => ({
      ...current,
      challenges: selected.challenges ?? "",
      recommendations: selected.recommendations ?? "",
      district: selected.district ?? current.district,
      clinic_id: selected.clinic_id ?? current.clinic_id,
      organization_name:
        selected.organization_name ?? current.organization_name,
    }));
  }, [filters.programmeId, programmes.data]);

  if (!allowed) {
    return (
      <div className="surface px-5 py-12 text-center text-[13px]">
        Programme intelligence is available to clinic administrators,
        dietitians and platform administrators.
      </div>
    );
  }

  async function createProgramme() {
    if (!programmeForm.name.trim()) {
      toast.error("Give the programme a name.");
      return;
    }
    setBusy(true);
    try {
      const created = (await api.entities.Programme.create({
        name: programmeForm.name.trim(),
        organization_name: programmeForm.organization_name || null,
        district: programmeForm.district || null,
        clinic_id: programmeForm.clinic_id || null,
        start_date: programmeForm.start_date || null,
        challenges: programmeForm.challenges || null,
        recommendations: programmeForm.recommendations || null,
      })) as ProgrammeEntity;
      await queryClient.invalidateQueries({ queryKey: ["programmes"] });
      setFilters((current) => ({ ...current, programmeId: created.id }));
      setProgrammeForm({
        name: "",
        organization_name: "",
        district: "",
        clinic_id: "",
        start_date: "",
        challenges: "",
        recommendations: "",
      });
      toast.success("Programme created");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not create programme",
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveProgrammeNarrative() {
    if (!filters.programmeId) return;
    setBusy(true);
    try {
      await api.entities.Programme.update(filters.programmeId, {
        challenges: programmeForm.challenges || null,
        recommendations: programmeForm.recommendations || null,
      });
      await queryClient.invalidateQueries({ queryKey: ["programmes"] });
      await queryClient.invalidateQueries({ queryKey: ["programme-kpis"] });
      toast.success("Challenges and recommendations saved");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update programme",
      );
    } finally {
      setBusy(false);
    }
  }

  async function addTarget() {
    if (!filters.programmeId) {
      toast.error("Select or create a programme first.");
      return;
    }
    const value = Number(targetForm.target_value);
    if (!(value > 0)) {
      toast.error("Enter a positive target value.");
      return;
    }
    setBusy(true);
    try {
      await api.entities.ProgrammeTarget.create({
        programme_id: filters.programmeId,
        metric_key: targetForm.metric_key,
        label:
          targetForm.label ||
          PROGRAMME_METRIC_LABELS[
            targetForm.metric_key as keyof typeof PROGRAMME_METRIC_LABELS
          ],
        target_value: value,
        period_start: filters.from || null,
        period_end: filters.to || null,
      });
      await queryClient.invalidateQueries({ queryKey: ["programme-targets"] });
      await queryClient.invalidateQueries({ queryKey: ["programme-kpis"] });
      setTargetForm((current) => ({ ...current, target_value: "" }));
      toast.success("Target added");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not add target",
      );
    } finally {
      setBusy(false);
    }
  }

  const snapshot = kpis.data;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="label-xs">NutriCare Intelligence</p>
          <h1 className="mt-1 text-[22px] font-semibold leading-tight sm:text-[26px]">
            Programme performance
          </h1>
          <p className="mt-1 max-w-2xl text-[13px] text-muted-foreground">
            UNICEF NutriDash-style overview of beneficiaries, screening,
            malnutrition identification, interventions and follow-up caseload.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/intelligence/reports">
            <FileBarChart2 className="h-3.5 w-3.5" /> Donor report builder
          </Link>
        </Button>
      </header>

      <section className="surface space-y-3 p-4">
        <ProgrammeFilters
          values={filters}
          onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))}
          programmes={programmes.data ?? []}
          clinics={clinics.data ?? []}
          districts={districts}
        />
      </section>

      {kpis.isLoading ? (
        <div className="surface h-40 animate-pulse" />
      ) : snapshot ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {snapshot.kpis.map((kpi) => (
              <StatCard
                key={kpi.key}
                label={kpi.label}
                value={kpi.actual}
                unit={kpi.unit === "count" ? undefined : kpi.unit}
                hint={
                  kpi.target != null
                    ? `Target ${kpi.target} · ${kpi.achievement_percent ?? 0}% achieved`
                    : "No programme target set"
                }
                icon={
                  kpi.key === "followups_overdue"
                    ? AlertTriangle
                    : kpi.key.includes("beneficiar")
                      ? Users
                      : Target
                }
                tone={
                  kpi.key === "followups_overdue" && kpi.actual > 0
                    ? "forest"
                    : "mint"
                }
              />
            ))}
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <section className="surface p-4">
              <h2 className="text-[14px] font-semibold">
                Beneficiaries registered (monthly)
              </h2>
              <div className="mt-3">
                {snapshot.charts.monthly_registrations.length ? (
                  <TrendChart
                    data={snapshot.charts.monthly_registrations}
                    dataKey="count"
                  />
                ) : (
                  <p className="text-[12px] text-muted-foreground">
                    No registrations in this period.
                  </p>
                )}
              </div>
            </section>
            <section className="surface p-4">
              <h2 className="text-[14px] font-semibold">
                Target versus actual
              </h2>
              <div className="mt-3 h-[240px]">
                {snapshot.charts.target_vs_actual.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={snapshot.charts.target_vs_actual}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="metric"
                        tick={{ fontSize: 10 }}
                        interval={0}
                        angle={-15}
                        textAnchor="end"
                        height={60}
                      />
                      <YAxis tick={{ fontSize: 11 }} width={40} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="actual" fill="hsl(158 46% 24%)" name="Actual" />
                      <Bar dataKey="target" fill="hsl(158 30% 70%)" name="Target" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-[12px] text-muted-foreground">
                    Add programme targets to compare achievement.
                  </p>
                )}
              </div>
            </section>
          </div>

          <section className="surface grid gap-3 p-4 sm:grid-cols-3">
            <div>
              <p className="label-xs">SAM (MUAC &lt; 11.5)</p>
              <p className="mt-1 text-[20px] font-semibold">
                {snapshot.malnutrition_breakdown.sam_muac}
              </p>
            </div>
            <div>
              <p className="label-xs">MAM (MUAC 11.5–&lt;12.5)</p>
              <p className="mt-1 text-[20px] font-semibold">
                {snapshot.malnutrition_breakdown.mam_muac}
              </p>
            </div>
            <div>
              <p className="label-xs">Also flagged via conditions</p>
              <p className="mt-1 text-[20px] font-semibold">
                {snapshot.malnutrition_breakdown.diagnosis_or_condition}
              </p>
            </div>
          </section>

          <section className="surface space-y-3 p-4">
            <div>
              <h2 className="text-[14px] font-semibold">
                Disaggregated analysis
              </h2>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                DHIS2-style breakdown by sex, age band and district for the
                selected period.
              </p>
            </div>
            <DisaggregationTable
              title="By sex"
              rows={snapshot.disaggregation.by_sex}
            />
            <DisaggregationTable
              title="By age band"
              rows={snapshot.disaggregation.by_age}
            />
            <DisaggregationTable
              title="By district"
              rows={snapshot.disaggregation.by_district}
            />
          </section>
        </>
      ) : (
        <p className="surface p-4 text-[13px] text-muted-foreground">
          Could not load programme KPIs.
        </p>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="surface space-y-3 p-4">
          <h2 className="flex items-center gap-1.5 text-[14px] font-semibold">
            <Plus className="h-4 w-4" /> Create programme
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label>Name</Label>
              <Input
                className="soft-input"
                value={programmeForm.name}
                onChange={(e) =>
                  setProgrammeForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="e.g. CMAM Lilongwe 2026"
              />
            </div>
            <div className="space-y-1">
              <Label>Organisation</Label>
              <Input
                className="soft-input"
                value={programmeForm.organization_name}
                onChange={(e) =>
                  setProgrammeForm((f) => ({
                    ...f,
                    organization_name: e.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Start date</Label>
              <Input
                type="date"
                className="soft-input"
                value={programmeForm.start_date}
                onChange={(e) =>
                  setProgrammeForm((f) => ({ ...f, start_date: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>District</Label>
              <Input
                className="soft-input"
                value={programmeForm.district}
                onChange={(e) =>
                  setProgrammeForm((f) => ({ ...f, district: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Facility</Label>
              <Select
                value={programmeForm.clinic_id || "none"}
                onValueChange={(value) =>
                  setProgrammeForm((f) => ({
                    ...f,
                    clinic_id: value === "none" ? "" : value,
                  }))
                }
              >
                <SelectTrigger className="soft-input">
                  <SelectValue placeholder="Optional facility" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No facility linked</SelectItem>
                  {(clinics.data ?? []).map((clinic) => (
                    <SelectItem key={clinic.id} value={clinic.id}>
                      {clinic.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button disabled={busy} onClick={() => void createProgramme()}>
            Save programme
          </Button>
        </section>

        <section className="surface space-y-3 p-4">
          <h2 className="text-[14px] font-semibold">Programme targets</h2>
          {!filters.programmeId ? (
            <p className="text-[12px] text-muted-foreground">
              Select a programme to add targets for achievement tracking.
            </p>
          ) : (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="space-y-1 sm:col-span-2">
                  <Label>Metric</Label>
                  <Select
                    value={targetForm.metric_key}
                    onValueChange={(value) =>
                      setTargetForm((f) => ({
                        ...f,
                        metric_key: value,
                        label:
                          PROGRAMME_METRIC_LABELS[
                            value as keyof typeof PROGRAMME_METRIC_LABELS
                          ] ?? f.label,
                      }))
                    }
                  >
                    <SelectTrigger className="soft-input">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROGRAMME_METRIC_KEYS.map((key) => (
                        <SelectItem key={key} value={key}>
                          {PROGRAMME_METRIC_LABELS[key]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Target value</Label>
                  <Input
                    type="number"
                    min="1"
                    className="soft-input"
                    value={targetForm.target_value}
                    onChange={(e) =>
                      setTargetForm((f) => ({
                        ...f,
                        target_value: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    className="w-full"
                    disabled={busy}
                    onClick={() => void addTarget()}
                  >
                    Add target
                  </Button>
                </div>
              </div>
              {targets.data?.length ? (
                <ul className="space-y-1 text-[12px]">
                  {targets.data.map((target) => (
                    <li
                      key={target.id}
                      className="flex justify-between gap-2 rounded-lg bg-muted/40 px-2 py-1.5"
                    >
                      <span>{target.label}</span>
                      <span className="font-semibold">{target.target_value}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
        </section>
      </div>

      <section className="surface space-y-3 p-4">
        <h2 className="text-[14px] font-semibold">
          Challenges & recommendations
        </h2>
        <p className="text-[12px] text-muted-foreground">
          Record narrative for donor reports. Saved against the selected
          programme.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Challenges</Label>
            <Textarea
              className="min-h-[100px] rounded-xl"
              value={programmeForm.challenges}
              onChange={(e) =>
                setProgrammeForm((f) => ({ ...f, challenges: e.target.value }))
              }
              placeholder="Supply gaps, access barriers, staffing…"
            />
          </div>
          <div className="space-y-1">
            <Label>Recommendations</Label>
            <Textarea
              className="min-h-[100px] rounded-xl"
              value={programmeForm.recommendations}
              onChange={(e) =>
                setProgrammeForm((f) => ({
                  ...f,
                  recommendations: e.target.value,
                }))
              }
              placeholder="Scale-up actions, training, referral pathways…"
            />
          </div>
        </div>
        <Button
          variant="outline"
          disabled={busy || !filters.programmeId}
          onClick={() => void saveProgrammeNarrative()}
        >
          Save narrative to programme
        </Button>
      </section>
    </div>
  );
}
