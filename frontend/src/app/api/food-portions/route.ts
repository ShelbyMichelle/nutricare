import { asc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireAdminRoute, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { foodPortions } from "@/lib/schema";

const CreateSchema = z.object({
  food_id: z.string().min(1),
  food_name: z.string().optional(),
  measure: z.string().min(1),
  unit_type: z.string().optional(),
  grams: z.number().positive(),
  source: z.string().optional(),
  verified: z.boolean().optional(),
  label: z.string().optional(),
});

function serialize(row: typeof foodPortions.$inferSelect) {
  const measure = row.measure || row.label;
  return {
    id: row.id,
    food_id: row.foodId,
    food_name: row.foodName,
    label: measure,
    measure,
    unit_type: row.unitType,
    grams: row.grams,
    source: row.source,
    verified: row.verified,
    created_date: row.createdAt?.toISOString() ?? null,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireUserRoute(request);
  if (isUnauthorizedResponse(auth)) return auth;
  const foodId = request.nextUrl.searchParams.get("food_id");
  const rows = foodId
    ? await db
        .select()
        .from(foodPortions)
        .where(eq(foodPortions.foodId, foodId))
        .orderBy(asc(foodPortions.label))
    : await db.select().from(foodPortions).orderBy(asc(foodPortions.label));
  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const payload = CreateSchema.parse(await request.json());
    const measure = payload.measure.trim();
    const [row] = await db
      .insert(foodPortions)
      .values({
        id: crypto.randomUUID(),
        foodId: payload.food_id,
        foodName: payload.food_name,
        label: payload.label?.trim() || measure,
        measure,
        unitType: payload.unit_type,
        grams: payload.grams,
        source: payload.source,
        verified: payload.verified ?? false,
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
