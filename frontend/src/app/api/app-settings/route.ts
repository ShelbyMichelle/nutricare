import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { appSettings, userProfiles, users } from "@/lib/schema";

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

const CreateSchema = z.object({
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

export async function GET(request: NextRequest) {
  const key = request.nextUrl.searchParams.get("key");
  const rows = key
    ? await db.select().from(appSettings).where(eq(appSettings.key, key)).limit(5)
    : await db.select().from(appSettings).limit(20);
  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const denied = await assertAdmin(auth.userId);
    if (denied) return denied;

    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(appSettings)
      .values({
        id: crypto.randomUUID(),
        key: payload.key ?? "global",
        trialDays: payload.trial_days ?? 30,
        currency: payload.currency ?? "MWK",
        airtelNumber: payload.airtel_number,
        tnmNumber: payload.tnm_number,
        bankName: payload.bank_name,
        bankAccount: payload.bank_account,
        supportWhatsapp: payload.support_whatsapp,
        supportEmail: payload.support_email,
        paymentInstructions: payload.payment_instructions,
        privacyNotice: payload.privacy_notice,
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
