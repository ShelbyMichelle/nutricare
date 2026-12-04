/**
 * Server-side subscription / payment actions.
 *
 * Replaces Base44 `createServerFn` handlers. Call these from Next.js route
 * handlers after `requireUser(request)`. Amounts, trial windows and status
 * transitions stay on the server.
 */

import { eq, inArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import {
  serializeAssessment,
  serializeDiagnosis,
  serializeEvaluation,
  serializeIntervention,
  serializeMonitoring,
} from "@/lib/adime-serialize";
import { writeAuditLog } from "@/lib/audit.server";
import { db } from "@/lib/db";
import {
  serializeAppointment,
  serializeCarePlan,
  serializePatient,
} from "@/lib/patient-serialize";
import {
  appSettings,
  appointments,
  assessments,
  auditLogs,
  carePlans,
  dataRequests,
  dietaryAssessments,
  evaluations,
  foodLogs,
  hydrationLogs,
  interventions,
  mfaFactors,
  monitoringRecords,
  nutritionDiagnoses,
  patients,
  paymentSubmissions,
  plans,
  subscriptions,
  userProfiles,
  users,
  weightLogs,
  type PaymentSubmission,
  type Subscription,
} from "@/lib/schema";
import {
  periodEnd,
  planAmount,
  planMonths,
  trialWindow,
} from "@/lib/subscription-rules";

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

function fail(status: number, message: string): never {
  throw new HttpError(status, message);
}

export const SubmitManualPaymentSchema = z.object({
  plan_key: z.enum(["professional", "student", "patient", "clinic"]),
  billing_cycle: z.enum(["monthly", "annual"]),
  method: z.enum(["airtel_money", "tnm_mpamba", "bank_transfer"]),
  payer_name: z.string().max(120).optional(),
  transaction_reference: z.string().min(3).max(64),
  paid_on: z.string().max(20).optional(),
  user_note: z.string().max(300).optional(),
});

export const ApprovePaymentSchema = z.object({
  payment_id: z.string().min(1).max(64),
  note: z.string().max(500).optional(),
});

export const RejectPaymentSchema = z.object({
  payment_id: z.string().min(1).max(64),
  note: z.string().min(3).max(500),
});

function serializeSubscription(row: Subscription) {
  return {
    id: row.id,
    user_id: row.userId,
    user_email: row.userEmail,
    plan_key: row.planKey,
    status: row.status,
    billing_cycle: row.billingCycle,
    trial_start: row.trialStart?.toISOString() ?? null,
    trial_ends_at: row.trialEndsAt?.toISOString() ?? null,
    current_period_end: row.currentPeriodEnd?.toISOString() ?? null,
    activated_by: row.activatedBy,
    activated_at: row.activatedAt?.toISOString() ?? null,
    notes: row.notes,
    created_date: row.createdAt.toISOString(),
  };
}

function serializePayment(row: PaymentSubmission) {
  return {
    id: row.id,
    user_id: row.userId,
    user_email: row.userEmail,
    payer_name: row.payerName,
    plan_key: row.planKey,
    billing_cycle: row.billingCycle,
    amount: row.amount,
    currency: row.currency,
    method: row.method,
    account_number: row.accountNumber,
    transaction_reference: row.transactionReference,
    paid_on: row.paidOn,
    user_note: row.userNote,
    status: row.status,
    reviewed_by: row.reviewedBy,
    reviewed_at: row.reviewedAt?.toISOString() ?? null,
    review_note: row.reviewNote,
    created_date: row.createdAt.toISOString(),
  };
}

async function getPlan(key: string) {
  if (!key) return null;
  const [row] = await db.select().from(plans).where(eq(plans.key, key)).limit(1);
  if (!row) return null;
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    monthly_price: row.monthlyPrice,
    annual_price: row.annualPrice,
    monthly_months: row.monthlyMonths,
    annual_months: row.annualMonths,
    currency: row.currency,
  };
}

