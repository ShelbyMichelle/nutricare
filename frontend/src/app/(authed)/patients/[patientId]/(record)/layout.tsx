import type { Metadata } from "next";
import type { ReactNode } from "react";
import PatientLayout from "./PatientLayout";

export const metadata: Metadata = {
  title: "Patient record · NutriCare",
};

/** Client PatientLayout cannot be validated for Instant Navigation. */
export const instant = false;

type Props = {
  children: ReactNode;
  params: Promise<{ patientId: string }>;
};

export default async function Layout({ children, params }: Props) {
  const { patientId } = await params;
  return <PatientLayout patientId={patientId}>{children}</PatientLayout>;
}
