import { desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireAdminRoute, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { isAdminUser } from "@/lib/access";
import { auditLogs } from "@/lib/schema";
import { pruneOldAuditLogs } from "@/lib/audit.server";

const CreateSchema = z.object({
  actor_email: z.string().optional(),
  actor_role: z.string().optional(),
  action: z.string().min(1),
  target_type: z.string().optional(),
  target_label: z.string().optional(),
  details: z.string().optional(),
});

function serialize(row: typeof auditLogs.$inferSelect) {
  return {
    id: row.id,
    actor_email: row.actorEmail,
    actor_role: row.actorRole,
    action: row.action,
    target_type: row.targetType,
    target_label: row.targetLabel,
    details: row.details,
    created_date: row.createdAt?.toISOString() ?? null,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminRoute(request);
  if (isUnauthorizedResponse(auth)) return auth;
  const rows = await db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(100);
  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(auditLogs)
      .values({
        id: crypto.randomUUID(),
        actorEmail: auth.email,
        actorRole: admin ? "admin" : "user",
        action: payload.action,
        targetType: payload.target_type,
        targetLabel: payload.target_label,
        details: payload.details,
      })
      .returning();
    await pruneOldAuditLogs();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
