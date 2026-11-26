"use client";

import InterventionPanel from "@/components/adime/InterventionPanel";
import { usePatient, usePatientRecords } from "@/hooks/usePatientRecords";

export default function InterventionTab({ patientId }: { patientId: string }) {
  const patientQuery = usePatient(patientId);
  const recordsQuery = usePatientRecords(patientId);
  if (patientQuery.isLoading || recordsQuery.isLoading) {
    return <div className="surface h-40 animate-pulse" />;
  }
  if (!patientQuery.data || !recordsQuery.data) return null;
  return (
    <InterventionPanel
      patientId={patientId}
      patient={patientQuery.data}
      records={recordsQuery.data}
    />
  );
}
