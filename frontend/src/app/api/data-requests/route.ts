import { desc, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { isAdminUser } from "@/lib/patient-access";
import { dataRequests } from "@/lib/schema";

const CreateSchema = z.object({
  user_email: z.string().email().optional(),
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

export async function GET(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const rows = await db
      .select()
      .from(dataRequests)
      .where(admin ? undefined : sql`lower(${dataRequests.userEmail}) = ${auth.email.toLowerCase()}`)
      .orderBy(desc(dataRequests.createdAt))
      .limit(200);
    return NextResponse.json({ items: rows.map(serialize) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(dataRequests)
      .values({
        id: crypto.randomUUID(),
        userEmail: auth.email.toLowerCase(),
        type: payload.type,
        message: payload.message,
        status: "open",
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
