"use client";

import DietaryAssessmentPanel from "@/components/dietary/DietaryAssessmentPanel";
import { usePatient } from "@/hooks/usePatientRecords";

export default function DietaryTab({ patientId }: { patientId: string }) {
  const patientQuery = usePatient(patientId);
  if (patientQuery.isLoading) {
    return <div className="surface h-40 animate-pulse" />;
  }
  if (!patientQuery.data) return null;
  return (
    <DietaryAssessmentPanel
      patientId={patientId}
      patient={patientQuery.data}
    />
  );
}
