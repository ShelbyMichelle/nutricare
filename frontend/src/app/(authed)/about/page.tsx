import type { Metadata } from "next";
import AboutPage from "./AboutPage";

export const metadata: Metadata = {
  title: "About NutriCare",
};

export default function Page() {
  return <AboutPage />;
}
