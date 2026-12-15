import type { Metadata } from "next";
import ReportBuilderPage from "./ReportBuilderPage";

export const metadata: Metadata = {
  title: "NGO report builder · NutriCare",
};

export default function Page() {
  return <ReportBuilderPage />;
}
