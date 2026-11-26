import type { Metadata } from "next";
import FormulasPage from "./FormulasPage";

export const metadata: Metadata = {
  title: "Formula library · NutriCare",
};

export default function Page() {
  return <FormulasPage />;
}
