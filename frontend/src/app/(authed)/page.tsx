import type { Metadata } from "next";
import DashboardPage from "./DashboardPage";

export const metadata: Metadata = {
  title: "Dashboard · OfficialCare",
};

export default function Page() {
  return <DashboardPage />;
}
