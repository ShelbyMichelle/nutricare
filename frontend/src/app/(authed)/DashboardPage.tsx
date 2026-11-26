"use client";

import Link from "next/link";
import type { ComponentType, SVGProps } from "react";
import {
  ArrowRight,
  CalendarClock,
  ClipboardList,
  GraduationCap,
  Scale,
  Sparkles,
  Users,
  Utensils,
} from "lucide-react";
import StatCard from "@/components/dashboard/StatCard";
import TrendChart from "@/components/dashboard/TrendChart";
import { useWorkspace } from "@/hooks/useWorkspace";

const SAMPLE_WEIGHT = [
  { date: "Jun", weight: 61.4, bmi: 22.6 },
  { date: "Jul", weight: 60.2, bmi: 22.1 },
  { date: "Aug", weight: 59.1, bmi: 21.7 },
  { date: "Sep", weight: 58.6, bmi: 21.5 },
  { date: "Oct", weight: 57.9, bmi: 21.3 },
  { date: "Nov", weight: 58.4, bmi: 21.5 },
];

const SAMPLE_FOLLOWUPS = [
  {
    name: "Sample patient A",
    detail: "Diabetes review · MUAC & weight",
    when: "Today, 14:30",
  },
  {
    name: "Sample patient B",
    detail: "Paediatric growth follow-up",
    when: "Tomorrow, 09:00",
  },
  {
    name: "Sample patient C",
    detail: "Discharge counselling",
    when: "Thu, 11:15",
  },
];

type IconType = ComponentType<
  SVGProps<SVGSVGElement> & { strokeWidth?: number | string }
>;

export default function DashboardPage() {
  const { role, profile, subscription, roleMeta } = useWorkspace();
  const firstName = (profile?.full_name || "").split(" ")[0];
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active patients"
          value="12"
          icon={Users}
          hint="Sample workspace figures"
        />
        <StatCard
          label="Assessments this month"
          value="8"
          icon={ClipboardList}
          hint="ADIME records saved"
          tone="white"
        />
        <StatCard
          label="Follow-ups due"
          value="3"
          icon={CalendarClock}
          hint="Next: today 14:30"
          tone="white"
        />
        <StatCard
          label="Energy adequacy"
          value="87"
          unit="%"
          icon={Utensils}
          hint="Mean of latest reviews"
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
              Sample data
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

        <div className="space-y-4">
          <section className="surface p-5">
            <h2 className="text-[17px] font-semibold text-foreground">
              Upcoming follow-ups
            </h2>
            <ul className="mt-3 space-y-3">
              {SAMPLE_FOLLOWUPS.map((item) => (
                <li key={item.name} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-[11px] font-semibold text-primary">
                    {item.name.slice(-1)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-foreground">
                      {item.name}
                    </p>
                    <p className="truncate text-[11.5px] text-muted-foreground">
                      {item.detail}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-muted-foreground">
                    {item.when}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="surface p-5">
            <h2 className="text-[17px] font-semibold text-foreground">
              Jump back in
            </h2>
            <div className="mt-3 grid gap-2">
              <QuickLink to="/patients" icon={Users} label="Register a patient" />
              <QuickLink
                to="/formulas"
                icon={Scale}
                label="Open the formula library"
              />
              <QuickLink
                to="/foods"
                icon={Utensils}
                label="Search Malawi food data"
              />
              <QuickLink
                to="/learning"
                icon={GraduationCap}
                label="Practice with a simulated case"
              />
            </div>
          </section>
        </div>
      </div>
    </div>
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
        <Utensils className="h-4 w-4" /> Log today&apos;s food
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
  return (
    <Link
      href="/patients"
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-92"
    >
      <Users className="h-4 w-4" /> Patients & ADIME
    </Link>
  );
}
