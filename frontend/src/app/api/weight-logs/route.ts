import { asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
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
  user_email: z.string().email(),
  log_date: z.string().min(1),
  weight_kg: z.number().positive(),
});

export async function GET(request: NextRequest) {
  const userEmail = request.nextUrl.searchParams.get("user_email");
  const sort = request.nextUrl.searchParams.get("sort") ?? "log_date";
  const order = sort.startsWith("-")
    ? desc(weightLogs.logDate)
    : asc(weightLogs.logDate);

  const rows = userEmail
    ? await db
        .select()
        .from(weightLogs)
        .where(eq(weightLogs.userEmail, userEmail))
        .orderBy(order)
    : await db.select().from(weightLogs).orderBy(order);

  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(weightLogs)
      .values({
        id: crypto.randomUUID(),
        userEmail: payload.user_email,
        logDate: payload.log_date,
        weightKg: payload.weight_kg,
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
