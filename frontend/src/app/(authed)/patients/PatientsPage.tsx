"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Building2, FileText, Search, Users } from "lucide-react";
import PremiumGate from "@/components/PremiumGate";
import RegisterPatientDialog from "@/components/patients/RegisterPatientDialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { getModule } from "@/lib/clinical-modules";
import { api } from "@/lib/entities";
import { displayAgeYears, fmtDate, TONE_CLASSES } from "@/lib/format";
import { ROLE_META } from "@/lib/nav";
import type { Patient } from "@/lib/patient-types";

type ClinicStaff = {
  id: string;
  full_name?: string | null;
  user_email?: string | null;
  role_selected?: string | null;
  professional_title?: string | null;
};

export default function PatientsPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { role, profile } = useWorkspace();
  const clinicId = String(profile?.clinic_id ?? "").trim();
  const clinicName = String(profile?.clinic_name ?? "").trim();
  const isClinicAdmin = role === "clinic_admin" && !!clinicId;
  const hasClinicMembership = !!clinicId;

  const patientsQuery = useQuery({
    queryKey: ["patients"],
    queryFn: async () =>
      asArray(
        await api.entities.Patient.list("-created_date"),
      ) as Patient[],
  });

  const staffQuery = useQuery({
    queryKey: ["clinic-staff", clinicId],
    enabled: hasClinicMembership,
    queryFn: async () =>
      asArray(
        await api.entities.UserProfile.filter({ clinic_id: clinicId }),
      ) as ClinicStaff[],
  });

  const patients = patientsQuery.data ?? [];
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return patients.filter((p) => {
      const matchesTerm =
        !term ||
        p.full_name?.toLowerCase().includes(term) ||
        p.mrn?.toLowerCase().includes(term) ||
        (p.phone?.includes(term) ?? false);
      const matchesStatus = status === "all" || p.status === status;
      return matchesTerm && matchesStatus;
    });
  }, [patients, search, status]);

  const goToPatient = async (p: Patient) => {
    await queryClient.invalidateQueries({ queryKey: ["patients"] });
    router.push(`/patients/${p.id}`);
  };

  return (
    <PremiumGate title="Premium patient workspace">
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="label-xs">
            {hasClinicMembership ? "Clinic workspace" : "Professional workspace"}
          </p>
          <h1 className="mt-1 text-[26px] font-semibold leading-tight sm:text-[30px]">
            Patients
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isClinicAdmin
              ? `${patients.length} record${patients.length === 1 ? "" : "s"} at ${clinicName || "your clinic"}. You can review the clinic caseload; only the owning clinician can edit another professional’s record.`
              : hasClinicMembership
                ? `${patients.length} record${patients.length === 1 ? "" : "s"} visible (your caseload plus read-only clinic peers). Only the owning clinician can edit.`
                : `${patients.length} record${patients.length === 1 ? "" : "s"} visible to your account. Records are private to the clinician who registered them.`}
          </p>
        </div>
        <RegisterPatientDialog onCreated={goToPatient} />
      </header>

      {hasClinicMembership ? (
        <section className="surface space-y-3 p-4">
          <div className="flex items-start gap-2">
            <Building2 className="mt-0.5 h-4 w-4 text-primary" />
            <div>
              <h2 className="text-[14px] font-semibold">Clinic overview</h2>
              <p className="text-[11.5px] text-muted-foreground">
                Organisation: {clinicName || "Assigned clinic"}
                {!isClinicAdmin
                  ? " · Peer records are read-only"
                  : ""}
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-muted/40 p-3 text-[12px]">
              <p className="label-xs">Clinic caseload</p>
              <p className="mt-1 text-[18px] font-semibold">{patients.length}</p>
              <p className="text-[11px] text-muted-foreground">
                Patients linked to your clinic membership (including your own).
              </p>
            </div>
            <div className="rounded-xl bg-muted/40 p-3 text-[12px]">
              <p className="label-xs">Care team</p>
              {staffQuery.isLoading ? (
                <p className="mt-2 text-muted-foreground">Loading staff…</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {(staffQuery.data ?? []).map((member) => (
                    <li key={member.id} className="leading-snug">
                      <span className="font-medium">
                        {member.full_name || member.user_email || "Staff"}
                      </span>
                      <span className="text-muted-foreground">
                        {" · "}
                        {ROLE_META[
                          (member.role_selected as keyof typeof ROLE_META) ??
                            "professional"
                        ]?.short ?? member.role_selected}
                        {member.professional_title
                          ? ` · ${member.professional_title}`
                          : ""}
                      </span>
                    </li>
                  ))}
                  {!staffQuery.data?.length ? (
                    <li className="text-muted-foreground">
                      No staff profiles share this clinic name yet.
                    </li>
                  ) : null}
                </ul>
              )}
            </div>
          </div>
        </section>
      ) : null}

      <div className="surface flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, MRN or phone"
            className="h-10 rounded-xl pl-9"
            aria-label="Search patients"
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-10 w-full rounded-xl sm:w-[170px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="on_hold">On hold</SelectItem>
            <SelectItem value="discharged">Discharged</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {patientsQuery.isLoading && (
        <div className="surface h-40 animate-pulse" />
      )}

      {!patientsQuery.isLoading && patients.length === 0 && (
        <div className="surface flex flex-col items-center justify-center px-6 py-14 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-primary">
            <Users className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-lg font-semibold">No patients yet</h2>
          <p className="mt-1 max-w-sm text-[13px] text-muted-foreground">
            Register your first patient to start the ADIME workflow: assessment,
            nutrition diagnosis, intervention and monitoring.
          </p>
          <div className="mt-4">
            <RegisterPatientDialog onCreated={goToPatient} />
          </div>
        </div>
      )}

      {!patientsQuery.isLoading && patients.length > 0 && (
        <div className="surface overflow-hidden">
          <ul className="divide-y divide-border/70">
            {filtered.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/patients/${p.id}`}
                  className="flex flex-col gap-3 px-4 py-3.5 transition hover:bg-accent/30 sm:flex-row sm:items-center sm:px-5"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-[12px] font-semibold text-primary">
                    {p.full_name?.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-foreground">
                      {p.full_name}
                    </p>
                    <p className="truncate text-[11.5px] text-muted-foreground">
                      {p.mrn} · {displayAgeYears(p) ?? "—"}y · {p.sex}{" "}
                      {p.clinic_name ? `· ${p.clinic_name}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(p.conditions ?? []).slice(0, 3).map((key) => (
                      <span
                        key={key}
                        className="rounded-full bg-muted px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground"
                      >
                        {getModule(key)?.name ?? key}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-3 sm:w-40 sm:justify-end">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1 ${
                        p.status === "active"
                          ? TONE_CLASSES.green
                          : p.status === "on_hold"
                            ? TONE_CLASSES.yellow
                            : TONE_CLASSES.gray
                      }`}
                    >
                      {p.status === "on_hold" ? "On hold" : p.status}
                    </span>
                    <span className="hidden text-[11px] text-muted-foreground sm:inline">
                      {fmtDate(p.created_date ?? p.created_at)}
                    </span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </Link>
              </li>
            ))}
            {filtered.length === 0 && (
              <li className="flex items-center gap-2 px-5 py-10 text-[13px] text-muted-foreground">
                <FileText className="h-4 w-4" /> No records match this search.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
    </PremiumGate>
  );
}
