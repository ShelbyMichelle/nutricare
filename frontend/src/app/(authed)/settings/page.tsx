import type { Metadata } from "next";
import SettingsPage from "./SettingsPage";

export const metadata: Metadata = {
  title: "Settings & privacy · OfficialCare",
};

export const instant = false;

export default function Page() {
  return <SettingsPage />;
}
