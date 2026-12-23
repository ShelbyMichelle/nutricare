import type { Metadata } from "next";
import AdminOverview from "./AdminOverview";

export const metadata: Metadata = {
  title: "Administration · OfficialCare",
};

export default function Page() {
  return <AdminOverview />;
}
