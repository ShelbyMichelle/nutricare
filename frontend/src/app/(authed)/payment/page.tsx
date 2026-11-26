import type { Metadata } from "next";
import PaymentPage from "./PaymentPage";

export const metadata: Metadata = {
  title: "Manual payment · NutriCare",
};

type Props = {
  searchParams: Promise<{ plan?: string; cycle?: string }>;
};

export default async function Page({ searchParams }: Props) {
  const search = await searchParams;
  const plan =
    typeof search.plan === "string" ? search.plan : undefined;
  const cycle =
    search.cycle === "annual"
      ? "annual"
      : search.cycle === "monthly"
        ? "monthly"
        : undefined;
  return <PaymentPage plan={plan} cycle={cycle} />;
}
