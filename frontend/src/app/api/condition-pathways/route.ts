import { asc, desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { writeAuditLog } from "@/lib/audit.server";
import { CONDITION_PATHWAY_SEEDS } from "@/lib/condition-pathway-seeds";
import { db } from "@/lib/db";
import { isAdminUser } from "@/lib/patient-access";
import { conditionPathways } from "@/lib/schema";

const CapSchema = z.object({
  min: z.number().optional(),
  max: z.number().optional(),
});

const CreateSchema = z.object({
  module_key: z.string().min(1),
  name: z.string().min(1),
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

async function ensurePathwaySeeds() {
  const existing = await db.select({ id: conditionPathways.id }).from(conditionPathways).limit(1);
  if (existing.length) return;
  await db.insert(conditionPathways).values(
    CONDITION_PATHWAY_SEEDS.map((seed) => ({
      id: seed.id,
      moduleKey: seed.module_key,
      name: seed.name,
      description: seed.description,
      active: true,
      dayCount: seed.day_count,
      dayTemplates: seed.day_templates,
      foodGroupRules: seed.food_group_rules,
      nutrientCaps: seed.nutrient_caps,
      flags: seed.flags,
      notes: seed.notes,
      createdByEmail: "system@nutricare.local",
    })),
  );
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    await ensurePathwaySeeds();
    const admin = await isAdminUser(auth.userId);
    const moduleKey = request.nextUrl.searchParams.get("module_key");
    const sort = request.nextUrl.searchParams.get("sort") ?? "name";
    const order = sort.startsWith("-")
      ? desc(conditionPathways.updatedAt)
      : asc(conditionPathways.name);

    let rows = await db.select().from(conditionPathways).orderBy(order);
    if (moduleKey) {
      rows = rows.filter((row) => row.moduleKey === moduleKey);
    }
    if (!admin) {
      rows = rows.filter((row) => row.active);
    }

    return NextResponse.json({ items: rows.map(serialize) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    if (!(await isAdminUser(auth.userId))) {
      return NextResponse.json({ detail: "Administrator access only" }, { status: 403 });
    }
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(conditionPathways)
      .values({
        id: crypto.randomUUID(),
        moduleKey: payload.module_key,
        name: payload.name,
        description: payload.description ?? null,
        active: payload.active ?? true,
        dayCount: payload.day_count ?? 1,
        dayTemplates: payload.day_templates ?? [],
        foodGroupRules: payload.food_group_rules ?? {},
        nutrientCaps: payload.nutrient_caps ?? {},
        flags: payload.flags ?? {},
        notes: payload.notes ?? null,
        createdByEmail: auth.email.toLowerCase(),
      })
      .returning();
    await writeAuditLog({
      actorEmail: auth.email,
      actorRole: "admin",
      action: "condition_pathway.created",
      targetType: "ConditionPathway",
      targetLabel: row.name,
      details: `${row.name} · ${row.moduleKey} · ${row.dayCount} day(s)`,
    });
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