async function getSettings() {
  const [row] = await db
    .select()
    .from(appSettings)
    .where(eq(appSettings.key, "global"))
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    trial_days: row.trialDays,
    currency: row.currency,
    airtel_number: row.airtelNumber,
    tnm_number: row.tnmNumber,
    bank_name: row.bankName,
    bank_account: row.bankAccount,
    support_whatsapp: row.supportWhatsapp,
    support_email: row.supportEmail,
    payment_instructions: row.paymentInstructions,
    privacy_notice: row.privacyNotice,
  };
}

async function getProfile(userId: number) {
  const [row] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);
  return row ?? null;
}

async function assertAdmin(userId: number) {
  const [account] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (account?.role === "admin") {
    return getProfile(userId);
  }
  const profile = await getProfile(userId);
  if (profile?.roleSelected !== "admin") {
    fail(403, "Only a platform administrator can do this.");
  }
  return profile;
}

/**
 * Start the one-time premium trial for the signed-in account.
 * Trial dates and length are computed on the server from the administrator's
 * setting, so a browser cannot choose its own trial window. Runs once per user.
 */
export async function startTrial(user: {
  userId: number;
  email: string;
}) {
  const [existing] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, user.userId))
    .limit(1);
  if (existing) {
    return {
      subscription: serializeSubscription(existing),
      created: false as const,
    };
  }

  const settings = await getSettings();
  const { days, trial_start, trial_ends_at } = trialWindow(settings?.trial_days);
  const profile = await getProfile(user.userId);
  const role = profile?.roleSelected ?? "professional";

  const [subscription] = await db
    .insert(subscriptions)
    .values({
      id: crypto.randomUUID(),
      userId: user.userId,
      userEmail: user.email,
      planKey: role === "clinic_admin" ? "clinic" : role,
      status: "trialing",
      trialStart: new Date(trial_start),
      trialEndsAt: new Date(trial_ends_at),
    })
    .returning();

  return {
    subscription: serializeSubscription(subscription),
    created: true as const,
    days,
  };
}

/**
 * Record a manual payment as pending.
 * The amount always comes from the plan stored in the database, never from the
 * browser, and the status is forced to pending.
 */
export async function submitManualPayment(
  user: { userId: number; email: string },
  raw: z.infer<typeof SubmitManualPaymentSchema>,
) {
  const data = SubmitManualPaymentSchema.parse(raw);
  const plan = await getPlan(data.plan_key);
  if (!plan) fail(400, "Choose one of the configured plans.");

  const amount = planAmount(plan, data.billing_cycle);
  if (amount == null) {
    fail(
      400,
      "This plan has no price configured yet, so it cannot be paid for. Contact support.",
    );
  }

  const reference = data.transaction_reference.trim();
  const [duplicate] = await db
    .select()
    .from(paymentSubmissions)
    .where(eq(paymentSubmissions.transactionReference, reference))
    .limit(1);
  if (duplicate) {
    fail(
      409,
      "That transaction reference has already been submitted. Check your submissions below.",
    );
  }

  const settings = await getSettings();
  const account =
    data.method === "airtel_money"
      ? settings?.airtel_number
      : data.method === "tnm_mpamba"
        ? settings?.tnm_number
        : settings?.bank_account;

  const [dbUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, user.userId))
    .limit(1);

  const [submission] = await db
    .insert(paymentSubmissions)
    .values({
      id: crypto.randomUUID(),
      userId: user.userId,
      userEmail: user.email,
      payerName:
        (data.payer_name ?? "").trim() ||
        dbUser?.fullName ||
        user.email,
      planKey: data.plan_key,
      billingCycle: data.billing_cycle,
      amount,
      currency: plan.currency ?? settings?.currency ?? "MWK",
      method: data.method,
      accountNumber: account ?? "",
      transactionReference: reference,
      paidOn: data.paid_on || new Date().toISOString().slice(0, 10),
      userNote: (data.user_note ?? "").trim(),
      status: "pending",
    })
    .returning();

  return {
    ok: true as const,
    id: submission.id,
    amount,
    currency: submission.currency,
  };
}

