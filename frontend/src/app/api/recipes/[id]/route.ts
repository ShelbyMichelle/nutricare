import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { recipes } from "@/lib/schema";

function serialize(row: typeof recipes.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    purpose: row.purpose,
    servings: row.servings,
    cooking_yield_percent: row.cookingYieldPercent,
    final_weight_g: row.finalWeightG,
    retention_note: row.retentionNote,
    notes: row.notes,
    ingredients: row.ingredients,
    created_at: row.createdAt,
    created_date: row.createdAt.toISOString(),
    updated_at: row.updatedAt,
  };
}

const UpdateSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  purpose: z.string().nullable().optional(),
  servings: z.number().nullable().optional(),
  cooking_yield_percent: z.number().nullable().optional(),
  final_weight_g: z.number().nullable().optional(),
  retention_note: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  ingredients: z.array(z.record(z.string(), z.unknown())).optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const [row] = await db
    .select()
    .from(recipes)
    .where(eq(recipes.id, id))
    .limit(1);
  if (!row) {
    return NextResponse.json({ detail: "Not found" }, { status: 404 });
  }
  return NextResponse.json(serialize(row));
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const payload = UpdateSchema.parse(await request.json());
    const [row] = await db
      .update(recipes)
      .set({
        ...(payload.name !== undefined ? { name: payload.name } : {}),
        ...(payload.description !== undefined
          ? { description: payload.description }
          : {}),
        ...(payload.purpose !== undefined ? { purpose: payload.purpose } : {}),
        ...(payload.servings !== undefined
          ? { servings: payload.servings }
          : {}),
        ...(payload.cooking_yield_percent !== undefined
          ? { cookingYieldPercent: payload.cooking_yield_percent }
          : {}),
        ...(payload.final_weight_g !== undefined
          ? { finalWeightG: payload.final_weight_g }
          : {}),
        ...(payload.retention_note !== undefined
          ? { retentionNote: payload.retention_note }
          : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        ...(payload.ingredients !== undefined
          ? { ingredients: payload.ingredients }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(recipes.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return NextResponse.json(serialize(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  await db.delete(recipes).where(eq(recipes.id, id));
  return new NextResponse(null, { status: 204 });
}
