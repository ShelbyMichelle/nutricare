/**
 * Plans, prices and entitlements (pure: no database, usable in tests and the
 * browser). Prices and plan contents follow the original app as the owner last
 * set them (14 Dec 2026): MWK per month, annual = 12 months less 15%, every new
 * account gets 30 days at Organisation level. The owner can change prices,
 * discount, trial length, seats and payment accounts in Admin > Billing settings.
 */

export const PLANS = ["FREE", "STARTER", "PROFESSIONAL", "ORGANISATION", "ENTERPRISE"] as const;
export type Plan = (typeof PLANS)[number];
export type Interval = "MONTHLY" | "ANNUAL";
export type Method = "AIRTEL_MONEY" | "TNM_MPAMBA" | "BANK_TRANSFER" | "PAYCHANGU";

export const RANK: Record<Plan, number> = { FREE: 0, STARTER: 1, PROFESSIONAL: 2, ORGANISATION: 3, ENTERPRISE: 4 };

export const PLAN_INFO: Record<Plan, { name: string; who: string; features: string[]; quote?: boolean }> = {
  FREE: { name: "Free", who: "Students, trainees and anyone exploring OfficialCare", features: ["Adult and child assessments", "Child formulas, labs and medicines, Knowledge hub", "Food search and 24-hour recall", "Three education topics (pregnancy, complementary feeding, diarrhoea)"] },
  STARTER: { name: "Starter", who: "Individual dietitians and nutritionists", features: ["Everything in Free", "Meal plans", "The full education library and diagnosis library"] },
  PROFESSIONAL: { name: "Professional", who: "Clinics and small hospitals", features: ["Everything in Starter", "Staff accounts for your team (seats)"] },
  ORGANISATION: { name: "Organisation", who: "NGOs, hospitals and multi-site organisations", features: ["Everything in Professional"] },
  ENTERPRISE: { name: "Enterprise", who: "International NGOs, government departments and hospital networks", features: ["Everything in Organisation", "Negotiated seats and facilities, training and support"], quote: true },
};

/** Features that need a paid plan: key -> minimum plan. Everything else is available on Free. */
export const FEATURES = {
  mealPlan: ["STARTER", "Meal plans"],
  educationFull: ["STARTER", "The full education and diagnosis library"],
  staff: ["PROFESSIONAL", "Staff accounts (more than one member)"],
} as const satisfies Record<string, readonly [Plan, string]>;
export type Feature = keyof typeof FEATURES;

/** Education topics open on the Free plan (as in the original). */
export const FREE_TOPICS = ["prg", "cf", "dia"];

export const METHOD_LABEL: Record<Method, string> = {
  AIRTEL_MONEY: "Airtel Money", TNM_MPAMBA: "TNM Mpamba", BANK_TRANSFER: "Bank transfer (NBM)", PAYCHANGU: "Pay online (PayChangu: mobile money or card)",
};

export interface BillingConfig {
  pricesMwk: Partial<Record<Plan, number>>;
  annualDiscountPct: number;
  trialDays: number;
  seats: Partial<Record<Plan, number>>;
  accounts: Partial<Record<Exclude<Method, "PAYCHANGU">, { number: string; name: string }>>;
}

/**
 * Defaults. Prices and payment accounts are those set in the original app.
 * Seats per plan are NEW in this edition: the values below are starting points
 * for the owner to confirm in Admin > Billing settings.
 */
export const DEFAULT_CONFIG: BillingConfig = {
  pricesMwk: { FREE: 0, STARTER: 10000, PROFESSIONAL: 50000, ORGANISATION: 150000 },
  annualDiscountPct: 15,
  trialDays: 30,
  seats: { FREE: 1, STARTER: 1, PROFESSIONAL: 5, ORGANISATION: 25, ENTERPRISE: 100 },
  accounts: {
    AIRTEL_MONEY: { number: "+265992587360", name: "Apatsa Kabondo" },
    TNM_MPAMBA: { number: "+265883241810", name: "Apatsa Kabondo" },
    BANK_TRANSFER: { number: "1008224737", name: "Apatsa Kabondo" },
  },
};
export const TRIAL_PLAN: Plan = "ORGANISATION";

/**
 * OfficialCare is free for everyone (owner's decision, 21 Dec 2026): every
 * person and organisation has every feature, with no plans, trials or seat
 * limits. People may support the app voluntarily on the Support page, and that
 * unlocks nothing. The plans, payments and admin code below stays in place but
 * is switched off by this flag; set it to false to bring paid plans back.
 */
