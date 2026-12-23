import type { Metadata } from "next";
import ClinicTeamPage from "./ClinicTeamPage";

export const metadata: Metadata = {
  title: "Clinic team · OfficialCare",
};

export default function Page() {
  return <ClinicTeamPage />;
}
