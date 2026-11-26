"use client";

import EvaluationPanel from "@/components/adime/EvaluationPanel";
import MonitoringPanel from "@/components/adime/MonitoringPanel";
import { usePatient, usePatientRecords } from "@/hooks/usePatientRecords";

export default function MonitoringTab({ patientId }: { patientId: string }) {
  const patientQuery = usePatient(patientId);
  const recordsQuery = usePatientRecords(patientId);
  if (patientQuery.isLoading || recordsQuery.isLoading) {
    return <div className="surface h-40 animate-pulse" />;
  }
  if (!patientQuery.data || !recordsQuery.data) return null;
  return (
    <div className="space-y-6">
      <MonitoringPanel
        patientId={patientId}
        patient={patientQuery.data}
        records={recordsQuery.data}
      />
      <EvaluationPanel patientId={patientId} records={recordsQuery.data} />
    </div>
  );
}
