import type { Metadata } from "next";
import PortalPage from "./PortalPage";

export const metadata: Metadata = {
  title: "My care · NutriCare",
};

export default function Page() {
  return <PortalPage />;
}