/**
 * Approve a manual payment and activate or extend the subscription.
 * Administrator-only.
 */
export async function approvePayment(
  admin: { userId: number; email: string },
  raw: z.infer<typeof ApprovePaymentSchema>,
) {
  await assertAdmin(admin.userId);
  const data = ApprovePaymentSchema.parse(raw);

  const [payment] = await db
    .select()
    .from(paymentSubmissions)
    .where(eq(paymentSubmissions.id, data.payment_id))
    .limit(1);
  if (!payment) fail(404, "Payment submission not found.");
  if (payment.status !== "pending") {
    fail(409, "This submission has already been reviewed.");
  }

  const plan = await getPlan(payment.planKey);
  const price = planAmount(
    plan,
    payment.billingCycle as "monthly" | "annual",
  );
  if (price != null && Number(payment.amount ?? 0) + 0.5 < price) {
    fail(
      400,
      `The submitted amount (${payment.amount ?? 0}) is below the ${plan?.name ?? payment.planKey} price (${price}). Check the money received before approving.`,
    );
  }

  const months = planMonths(
    plan,
    payment.billingCycle as "monthly" | "annual",
  );
  const [current] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, payment.userId))
    .limit(1);
  const now = new Date();
  const newPeriodEnd = periodEnd({
    currentPeriodEnd: current?.currentPeriodEnd?.toISOString() ?? null,
    months,
    now,
  });

  let subscription: Subscription;
  if (current) {
    const [updated] = await db
      .update(subscriptions)
      .set({
        status: "active",
        planKey: payment.planKey,
        billingCycle: payment.billingCycle ?? "monthly",
        currentPeriodEnd: new Date(newPeriodEnd),
        activatedBy: admin.email,
        activatedAt: now,
        notes: data.note ?? "",
        updatedAt: now,
      })
      .where(eq(subscriptions.id, current.id))
      .returning();
    subscription = updated;
  } else {
    const [created] = await db
      .insert(subscriptions)
      .values({
        id: crypto.randomUUID(),
        userId: payment.userId,
        userEmail: payment.userEmail,
        planKey: payment.planKey,
        status: "active",
        billingCycle: payment.billingCycle ?? "monthly",
        currentPeriodEnd: new Date(newPeriodEnd),
        activatedBy: admin.email,
        activatedAt: now,
        notes: data.note ?? "",
      })
      .returning();
    subscription = created;
  }

  await db
    .update(paymentSubmissions)
    .set({
      status: "approved",
      reviewedBy: admin.email,
      reviewedAt: now,
      reviewNote: data.note ?? "",
    })
    .where(eq(paymentSubmissions.id, payment.id));

  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorEmail: admin.email,
    actorRole: "admin",
    action: "payment.approved",
    targetType: "PaymentSubmission",
    targetLabel: payment.transactionReference,
    details: `${payment.userEmail} · ${payment.planKey} · ${payment.amount} ${payment.currency ?? "MWK"} · ${months} month(s) · access until ${newPeriodEnd.slice(0, 10)}`,
  });

  return {
    ok: true as const,
    subscription: serializeSubscription(subscription),
    periodEnd: newPeriodEnd,
    months,
  };
}

