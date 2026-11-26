"use client";

import PatientTimeline from "@/components/patients/PatientTimeline";
import { usePatientRecords } from "@/hooks/usePatientRecords";

export default function TimelineTab({ patientId }: { patientId: string }) {
  const recordsQuery = usePatientRecords(patientId);
  if (recordsQuery.isLoading) {
    return <div className="surface h-40 animate-pulse" />;
  }
  if (!recordsQuery.data) return null;
  return (
    <PatientTimeline patientId={patientId} records={recordsQuery.data} />
  );
}
