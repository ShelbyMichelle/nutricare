import { Suspense } from "react";
import type { Metadata } from "next";
import EducationPage from "./EducationPage";

export const metadata: Metadata = {
  title: "Education library · NutriCare",
};

export default function Page() {
  return (
    <Suspense fallback={<div className="surface h-40 animate-pulse" />}>
      <EducationPage />
    </Suspense>
  );
}