export async function rejectPayment(
  admin: { userId: number; email: string },
  raw: z.infer<typeof RejectPaymentSchema>,
) {
  await assertAdmin(admin.userId);
  const data = RejectPaymentSchema.parse(raw);

  const [payment] = await db
    .select()
    .from(paymentSubmissions)
    .where(eq(paymentSubmissions.id, data.payment_id))
    .limit(1);
  if (!payment) fail(404, "Payment submission not found.");
  if (payment.status !== "pending") {
    fail(409, "This submission has already been reviewed.");
  }

  await db
    .update(paymentSubmissions)
    .set({
      status: "rejected",
      reviewedBy: admin.email,
      reviewedAt: new Date(),
      reviewNote: data.note,
    })
    .where(eq(paymentSubmissions.id, payment.id));

  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorEmail: admin.email,
    actorRole: "admin",
    action: "payment.rejected",
    targetType: "PaymentSubmission",
    targetLabel: payment.transactionReference,
    details: data.note,
  });

  return { ok: true as const };
}

/** Everything the signed-in account has stored about itself, as a JSON download. */
export async function exportMyData(user: {
  userId: number;
  email: string;
}) {
  const email = user.email.toLowerCase().trim();
  const [dbUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, user.userId))
    .limit(1);
  const profile = await getProfile(user.userId);
  const userSubs = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, user.userId));
  const payments = await db
    .select()
    .from(paymentSubmissions)
    .where(eq(paymentSubmissions.userId, user.userId));

  const [
    foodLogRows,
    waterLogRows,
    weightLogRows,
    carePlanRows,
    appointmentRows,
    dataRequestRows,
    mfaRows,
    ownedPatients,
  ] = await Promise.all([
    db.select().from(foodLogs).where(sql`lower(${foodLogs.userEmail}) = ${email}`),
    db
      .select()
      .from(hydrationLogs)
      .where(sql`lower(${hydrationLogs.userEmail}) = ${email}`),
    db.select().from(weightLogs).where(sql`lower(${weightLogs.userEmail}) = ${email}`),
    db
      .select()
      .from(carePlans)
      .where(sql`lower(${carePlans.patientUserEmail}) = ${email}`),
    db
      .select()
      .from(appointments)
      .where(
        or(
          sql`lower(${appointments.patientUserEmail}) = ${email}`,
          inArray(
            appointments.patientId,
            db
              .select({ id: patients.id })
              .from(patients)
              .where(sql`lower(${patients.dietitianEmail}) = ${email}`),
          ),
        ),
      ),
    db
      .select()
      .from(dataRequests)
      .where(sql`lower(${dataRequests.userEmail}) = ${email}`),
    db
      .select({
        id: mfaFactors.id,
        method: mfaFactors.method,
        phoneHint: mfaFactors.phoneHint,
        enabled: mfaFactors.enabled,
        createdAt: mfaFactors.createdAt,
      })
      .from(mfaFactors)
      .where(eq(mfaFactors.userId, user.userId)),
    db
      .select()
      .from(patients)
      .where(
        or(
          sql`lower(${patients.dietitianEmail}) = ${email}`,
          sql`lower(${patients.patientUserEmail}) = ${email}`,
        ),
      ),
  ]);

  const patientIds = ownedPatients.map((p) => p.id);
  const [
    assessmentRows,
    diagnosisRows,
    interventionRows,
    monitoringRows,
    evaluationRows,
    dietaryRows,
  ] =
    patientIds.length === 0
      ? [[], [], [], [], [], []]
      : await Promise.all([
          db.select().from(assessments).where(inArray(assessments.patientId, patientIds)),
          db
            .select()
            .from(nutritionDiagnoses)
            .where(inArray(nutritionDiagnoses.patientId, patientIds)),
          db
            .select()
            .from(interventions)
            .where(inArray(interventions.patientId, patientIds)),
          db
            .select()
            .from(monitoringRecords)
            .where(inArray(monitoringRecords.patientId, patientIds)),
          db.select().from(evaluations).where(inArray(evaluations.patientId, patientIds)),
          db
            .select()
            .from(dietaryAssessments)
            .where(inArray(dietaryAssessments.patientId, patientIds)),
        ]);

  // Also include care plans the clinician authored for owned patients.
  const clinicianCarePlans =
    patientIds.length === 0
      ? []
      : await db
          .select()
          .from(carePlans)
          .where(inArray(carePlans.patientId, patientIds));

  const carePlanById = new Map(
    [...carePlanRows, ...clinicianCarePlans].map((row) => [row.id, row]),
  );

  await writeAuditLog({
    actorEmail: user.email,
    action: "account.export",
    targetType: "User",
    targetLabel: user.email,
    details: `patients=${ownedPatients.length}; food_logs=${foodLogRows.length}`,
  });

  return {
    exported_at: new Date().toISOString(),
    account: {
      email: user.email,
      full_name: dbUser?.fullName ?? null,
      email_verified: dbUser?.emailVerified ?? null,
      role: dbUser?.role ?? null,
      created_at: dbUser?.createdAt?.toISOString?.() ?? null,
    },
    profile: profile
      ? [
          {
            id: profile.id,
            user_id: profile.userId,
            user_email: profile.userEmail,
            role_selected: profile.roleSelected,
            full_name: profile.fullName,
            phone: profile.phone,
            clinic_id: profile.clinicId,
            clinic_name: profile.clinicName,
            district: profile.district,
            health_focus: profile.healthFocus,
            health_focus_other: profile.healthFocusOther,
            consent_privacy: profile.consentPrivacy,
          },
        ]
      : [],
    subscription: userSubs.map(serializeSubscription),
    payment_submissions: payments.map(serializePayment),
    mfa_factors: mfaRows.map((row) => ({
      id: row.id,
      method: row.method,
      phone_hint: row.phoneHint,
      enabled: row.enabled,
      created_at: row.createdAt.toISOString(),
    })),
    food_logs: foodLogRows.map((row) => ({
      id: row.id,
      user_email: row.userEmail,
      log_date: row.logDate,
      meal: row.meal,
      food_name: row.foodName,
      amount_g: row.amountG,
      energy_kcal: row.energyKcal,
      protein_g: row.proteinG,
      created_at: row.createdAt.toISOString(),
    })),
    water_logs: waterLogRows.map((row) => ({
      id: row.id,
      user_email: row.userEmail,
      log_date: row.logDate,
      volume_ml: row.volumeMl,
      created_at: row.createdAt.toISOString(),
    })),
    weight_logs: weightLogRows.map((row) => ({
      id: row.id,
      user_email: row.userEmail,
      log_date: row.logDate,
      weight_kg: row.weightKg,
      created_at: row.createdAt.toISOString(),
    })),
    care_plans: [...carePlanById.values()].map(serializeCarePlan),
    appointments: appointmentRows.map(serializeAppointment),
    data_requests: dataRequestRows.map((row) => ({
      id: row.id,
      user_email: row.userEmail,
      type: row.type,
      message: row.message,
      status: row.status,
      handled_by: row.handledBy,
      handled_at: row.handledAt?.toISOString() ?? null,
      created_at: row.createdAt.toISOString(),
    })),
    patients: ownedPatients.map(serializePatient),
    assessments: assessmentRows.map(serializeAssessment),
    nutrition_diagnoses: diagnosisRows.map(serializeDiagnosis),
    interventions: interventionRows.map(serializeIntervention),
    monitoring_records: monitoringRows.map(serializeMonitoring),
    evaluations: evaluationRows.map(serializeEvaluation),
    dietary_assessments: dietaryRows.map((row) => ({
      id: row.id,
      patient_id: row.patientId,
      method: row.method,
      recall_date: row.recallDate,
      entries: row.entries,
      frequency_notes: row.frequencyNotes,
      reference_standard_id: row.referenceStandardId,
      reference_name: row.referenceName,
      reference_source: row.referenceSource,
      assumptions: row.assumptions,
      notes: row.notes,
      recorded_by: row.recordedBy,
      created_at: row.createdAt.toISOString(),
      updated_at: row.updatedAt.toISOString(),
    })),
  };
}
