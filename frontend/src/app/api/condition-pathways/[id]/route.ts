import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { isAdminUser } from "@/lib/patient-access";
import { writeAuditLog } from "@/lib/audit.server";
import { db } from "@/lib/db";
import { conditionPathways } from "@/lib/schema";

const CapSchema = z.object({
  min: z.number().optional(),
  max: z.number().optional(),
});

const UpdateSchema = z.object({
  module_key: z.string().min(1).optional(),
  name: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  active: z.boolean().optional(),
  day_count: z.number().int().min(1).max(7).optional(),
  day_templates: z
    .array(
      z.object({
        day: z.number().int().min(1).max(7),
        slots: z.array(
          z.object({
            slot: z.string().min(1),
            energy: z.number(),
            roles: z
              .array(
                z.object({
                  group: z.string().min(1),
                  share: z.number(),
                }),
              )
              .optional(),
          }),
        ),
      }),
    )
    .optional(),
  food_group_rules: z
    .object({
      required: z.array(z.string()).optional(),
      prefer: z.array(z.string()).optional(),
      avoid: z.array(z.string()).optional(),
    })
    .optional(),
  nutrient_caps: z.record(z.string(), CapSchema).optional(),
  flags: z.record(z.string(), z.boolean().optional()).optional(),
  notes: z.string().optional().nullable(),
});

function serialize(row: typeof conditionPathways.$inferSelect) {
  return {
    id: row.id,
    module_key: row.moduleKey,
    name: row.name,
    description: row.description,
    active: row.active,
    day_count: row.dayCount,
    day_templates: row.dayTemplates,
    food_group_rules: row.foodGroupRules,
    nutrient_caps: row.nutrientCaps,
    flags: row.flags,
    notes: row.notes,
    created_by_email: row.createdByEmail,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    if (!(await isAdminUser(auth.userId))) {
      return NextResponse.json({ detail: "Administrator access only" }, { status: 403 });
    }
    const { id } = await params;
    const payload = UpdateSchema.parse(await request.json());
    const [row] = await db
      .update(conditionPathways)
      .set({
        ...(payload.module_key !== undefined
          ? { moduleKey: payload.module_key }
          : {}),
        ...(payload.name !== undefined ? { name: payload.name } : {}),
        ...(payload.description !== undefined
          ? { description: payload.description }
          : {}),
        ...(payload.active !== undefined ? { active: payload.active } : {}),
        ...(payload.day_count !== undefined
          ? { dayCount: payload.day_count }
          : {}),
        ...(payload.day_templates !== undefined
          ? { dayTemplates: payload.day_templates }
          : {}),
        ...(payload.food_group_rules !== undefined
          ? { foodGroupRules: payload.food_group_rules }
          : {}),
        ...(payload.nutrient_caps !== undefined
          ? { nutrientCaps: payload.nutrient_caps }
          : {}),
        ...(payload.flags !== undefined ? { flags: payload.flags } : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        updatedAt: new Date(),
      })
      .where(eq(conditionPathways.id, id))
      .returning();
    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    await writeAuditLog({
      actorEmail: auth.email,
      actorRole: "admin",
      action:
        payload.active === false
          ? "condition_pathway.deactivated"
          : payload.active === true
            ? "condition_pathway.activated"
            : "condition_pathway.updated",
      targetType: "ConditionPathway",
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
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    if (!(await isAdminUser(auth.userId))) {
      return NextResponse.json({ detail: "Administrator access only" }, { status: 403 });
    }
    const { id } = await params;
    const [deleted] = await db
      .delete(conditionPathways)
      .where(eq(conditionPathways.id, id))
      .returning({ id: conditionPathways.id, name: conditionPathways.name });
    if (!deleted) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    await writeAuditLog({
      actorEmail: auth.email,
      actorRole: "admin",
      action: "condition_pathway.deleted",
      targetType: "ConditionPathway",
      targetLabel: deleted.name,
      details: `Deleted pathway ${deleted.name}`,
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
