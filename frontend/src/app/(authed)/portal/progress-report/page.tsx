import type { Metadata } from "next";
import ProgressReportPage from "./ProgressReportPage";

export const metadata: Metadata = {
  title: "My progress report · NutriCare",
};

export default function Page() {
  return <ProgressReportPage />;
}
