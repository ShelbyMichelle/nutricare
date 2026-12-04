import { asc, desc, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { db } from "@/lib/db";
import { weightLogs } from "@/lib/schema";

function serialize(row: typeof weightLogs.$inferSelect) {
  return {
    id: row.id,
    user_email: row.userEmail,
    log_date: row.logDate,
    weight_kg: row.weightKg,
    created_at: row.createdAt,
  };
}

const CreateSchema = z.object({
  user_email: z.string().email().optional(),
  log_date: z.string().min(1),
  weight_kg: z.number().positive(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const requestedEmail = request.nextUrl.searchParams.get("user_email");
    if (requestedEmail && requestedEmail.toLowerCase() !== auth.email.toLowerCase()) {
      return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
    }
    const sort = request.nextUrl.searchParams.get("sort") ?? "log_date";
    const order = sort.startsWith("-") ? desc(weightLogs.logDate) : asc(weightLogs.logDate);
    const rows = await db
      .select()
      .from(weightLogs)
      .where(sql`lower(${weightLogs.userEmail}) = ${auth.email.toLowerCase()}`)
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
      .insert(weightLogs)
      .values({
        id: crypto.randomUUID(),
        userEmail: auth.email.toLowerCase(),
        logDate: payload.log_date,
        weightKg: payload.weight_kg,
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
