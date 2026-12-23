"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Check, Clock, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { plansQuery, useWorkspace } from "@/hooks/useWorkspace";
import { fmtDate, fmtMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

const FEATURE_MAP: Record<string, string> = {
  professional: "Full clinical workspace and ADIME",
  student: "Learning workspace and practice cases",
  patient: "Patient portal and progress tracking",
  clinic: "Clinic oversight and care team records",
};

export default function SubscriptionPage() {
  const { subscription, role } = useWorkspace();
  const [cycle, setCycle] = useState<"monthly" | "annual">("monthly");
  const plans = useQuery(plansQuery);
  const list = (plans.data ?? [])
    .filter((p) => p.active !== false)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const rolePlanKey = role === "clinic_admin" ? "clinic" : role;
  const rolePlan = list.find((p) => p.key === rolePlanKey);
  const includedFeatures = rolePlan?.premium_features?.length
    ? rolePlan.premium_features
    : [
        FEATURE_MAP[rolePlanKey] ?? "Full workspace access",
        "Formula library with worked examples",
        "Malawi food database and education library",
        "Printable reports and longitudinal charts",
      ];

  const status = subscription?.status ?? "none";
  const daysLeft = subscription?.days_left ?? 0;
  const trialLength =
    subscription?.trial_start && subscription?.trial_ends_at
      ? Math.max(
          1,
          Math.round(
            (new Date(subscription.trial_ends_at).getTime() -
              new Date(subscription.trial_start).getTime()) /
              86400000,
          ),
        )
      : 30;
  const pct =
    subscription?.status === "trialing"
      ? Math.max(0, Math.min(100, (daysLeft / trialLength) * 100))
      : 0;

  return (
    <div className="space-y-5">
      <header>
        <p className="label-xs">Subscription</p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight sm:text-[30px]">
          Plans & your trial
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Every new account starts with a full premium trial. After it ends,
          basic access continues and premium features pause until an
          administrator confirms your payment.
        </p>
      </header>

      <section className="surface overflow-hidden">
        <div className="bg-primary px-5 py-4 text-primary-foreground">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/15">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[14px] font-semibold">
                  {status === "trialing"
                    ? "Premium trial active"
                    : status === "active"
                      ? "Premium subscription active"
                      : "Basic access"}
                </p>
                <p className="text-[11.5px] text-primary-foreground/70">
                  {status === "trialing" &&
                    `${daysLeft} of ${trialLength} trial days remaining`}
                  {status === "active" &&
                    subscription?.current_period_end &&
                    `Paid until ${fmtDate(subscription.current_period_end)}`}
                  {status === "expired" &&
                    "Premium features are paused until a payment is approved"}
                  {status === "none" && "Finish setup to start your trial"}
                </p>
              </div>
            </div>
            <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
              <Clock className="h-3.5 w-3.5" /> No automatic charges
            </span>
          </div>
          {status === "trialing" && (
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-white"
                style={{ width: `${pct}%` }}
              />
            </div>
          )}
        </div>
        <div className="grid gap-3 p-5 sm:grid-cols-2">
          <div className="rounded-xl bg-accent/50 p-3.5">
            <p className="text-[10.5px] font-semibold uppercase tracking-wide text-primary/70">
              Included in premium
            </p>
            <ul className="mt-1.5 space-y-1 text-[12px] text-foreground">
              {includedFeatures.map((f) => (
                <li key={f}>• {f}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl bg-muted/70 p-3.5">
            <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
              After the trial
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed">
              You keep basic access: your account, formulas, food database and
              education. Patient records, ADIME workflow, reports and portal
              sharing are premium and resume as soon as a payment is approved.
            </p>
          </div>
        </div>
      </section>

      <div className="flex items-center justify-center gap-2">
        {(["monthly", "annual"] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCycle(c)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-[12px] font-semibold capitalize transition",
              cycle === c
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground",
            )}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {list.map((p) => {
          const price =
            cycle === "annual" ? p.annual_price : p.monthly_price;
          const isRolePlan =
            p.key === (role === "clinic_admin" ? "clinic" : role);
          return (
            <article
              key={p.id}
              className={cn(
                "surface flex flex-col p-5",
                isRolePlan && "ring-1 ring-primary/30",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-semibold">{p.name}</h2>
                  <p className="text-[11.5px] text-muted-foreground">
                    {p.audience}
                  </p>
                </div>
                {isRolePlan && (
                  <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase text-primary">
                    Your role
                  </span>
                )}
              </div>
              <p className="mt-3 font-display text-[24px] font-semibold text-primary">
                {price ? fmtMoney(price, p.currency ?? "MWK") : "Set by admin"}
                <span className="ml-1 text-[11.5px] font-medium text-muted-foreground">
                  / {cycle === "annual" ? "year" : "month"}
                </span>
              </p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">
                {p.description}
              </p>
              <ul className="mt-3 flex-1 space-y-1.5">
                {(p.features ?? []).map((f) => (
                  <li key={f} className="flex items-start gap-1.5 text-[12px]">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />{" "}
                    {f}
                  </li>
                ))}
              </ul>
              <Button asChild className="mt-4 w-full rounded-xl">
                <Link href={`/payment?plan=${p.key ?? ""}&cycle=${cycle}`}>
                  Choose this plan
                </Link>
              </Button>
            </article>
          );
        })}
        {list.length === 0 && (
          <p className="surface col-span-full p-6 text-center text-[13px] text-muted-foreground">
            Plans are being configured by the administrator. Prices are always
            set in the administration area, never in the app code.
          </p>
        )}
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-white p-4 text-[12px] leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          OfficialCare does not store card details and never charges you
          automatically. You pay by mobile money or bank transfer and an
          administrator verifies the payment before premium access is activated.
        </p>
      </div>
    </div>
  );
}
