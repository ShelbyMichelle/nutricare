"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, Info, Settings } from "lucide-react";
import PremiumGate from "@/components/PremiumGate";
import CarePlanSection from "@/components/portal/CarePlanSection";
import FoodLogSection from "@/components/portal/FoodLogSection";
import ProgressSection from "@/components/portal/ProgressSection";
import { asArray } from "@/hooks/usePatientRecords";
import { useWorkspace } from "@/hooks/useWorkspace";
import { api } from "@/lib/entities";
import { HEALTH_FOCUS_OPTIONS } from "@/lib/nav";
import type { CarePlan } from "@/lib/patient-types";

type EducationItem = {
  id: string;
  title?: string;
  summary?: string | null;
  audience?: string | null;
  condition?: string | null;
  status?: string | null;
};

type LinkedPatient = {
  id: string;
  patient_user_email?: string | null;
  baseline_height_cm?: number | null;
};

const FOCUS_TERMS: Record<string, string[]> = {
  diabetes: ["diabetes", "blood glucose", "blood sugar"],
  weight_loss: ["weight loss", "weight management", "overweight"],
  weight_gain: ["weight gain", "underweight", "healthy weight"],
  heart_health: ["heart", "hypertension", "blood pressure"],
  pregnancy: ["pregnancy", "maternal", "antenatal"],
  child_nutrition: ["child", "children", "infant", "complementary feeding"],
};

export default function PortalPage() {
  const { profile, user } = useWorkspace();
  const firstName = (profile?.full_name || user?.full_name || "").split(" ")[0];

  const plansQueryLocal = useQuery({
    queryKey: ["care-plans", user?.email],
    enabled: !!user,
    queryFn: async () =>
      asArray(
        await api.entities.CarePlan.filter({
          patient_user_email: user!.email,
        }),
      ) as CarePlan[],
  });
  const educationQuery = useQuery({
    queryKey: ["education"],
    queryFn: async () =>
      asArray(
        await api.entities.EducationalContent.list("-created_date"),
      ) as EducationItem[],
  });
  const linkedPatientQuery = useQuery({
    queryKey: ["patients", "self", user?.email],
    enabled: !!user,
    queryFn: async () =>
      asArray(await api.entities.Patient.list()) as LinkedPatient[],
  });

  const plan = (plansQueryLocal.data ?? []).find((p) => p.shared !== false);
  const targets = plan
    ? {
        energy: plan.energy_target_kcal,
        protein: plan.protein_target_g,
        fluid: plan.fluid_target_ml,
      }
    : null;
  const heightCm =
    (linkedPatientQuery.data ?? []).find(
      (p) =>
        (p.patient_user_email ?? "").toLowerCase() ===
        (user?.email ?? "").toLowerCase(),
    )?.baseline_height_cm ?? null;
  const articles = (educationQuery.data ?? [])
    .filter((c) => c.status === "published")
    .filter((c) => c.audience === "patient" || c.audience === "all")
    .filter((c) => {
      const focuses = profile?.health_focus ?? [];
      if (!focuses.length || focuses.includes("general_wellness")) return true;
      const condition = c.condition?.toLowerCase().trim();
      if (!condition) return true;
      return focuses.some((focus) =>
        focus === "other" ||
        (FOCUS_TERMS[focus] ?? []).some((term) => condition.includes(term)),
      );
    })
    .slice(0, 4);
  const focusLabel = (profile?.health_focus ?? [])
    .map((focus) =>
      focus === "other"
        ? profile?.health_focus_other || "Another health goal"
        : HEALTH_FOCUS_OPTIONS.find((item) => item.value === focus)?.label,
    )
    .filter(Boolean)
    .join(" · ");

  return (
    <PremiumGate title="Premium care portal">
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="label-xs">My care</p>
          <h1 className="mt-1 text-[26px] font-semibold leading-tight sm:text-[30px]">
            {firstName ? `Hello, ${firstName}` : "Hello"}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Your plan, your daily food and water log, and your progress — all in
            one place.
          </p>
        </div>
        <Link
          href="/settings"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-[12px] font-semibold text-primary"
        >
          <Settings className="h-3.5 w-3.5" /> Profile & privacy
        </Link>
      </header>

      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-accent/40 p-3.5 text-[12px] leading-relaxed text-primary">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          This is general nutrition information and your own care plan. It is
          not a diagnosis. Always follow your dietitian and clinic, and contact
          them if something changes.
        </p>
      </div>

      {focusLabel && (
        <section className="surface p-4">
          <p className="label-xs">Your health focus</p>
          <h2 className="mt-1 text-[15px] font-semibold">{focusLabel}</h2>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Your food log, progress tracking, care plan and related learning resources are ready below.
          </p>
        </section>
      )}

      <CarePlanSection />

      <FoodLogSection targets={targets} />

      <ProgressSection heightCm={heightCm} />

      <section className="surface p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold">
            <BookOpenCheck className="h-4 w-4 text-primary" /> Learn about food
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
          {articles.length === 0 && (
            <p className="text-[12px] text-muted-foreground">
              Patient articles will appear here once published.
            </p>
          )}
        </div>
      </section>
    </div>
    </PremiumGate>
  );
}
