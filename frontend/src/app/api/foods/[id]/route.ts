import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import {
  extractNutrients,
  foodUpdateValues,
  serializeFood,
} from "@/lib/food-serialize";
import { foods } from "@/lib/schema";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const [row] = await db.select().from(foods).where(eq(foods.id, id)).limit(1);
  if (!row) {
    return NextResponse.json({ detail: "Food not found" }, { status: 404 });
  }
  return NextResponse.json(serializeFood(row));
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const payload = (await request.json()) as Record<string, unknown>;
    const hasNutrientKeys = Object.keys(payload).some((key) =>
      key.match(
        /^(energy_kcal|protein_g|carb_g|fat_g|fibre_g|iron_mg|zinc_mg|calcium_mg|vitamin_a_ug|vitamin_c_mg|folate_ug|sodium_mg)$/,
      ),
    );

    let nutrients: Record<string, number | null> | undefined;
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
    }

    const values = foodUpdateValues(payload, nutrients);
    const [row] = await db
      .update(foods)
      .set(values)
      .where(eq(foods.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Food not found" }, { status: 404 });
    }
    return NextResponse.json(serializeFood(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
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
