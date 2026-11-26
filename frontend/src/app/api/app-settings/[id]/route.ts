import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { appSettings, userProfiles, users } from "@/lib/schema";

const UpdateSchema = z.object({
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
  key: z.string().optional(),
});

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
    support_whatsapp: row.supportWhatsapp,
    support_email: row.supportEmail,
    payment_instructions: row.paymentInstructions,
    privacy_notice: row.privacyNotice,
  };
}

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

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const denied = await assertAdmin(auth.userId);
    if (denied) return denied;

    const { id } = await params;
    const payload = UpdateSchema.parse(await request.json());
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
      .where(eq(appSettings.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return NextResponse.json(serialize(row));
  } catch (error) {
    return jsonError(error);
  }
}
