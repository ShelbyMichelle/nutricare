// Entitlement rules shared by the server code and the interface.
// Pure functions only: the same rules decide what the UI shows and what the
// server grants, so a browser can never invent its own trial dates or price.

export const DAY_MS = 86_400_000;

export type PlanLike = {
  name?: string | null;
  monthly_price?: number | string | null;
  annual_price?: number | string | null;
  monthly_months?: number | string | null;
  annual_months?: number | string | null;
  currency?: string | null;
} | null;

export type SubscriptionLike = {
  status?: string | null;
  trial_ends_at?: string | null;
  current_period_end?: string | null;
} | null;

export type SubscriptionState = {
  status: string;
  days_left: number;
  premium: boolean;
  expired: boolean;
};

/** The trial window an administrator's setting produces, from the server clock. */
export function trialWindow(trialDays?: number | string | null, now = new Date()) {
  const configured = Number(trialDays);
  const days = Number.isFinite(configured) && configured > 0 ? configured : 30;
  const start = new Date(now);
  return {
    days,
    trial_start: start.toISOString(),
    trial_ends_at: new Date(start.getTime() + days * DAY_MS).toISOString(),
  };
}

/** The amount a plan charges for a billing cycle, or null when no price is configured. */
export function planAmount(plan: PlanLike, cycle: "monthly" | "annual") {
  if (!plan) return null;
  const price = Number(
    cycle === "annual" ? plan.annual_price : plan.monthly_price,
  );
  return Number.isFinite(price) && price > 0 ? price : null;
}

/** Months of access one payment buys, from the plan's administrator-set durations. */
export function planMonths(plan: PlanLike, cycle: "monthly" | "annual") {
  const configured = Number(
    cycle === "annual" ? plan?.annual_months : plan?.monthly_months,
  );
  if (Number.isFinite(configured) && configured > 0) return Math.round(configured);
  return cycle === "annual" ? 12 : 1;
}

export function addMonths(date: Date | string, months: number) {
  const d = new Date(date);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
}

/** Extends an unexpired period, otherwise starts a fresh one from now. */
export function periodEnd({
  currentPeriodEnd,
  months,
  now = new Date(),
}: {
  currentPeriodEnd?: string | null;
  months: number;
  now?: Date;
}) {
  const end = currentPeriodEnd ? new Date(currentPeriodEnd) : null;
  const base = end && end > now ? end : new Date(now);
  return addMonths(base, months).toISOString();
}

/** Effective status of a stored subscription: expired trials and periods stop granting premium. */
export function subscriptionState(
  raw: SubscriptionLike,
  now = new Date(),
): SubscriptionState {
  if (!raw) {
    return { status: "none", days_left: 0, premium: false, expired: false };
  }
  const nowMs = now.getTime();

  if (raw.status === "trialing") {
    const ends = raw.trial_ends_at ? new Date(raw.trial_ends_at).getTime() : 0;
    const expired = !ends || nowMs >= ends;
    const daysLeft = ends
      ? Math.max(0, Math.ceil((ends - nowMs) / DAY_MS))
      : 0;
    return {
      status: expired ? "expired" : "trialing",
      days_left: daysLeft,
      premium: !expired,
      expired,
    };
  }

  if (raw.status === "active") {
    const ends = raw.current_period_end
      ? new Date(raw.current_period_end).getTime()
      : 0;
    const expired = ends ? nowMs >= ends : false;
    return {
      status: expired ? "expired" : "active",
      days_left: 0,
      premium: !expired,
      expired,
    };
  }

  return {
    status: raw.status ?? "none",
    days_left: 0,
    premium: false,
    expired: raw.status === "expired",
  };
}
