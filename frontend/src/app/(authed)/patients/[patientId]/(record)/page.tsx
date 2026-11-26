import type { Metadata } from "next";
import AssessmentTab from "./AssessmentTab";

export const metadata: Metadata = {
  title: "Assessment · NutriCare",
};

type Props = {
  params: Promise<{ patientId: string }>;
};

export default async function Page({ params }: Props) {
  const { patientId } = await params;
  return <AssessmentTab patientId={patientId} />;
}
