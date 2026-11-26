import { desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { dataRequests } from "@/lib/schema";

const CreateSchema = z.object({
  user_email: z.string().email(),
  type: z.string().min(1),
  message: z.string().optional(),
  status: z.string().optional(),
});

function serialize(row: typeof dataRequests.$inferSelect) {
  return {
    id: row.id,
    user_email: row.userEmail,
    type: row.type,
    message: row.message,
    status: row.status,
    handled_by: row.handledBy,
    handled_at: row.handledAt?.toISOString() ?? null,
    created_date: row.createdAt.toISOString(),
  };
}

export async function GET() {
  const rows = await db
    .select()
    .from(dataRequests)
    .orderBy(desc(dataRequests.createdAt))
    .limit(200);
  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(dataRequests)
      .values({
        id: crypto.randomUUID(),
        userEmail: payload.user_email,
        type: payload.type,
        message: payload.message,
        status: payload.status ?? "open",
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
