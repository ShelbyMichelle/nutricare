import type { ComponentType } from "react";
import {
  Activity,
  BookOpenCheck,
  Building2,
  CalendarClock,
  CalendarDays,
  Calculator,
  FileBarChart2,
  GraduationCap,
  HeartPulse,
  Info,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UtensilsCrossed,
  Users,
  Wallet,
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

export const HEALTH_FOCUS_OPTIONS = [
  { value: "general_wellness", label: "General healthy eating" },
  { value: "diabetes", label: "Diabetes" },
  { value: "weight_loss", label: "Weight loss" },
  { value: "weight_gain", label: "Weight gain" },
  { value: "heart_health", label: "Heart health" },
  { value: "pregnancy", label: "Nutrition during pregnancy" },
  { value: "child_nutrition", label: "Child nutrition" },
  { value: "sports", label: "Sports nutrition" },
  { value: "other", label: "Another health goal" },
] as const;

export type HealthFocus = (typeof HEALTH_FOCUS_OPTIONS)[number]["value"];

export const ROLE_META: Record<
  AppRole,
  { label: string; short: string; blurb: string }
> = {
  professional: {
    label: "Dietitian / Nutritionist",
    short: "Dietitian",
    blurb: "Full clinical workspace: patients, ADIME, reports.",
  },
  student: {
    label: "Nutrition & Dietetics Student",
    short: "Student",
    blurb: "Formula tutorials, simulated cases, and practice ADIME.",
  },
  patient: {
    label: "Patient",
    short: "Patient",
    blurb: "Your plan, food and water logs, weight progress and reminders.",
  },
  clinic_admin: {
    label: "Clinic Administrator",
    short: "Clinic admin",
    blurb: "Oversee your clinic's patient load and care team.",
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

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, roles: ALL },
      {
        to: "/patients",
        label: "Patients & ADIME",
        icon: Users,
        roles: ["professional", "clinic_admin", "admin"],
      },
      {
        to: "/appointments",
        label: "Appointments",
        icon: CalendarClock,
        roles: ["professional", "clinic_admin", "admin"],
      },
      {
        to: "/clinic",
        label: "Clinic team",
        icon: Building2,
        roles: ["clinic_admin", "admin"],
      },
      {
        to: "/intelligence",
        label: "Programme intelligence",
        icon: FileBarChart2,
        roles: ["professional", "clinic_admin", "admin"],
      },
      { to: "/portal", label: "My care", icon: HeartPulse, roles: ["patient"] },
      {
        to: "/clinical",
        label: "Clinical modules",
        icon: Stethoscope,
        roles: CLINICAL,
      },
      {
        to: "/recipes",
        label: "Recipe calculator",
        icon: UtensilsCrossed,
        roles: CLINICAL,
      },
      {
        to: "/meal-plans",
        label: "Meal planner",
        icon: CalendarDays,
        roles: CLINICAL,
      },
      {
        to: "/learning",
        label: "Learning & practice",
        icon: GraduationCap,
        roles: ["student", "professional", "admin"],
      },
    ],
  },
  {
    label: "Knowledge base",
    items: [
      { to: "/formulas", label: "Formula library", icon: Calculator, roles: ALL },
      { to: "/foods", label: "Food database", icon: Activity, roles: ALL },
      {
        to: "/education",
        label: "Education library",
        icon: BookOpenCheck,
        roles: ALL,
      },
    ],
  },
  {
    label: "Account",
    items: [
      {
        to: "/subscription",
        label: "Plans & trial",
        icon: Sparkles,
        roles: ["professional", "student", "patient", "clinic_admin"],
      },
      {
        to: "/payment",
        label: "Manual payment",
        icon: Wallet,
        roles: ["professional", "student", "patient", "clinic_admin"],
      },
      {
        to: "/admin",
        label: "Administration",
        icon: ShieldCheck,
        roles: ["admin"],
      },
      { to: "/settings", label: "Settings", icon: Settings, roles: ALL },
      { to: "/about", label: "About", icon: Info, roles: ALL },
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
  const preferred = [
    "/",
    "/patients",
    "/portal",
    "/formulas",
    "/learning",
    "/settings",
  ];
  return preferred
    .map((path) => flat.find((item) => item.to === path))
    .filter((item): item is NavItem => Boolean(item))
    .slice(0, 4);
}
