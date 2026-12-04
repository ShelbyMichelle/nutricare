import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireAdminRoute, requireUserRoute } from "@/lib/auth-middleware";
import { writeAuditLog } from "@/lib/audit.server";
import { db } from "@/lib/db";
import {
  extractNutrients,
  foodUpdateValues,
  serializeFood,
} from "@/lib/food-serialize";
import { foods } from "@/lib/schema";
import { NUTRIENT_KEYS } from "@/lib/nutrients";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const auth = await requireUserRoute(request);
  if (isUnauthorizedResponse(auth)) return auth;
  const { id } = await params;
  const [row] = await db.select().from(foods).where(eq(foods.id, id)).limit(1);
  if (!row) {
    return NextResponse.json({ detail: "Food not found" }, { status: 404 });
  }
  return NextResponse.json(serializeFood(row));
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireAdminRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const payload = (await request.json()) as Record<string, unknown>;
    const changedNutrientKeys = NUTRIENT_KEYS.filter((key) => key in payload);
    const hasNutrientKeys = changedNutrientKeys.length > 0;

    let nutrients: Record<string, number | null> | undefined;
    let nutrientQualifiers: Record<string, unknown> | undefined;
    let nutrientOrigins: Record<string, unknown> | undefined;
    if (hasNutrientKeys) {
      const [existing] = await db
        .select()
        .from(foods)
        .where(eq(foods.id, id))
        .limit(1);
      nutrients = {
        ...(existing?.nutrients ?? {}),
        ...extractNutrients(payload),
      };

      nutrientQualifiers = { ...(existing?.nutrientQualifiers ?? {}) };
      nutrientOrigins = { ...(existing?.nutrientOrigins ?? {}) };
      for (const key of changedNutrientKeys) {
        const next = extractNutrients({ [key]: payload[key] })[key];
        const previous = existing?.nutrients?.[key];
        if (String(previous ?? "") !== String(next ?? "")) {
          delete nutrientQualifiers[key];
          delete nutrientOrigins[key];
          // These are duplicate API keys for the same table value.
          if (key === "carb_g" || key === "available_carbohydrate_g") {
            delete nutrientQualifiers.carb_g;
            delete nutrientQualifiers.available_carbohydrate_g;
            delete nutrientOrigins.carb_g;
            delete nutrientOrigins.available_carbohydrate_g;
          }
        }
      }
    }

    const values = foodUpdateValues(payload, nutrients);
    if (nutrientQualifiers) {
      values.nutrientQualifiers = {
        ...nutrientQualifiers,
        ...(payload.nutrient_qualifiers && typeof payload.nutrient_qualifiers === "object"
          ? payload.nutrient_qualifiers
          : {}),
      };
    }
    if (nutrientOrigins) {
      values.nutrientOrigins = {
        ...nutrientOrigins,
        ...(payload.nutrient_origins && typeof payload.nutrient_origins === "object"
          ? payload.nutrient_origins
          : {}),
      };
    }
    const [existing] = await db
      .select({
        verified: foods.verified,
        name: foods.name,
        foodCode: foods.foodCode,
      })
      .from(foods)
      .where(eq(foods.id, id))
      .limit(1);

    const [row] = await db
      .update(foods)
      .set(values)
      .where(eq(foods.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Food not found" }, { status: 404 });
    }

    if (
      payload.verified !== undefined &&
      Boolean(payload.verified) !== Boolean(existing?.verified)
    ) {
      await writeAuditLog({
        actorEmail: auth.email,
        actorRole: "admin",
        action: row.verified ? "food.verified" : "food.unverified",
        targetType: "FoodItem",
        targetLabel: row.foodCode || row.name,
        details: `${row.name} verification set to ${row.verified ? "verified" : "unverified"}`,
      });
    }

    return NextResponse.json(serializeFood(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const auth = await requireAdminRoute(_request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const deleted = await db.delete(foods).where(eq(foods.id, id)).returning();
    if (!deleted.length) {
      return NextResponse.json({ detail: "Food not found" }, { status: 404 });
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
