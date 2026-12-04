import { and, eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { isAdminUser } from "@/lib/patient-access";
import { mealPlans, shoppingLists } from "@/lib/schema";

const UpdateSchema = z.object({
  title: z.string().min(1).optional(),
  notes: z.string().optional().nullable(),
});

function serialize(row: typeof shoppingLists.$inferSelect) {
  return {
    id: row.id,
    meal_plan_id: row.mealPlanId,
    title: row.title,
    created_by_email: row.createdByEmail,
    notes: row.notes,
    items: row.items,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const { id } = await params;
    const payload = UpdateSchema.parse(await request.json());

    const [list] = await db
      .select()
      .from(shoppingLists)
      .where(eq(shoppingLists.id, id))
      .limit(1);
    if (!list) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }

    const [plan] = await db
      .select({ id: mealPlans.id })
      .from(mealPlans)
      .where(
        admin
          ? eq(mealPlans.id, list.mealPlanId)
          : and(
              eq(mealPlans.id, list.mealPlanId),
              sql`lower(${mealPlans.createdByEmail}) = ${auth.email.toLowerCase()}`,
            ),
      )
      .limit(1);
    if (!plan) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }

    const [row] = await db
      .update(shoppingLists)
      .set({
        ...(payload.title !== undefined ? { title: payload.title } : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        updatedAt: new Date(),
      })
      .where(eq(shoppingLists.id, id))
      .returning();
    return NextResponse.json(serialize(row));
  } catch (error) {
    return jsonError(error);
  }
}
