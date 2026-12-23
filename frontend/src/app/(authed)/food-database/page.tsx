import type { Metadata } from "next";
import FoodsPage from "./FoodsPage";

export const metadata: Metadata = {
  title: "Food composition · OfficialCare",
};

export default function Page() {
  return <FoodsPage />;
}
