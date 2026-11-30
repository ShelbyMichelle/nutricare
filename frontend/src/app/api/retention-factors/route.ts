import { asc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { isAdminUser } from "@/lib/patient-access";
import { retentionFactors } from "@/lib/schema";

const Schema = z.object({
  name: z.string().min(1), nutrient_code: z.string().min(1), factor: z.number().min(0).max(1), food_id: z.string().optional(),
  food_group: z.string().optional(), cooking_method: z.string().min(1), retains_cooking_liquid: z.boolean().optional(),
  source: z.string().min(1), source_version: z.string().min(1), source_reference: z.string().optional(),
  status: z.enum(["draft", "pending_review", "approved", "rejected"]).default("draft"), notes: z.string().optional(),
});

function serialize(row: typeof retentionFactors.$inferSelect) {
  return { id: row.id, name: row.name, nutrient_code: row.nutrientCode, factor: row.factor, food_id: row.foodId,
    food_group: row.foodGroup, cooking_method: row.cookingMethod, retains_cooking_liquid: row.retainsCookingLiquid,
    source: row.source, source_version: row.sourceVersion, source_reference: row.sourceReference, status: row.status,
    reviewed_by: row.reviewedBy, reviewed_at: row.reviewedAt?.toISOString() ?? null, notes: row.notes, created_at: row.createdAt.toISOString() };
}

export async function GET(request: NextRequest) {
  try { const auth = await requireUserRoute(request); if (isUnauthorizedResponse(auth)) return auth;
    const rows = await db.select().from(retentionFactors).orderBy(asc(retentionFactors.name));
    return NextResponse.json({ items: rows.map(serialize) });
  } catch (error) { return jsonError(error); }
}

export async function POST(request: NextRequest) {
  try { const auth = await requireUserRoute(request); if (isUnauthorizedResponse(auth)) return auth;
    if (!(await isAdminUser(auth.userId))) return NextResponse.json({ detail: "Administrator access required" }, { status: 403 });
    const value = Schema.parse(await request.json());
    if (value.status === "approved") return NextResponse.json({ detail: "Approve factors through the review endpoint" }, { status: 422 });
    const [row] = await db.insert(retentionFactors).values({ id: crypto.randomUUID(), name: value.name, nutrientCode: value.nutrient_code,
      factor: value.factor, foodId: value.food_id, foodGroup: value.food_group, cookingMethod: value.cooking_method,
      retainsCookingLiquid: value.retains_cooking_liquid, source: value.source, sourceVersion: value.source_version,
      sourceReference: value.source_reference, status: value.status, notes: value.notes }).returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) { return jsonError(error); }
}

export async function PATCH(request: NextRequest) {
  try { const auth = await requireUserRoute(request); if (isUnauthorizedResponse(auth)) return auth;
    if (!(await isAdminUser(auth.userId))) return NextResponse.json({ detail: "Administrator access required" }, { status: 403 });
    const body = z.object({ id: z.string(), status: z.enum(["draft", "pending_review", "approved", "rejected"]), review_note: z.string().optional() }).parse(await request.json());
    const [row] = await db.update(retentionFactors).set({ status: body.status, reviewedBy: auth.email, reviewedAt: new Date(), notes: body.review_note }).where(eq(retentionFactors.id, body.id)).returning();
    if (!row) return NextResponse.json({ detail: "Not found" }, { status: 404 }); return NextResponse.json(serialize(row));
  } catch (error) { return jsonError(error); }
}
