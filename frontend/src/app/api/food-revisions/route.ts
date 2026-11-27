import { asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireAdminRoute, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { foodRevisions } from "@/lib/schema";

const CreateSchema = z.object({
  food_id: z.string().min(1),
  food_name: z.string().optional(),
  food_code: z.string().optional().nullable(),
  changed_by_email: z.string().optional().nullable(),
  change_note: z.string().optional().nullable(),
  previous: z
    .array(
      z.object({
        key: z.string().optional(),
        label: z.string(),
        unit: z.string().optional(),
        value: z.unknown().nullable().default(null),
      }),
    )
    .optional()
    .default([]),
  dataset_edition: z.string().optional().nullable(),
  dataset_version: z.string().optional().nullable(),
});

function serialize(row: typeof foodRevisions.$inferSelect) {
  return {
    id: row.id,
    food_id: row.foodId,
    food_name: row.foodName,
    food_code: row.foodCode,
    changed_by_email: row.changedByEmail,
    change_note: row.changeNote,
    previous: row.previous ?? [],
    dataset_edition: row.datasetEdition,
    dataset_version: row.datasetVersion,
    created_date: row.createdAt?.toISOString() ?? null,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireUserRoute(request);
  if (isUnauthorizedResponse(auth)) return auth;
  const foodId = request.nextUrl.searchParams.get("food_id");
  const sort = request.nextUrl.searchParams.get("sort") ?? "-created_date";
  const limitRaw = request.nextUrl.searchParams.get("limit");
  const limit = limitRaw ? Math.min(Number(limitRaw) || 20, 100) : 50;

  const order =
    sort.startsWith("-") || sort.includes("created")
      ? desc(foodRevisions.createdAt)
      : asc(foodRevisions.createdAt);

  const rows = foodId
    ? await db
        .select()
        .from(foodRevisions)
        .where(eq(foodRevisions.foodId, foodId))
        .orderBy(order)
        .limit(limit)
    : await db.select().from(foodRevisions).orderBy(order).limit(limit);

  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(foodRevisions)
      .values({
        id: crypto.randomUUID(),
        foodId: payload.food_id,
        foodName: payload.food_name,
        foodCode: payload.food_code ?? undefined,
        changedByEmail: auth.email,
        changeNote: payload.change_note ?? undefined,
        previous: payload.previous,
        datasetEdition: payload.dataset_edition ?? undefined,
        datasetVersion: payload.dataset_version ?? undefined,
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
