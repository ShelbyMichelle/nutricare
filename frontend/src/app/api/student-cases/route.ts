import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireAdminRoute, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { studentCases } from "@/lib/schema";
import { SPORTS_CASE_SEED } from "@/lib/sports-case-seed";

function serialize(row: typeof studentCases.$inferSelect) {
  return {
    id: row.id,
    title: row.title,
    difficulty: row.difficulty,
    condition: row.condition,
    age_years: row.ageYears,
    sex: row.sex,
    district: row.district,
    history: row.history,
    anthropometry: row.anthropometry,
    labs: row.labs,
    dietary: row.dietary,
    tasks: row.tasks ?? [],
    model_pes: row.modelPes,
    discussion: row.discussion,
    created_date: row.createdAt.toISOString(),
  };
}

const CreateSchema = z.object({
  title: z.string().min(1),
  difficulty: z.string().optional(),
  condition: z.string().optional().nullable(),
  age_years: z.number().optional().nullable(),
  sex: z.string().optional().nullable(),
  district: z.string().optional().nullable(),
  history: z.string().optional().nullable(),
  anthropometry: z.string().optional().nullable(),
  labs: z.string().optional().nullable(),
  dietary: z.string().optional().nullable(),
  tasks: z.array(z.string()).optional(),
  model_pes: z.string().optional().nullable(),
  discussion: z.string().optional().nullable(),
});

async function ensureSportsCaseSeed() {
  const [existing] = await db
    .select({ id: studentCases.id })
    .from(studentCases)
    .where(eq(studentCases.id, SPORTS_CASE_SEED.id))
    .limit(1);
  if (existing) return;
  await db.insert(studentCases).values({
    id: SPORTS_CASE_SEED.id,
    title: SPORTS_CASE_SEED.title,
    difficulty: SPORTS_CASE_SEED.difficulty,
    condition: SPORTS_CASE_SEED.condition,
    ageYears: SPORTS_CASE_SEED.age_years,
    sex: SPORTS_CASE_SEED.sex,
    district: SPORTS_CASE_SEED.district,
    history: SPORTS_CASE_SEED.history,
    anthropometry: SPORTS_CASE_SEED.anthropometry,
    labs: SPORTS_CASE_SEED.labs,
    dietary: SPORTS_CASE_SEED.dietary,
    tasks: SPORTS_CASE_SEED.tasks,
    modelPes: SPORTS_CASE_SEED.model_pes,
    discussion: SPORTS_CASE_SEED.discussion,
  });
}

export async function GET(request: NextRequest) {
  const auth = await requireUserRoute(request);
  if (isUnauthorizedResponse(auth)) return auth;
  await ensureSportsCaseSeed();
  const rows = await db
    .select()
    .from(studentCases)
    .orderBy(desc(studentCases.createdAt))
    .limit(100);
  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(studentCases)
      .values({
        id: crypto.randomUUID(),
        title: payload.title,
        difficulty: payload.difficulty ?? "intermediate",
        condition: payload.condition,
        ageYears: payload.age_years,
        sex: payload.sex,
        district: payload.district,
        history: payload.history,
        anthropometry: payload.anthropometry,
        labs: payload.labs,
        dietary: payload.dietary,
        tasks: payload.tasks ?? [],
        modelPes: payload.model_pes,
        discussion: payload.discussion,
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
