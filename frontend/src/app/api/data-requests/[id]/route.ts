import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireAdminRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { dataRequests } from "@/lib/schema";

const UpdateSchema = z.object({
  status: z.string().optional(),
  handled_by: z.string().optional(),
  handled_at: z.string().optional(),
  message: z.string().optional(),
  type: z.string().optional(),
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

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAdminRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await context.params;
    const payload = UpdateSchema.parse(await request.json());
    const [row] = await db
      .update(dataRequests)
      .set({
        ...(payload.status !== undefined ? { status: payload.status } : {}),
        ...(payload.handled_by !== undefined
          ? { handledBy: payload.handled_by }
          : {}),
        ...(payload.handled_at !== undefined
          ? {
              handledAt: payload.handled_at
                ? new Date(payload.handled_at)
                : null,
            }
          : {}),
        ...(payload.message !== undefined ? { message: payload.message } : {}),
        ...(payload.type !== undefined ? { type: payload.type } : {}),
        updatedAt: new Date(),
      })
      .where(eq(dataRequests.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return NextResponse.json(serialize(row));
  } catch (error) {
    return jsonError(error);
  }
}
