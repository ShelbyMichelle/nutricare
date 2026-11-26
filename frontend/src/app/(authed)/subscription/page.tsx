import type { Metadata } from "next";
import SubscriptionPage from "./SubscriptionPage";

export const metadata: Metadata = {
  title: "Plans & trial · NutriCare",
};

export default function Page() {
  return <SubscriptionPage />;
}
