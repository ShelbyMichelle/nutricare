import { desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireAdminRoute, requireUserRoute } from "@/lib/auth-middleware";
import { writeAuditLog } from "@/lib/audit.server";
import { db } from "@/lib/db";
import { referenceStandards } from "@/lib/schema";

const CreateSchema = z.object({
  name: z.string().min(1),
  applies_to: z.string().optional(),
  source: z.string().min(1),
  source_url: z.string().optional(),
  notes: z.string().optional(),
  values: z
    .array(
      z.object({
        key: z.string().min(1),
        amount: z.number(),
        unit: z.string().optional(),
      }),
    )
    .min(1),
  active: z.boolean().optional(),
});

function serialize(row: typeof referenceStandards.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    applies_to: row.appliesTo,
    source: row.source,
    source_url: row.sourceUrl,
    notes: row.notes,
    values: row.values,
    active: row.active,
    created_at: row.createdAt,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireUserRoute(request);
  if (isUnauthorizedResponse(auth)) return auth;
  const rows = await db
    .select()
    .from(referenceStandards)
    .orderBy(desc(referenceStandards.createdAt));
  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(referenceStandards)
      .values({
        id: crypto.randomUUID(),
        name: payload.name,
        appliesTo: payload.applies_to,
        source: payload.source,
        sourceUrl: payload.source_url,
        notes: payload.notes,
        values: payload.values,
        active: payload.active ?? true,
      })
      .returning();
    await writeAuditLog({
      actorEmail: auth.email,
      actorRole: "admin",
      action: "reference_standard.created",
      targetType: "ReferenceStandard",
      targetLabel: row.name,
      details: `${row.name} · ${row.source} · ${row.values.length} value(s)`,
    });
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
