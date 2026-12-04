"use client";

import Link from "next/link";
import type { ComponentType, SVGProps } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpenCheck,
  Calculator,
  CalendarClock,
  ClipboardList,
  GraduationCap,
  HeartPulse,
  LayoutGrid,
  Printer,
  Scale,
  Sparkles,
  Stethoscope,
  Users,
  Utensils,
} from "lucide-react";
import StatCard from "@/components/dashboard/StatCard";
import TrendChart from "@/components/dashboard/TrendChart";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { fmtDate } from "@/lib/format";
import { focusLabel, focusTip, matchesFocus } from "@/lib/health-focus";
import type { AppRole } from "@/lib/nav";

const SAMPLE_WEIGHT = [
  { date: "Jun", weight: 61.4, bmi: 22.6 },
  { date: "Jul", weight: 60.2, bmi: 22.1 },
  { date: "Aug", weight: 59.1, bmi: 21.7 },
  { date: "Sep", weight: 58.6, bmi: 21.5 },
  { date: "Oct", weight: 57.9, bmi: 21.3 },
  { date: "Nov", weight: 58.4, bmi: 21.5 },
];

type AppointmentSummaryItem = {
  id: string;
  patient_id?: string | null;
  patient_name?: string | null;
  title: string;
  scheduled_for: string;
  mode?: string | null;
};

type AppointmentSummary = {
  overdue_count: number;
  upcoming_count: number;
  upcoming: AppointmentSummaryItem[];
  overdue: AppointmentSummaryItem[];
};

type IconType = ComponentType<
  SVGProps<SVGSVGElement> & { strokeWidth?: number | string }
>;

type EducationItem = {
  id: string;
  title?: string;
  summary?: string | null;
  audience?: string | null;
  condition?: string | null;
  status?: string | null;
};

type QuickLinkItem = { to: string; icon: IconType; label: string };

function quickLinksFor(
  role: AppRole | string,
  isAdmin: boolean,
): QuickLinkItem[] {
  if (role === "patient") {
    return [
      { to: "/portal", icon: HeartPulse, label: "Open my care" },
      { to: "/portal/progress-report", icon: Printer, label: "Print my progress" },
      { to: "/education", icon: BookOpenCheck, label: "Education library" },
      { to: "/formulas", icon: Calculator, label: "Formula library" },
      { to: "/foods", icon: Utensils, label: "Food database" },
    ];
  }
  if (role === "student") {
    return [
      { to: "/learning", icon: GraduationCap, label: "Continue practice" },
      { to: "/formulas", icon: Scale, label: "Open the formula library" },
      { to: "/foods", icon: Utensils, label: "Search Malawi food data" },
      { to: "/food-practice", icon: ClipboardList, label: "Food practice" },
      { to: "/education", icon: BookOpenCheck, label: "Education library" },
    ];
  }
  const clinical: QuickLinkItem[] = [
    { to: "/patients", icon: Users, label: "Open patient records" },
    { to: "/clinical", icon: Stethoscope, label: "Clinical modules" },
    { to: "/meal-plans", icon: LayoutGrid, label: "Meal planner" },
    { to: "/formulas", icon: Scale, label: "Formula library" },
    { to: "/foods", icon: Utensils, label: "Food database" },
  ];
  if (isAdmin || role === "admin") {
    clinical.push({
      to: "/admin",
      icon: ClipboardList,
      label: "Administration",
    });
  }
  return clinical;
}

