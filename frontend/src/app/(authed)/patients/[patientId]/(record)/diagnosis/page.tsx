import type { Metadata } from "next";
import DiagnosisTab from "./DiagnosisTab";

export const metadata: Metadata = {
  title: "Nutrition diagnosis · NutriCare",
};

type Props = {
  params: Promise<{ patientId: string }>;
};

export default async function Page({ params }: Props) {
  const { patientId } = await params;
  return <DiagnosisTab patientId={patientId} />;
}