export const FREE_FOR_EVERYONE = true;
/** Seat number reported while the app is free for everyone (no limit is applied). */
export const OPEN_SEATS = 100_000;

/** Price in MWK for one period. Annual = 12 months less the discount, rounded to the nearest kwacha. */
export function priceMwk(cfg: BillingConfig, plan: Plan, interval: Interval): number | null {
  const m = cfg.pricesMwk[plan];
  if (m == null) return null;
  return interval === "MONTHLY" ? m : Math.round(m * 12 * (1 - cfg.annualDiscountPct / 100));
}

export interface SubscriptionLike {
  plan: Plan;
  status: "TRIAL" | "ACTIVE" | "CANCELLED";
  seats: number;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
}

export interface Entitlement {
  /** The plan whose features are available now. */
  plan: Plan;
  source: "trial" | "paid" | "free" | "open";
  /** Active members allowed. */
  seats: number;
  /** When the current access ends (trial or paid period), or null on Free. */
  endsAt: Date | null;
  daysLeft: number | null;
  /** The paid plan or trial that ended most recently, for the "expired" notice. */
  expired: { plan: Plan; at: Date } | null;
}

const DAY = 86_400_000;

/** What a workspace may use at `now`. Access never extends without a verified payment. */
export function entitlementOf(sub: SubscriptionLike | null, now: Date, kind: "PERSONAL" | "ORGANISATION", cfg: BillingConfig = DEFAULT_CONFIG, open: boolean = FREE_FOR_EVERYONE): Entitlement {
  if (open) return { plan: "ENTERPRISE", source: "open", seats: OPEN_SEATS, endsAt: null, daysLeft: null, expired: null };
  const freeSeats = 1;
  const days = (d: Date) => Math.max(0, Math.ceil((+d - +now) / DAY));
  if (!sub) return { plan: "FREE", source: "free", seats: freeSeats, endsAt: null, daysLeft: null, expired: null };
  if (sub.status === "ACTIVE" && sub.currentPeriodEnd && sub.currentPeriodEnd > now) {
    return { plan: sub.plan, source: "paid", seats: kind === "PERSONAL" ? 1 : sub.seats, endsAt: sub.currentPeriodEnd, daysLeft: days(sub.currentPeriodEnd), expired: null };
  }
  if (sub.status === "TRIAL" && sub.trialEndsAt && sub.trialEndsAt > now) {
    return { plan: TRIAL_PLAN, source: "trial", seats: kind === "PERSONAL" ? 1 : cfg.seats[TRIAL_PLAN] ?? 1, endsAt: sub.trialEndsAt, daysLeft: days(sub.trialEndsAt), expired: null };
  }
  const endedAt = sub.status === "ACTIVE" ? sub.currentPeriodEnd : sub.status === "TRIAL" ? sub.trialEndsAt : null;
  return { plan: "FREE", source: "free", seats: freeSeats, endsAt: null, daysLeft: null, expired: endedAt ? { plan: sub.status === "TRIAL" ? TRIAL_PLAN : sub.plan, at: endedAt } : null };
}

export const allows = (e: Pick<Entitlement, "plan">, f: Feature) => RANK[e.plan] >= RANK[FEATURES[f][0]];

/** Adds whole calendar months in UTC (31 Jan + 1 month = 28/29 Feb). */
export function addMonthsUtc(d: Date, n: number): Date {
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + n, day = d.getUTCDate();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, last), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds()));
}

/**
 * The period a newly verified payment pays for. Renewing the same plan before
 * it ends adds time after the current end; a new or different plan starts now.
 */
export function periodFor(sub: SubscriptionLike | null, plan: Plan, interval: Interval, now: Date): { start: Date; end: Date } {
  const sameActive = sub && sub.status === "ACTIVE" && sub.plan === plan && sub.currentPeriodEnd && sub.currentPeriodEnd > now;
  const start = sameActive ? sub!.currentPeriodEnd! : now;
  return { start, end: addMonthsUtc(start, interval === "ANNUAL" ? 12 : 1) };
}

/** Plans a workspace kind can order. Organisation-level plans need an organisation. */
export function orderablePlans(kind: "PERSONAL" | "ORGANISATION"): Plan[] {
  return kind === "PERSONAL" ? ["STARTER"] : ["PROFESSIONAL", "ORGANISATION"];
}
