"use client";

import AssessmentPanel from "@/components/adime/AssessmentPanel";
import { usePatient, usePatientRecords } from "@/hooks/usePatientRecords";

export default function AssessmentTab({ patientId }: { patientId: string }) {
  const patientQuery = usePatient(patientId);
  const recordsQuery = usePatientRecords(patientId);
  if (patientQuery.isLoading || recordsQuery.isLoading) {
    return <div className="surface h-40 animate-pulse" />;
  }
  if (!patientQuery.data || !recordsQuery.data) return null;
  return (
    <AssessmentPanel
      patientId={patientId}
      patient={patientQuery.data}
      records={recordsQuery.data}
    />
  );
}
