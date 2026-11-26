import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { requireUserRoute, isUnauthorizedResponse } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { paymentSubmissions } from "@/lib/schema";

function serialize(row: typeof paymentSubmissions.$inferSelect) {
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

export async function GET(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;

    const limitRaw = request.nextUrl.searchParams.get("limit");
    const limit = limitRaw ? Math.min(Number(limitRaw) || 100, 500) : 200;
    const userEmail = request.nextUrl.searchParams.get("user_email");

    const rows = userEmail
      ? await db
          .select()
          .from(paymentSubmissions)
          .where(eq(paymentSubmissions.userEmail, userEmail))
          .orderBy(desc(paymentSubmissions.createdAt))
          .limit(limit)
      : await db
          .select()
          .from(paymentSubmissions)
          .orderBy(desc(paymentSubmissions.createdAt))
          .limit(limit);

    return NextResponse.json({ items: rows.map(serialize) });
  } catch (error) {
    return jsonError(error);
  }
}