export default function DashboardPage() {
  const { role, profile, subscription, roleMeta, isAdmin } = useWorkspace();
  const firstName = (profile?.full_name || "").split(" ")[0];
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const links = quickLinksFor(role, isAdmin);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="label-xs">{greeting}</p>
          <h1 className="mt-1 text-[26px] font-semibold leading-tight text-foreground sm:text-[30px]">
            {firstName ? `${firstName}, welcome back` : "Welcome to NutriCare"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{roleMeta.blurb}</p>
        </div>
        <PrimaryAction role={role} />
      </header>

      {subscription?.status === "trialing" && (
        <div className="relative overflow-hidden rounded-2xl bg-primary px-5 py-4 text-primary-foreground sm:px-6">
          <div
            className="absolute -right-10 -top-14 h-40 w-40 rounded-full bg-accent/20 blur-2xl"
            aria-hidden="true"
          />
          <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/12">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold">
                  Premium trial · {subscription.days_left} days left
                </p>
                <p className="text-[12.5px] text-primary-foreground/70">
                  Full clinical workspace is open. After the trial, basic access
                  continues and premium features pause until a subscription is
                  approved.
                </p>
              </div>
            </div>
            <Link
              href="/subscription"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary-foreground px-3.5 py-2 text-xs font-semibold text-primary transition hover:opacity-90"
            >
              View plans <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {role === "patient" ? (
        <PatientHome profile={profile} />
      ) : role === "student" ? (
        <StudentHome />
      ) : (
        <ClinicalHome />
      )}

      <section className="surface p-5">
        <h2 className="text-[17px] font-semibold text-foreground">
          Jump back in
        </h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {links.map((item) => (
            <QuickLink key={item.to + item.label} {...item} />
          ))}
        </div>
      </section>
    </div>
  );
}

function PatientHome({
  profile,
}: {
  profile: {
    health_focus?: string[] | null;
    health_focus_other?: string | null;
  } | null;
}) {
  const chip = focusLabel(profile);
  const tip = focusTip(profile?.health_focus);
  const educationQuery = useQuery({
    queryKey: ["education"],
    queryFn: async () =>
      asArray(
        await api.entities.EducationalContent.list("-created_date"),
      ) as EducationItem[],
  });
  const articles = (educationQuery.data ?? [])
    .filter((c) => c.status === "published")
    .filter((c) => c.audience === "patient" || c.audience === "all")
    .filter((c) => matchesFocus(c.condition, profile?.health_focus))
    .slice(0, 4);

  return (
    <div className="space-y-4">
      {chip ? (
        <section className="surface p-4">
          <p className="label-xs">Your health focus</p>
          <h2 className="mt-1 text-[15px] font-semibold">{chip}</h2>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-muted-foreground">
            {tip}
          </p>
        </section>
      ) : (
        <section className="surface p-4">
          <p className="text-[13px] text-muted-foreground">
            {tip} You can set a health focus in{" "}
            <Link href="/settings" className="font-semibold text-primary underline-offset-2 hover:underline">
              Settings
            </Link>
            .
          </p>
        </section>
      )}

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <HomeCta
          href="/portal"
          icon={HeartPulse}
          title="My care"
          body="Plan, food and water log, weight"
        />
        <HomeCta
          href="/portal"
          icon={Utensils}
          title="Log today’s food"
          body="Household measures and portions"
        />
        <HomeCta
          href="/portal/progress-report"
          icon={Printer}
          title="Print progress"
          body="Weight, energy and water tables"
        />
        <HomeCta
          href="/education"
          icon={BookOpenCheck}
          title="Education"
          body="Articles matched to your focus"
        />
      </div>

      <section className="surface p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold">
            <BookOpenCheck className="h-4 w-4 text-primary" /> For your focus
          </h2>
          <Link
            href="/education"
            className="text-[11.5px] font-semibold text-primary underline-offset-2 hover:underline"
          >
            All articles
          </Link>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {articles.map((a) => (
            <Link
              key={a.id}
              href={`/education?id=${encodeURIComponent(a.id)}`}
              className="rounded-xl border border-border/70 p-3 transition hover:bg-accent/40"
            >
              <p className="text-[12.5px] font-semibold">{a.title}</p>
              <p className="mt-0.5 line-clamp-2 text-[11.5px] text-muted-foreground">
                {a.summary}
              </p>
            </Link>
          ))}
          {articles.length === 0 ? (
            <p className="text-[12px] text-muted-foreground">
              Published patient articles for your focus will appear here.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function StudentHome() {
  return (
    <div className="space-y-4">
      <section className="surface p-5">
        <h2 className="text-[17px] font-semibold">Practice workspace</h2>
        <p className="mt-1 max-w-2xl text-[13px] text-muted-foreground">
          Use simulated cases, the formula library and food tools to rehearse
          ADIME. This home does not show live clinic caseload figures.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <HomeCta
            href="/learning"
            icon={GraduationCap}
            title="Learning & cases"
            body="Simulated practice"
          />
          <HomeCta
            href="/formulas"
            icon={Calculator}
            title="Formulas"
            body="BMI, energy, MUAC and more"
          />
          <HomeCta
            href="/foods"
            icon={Utensils}
            title="Food database"
            body="MAFOODS-backed values"
          />
          <HomeCta
            href="/food-practice"
            icon={ClipboardList}
            title="Food practice"
            body="Portion and nutrient drills"
          />
        </div>
      </section>
    </div>
  );
}

function ClinicalHome() {
  const summaryQuery = useQuery({
    queryKey: ["appointments-summary"],
    queryFn: async () => {
      const response = await fetch("/api/appointments/summary", {
        credentials: "include",
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error("Could not load appointment summary");
      }
      return response.json() as Promise<AppointmentSummary>;
    },
  });
  const summary = summaryQuery.data;
  const overdueCount = summary?.overdue_count ?? 0;
  const upcoming = summary?.upcoming ?? [];

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-dashed border-border bg-muted/40 px-3.5 py-2 text-[11.5px] text-muted-foreground">
        Patient and chart figures below are a{" "}
        <span className="font-semibold text-foreground">sample illustration</span>
        . Follow-up counts and the upcoming list are live from your caseload.
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active patients"
          value="12"
          icon={Users}
          hint="Sample illustration"
        />
        <StatCard
          label="Assessments this month"
          value="8"
          icon={ClipboardList}
          hint="Sample illustration"
          tone="white"
        />
        <Link href="/appointments?tab=overdue" className="block">
          <StatCard
            label="Follow-ups due"
            value={summaryQuery.isLoading ? "…" : overdueCount}
            icon={CalendarClock}
            hint={
              overdueCount === 0
                ? "No overdue scheduled appointments"
                : "Open overdue appointments"
            }
            tone="white"
          />
        </Link>
        <StatCard
          label="Energy adequacy"
          value="87"
          unit="%"
          icon={Utensils}
          hint="Sample illustration"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <section className="surface p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-semibold text-foreground">
                Weight & BMI trend
              </h2>
              <p className="text-xs text-muted-foreground">
                Sample patient · last 6 reviews
              </p>
            </div>
            <span className="rounded-full bg-muted px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Sample illustration
            </span>
          </div>
          <TrendChart data={SAMPLE_WEIGHT} dataKey="weight" unit="kg" />
          <div className="mt-2 flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2 text-[11.5px]">
            <span className="text-muted-foreground">
              Baseline 61.4 kg → current 58.4 kg
            </span>
            <span className="font-semibold text-primary">−4.9% body weight</span>
          </div>
        </section>

        <section className="surface p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-[17px] font-semibold text-foreground">
              Upcoming follow-ups
            </h2>
            <Link
              href="/appointments?tab=upcoming"
              className="text-[11.5px] font-semibold text-primary underline-offset-2 hover:underline"
            >
              View all
            </Link>
          </div>
          {summaryQuery.isLoading ? (
            <p className="mt-3 text-[12.5px] text-muted-foreground">Loading…</p>
          ) : upcoming.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-muted-foreground">
              No upcoming appointments in the next 14 days.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {upcoming.map((item) => {
                const name = item.patient_name?.trim() || "Patient";
                const content = (
                  <>
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-[11px] font-semibold text-primary">
                      {name.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-foreground">
                        {name}
                      </p>
                      <p className="truncate text-[11.5px] text-muted-foreground">
                        {item.title}
                        {item.mode ? ` · ${item.mode.replaceAll("_", " ")}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium text-muted-foreground">
                      {fmtDate(item.scheduled_for)}
                    </span>
                  </>
                );
                return (
                  <li key={item.id}>
                    {item.patient_id ? (
                      <Link
                        href={`/patients/${item.patient_id}`}
                        className="flex items-start gap-3 rounded-xl transition hover:bg-accent/40"
                      >
                        {content}
                      </Link>
                    ) : (
                      <div className="flex items-start gap-3">{content}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function HomeCta({
  href,
  icon: Icon,
  title,
  body,
}: {
  href: string;
  icon: IconType;
  title: string;
  body: string;
}) {
  return (
    <Link
      href={href}
      className="surface flex flex-col gap-1 p-4 transition hover:border-primary/25"
    >
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-primary">
        <Icon className="h-4 w-4" strokeWidth={1.9} />
      </span>
      <p className="mt-2 text-[13px] font-semibold">{title}</p>
      <p className="text-[11.5px] text-muted-foreground">{body}</p>
    </Link>
  );
}

function QuickLink({
  to,
  icon: Icon,
  label,
}: {
  to: string;
  icon: IconType;
  label: string;
}) {
  return (
    <Link
      href={to}
      className="group flex items-center gap-2.5 rounded-xl border border-border/70 px-3 py-2.5 text-[13px] font-medium text-foreground transition hover:border-primary/30 hover:bg-accent/50"
    >
      <Icon className="h-4 w-4 text-primary/70" strokeWidth={1.9} />
      <span className="flex-1">{label}</span>
      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
    </Link>
  );
}

function PrimaryAction({ role }: { role: string }) {
  if (role === "patient") {
    return (
      <Link
        href="/portal"
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-92"
      >
        <HeartPulse className="h-4 w-4" /> Open my care
      </Link>
    );
  }
  if (role === "student") {
    return (
      <Link
        href="/learning"
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-92"
      >
        <GraduationCap className="h-4 w-4" /> Continue practice
      </Link>
    );
  }
  if (role === "admin") {
    return (
      <Link
        href="/admin"
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-92"
      >
        <ClipboardList className="h-4 w-4" /> Administration
      </Link>
    );
  }
  return (
    <Link
      href="/patients"
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-92"
    >
      <Users className="h-4 w-4" /> Patients & ADIME
    </Link>
  );
}
