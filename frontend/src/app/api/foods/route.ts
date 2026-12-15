import { asc, desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireAdminRoute, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import {
  extractNutrients,
  foodInsertValues,
  serializeFood,
} from "@/lib/food-serialize";
import { ensureMafoodsFoods } from "@/lib/mafoods-ensure";
import { foods } from "@/lib/schema";

const CreateSchema = z
  .object({
    name: z.string().min(1),
  })
  .passthrough();

export async function GET(request: NextRequest) {
  const auth = await requireUserRoute(request);
  if (isUnauthorizedResponse(auth)) return auth;
  await ensureMafoodsFoods();
  const sort = request.nextUrl.searchParams.get("sort") ?? "name";
  const rows = await db
    .select()
    .from(foods)
    .orderBy(sort.startsWith("-") ? desc(foods.name) : asc(foods.name));
  return NextResponse.json({ items: rows.map(serializeFood) });
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const payload = CreateSchema.parse(await request.json()) as Record<
      string,
      unknown
    >;
    const nutrients = extractNutrients(payload);
    const [row] = await db
      .insert(foods)
      .values(foodInsertValues(crypto.randomUUID(), payload, nutrients))
      .returning();
    return NextResponse.json(serializeFood(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
