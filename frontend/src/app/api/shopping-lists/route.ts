import { and, desc, eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { serializeFood } from "@/lib/food-serialize";
import { isAdminUser } from "@/lib/patient-access";
import { buildShoppingListItems } from "@/lib/shopping-list";
import { foods, mealPlans, recipes, shoppingLists } from "@/lib/schema";
import type { FoodRecord, MealPlanItem, RecipeRecord } from "@/lib/nutrients";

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

const CreateSchema = z.object({
  meal_plan_id: z.string().min(1),
  title: z.string().optional(),
  notes: z.string().optional().nullable(),
});

async function loadPlanOwned(planId: string, email: string, admin: boolean) {
  const [plan] = await db
    .select()
    .from(mealPlans)
    .where(
      admin
        ? eq(mealPlans.id, planId)
        : and(
            eq(mealPlans.id, planId),
            sql`lower(${mealPlans.createdByEmail}) = ${email.toLowerCase()}`,
          ),
    )
    .limit(1);
  return plan ?? null;
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const mealPlanId = request.nextUrl.searchParams.get("meal_plan_id");
    if (!mealPlanId) {
      return NextResponse.json(
        { detail: "meal_plan_id is required" },
        { status: 400 },
      );
    }
    const plan = await loadPlanOwned(mealPlanId, auth.email, admin);
    if (!plan) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    const rows = await db
      .select()
      .from(shoppingLists)
      .where(eq(shoppingLists.mealPlanId, mealPlanId))
      .orderBy(desc(shoppingLists.updatedAt))
      .limit(1);
    return NextResponse.json({ items: rows.map(serialize) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const payload = CreateSchema.parse(await request.json());
    const plan = await loadPlanOwned(payload.meal_plan_id, auth.email, admin);
    if (!plan) {
      return NextResponse.json({ detail: "Meal plan not found" }, { status: 404 });
    }

    const foodRows = await db.select().from(foods);
    const recipeRows = await db.select().from(recipes);
    const foodRecords = foodRows.map(serializeFood) as unknown as FoodRecord[];
    const recipeRecords = recipeRows.map((row) => ({
      id: row.id,
      name: row.name,
      servings: row.servings,
      ingredients: row.ingredients,
    })) as unknown as RecipeRecord[];

    const items = buildShoppingListItems({
      meals: (plan.meals ?? []) as MealPlanItem[],
      foods: foodRecords,
      recipes: recipeRecords,
    });

    const [existing] = await db
      .select()
      .from(shoppingLists)
      .where(eq(shoppingLists.mealPlanId, plan.id))
      .orderBy(desc(shoppingLists.updatedAt))
      .limit(1);

    if (existing) {
      const [row] = await db
        .update(shoppingLists)
        .set({
          title:
            payload.title?.trim() ||
            existing.title ||
            `${plan.title} shopping list`,
          notes: payload.notes !== undefined ? payload.notes : existing.notes,
          items,
          updatedAt: new Date(),
        })
        .where(eq(shoppingLists.id, existing.id))
        .returning();
      return NextResponse.json(serialize(row));
    }

    const [row] = await db
      .insert(shoppingLists)
      .values({
        id: crypto.randomUUID(),
        mealPlanId: plan.id,
        title: payload.title?.trim() || `${plan.title} shopping list`,
        createdByEmail: auth.email.toLowerCase(),
        notes: payload.notes ?? null,
        items,
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
