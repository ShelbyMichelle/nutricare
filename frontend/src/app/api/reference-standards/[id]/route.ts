import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireAdminRoute } from "@/lib/auth-middleware";
import { writeAuditLog } from "@/lib/audit.server";
import { db } from "@/lib/db";
import { referenceStandards } from "@/lib/schema";

const UpdateSchema = z.object({
  name: z.string().min(1).optional(),
  applies_to: z.string().optional().nullable(),
  source: z.string().min(1).optional(),
  source_url: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  values: z
    .array(
      z.object({
        key: z.string().min(1),
        amount: z.number(),
        unit: z.string().optional(),
      }),
    )
    .optional(),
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

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireAdminRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const payload = UpdateSchema.parse(await request.json());
    const [row] = await db
      .update(referenceStandards)
      .set({
        ...(payload.name !== undefined ? { name: payload.name } : {}),
        ...(payload.applies_to !== undefined
          ? { appliesTo: payload.applies_to }
          : {}),
        ...(payload.source !== undefined ? { source: payload.source } : {}),
        ...(payload.source_url !== undefined
          ? { sourceUrl: payload.source_url }
          : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        ...(payload.values !== undefined ? { values: payload.values } : {}),
        ...(payload.active !== undefined ? { active: payload.active } : {}),
      })
      .where(eq(referenceStandards.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    await writeAuditLog({
      actorEmail: auth.email,
      actorRole: "admin",
      action:
        payload.active === false
          ? "reference_standard.deactivated"
          : payload.active === true
            ? "reference_standard.activated"
            : "reference_standard.updated",
      targetType: "ReferenceStandard",
      targetLabel: row.name,
      details: `${row.name} · active=${row.active}`,
    });
    return NextResponse.json(serialize(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireAdminRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const [deleted] = await db
      .delete(referenceStandards)
      .where(eq(referenceStandards.id, id))
      .returning({ id: referenceStandards.id, name: referenceStandards.name });
    if (!deleted) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    await writeAuditLog({
      actorEmail: auth.email,
      actorRole: "admin",
      action: "reference_standard.deleted",
      targetType: "ReferenceStandard",
      targetLabel: deleted.name,
      details: `Deleted reference standard ${deleted.name}`,
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
