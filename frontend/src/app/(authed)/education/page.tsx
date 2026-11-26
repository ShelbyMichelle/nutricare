import type { Metadata } from "next";
import EducationPage from "./EducationPage";

export const metadata: Metadata = {
  title: "Education library · NutriCare",
};

export default function Page() {
  return <EducationPage />;
}
