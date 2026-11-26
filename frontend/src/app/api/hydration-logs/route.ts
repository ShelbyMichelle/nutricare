import { asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { hydrationLogs } from "@/lib/schema";

function serialize(row: typeof hydrationLogs.$inferSelect) {
  return {
    id: row.id,
    user_email: row.userEmail,
    log_date: row.logDate,
    volume_ml: row.volumeMl,
    created_at: row.createdAt,
  };
}

const CreateSchema = z.object({
  user_email: z.string().email(),
  log_date: z.string().min(1),
  volume_ml: z.number().positive(),
});

export async function GET(request: NextRequest) {
  const userEmail = request.nextUrl.searchParams.get("user_email");
  const sort = request.nextUrl.searchParams.get("sort") ?? "-log_date";
  const order = sort.startsWith("-")
    ? desc(hydrationLogs.logDate)
    : asc(hydrationLogs.logDate);

  const rows = userEmail
    ? await db
        .select()
        .from(hydrationLogs)
        .where(eq(hydrationLogs.userEmail, userEmail))
        .orderBy(order)
    : await db.select().from(hydrationLogs).orderBy(order);

  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(hydrationLogs)
      .values({
        id: crypto.randomUUID(),
        userEmail: payload.user_email,
        logDate: payload.log_date,
        volumeMl: payload.volume_ml,
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
