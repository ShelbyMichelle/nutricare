import type { Metadata } from "next";
import IntelligencePage from "./IntelligencePage";

export const metadata: Metadata = {
  title: "Programme intelligence · NutriCare",
};

export default function Page() {
  return <IntelligencePage />;
}
