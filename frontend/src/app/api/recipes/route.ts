import { asc, desc, inArray, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { isAdminUser } from "@/lib/patient-access";
import { recipes, retentionFactors, yieldFactors } from "@/lib/schema";

function selectedRetentionIds(ingredients: Array<Record<string, unknown>> | undefined) {
  return (ingredients ?? []).flatMap((ingredient) => Object.values(
    (ingredient.retention_factor_ids as Record<string, unknown> | undefined) ?? {},
  ).filter((id): id is string => typeof id === "string"));
}

function serialize(row: typeof recipes.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    purpose: row.purpose,
    servings: row.servings,
    cooking_yield_percent: row.cookingYieldPercent,
    cooking_method: row.cookingMethod,
    retains_cooking_liquid: row.retainsCookingLiquid,
    yield_factor_id: row.yieldFactorId,
    calculation_version: row.calculationVersion,
    final_weight_g: row.finalWeightG,
    retention_note: row.retentionNote,
    notes: row.notes,
    ingredients: row.ingredients,
    created_at: row.createdAt,
    created_date: row.createdAt.toISOString(),
    updated_at: row.updatedAt,
  };
}

const CreateSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  purpose: z.string().optional(),
  servings: z.number().optional(),
  cooking_yield_percent: z.number().optional(),
  cooking_method: z.string().optional(),
  retains_cooking_liquid: z.boolean().optional(),
  yield_factor_id: z.string().optional(),
  calculation_version: z.string().optional(),
  final_weight_g: z.number().optional(),
  retention_note: z.string().optional(),
  notes: z.string().optional(),
  ingredients: z.array(z.record(z.string(), z.unknown())).optional(),
});

export async function GET(request: NextRequest) {
  try {
  const auth = await requirePremiumRoute(request);
  if (isUnauthorizedResponse(auth)) return auth;
  const admin = await isAdminUser(auth.userId);
  const sort = request.nextUrl.searchParams.get("sort") ?? "name";
  const descending = sort.startsWith("-");
  const field = descending ? sort.slice(1) : sort;
  const column =
    field === "created_date" || field === "created_at"
      ? recipes.createdAt
      : recipes.name;
  const order = descending ? desc(column) : asc(column);
  const rows = await db.select().from(recipes)
    .where(admin ? undefined : sql`lower(${recipes.createdByEmail}) = ${auth.email.toLowerCase()}`)
    .orderBy(order);
  return NextResponse.json({ items: rows.map(serialize) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const payload = CreateSchema.parse(await request.json());
    if (payload.yield_factor_id) {
      const [factor] = await db.select({ status: yieldFactors.status }).from(yieldFactors).where(sql`${yieldFactors.id} = ${payload.yield_factor_id}`).limit(1);
      if (!factor || factor.status !== "approved") return NextResponse.json({ detail: "The selected yield factor is not approved." }, { status: 422 });
    }
    const retentionIds = selectedRetentionIds(payload.ingredients);
    if (retentionIds.length) {
      const rows = await db.select({ id: retentionFactors.id, status: retentionFactors.status }).from(retentionFactors).where(inArray(retentionFactors.id, retentionIds));
      if (rows.length !== new Set(retentionIds).size || rows.some((row) => row.status !== "approved")) return NextResponse.json({ detail: "Recipes can use only approved retention factors." }, { status: 422 });
    }
    const [row] = await db
      .insert(recipes)
      .values({
        id: crypto.randomUUID(),
        createdByEmail: auth.email.toLowerCase(),
        name: payload.name,
        description: payload.description,
        purpose: payload.purpose,
        servings: payload.servings,
        cookingYieldPercent: payload.cooking_yield_percent,
        cookingMethod: payload.cooking_method,
        retainsCookingLiquid: payload.retains_cooking_liquid,
        yieldFactorId: payload.yield_factor_id,
        calculationVersion: payload.calculation_version,
        finalWeightG: payload.final_weight_g,
        retentionNote: payload.retention_note,
        notes: payload.notes,
        ingredients: payload.ingredients ?? [],
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
