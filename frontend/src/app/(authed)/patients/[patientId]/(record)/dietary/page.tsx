import type { Metadata } from "next";
import DietaryTab from "./DietaryTab";

export const metadata: Metadata = {
  title: "Dietary assessment · NutriCare",
};

type Props = {
  params: Promise<{ patientId: string }>;
};

export default async function Page({ params }: Props) {
  const { patientId } = await params;
  return <DietaryTab patientId={patientId} />;
}
