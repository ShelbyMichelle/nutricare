"use client";

import DiagnosisPanel from "@/components/adime/DiagnosisPanel";
import { usePatientRecords } from "@/hooks/usePatientRecords";

export default function DiagnosisTab({ patientId }: { patientId: string }) {
  const recordsQuery = usePatientRecords(patientId);
  if (recordsQuery.isLoading) {
    return <div className="surface h-40 animate-pulse" />;
  }
  if (!recordsQuery.data) return null;
  return (
    <DiagnosisPanel patientId={patientId} records={recordsQuery.data} />
  );
}
