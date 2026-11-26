import type { Metadata } from "next";
import FoodsPage from "./FoodsPage";

export const metadata: Metadata = {
  title: "Food composition · NutriCare",
};

export default function Page() {
  return <FoodsPage />;
}
