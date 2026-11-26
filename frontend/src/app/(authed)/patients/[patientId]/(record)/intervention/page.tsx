import type { Metadata } from "next";
import InterventionTab from "./InterventionTab";

export const metadata: Metadata = {
  title: "Intervention · NutriCare",
};

type Props = {
  params: Promise<{ patientId: string }>;
};

export default async function Page({ params }: Props) {
  const { patientId } = await params;
  return <InterventionTab patientId={patientId} />;
}
