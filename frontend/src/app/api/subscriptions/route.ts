import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { requireUserRoute, isUnauthorizedResponse } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { subscriptions } from "@/lib/schema";

function serialize(row: typeof subscriptions.$inferSelect) {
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

export async function GET(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;

    const userIdRaw = request.nextUrl.searchParams.get("user_id");
    const userId = userIdRaw ? Number(userIdRaw) : NaN;

    const rows = Number.isFinite(userId)
      ? await db
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.userId, userId))
          .orderBy(desc(subscriptions.createdAt))
          .limit(20)
      : await db
          .select()
          .from(subscriptions)
          .orderBy(desc(subscriptions.createdAt))
          .limit(500);

    return NextResponse.json({ items: rows.map(serialize) });
  } catch (error) {
    return jsonError(error);
  }
}
