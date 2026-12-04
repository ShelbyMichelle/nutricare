import type { Metadata } from "next";
import FormulasPage from "./FormulasPage";

export const metadata: Metadata = {
  title: "Formula library · NutriCare",
};

export const instant = false;

export default function Page() {
  return <FormulasPage />;
}
