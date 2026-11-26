import { asc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { plans } from "@/lib/schema";

const DEFAULT_PLANS = [
  {
    key: "professional",
    name: "Professional",
    audience: "Dietitians and nutritionists",
    description: "Full clinical workspace with patients, ADIME and reports.",
    monthlyPrice: 25000,
    annualPrice: 250000,
  },
  {
    key: "student",
    name: "Student",
    audience: "Nutrition & dietetics students",
    description: "Learning tools, practice ADIME and formula tutorials.",
    monthlyPrice: 10000,
    annualPrice: 100000,
  },
  {
    key: "patient",
    name: "Patient",
    audience: "Patients on a care plan",
    description: "Care plan, food and water logs, weight progress.",
    monthlyPrice: 5000,
    annualPrice: 50000,
  },
  {
    key: "clinic",
    name: "Clinic",
    audience: "Clinic administrators",
    description: "Oversee clinic patient load and care team.",
    monthlyPrice: 50000,
    annualPrice: 500000,
  },
] as const;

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

const CreateSchema = z.object({
  key: z.string().min(1),
  name: z.string().min(1),
  audience: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  monthly_price: z.number().optional().nullable(),
  annual_price: z.number().optional().nullable(),
  monthly_months: z.number().optional().nullable(),
  annual_months: z.number().optional().nullable(),
  currency: z.string().optional(),
  features: z.array(z.string()).optional(),
  premium_features: z.array(z.string()).optional(),
  active: z.boolean().optional(),
});

export async function GET() {
  let rows = await db.select().from(plans).orderBy(asc(plans.name));
  if (rows.length === 0) {
    rows = await db
      .insert(plans)
      .values(
        DEFAULT_PLANS.map((p) => ({
          id: crypto.randomUUID(),
          key: p.key,
          name: p.name,
          audience: p.audience,
          description: p.description,
          monthlyPrice: p.monthlyPrice,
          annualPrice: p.annualPrice,
          monthlyMonths: 1,
          annualMonths: 12,
          currency: "MWK",
          features: [] as string[],
          premiumFeatures: [] as string[],
          active: true,
        })),
      )
      .returning();
  }
  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;

    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(plans)
      .values({
        id: crypto.randomUUID(),
        key: payload.key,
        name: payload.name,
        audience: payload.audience,
        description: payload.description,
        monthlyPrice: payload.monthly_price ?? null,
        annualPrice: payload.annual_price ?? null,
        monthlyMonths: payload.monthly_months ?? 1,
        annualMonths: payload.annual_months ?? 12,
        currency: payload.currency ?? "MWK",
        features: payload.features ?? [],
        premiumFeatures: payload.premium_features ?? [],
        active: payload.active ?? true,
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
