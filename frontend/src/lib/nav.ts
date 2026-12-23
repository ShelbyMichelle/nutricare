import type { ComponentType } from "react";
import {
  Activity,
  Apple,
  Baby,
  BookOpenCheck,
  Building2,
  CalendarDays,
  Calculator,
  FlaskConical,
  Heart,
  Info,
  LayoutDashboard,
  LineChart,
  Milk,
  PlayCircle,
  Salad,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";

export const ROLES = [
  "professional",
  "student",
  "patient",
  "clinic_admin",
  "admin",
] as const;

export type AppRole = (typeof ROLES)[number];

export const WORKSPACE_ROLES = [
  "professional",
  "student",
  "patient",
  "clinic_admin",
] as const;

export const ROLE_META: Record<
  AppRole,
  { label: string; short: string; blurb: string }
> = {
  professional: {
    label: "Dietitian / Nutritionist",
    short: "Dietitian",
    blurb: "Clinical tools: formulas, meal plans, food data and guides. No patient records are kept.",
  },
  student: {
    label: "Nutrition & Dietetics Student",
    short: "Student",
    blurb: "Assessment tools, foods, education and the knowledge hub for study.",
  },
  patient: {
    label: "Patient",
    short: "Patient",
    blurb: "Nutrition guides and Malawian food information. No health records are kept.",
  },
  clinic_admin: {
    label: "Clinic Administrator",
    short: "Clinic admin",
    blurb: "Manage your clinic team and review meal plans.",
  },
  admin: {
    label: "Platform Administrator",
    short: "Administrator",
    blurb: "Manage users, plans, payments, content and audit history.",
  },
};

export function roleLabel(role?: string | null) {
  if (role && role in ROLE_META) {
    return ROLE_META[role as AppRole].label;
  }
  return "Professional";
}

const ALL: AppRole[] = [...ROLES];
const CLINICAL: AppRole[] = [
  "professional",
  "clinic_admin",
  "admin",
  "student",
];

export type NavItem = {
  to: string;
  label: string;
  icon: ComponentType<{
    className?: string;
    strokeWidth?: number;
    "aria-hidden"?: boolean | "true" | "false";
  }>;
  roles: AppRole[];
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

/** Menus in the same groups as the OfficialCare Next.js edition. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { to: "/", label: "Home", icon: LayoutDashboard, roles: ALL },
      { to: "/clinic", label: "Clinic team", icon: Building2, roles: ["clinic_admin", "admin"] },
    ],
  },
  {
    label: "Assess",
    items: [
      { to: "/assessment/adult", label: "Adult assessment", icon: Stethoscope, roles: CLINICAL },
      { to: "/assessment/child", label: "Child assessment", icon: Baby, roles: CLINICAL },
      { to: "/growth", label: "Growth (WHO z-scores)", icon: LineChart, roles: CLINICAL },
      { to: "/child-formulas", label: "Child formulas", icon: Milk, roles: CLINICAL },
      { to: "/formulas", label: "Formula library", icon: Calculator, roles: CLINICAL },
    ],
  },
  {
    label: "Food and meal plans",
    items: [
      { to: "/foods", label: "Foods", icon: Apple, roles: ALL },
      { to: "/meal-plan", label: "Meal plan", icon: Salad, roles: ALL },
      { to: "/meal-plans", label: "Saved meal plans", icon: CalendarDays, roles: CLINICAL },
      { to: "/food-database", label: "Food database", icon: Activity, roles: ["admin"] },
    ],
  },
  {
    label: "Knowledge",
    items: [
      { to: "/knowledge-hub", label: "Knowledge hub", icon: Search, roles: ALL },
      { to: "/labs", label: "Labs and medicines", icon: FlaskConical, roles: CLINICAL },
      { to: "/education", label: "Education", icon: BookOpenCheck, roles: ALL },
    ],
  },
  {
    label: "Help",
    items: [
      { to: "/learn", label: "Learning Centre", icon: PlayCircle, roles: ALL },
      { to: "/support", label: "Support OfficialCare", icon: Heart, roles: ALL },
      { to: "/about", label: "About OfficialCare", icon: Info, roles: ALL },
      { to: "/privacy", label: "Privacy policy", icon: ShieldCheck, roles: ALL },
    ],
  },
  {
    label: "Account",
    items: [
      { to: "/admin", label: "Administration", icon: ShieldCheck, roles: ["admin"] },
      { to: "/settings", label: "Settings", icon: Settings, roles: ALL },
    ],
  },
];

export function navGroupsFor(role: string, isAdmin = false) {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        item.roles.includes(role as AppRole) ||
        (isAdmin && item.roles.includes("admin")),
    ),
  })).filter((group) => group.items.length > 0);
}

export function bottomNavFor(role: string, isAdmin = false) {
  const flat = navGroupsFor(role, isAdmin).flatMap((group) => group.items);
  const preferred = ["/", "/assessment/adult", "/assessment/child", "/foods", "/meal-plan", "/education", "/knowledge-hub"];
  return preferred
    .map((path) => flat.find((item) => item.to === path))
    .filter((item): item is NavItem => Boolean(item))
    .slice(0, 4);
}
