"use client";

import { useQuery } from "@tanstack/react-query";
import type { PatientRecords } from "@/lib/adime-types";
import { api } from "@/lib/entities";
import type { Patient } from "@/lib/patient-types";

export function asArray<T>(
  res: T[] | { items?: T[] } | null | undefined,
): T[] {
  if (Array.isArray(res)) return res;
  return res?.items ?? [];
}

const byDate =
  (field: string) =>
  (a: Record<string, unknown>, b: Record<string, unknown>) =>
    new Date(String(b[field] ?? 0)).getTime() -
    new Date(String(a[field] ?? 0)).getTime();

export function usePatient(patientId?: string | null) {
  return useQuery({
    queryKey: ["patient", patientId],
    enabled: Boolean(patientId),
    queryFn: async () => {
      try {
        const patient = (await api.entities.Patient.get(
          patientId!,
        )) as Patient;
        try {
          const { cachePatient } = await import("@/lib/offline/cache");
          await cachePatient(patient as unknown as Record<string, unknown>);
        } catch {
          // ignore cache failures
        }
        return patient;
      } catch (err) {
        const status =
          err && typeof err === "object" && "status" in err
            ? Number((err as { status: number }).status)
            : undefined;
        if (status === 404 || status === 403) return null;
        throw err;
      }
    },
  });
}

export async function fetchPatientRecords(
  patientId: string,
): Promise<PatientRecords> {
  const [assessments, diagnoses, interventions, monitoring, evaluations] =
    await Promise.all([
      api.entities.Assessment.filter({ patient_id: patientId }),
      api.entities.NutritionDiagnosis.filter({ patient_id: patientId }),
      api.entities.Intervention.filter({ patient_id: patientId }),
      api.entities.MonitoringRecord.filter({ patient_id: patientId }),
      api.entities.Evaluation.filter({ patient_id: patientId }),
    ]);

  const records = {
    assessments: asArray(assessments).sort(
      byDate("assessment_date"),
    ) as PatientRecords["assessments"],
    diagnoses: asArray(diagnoses).sort(
      byDate("diagnosed_on"),
    ) as PatientRecords["diagnoses"],
    interventions: asArray(interventions).sort(
      byDate("intervention_date"),
    ) as PatientRecords["interventions"],
    monitoring: asArray(monitoring).sort(
      (a, b) =>
        new Date(
          String((a as { observation_date?: string }).observation_date ?? 0),
        ).getTime() -
        new Date(
          String((b as { observation_date?: string }).observation_date ?? 0),
        ).getTime(),
    ) as PatientRecords["monitoring"],
    evaluations: asArray(evaluations).sort(
      byDate("evaluation_date"),
    ) as PatientRecords["evaluations"],
  };

  try {
    const { persistPatientBundle } = await import("@/lib/offline/sync");
    const { getCachedPatient } = await import("@/lib/offline/cache");
    const patient = await getCachedPatient(patientId);
    await persistPatientBundle(
      patientId,
      patient,
      records as unknown as Record<string, unknown>,
    );
  } catch {
    // offline cache is best-effort
  }

  return records;
}

export function usePatientRecords(patientId?: string | null) {
  return useQuery({
    queryKey: ["patient-records", patientId],
    enabled: Boolean(patientId),
    queryFn: () => fetchPatientRecords(patientId!),
  });
}

export const latestByDate = <T extends Record<string, unknown>>(
  list: T[] | null | undefined,
  field: string,
) => (list?.length ? [...list].sort(byDate(field))[0] : null);
