import type { Metadata } from "next";
import ReportPage from "./ReportPage";

export const metadata: Metadata = {
  title: "Nutrition report · NutriCare",
};

type Props = {
  params: Promise<{ patientId: string }>;
};

export default async function Page({ params }: Props) {
  const { patientId } = await params;
  return <ReportPage patientId={patientId} />;
}
