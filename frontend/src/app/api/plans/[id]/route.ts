import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { plans } from "@/lib/schema";

const UpdateSchema = z.object({
  name: z.string().optional(),
  audience: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  monthly_price: z.number().nullable().optional(),
  annual_price: z.number().nullable().optional(),
  monthly_months: z.number().nullable().optional(),
  annual_months: z.number().nullable().optional(),
  currency: z.string().optional(),
  features: z.array(z.string()).optional(),
  premium_features: z.array(z.string()).optional(),
  active: z.boolean().optional(),
});

function serialize(row: typeof plans.$inferSelect) {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    audience: row.audience,
    description: row.description,
    monthly_price: row.monthlyPrice,
    annual_price: row.annualPrice,
    monthly_months: row.monthlyMonths,
    annual_months: row.annualMonths,
    currency: row.currency,
    features: row.features ?? [],
    premium_features: row.premiumFeatures ?? [],
    active: row.active,
    created_date: row.createdAt.toISOString(),
  };
}

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;

    const { id } = await params;
    const payload = UpdateSchema.parse(await request.json());
    const [row] = await db
      .update(plans)
      .set({
        ...(payload.name !== undefined ? { name: payload.name } : {}),
        ...(payload.audience !== undefined
          ? { audience: payload.audience }
          : {}),
        ...(payload.description !== undefined
          ? { description: payload.description }
          : {}),
        ...(payload.monthly_price !== undefined
          ? { monthlyPrice: payload.monthly_price }
          : {}),
        ...(payload.annual_price !== undefined
          ? { annualPrice: payload.annual_price }
          : {}),
        ...(payload.monthly_months !== undefined
          ? { monthlyMonths: payload.monthly_months }
          : {}),
        ...(payload.annual_months !== undefined
          ? { annualMonths: payload.annual_months }
          : {}),
        ...(payload.currency !== undefined
          ? { currency: payload.currency }
          : {}),
        ...(payload.features !== undefined
          ? { features: payload.features }
          : {}),
        ...(payload.premium_features !== undefined
          ? { premiumFeatures: payload.premium_features }
          : {}),
        ...(payload.active !== undefined ? { active: payload.active } : {}),
        updatedAt: new Date(),
      })
      .where(eq(plans.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Plan not found" }, { status: 404 });
    }
    return NextResponse.json(serialize(row));
  } catch (error) {
    return jsonError(error);
  }
}
