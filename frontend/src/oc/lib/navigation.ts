/**
 * Menu structure, carried over from the original app's grouped menu
 * (UX_PAGES / UX_GROUPS / UX_CATS). Pure data so it can be tested and used
 * on both server and client.
 */
import type { IconName } from "@/oc/components/ui/icon";
import { showsClinicalTools, type AccountView, type PlatformRole } from "@/oc/lib/auth/roles";
import { isRemoved } from "@/oc/lib/build-status";

/** Who sees a page: everyone, clinical views, institution admins, or the owner. */
export type Audience = "all" | "clinical" | "institution" | "owner";

export type PageId =
  | "home" | "patients" | "adult" | "child" | "growth" | "formulas" | "labs" | "clinic"
  | "foods" | "mealPlan" | "education" | "hub" | "charts" | "growthSummary" | "clinicReports"
  | "organisation" | "billing" | "admin" | "learn" | "about" | "privacy" | "impact";

export interface NavPage {
  id: PageId;
  label: string;
  /** Short label for the phone bottom bar. */
  short?: string;
  href: string;
  icon: IconName;
  audience: Audience;
  description: string;
}

export const PAGES: Record<PageId, NavPage> = {
  home: { id: "home", label: "Home", href: "/home", icon: "home", audience: "all", description: "Your overview" },
  patients: { id: "patients", label: "Patients", href: "/patients", icon: "users", audience: "clinical", description: "Register, find, archive or manage patient records" },
  adult: { id: "adult", label: "Adult assessment", short: "Adult", href: "/assessment/adult", icon: "adult", audience: "clinical", description: "Adult anthropometry, energy and protein, ADIME" },
  child: { id: "child", label: "Child assessment", href: "/assessment/child", icon: "child", audience: "clinical", description: "WHO growth z-scores, MUAC, energy, protein, fluid and SAM feeding for children" },
  growth: { id: "growth", label: "Growth (WHO z-scores)", href: "/growth", icon: "growth", audience: "clinical", description: "WHO z-scores, percentiles and growth charts for one child" },
  formulas: { id: "formulas", label: "Child formulas", href: "/child-formulas", icon: "bottle", audience: "clinical", description: "Energy and protein for children" },
  labs: { id: "labs", label: "Labs and medicines", href: "/labs", icon: "flask", audience: "clinical", description: "Interpret lab results, check drug-nutrient interactions" },
  clinic: { id: "clinic", label: "Clinic", href: "/clinic", icon: "calendar", audience: "clinical", description: "Appointments, outcomes, notes and care pathway" },
  foods: { id: "foods", label: "Foods", short: "Foods", href: "/foods", icon: "apple", audience: "all", description: "Search the Malawian Food Composition Table" },
  mealPlan: { id: "mealPlan", label: "Meal plan", short: "Meals", href: "/meal-plan", icon: "plate", audience: "all", description: "Build a meal plan to print or share" },
  education: { id: "education", label: "Education", short: "Learn", href: "/education", icon: "book", audience: "all", description: "Nutrition topics and the diagnosis library" },
  hub: { id: "hub", label: "Knowledge hub", short: "Hub", href: "/knowledge-hub", icon: "search", audience: "all", description: "Search topics, lab tests, medicines and calculators" },
  charts: { id: "charts", label: "Charts", href: "/charts", icon: "trend", audience: "clinical", description: "Weight, BMI, intake and lab trends from saved records" },
  growthSummary: { id: "growthSummary", label: "Child growth summary", href: "/growth-summary", icon: "bars", audience: "clinical", description: "Stunting, wasting and underweight in your saved child assessments" },
  clinicReports: { id: "clinicReports", label: "Clinic reports and Excel", href: "/clinic/reports", icon: "report", audience: "clinical", description: "Caseload and patient reports, PDF and Excel" },
  organisation: { id: "organisation", label: "My organisation", href: "/organisation", icon: "users", audience: "institution", description: "Staff, join code and team settings" },
  billing: { id: "billing", label: "Support OfficialCare", href: "/support", icon: "heart", audience: "all", description: "OfficialCare is free; support it if you wish" },
  admin: { id: "admin", label: "Admin dashboard", href: "/admin", icon: "shield", audience: "owner", description: "Users, packages, payments and revenue" },
  learn: { id: "learn", label: "Learning Centre", href: "/learn", icon: "play", audience: "all", description: "Step-by-step guides to using OfficialCare" },
  impact: { id: "impact", label: "Our impact", href: "/impact", icon: "trend", audience: "all", description: "Live, anonymous figures on how OfficialCare is used" },
  privacy: { id: "privacy", label: "Privacy policy", href: "/privacy", icon: "shield", audience: "all", description: "How OfficialCare protects your information" },
  about: { id: "about", label: "About OfficialCare", href: "/about", icon: "info", audience: "all", description: "Who we are and the founder of OfficialCare" },
};

export interface NavGroup {
  title: string | null;
  pages: PageId[];
  /** Only for the patient view, or only for non-patient views. */
  only?: "patient" | "nonPatient";
}

export const NAV_GROUPS: NavGroup[] = [
  { title: null, pages: ["home"] },
  { title: "Clinical care", pages: ["patients", "adult", "child", "growth", "formulas", "labs", "clinic"] },
  { title: "My nutrition", pages: ["foods", "mealPlan", "education", "hub"], only: "patient" },
  { title: "Food and meals", pages: ["foods", "mealPlan"], only: "nonPatient" },
  { title: "Learn nutrition", pages: ["education", "hub"], only: "nonPatient" },
  { title: "Account", pages: ["organisation", "billing"] },
  { title: "Administration", pages: ["admin"] },
  { title: "Help", pages: ["learn", "about", "impact", "privacy"] },
];

export interface Viewer {
  view: AccountView;
  platformRole: PlatformRole;
  isInstitutionAdmin: boolean;
}

export function canSeePage(page: NavPage, viewer: Viewer): boolean {
  if (isRemoved(page.id)) return false;
  switch (page.audience) {
    case "owner":
      return viewer.platformRole === "SUPER_ADMIN";
    case "institution":
      return viewer.isInstitutionAdmin;
    case "clinical":
      return showsClinicalTools(viewer.view);
    case "all":
      return true;
  }
}

/** The menu as the viewer should see it: empty groups are dropped. */
export function visibleGroups(viewer: Viewer): { title: string | null; pages: NavPage[] }[] {
  const isPatient = viewer.view === "PATIENT";
  return NAV_GROUPS.filter((g) => !g.only || (g.only === "patient") === isPatient)
    .map((g) => ({ title: g.title, pages: g.pages.map((id) => PAGES[id]).filter((p) => canSeePage(p, viewer)) }))
    .filter((g) => g.pages.length > 0);
}

/** Phone bottom bar: four pages plus "More" (as in the original). */
export function bottomBarPages(view: AccountView): NavPage[] {
  const ids: PageId[] =
    view === "PATIENT"
      ? ["home", "education", "foods", "mealPlan"]
      : view === "STUDENT"
        ? ["home", "adult", "education", "mealPlan"]
        : ["home", "adult", "hub", "mealPlan"];
  return ids.map((id) => PAGES[id]);
}

/** The group title a page sits under, used as the page eyebrow. */
export function groupTitleFor(id: PageId, view: AccountView): string | null {
  const isPatient = view === "PATIENT";
  const g = NAV_GROUPS.find(
    (grp) => grp.title && grp.pages.includes(id) && (!grp.only || (grp.only === "patient") === isPatient),
  );
  return g?.title ?? null;
}
