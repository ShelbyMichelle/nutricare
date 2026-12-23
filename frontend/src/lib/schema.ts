import {
  boolean,
  doublePrecision,
  integer,
  index,
  jsonb,
  primaryKey,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  hashedPassword: text("hashed_password"),
  fullName: text("full_name"),
  googleId: text("google_id").unique(),
  avatarUrl: text("avatar_url"),
  emailVerified: boolean("email_verified").notNull().default(true),
  /** Platform access: "user" | "admin" (separate from workspace role_selected). */
  role: text("role").notNull().default("user"),
  /** Bumped on password reset/change so existing JWTs stop verifying. */
  sessionVersion: integer("session_version").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const emailVerificationCodes = pgTable("email_verification_codes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  codeHash: text("code_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("email_verification_codes_user_id_idx").on(table.userId)]);

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Enrolled MFA factors — at most one totp and one sms per user. */
export const mfaFactors = pgTable("mfa_factors", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  /** "totp" | "sms" */
  method: text("method").notNull(),
  /** Base32 TOTP secret (totp only). */
  secret: text("secret"),
  /** E.164 phone (sms only). */
  phoneE164: text("phone_e164"),
  /** Masked display hint, e.g. +265 *** **12 */
  phoneHint: text("phone_hint"),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Short-lived MFA challenge sessions (sign-in verify, forced enroll, or manage).
 * Raw token is shown to the client once; only the hash is stored.
 */
export const mfaChallenges = pgTable("mfa_challenges", {
  id: serial("id").primaryKey(),
  tokenHash: text("token_hash").notNull().unique(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  /** "sign_in" | "manage" | "enroll" */
  purpose: text("purpose").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  /** Pending TOTP secret while setting up authenticator. */
  pendingTotpSecret: text("pending_totp_secret"),
  /** Pending E.164 phone while setting up SMS. */
  pendingPhone: text("pending_phone"),
  /** After manage verify, challenge may be elevated for factor CRUD. */
  managementGranted: boolean("management_granted").notNull().default(false),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const mfaOtpCodes = pgTable("mfa_otp_codes", {
  id: serial("id").primaryKey(),
  challengeId: integer("challenge_id")
    .notNull()
    .references(() => mfaChallenges.id, { onDelete: "cascade" }),
  codeHash: text("code_hash").notNull(),
  /** "sign_in" | "setup" | "proof" */
  purpose: text("purpose").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const mfaTrustedDevices = pgTable("mfa_trusted_devices", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const foods = pgTable("foods", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  englishName: text("english_name"),
  foodCode: text("food_code"),
  localNames: text("local_names"),
  regionalNames: text("regional_names"),
  foodGroup: text("food_group").default("other"),
  preparationState: text("preparation_state").default("not_stated"),
  description: text("description"),
  ediblePortionPercent: doublePrecision("edible_portion_percent"),
  densityGPerMl: doublePrecision("density_g_per_ml"),
  householdMeasure: text("household_measure"),
  servingSizeG: doublePrecision("serving_size_g"),
  provenance: text("provenance").default("local_extension"),
  dataQuality: text("data_quality").default("user_entered"),
  datasetEdition: text("dataset_edition"),
  datasetVersion: text("dataset_version"),
  source: text("source"),
  sourceUrl: text("source_url"),
  reference: text("reference"),
  year: integer("year"),
  seasonality: text("seasonality"),
  marketPriceMwkPerKg: doublePrecision("market_price_mwk_per_kg"),
  marketPriceSource: text("market_price_source"),
  marketPriceDate: text("market_price_date"),
  notes: text("notes"),
  imageUrl: text("image_url"),
  imageCredit: text("image_credit"),
  verified: boolean("verified").notNull().default(false),
  verifiedBy: text("verified_by"),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  revision: integer("revision").notNull().default(1),
  nutrients: jsonb("nutrients").$type<Record<string, number | null>>().default({}),
  nutrientQualifiers: jsonb("nutrient_qualifiers")
    .$type<Record<string, { marker: "uncertain" | "assumed" | "quality_check"; raw_value: string }>>()
    .notNull()
    .default({}),
  nutrientOrigins: jsonb("nutrient_origins")
    .$type<Record<string, "malawi_analytical" | "borrowed">>()
    .notNull()
    .default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const foodPortions = pgTable("food_portions", {
  id: text("id").primaryKey(),
  foodId: text("food_id")
    .notNull()
    .references(() => foods.id, { onDelete: "cascade" }),
  foodName: text("food_name"),
  label: text("label").notNull(),
  measure: text("measure"),
  unitType: text("unit_type"),
  grams: doublePrecision("grams").notNull(),
  source: text("source"),
  verified: boolean("verified").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const foodRevisions = pgTable("food_revisions", {
  id: text("id").primaryKey(),
  foodId: text("food_id")
    .notNull()
    .references(() => foods.id, { onDelete: "cascade" }),
  foodName: text("food_name"),
  foodCode: text("food_code"),
  changedByEmail: text("changed_by_email"),
  changeNote: text("change_note"),
  previous: jsonb("previous")
    .$type<Array<{ key?: string; label: string; unit?: string; value: unknown }>>()
    .default([]),
  datasetEdition: text("dataset_edition"),
  datasetVersion: text("dataset_version"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: text("id").primaryKey(),
  actorEmail: text("actor_email"),
  actorRole: text("actor_role"),
  action: text("action").notNull(),
  targetType: text("target_type"),
  targetLabel: text("target_label"),
  details: text("details"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const referenceStandards = pgTable("reference_standards", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  appliesTo: text("applies_to"),
  source: text("source").notNull(),
  sourceUrl: text("source_url"),
  notes: text("notes"),
  values: jsonb("values")
    .$type<Array<{ key: string; amount: number; unit?: string }>>()
    .notNull()
    .default([]),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const clinics = pgTable(
  "clinics",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    district: text("district"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("clinics_normalized_name_uidx").on(table.normalizedName)],
);

export const clinicMemberships = pgTable(
  "clinic_memberships",
  {
    id: text("id").primaryKey(),
    clinicId: text("clinic_id")
      .notNull()
      .references(() => clinics.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("clinician"),
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("clinic_memberships_clinic_user_uidx").on(
      table.clinicId,
      table.userId,
    ),
    index("clinic_memberships_user_id_idx").on(table.userId),
    index("clinic_memberships_clinic_id_idx").on(table.clinicId),
  ],
);

export const userProfiles = pgTable("user_profiles", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  userEmail: text("user_email").notNull(),
  roleSelected: text("role_selected").notNull().default("professional"),
  fullName: text("full_name"),
  phone: text("phone"),
  clinicId: text("clinic_id"),
  clinicName: text("clinic_name"),
  district: text("district"),
  professionalTitle: text("professional_title"),
  licenseNumber: text("license_number"),
  supervisorName: text("supervisor_name"),
  consentPrivacy: boolean("consent_privacy").notNull().default(false),
  consentDate: text("consent_date"),
  consentVersion: text("consent_version"),
  onboarded: boolean("onboarded").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const appSettings = pgTable("app_settings", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique().default("global"),
  trialDays: integer("trial_days").notNull().default(30),
  currency: text("currency").notNull().default("MWK"),
  airtelNumber: text("airtel_number"),
  tnmNumber: text("tnm_number"),
  bankName: text("bank_name"),
  bankAccount: text("bank_account"),
  supportWhatsapp: text("support_whatsapp"),
  supportEmail: text("support_email"),
  paymentInstructions: text("payment_instructions"),
  privacyNotice: text("privacy_notice"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const dataRequests = pgTable("data_requests", {
  id: text("id").primaryKey(),
  userEmail: text("user_email").notNull(),
  type: text("type").notNull(),
  message: text("message"),
  status: text("status").notNull().default("open"),
  handledBy: text("handled_by"),
  handledAt: timestamp("handled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const educationalContent = pgTable("educational_content", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  audience: text("audience").notNull().default("patient"),
  category: text("category"),
  condition: text("condition"),
  summary: text("summary"),
  body: text("body").notNull(),
  referencesText: text("references"),
  status: text("status").notNull().default("draft"),
  reviewedBy: text("reviewed_by"),
  reviewDate: text("review_date"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const plans = pgTable("plans", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  audience: text("audience"),
  description: text("description"),
  monthlyPrice: doublePrecision("monthly_price"),
  annualPrice: doublePrecision("annual_price"),
  monthlyMonths: integer("monthly_months").default(1),
  annualMonths: integer("annual_months").default(12),
  currency: text("currency").default("MWK"),
  features: jsonb("features").$type<string[]>().notNull().default([]),
  premiumFeatures: jsonb("premium_features")
    .$type<string[]>()
    .notNull()
    .default([]),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const subscriptions = pgTable("subscriptions", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  userEmail: text("user_email").notNull(),
  planKey: text("plan_key").notNull(),
  status: text("status").notNull().default("none"),
  billingCycle: text("billing_cycle"),
  trialStart: timestamp("trial_start", { withTimezone: true }),
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  activatedBy: text("activated_by"),
  activatedAt: timestamp("activated_at", { withTimezone: true }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const paymentSubmissions = pgTable("payment_submissions", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  userEmail: text("user_email").notNull(),
  payerName: text("payer_name"),
  planKey: text("plan_key").notNull(),
  billingCycle: text("billing_cycle").notNull(),
  amount: doublePrecision("amount").notNull(),
  currency: text("currency").notNull().default("MWK"),
  method: text("method").notNull(),
  accountNumber: text("account_number"),
  transactionReference: text("transaction_reference").notNull().unique(),
  paidOn: text("paid_on"),
  userNote: text("user_note"),
  status: text("status").notNull().default("pending"),
  reviewedBy: text("reviewed_by"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewNote: text("review_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const recipes = pgTable("recipes", {
  id: text("id").primaryKey(),
  createdByEmail: text("created_by_email"),
  name: text("name").notNull(),
  description: text("description"),
  purpose: text("purpose").default("general"),
  servings: doublePrecision("servings").default(1),
  cookingYieldPercent: doublePrecision("cooking_yield_percent"),
  cookingMethod: text("cooking_method"),
  retainsCookingLiquid: boolean("retains_cooking_liquid"),
  yieldFactorId: text("yield_factor_id"),
  calculationVersion: text("calculation_version"),
  finalWeightG: doublePrecision("final_weight_g"),
  retentionNote: text("retention_note"),
  notes: text("notes"),
  ingredients: jsonb("ingredients")
    .$type<Array<Record<string, unknown>>>()
    .notNull()
    .default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Published or measured recipe-level changes in finished weight. Values are
 * decimals: 0.8 represents a finished weight of 80% of raw weight. */
export const yieldFactors = pgTable("yield_factors", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  factor: doublePrecision("factor").notNull(),
  foodId: text("food_id").references(() => foods.id, { onDelete: "set null" }),
  foodGroup: text("food_group"),
  cookingMethod: text("cooking_method").notNull(),
  source: text("source").notNull(),
  sourceVersion: text("source_version").notNull(),
  sourceReference: text("source_reference"),
  status: text("status").notNull().default("draft"),
  reviewedBy: text("reviewed_by"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Nutrient-specific cooking retention values. A record cannot affect a recipe
 * until a qualified reviewer changes its status to approved. */
export const retentionFactors = pgTable("retention_factors", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  nutrientCode: text("nutrient_code").notNull(),
  factor: doublePrecision("factor").notNull(),
  foodId: text("food_id").references(() => foods.id, { onDelete: "set null" }),
  foodGroup: text("food_group"),
  cookingMethod: text("cooking_method").notNull(),
  retainsCookingLiquid: boolean("retains_cooking_liquid"),
  source: text("source").notNull(),
  sourceVersion: text("source_version").notNull(),
  sourceReference: text("source_reference"),
  status: text("status").notNull().default("draft"),
  reviewedBy: text("reviewed_by"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type PathwayDaySlot = {
  slot: string;
  energy: number;
  roles?: Array<{ group: string; share: number }>;
};

export type PathwayDayTemplate = {
  day: number;
  slots: PathwayDaySlot[];
};

export type PathwayFoodGroupRules = {
  required?: string[];
  prefer?: string[];
  avoid?: string[];
};

export type PathwayNutrientCap = {
  min?: number;
  max?: number;
};

export type PathwayFlags = {
  low_sodium?: boolean;
  soft_texture?: boolean;
  high_energy?: boolean;
  [key: string]: boolean | undefined;
};

export const conditionPathways = pgTable("condition_pathways", {
  id: text("id").primaryKey(),
  moduleKey: text("module_key").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  active: boolean("active").notNull().default(true),
  dayCount: integer("day_count").notNull().default(1),
  dayTemplates: jsonb("day_templates")
    .$type<PathwayDayTemplate[]>()
    .notNull()
    .default([]),
  foodGroupRules: jsonb("food_group_rules")
    .$type<PathwayFoodGroupRules>()
    .notNull()
    .default({}),
  nutrientCaps: jsonb("nutrient_caps")
    .$type<Record<string, PathwayNutrientCap>>()
    .notNull()
    .default({}),
  flags: jsonb("flags").$type<PathwayFlags>().notNull().default({}),
  notes: text("notes"),
  createdByEmail: text("created_by_email"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const mealPlans = pgTable("meal_plans", {
  id: text("id").primaryKey(),
  createdByEmail: text("created_by_email"),
  title: text("title").notNull(),
  purpose: text("purpose").default("general"),
  pathwayId: text("pathway_id"),
  dayCount: integer("day_count").notNull().default(1),
  targetEnergyKcal: doublePrecision("target_energy_kcal"),
  targetProteinG: doublePrecision("target_protein_g"),
  status: text("status").notNull().default("draft"),
  reviewedBy: text("reviewed_by"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewNote: text("review_note"),
  notes: text("notes"),
  meals: jsonb("meals")
    .$type<Array<Record<string, unknown>>>()
    .notNull()
    .default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type ShoppingListItem = {
  food_id?: string | null;
  name: string;
  total_g: number;
  estimated_cost_mwk?: number | null;
  sources?: string[];
};

export const shoppingLists = pgTable("shopping_lists", {
  id: text("id").primaryKey(),
  mealPlanId: text("meal_plan_id").notNull(),
  title: text("title").notNull(),
  createdByEmail: text("created_by_email"),
  notes: text("notes"),
  items: jsonb("items")
    .$type<ShoppingListItem[]>()
    .notNull()
    .default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type EmailVerificationCode = typeof emailVerificationCodes.$inferSelect;
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type NewPasswordResetToken = typeof passwordResetTokens.$inferInsert;
export type MfaFactor = typeof mfaFactors.$inferSelect;
export type MfaChallenge = typeof mfaChallenges.$inferSelect;
export type MfaOtpCode = typeof mfaOtpCodes.$inferSelect;
export type MfaTrustedDevice = typeof mfaTrustedDevices.$inferSelect;
export type Food = typeof foods.$inferSelect;
export type FoodPortion = typeof foodPortions.$inferSelect;
export type FoodRevision = typeof foodRevisions.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type ReferenceStandard = typeof referenceStandards.$inferSelect;
export type UserProfile = typeof userProfiles.$inferSelect;
export type ClinicRow = typeof clinics.$inferSelect;
export type ClinicMembershipRow = typeof clinicMemberships.$inferSelect;
export type AppSettings = typeof appSettings.$inferSelect;
export type DataRequestRow = typeof dataRequests.$inferSelect;
export type EducationalContentRow = typeof educationalContent.$inferSelect;
export type Plan = typeof plans.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type PaymentSubmission = typeof paymentSubmissions.$inferSelect;
export type RecipeRow = typeof recipes.$inferSelect;
export type ConditionPathwayRow = typeof conditionPathways.$inferSelect;
export type MealPlanRow = typeof mealPlans.$inferSelect;
export type ShoppingListRow = typeof shoppingLists.$inferSelect;

/**
 * Anonymous usage counts for the public impact page: month + tool + total only.
 * No user, device, place or value is stored.
 */
export const usageCounts = pgTable(
  "usage_counts",
  {
    month: text("month").notNull(),
    tool: text("tool").notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.month, table.tool] })],
);
