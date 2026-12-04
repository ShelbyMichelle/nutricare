import { and, eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { foodLogs } from "@/lib/schema";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const [deleted] = await db
      .delete(foodLogs)
      .where(and(eq(foodLogs.id, id), sql`lower(${foodLogs.userEmail}) = ${auth.email.toLowerCase()}`))
      .returning({ id: foodLogs.id });
    if (!deleted) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
