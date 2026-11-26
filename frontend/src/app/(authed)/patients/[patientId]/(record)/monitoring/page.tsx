import type { Metadata } from "next";
import MonitoringTab from "./MonitoringTab";

export const metadata: Metadata = {
  title: "Monitoring · NutriCare",
};

type Props = {
  params: Promise<{ patientId: string }>;
};

export default async function Page({ params }: Props) {
  const { patientId } = await params;
  return <MonitoringTab patientId={patientId} />;
}
