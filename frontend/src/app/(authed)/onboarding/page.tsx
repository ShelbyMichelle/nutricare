import type { Metadata } from "next";
import OnboardingPage from "./OnboardingPage";

export const metadata: Metadata = {
  title: "Set up your workspace · NutriCare",
};

export const instant = false;

export default function Page() {
  return <OnboardingPage />;
}
