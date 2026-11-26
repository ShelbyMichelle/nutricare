import type { Metadata } from "next";
import ClinicalPage from "./ClinicalPage";

export const metadata: Metadata = {
  title: "Clinical modules · NutriCare",
};

export default function Page() {
  return <ClinicalPage />;
}
