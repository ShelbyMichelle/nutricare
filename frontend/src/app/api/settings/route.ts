import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { appSettings, userProfiles, users } from "@/lib/schema";

const DEFAULTS = {
  trial_days: 30,
  currency: "MWK",
  airtel_number: "0992587360",
  tnm_number: "0883241810",
  bank_name: "National Bank of Malawi",
  bank_account: "1008224737",
  support_whatsapp: "0992587360",
  support_email: "apatsakabondo87@gmail.com",
  payment_instructions: "",
  privacy_notice: "",
};

function serialize(row: typeof appSettings.$inferSelect) {
  return {
    id: row.id,
    key: row.key,
    trial_days: row.trialDays,
    currency: row.currency,
    airtel_number: row.airtelNumber,
    tnm_number: row.tnmNumber,
    bank_name: row.bankName,
    bank_account: row.bankAccount,
    support_whatsapp: row.supportWhatsapp ?? DEFAULTS.support_whatsapp,
    support_email: row.supportEmail ?? DEFAULTS.support_email,
    payment_instructions: row.paymentInstructions ?? "",
    privacy_notice: row.privacyNotice ?? "",
  };
}

const UpsertSchema = z.object({
  key: z.string().optional(),
  trial_days: z.coerce.number().optional(),
  currency: z.string().optional(),
  airtel_number: z.string().nullable().optional(),
  tnm_number: z.string().nullable().optional(),
  bank_name: z.string().nullable().optional(),
  bank_account: z.string().nullable().optional(),
  support_whatsapp: z.string().nullable().optional(),
  support_email: z.string().nullable().optional(),
  payment_instructions: z.string().nullable().optional(),
  privacy_notice: z.string().nullable().optional(),
});

async function assertAdmin(userId: number) {
  const [account] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (account?.role === "admin") return;
  const [profile] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);
  if (profile?.roleSelected !== "admin") {
    return NextResponse.json(
      { detail: "Administrator access only" },
      { status: 403 },
    );
  }
}

export async function GET() {
  const [row] = await db
    .select()
    .from(appSettings)
    .where(eq(appSettings.key, "global"))
    .limit(1);

  if (!row) {
    return NextResponse.json(DEFAULTS);
  }
  // Migrate legacy default support number to the owner-requested WhatsApp line.
  if (row.supportWhatsapp === "0883241810") {
    const [updated] = await db
      .update(appSettings)
      .set({ supportWhatsapp: DEFAULTS.support_whatsapp })
      .where(eq(appSettings.id, row.id))
      .returning();
    return NextResponse.json(serialize(updated ?? row));
  }
  return NextResponse.json(serialize(row));
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const denied = await assertAdmin(auth.userId);
    if (denied) return denied;

    const payload = UpsertSchema.parse(await request.json());
    const [row] = await db
      .insert(appSettings)
      .values({
        id: crypto.randomUUID(),
        key: payload.key ?? "global",
        trialDays: payload.trial_days ?? DEFAULTS.trial_days,
        currency: payload.currency ?? DEFAULTS.currency,
        airtelNumber: payload.airtel_number ?? DEFAULTS.airtel_number,
        tnmNumber: payload.tnm_number ?? DEFAULTS.tnm_number,
        bankName: payload.bank_name ?? DEFAULTS.bank_name,
        bankAccount: payload.bank_account ?? DEFAULTS.bank_account,
        supportWhatsapp:
          payload.support_whatsapp ?? DEFAULTS.support_whatsapp,
        supportEmail: payload.support_email ?? DEFAULTS.support_email,
        paymentInstructions: payload.payment_instructions ?? "",
        privacyNotice: payload.privacy_notice ?? "",
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const denied = await assertAdmin(auth.userId);
    if (denied) return denied;

    const payload = UpsertSchema.parse(await request.json());
    const [existing] = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.key, "global"))
      .limit(1);

    if (!existing) {
      const [created] = await db
        .insert(appSettings)
        .values({
          id: crypto.randomUUID(),
          key: "global",
          trialDays: payload.trial_days ?? DEFAULTS.trial_days,
          currency: payload.currency ?? DEFAULTS.currency,
          airtelNumber: payload.airtel_number ?? DEFAULTS.airtel_number,
          tnmNumber: payload.tnm_number ?? DEFAULTS.tnm_number,
          bankName: payload.bank_name ?? DEFAULTS.bank_name,
          bankAccount: payload.bank_account ?? DEFAULTS.bank_account,
          supportWhatsapp:
            payload.support_whatsapp ?? DEFAULTS.support_whatsapp,
          supportEmail: payload.support_email ?? DEFAULTS.support_email,
          paymentInstructions: payload.payment_instructions ?? "",
          privacyNotice: payload.privacy_notice ?? "",
        })
        .returning();
      return NextResponse.json(serialize(created), { status: 201 });
    }

    const [row] = await db
      .update(appSettings)
      .set({
        ...(payload.trial_days !== undefined
          ? { trialDays: payload.trial_days }
          : {}),
        ...(payload.currency !== undefined
          ? { currency: payload.currency }
          : {}),
        ...(payload.airtel_number !== undefined
          ? { airtelNumber: payload.airtel_number }
          : {}),
        ...(payload.tnm_number !== undefined
          ? { tnmNumber: payload.tnm_number }
          : {}),
        ...(payload.bank_name !== undefined
          ? { bankName: payload.bank_name }
          : {}),
        ...(payload.bank_account !== undefined
          ? { bankAccount: payload.bank_account }
          : {}),
        ...(payload.support_whatsapp !== undefined
          ? { supportWhatsapp: payload.support_whatsapp }
          : {}),
        ...(payload.support_email !== undefined
          ? { supportEmail: payload.support_email }
          : {}),
        ...(payload.payment_instructions !== undefined
          ? { paymentInstructions: payload.payment_instructions }
          : {}),
        ...(payload.privacy_notice !== undefined
          ? { privacyNotice: payload.privacy_notice }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(appSettings.id, existing.id))
      .returning();

    return NextResponse.json(serialize(row));
  } catch (error) {
    return jsonError(error);
  }
}
