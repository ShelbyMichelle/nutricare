import type { IconName } from "@/oc/components/ui/icon";

/** Home category cards, as in the OfficialCare Home page, pointing at this edition's pages. */
export interface HomeLink {
  href: string;
  label: string;
}
export interface HomeCategory {
  key: string;
  title: string;
  description: string;
  icon: IconName;
  links: HomeLink[];
  audience: "all" | "clinical";
}

export const HOME_CATEGORIES: HomeCategory[] = [
  {
    key: "mine", title: "My Nutrition", description: "Healthy eating, food facts and simple guides for you and your family.", icon: "apple", audience: "all",
    links: [{ href: "/education", label: "Education" }, { href: "/knowledge-hub", label: "Knowledge hub" }, { href: "/foods", label: "Foods" }, { href: "/meal-plan", label: "Meal plan" }],
  },
  {
    key: "clin", title: "Clinical Care", description: "Adult and child assessments, clinical calculations, labs and medicines.", icon: "steth", audience: "clinical",
    links: [
      { href: "/assessment/adult", label: "Adult assessment" }, { href: "/assessment/child", label: "Child assessment" }, { href: "/growth", label: "Growth (WHO z-scores)" },
      { href: "/child-formulas", label: "Child formulas" }, { href: "/formulas", label: "Formula library" }, { href: "/labs", label: "Labs and medicines" },
    ],
  },
  {
    key: "learn", title: "Learn Nutrition", description: "Diagnosis education, nutrition topics and a searchable knowledge hub.", icon: "book", audience: "all",
    links: [{ href: "/education", label: "Education" }, { href: "/knowledge-hub", label: "Knowledge hub" }],
  },
  {
    key: "meal", title: "Meal Planning", description: "Malawi food composition table, food records and meal plans.", icon: "plate", audience: "all",
    links: [{ href: "/foods", label: "Foods" }, { href: "/meal-plan", label: "Meal plan" }, { href: "/meal-plans", label: "Saved meal plans" }],
  },
];

/** Greeting by the time of day in Malawi (Africa/Blantyre), as in the original. */
export function greeting(now: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Blantyre", hour: "2-digit", hour12: false }).format(now),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
