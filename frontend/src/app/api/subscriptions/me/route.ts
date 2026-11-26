import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { readRequestUser } from "@/lib/request-user";
import { subscriptions } from "@/lib/schema";
import { subscriptionState } from "@/lib/subscription-rules";

export async function GET(request: NextRequest) {
  try {
    const claims = await readRequestUser(request);
    if (!claims) {
      return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
    }

    const [row] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, claims.userId))
      .orderBy(desc(subscriptions.updatedAt))
      .limit(1);

    if (!row) {
      return NextResponse.json(null);
    }

    const state = subscriptionState({
      status: row.status,
      trial_ends_at: row.trialEndsAt?.toISOString() ?? null,
      current_period_end: row.currentPeriodEnd?.toISOString() ?? null,
    });

    return NextResponse.json({
      id: row.id,
      user_id: row.userId,
      user_email: row.userEmail,
      plan_key: row.planKey,
      status: state.status,
      days_left: state.days_left,
      premium: state.premium,
      expired: state.expired,
      billing_cycle: row.billingCycle,
      trial_start: row.trialStart?.toISOString() ?? null,
      trial_ends_at: row.trialEndsAt?.toISOString() ?? null,
      current_period_end: row.currentPeriodEnd?.toISOString() ?? null,
      created_date: row.createdAt.toISOString(),
    });
  } catch (error) {
    return jsonError(error);
  }
}
