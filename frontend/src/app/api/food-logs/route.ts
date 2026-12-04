import { asc, desc, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { foodLogs } from "@/lib/schema";

function serialize(row: typeof foodLogs.$inferSelect) {
  return {
    id: row.id,
    user_email: row.userEmail,
    log_date: row.logDate,
    meal: row.meal,
    food_name: row.foodName,
    amount_g: row.amountG,
    energy_kcal: row.energyKcal,
    protein_g: row.proteinG,
    created_at: row.createdAt,
  };
}

const CreateSchema = z.object({
  user_email: z.string().email().optional(),
  log_date: z.string().min(1),
  meal: z.string().optional(),
  food_name: z.string().min(1),
  amount_g: z.number().optional(),
  energy_kcal: z.number().optional(),
  protein_g: z.number().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const requestedEmail = request.nextUrl.searchParams.get("user_email");
    if (requestedEmail && requestedEmail.toLowerCase() !== auth.email.toLowerCase()) {
      return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
    }
    const sort = request.nextUrl.searchParams.get("sort") ?? "-log_date";
    const order = sort.startsWith("-") ? desc(foodLogs.logDate) : asc(foodLogs.logDate);
    const rows = await db
      .select()
      .from(foodLogs)
      .where(sql`lower(${foodLogs.userEmail}) = ${auth.email.toLowerCase()}`)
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
    const [row] = await db
      .insert(foodLogs)
      .values({
        id: crypto.randomUUID(),
        userEmail: auth.email.toLowerCase(),
        logDate: payload.log_date,
        meal: payload.meal,
        foodName: payload.food_name,
        amountG: payload.amount_g,
        energyKcal: payload.energy_kcal,
        proteinG: payload.protein_g,
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
