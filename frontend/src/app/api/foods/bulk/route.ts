import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import {
  extractNutrients,
  foodInsertValues,
  serializeFood,
} from "@/lib/food-serialize";
import { foods } from "@/lib/schema";

const BulkSchema = z.array(z.record(z.string(), z.unknown())).min(1);

export async function POST(request: NextRequest) {
  try {
    const items = BulkSchema.parse(await request.json());
    const values = items.map((payload) => {
      if (!payload.name || !String(payload.name).trim()) {
        throw new Error("Every food row needs a name");
      }
      return foodInsertValues(
        crypto.randomUUID(),
        payload,
        extractNutrients(payload),
      );
    });

    const rows = await db.insert(foods).values(values).returning();
    return NextResponse.json(
      { items: rows.map(serializeFood) },
      { status: 201 },
    );
  } catch (error) {
    return jsonError(error);
  }
}
