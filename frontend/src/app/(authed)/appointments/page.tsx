import type { Metadata } from "next";
import { Suspense } from "react";
import AppointmentsPage from "./AppointmentsPage";

export const metadata: Metadata = {
  title: "Appointments · NutriCare",
};

export default function Page() {
  return (
    <Suspense fallback={<div className="surface h-56 animate-pulse" />}>
      <AppointmentsPage />
    </Suspense>
  );
}
