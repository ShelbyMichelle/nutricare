import type { Metadata } from "next";
import LearningPage from "./LearningPage";

export const metadata: Metadata = {
  title: "Learning & practice · NutriCare",
};

export default function Page() {
  return <LearningPage />;
}
