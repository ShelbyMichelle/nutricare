import type { Metadata } from "next";
import TimelineTab from "./TimelineTab";

export const metadata: Metadata = {
  title: "Patient timeline · NutriCare",
};

type Props = {
  params: Promise<{ patientId: string }>;
};

export default async function Page({ params }: Props) {
  const { patientId } = await params;
  return <TimelineTab patientId={patientId} />;
}
