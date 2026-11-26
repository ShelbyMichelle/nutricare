import type { Metadata } from "next";
import PatientsPage from "./PatientsPage";

export const metadata: Metadata = {
  title: "Patients · NutriCare",
};

export default function Page() {
  return <PatientsPage />;
}
