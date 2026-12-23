import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import {
  isUnauthorizedResponse,
  requireUserRoute,
} from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import type { TokenPayload } from "@/lib/jwt";
import { subscriptions } from "@/lib/schema";
import { subscriptionState } from "@/lib/subscription-rules";
import { FREE_FOR_EVERYONE } from "@/lib/free";

export function premiumRequiredJson(
  detail = "Premium subscription required",
) {
  return NextResponse.json(
    { detail, code: "PREMIUM_REQUIRED" },
    { status: 403 },
  );
}

/** Latest subscription entitlement for a user (trialing/active → premium). */
export async function getUserPremiumState(userId: number) {
  if (FREE_FOR_EVERYONE) {
    return { premium: true, expired: false, status: "free", days_left: 0, row: null };
  }
  const [row] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .orderBy(desc(subscriptions.updatedAt))
    .limit(1);

  if (!row) {
    return {
      premium: false,
      expired: true,
      status: "none",
      days_left: 0,
      row: null,
    };
  }

  const state = subscriptionState({
    status: row.status,
    trial_ends_at: row.trialEndsAt?.toISOString() ?? null,
    current_period_end: row.currentPeriodEnd?.toISOString() ?? null,
  });

  return { ...state, row };
}

/**
 * Authenticated + premium (active trial or paid period). No role bypass —
 * platform admins must also hold entitlement for clinical APIs.
 */
export async function requirePremiumRoute(
  request: NextRequest,
): Promise<TokenPayload | NextResponse> {
  const auth = await requireUserRoute(request);
  if (isUnauthorizedResponse(auth)) return auth;

  const state = await getUserPremiumState(auth.userId);
  if (!state.premium) {
    return premiumRequiredJson();
  }
  return auth;
}
