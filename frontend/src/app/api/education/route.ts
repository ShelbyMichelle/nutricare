import { desc, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireAdminRoute, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { CLINICAL_EDUCATION_SEEDS } from "@/lib/clinical-education-seeds";
import { educationalContent } from "@/lib/schema";
import { SPORTS_EDUCATION_SEEDS } from "@/lib/sports-education-seeds";

const CreateSchema = z.object({
  title: z.string().min(1),
  audience: z.string().optional(),
  category: z.string().optional().nullable(),
  condition: z.string().optional().nullable(),
  summary: z.string().optional().nullable(),
  body: z.string().min(1),
  references: z.string().optional().nullable(),
  status: z.string().optional(),
  reviewed_by: z.string().optional().nullable(),
  review_date: z.string().optional().nullable(),
});

function serialize(row: typeof educationalContent.$inferSelect) {
  return {
    id: row.id,
    title: row.title,
    audience: row.audience,
    category: row.category,
    condition: row.condition,
    summary: row.summary,
    body: row.body,
    references: row.referencesText,
    status: row.status,
    reviewed_by: row.reviewedBy,
    review_date: row.reviewDate,
    created_date: row.createdAt.toISOString(),
  };
}

async function ensureEducationSeeds() {
  const seeds = [...SPORTS_EDUCATION_SEEDS, ...CLINICAL_EDUCATION_SEEDS];
  const ids = seeds.map((seed) => seed.id);
  const existing = await db
    .select({ id: educationalContent.id })
    .from(educationalContent)
    .where(inArray(educationalContent.id, ids));
  const have = new Set(existing.map((row) => row.id));
  const missing = seeds.filter((seed) => !have.has(seed.id));
  if (!missing.length) return;
  await db.insert(educationalContent).values(
    missing.map((seed) => ({
      id: seed.id,
      title: seed.title,
      audience: seed.audience,
      category: seed.category,
      condition: seed.condition,
      summary: seed.summary,
      body: seed.body,
      referencesText: seed.references,
      status: seed.status,
      reviewedBy: seed.reviewed_by,
      reviewDate: seed.review_date,
    })),
  );
}

export async function GET(request: NextRequest) {
  const auth = await requireUserRoute(request);
  if (isUnauthorizedResponse(auth)) return auth;
  await ensureEducationSeeds();
  const limitRaw = request.nextUrl.searchParams.get("limit");
  const limit = limitRaw ? Math.min(Number(limitRaw) || 100, 500) : 200;
  const rows = await db
    .select()
    .from(educationalContent)
    .orderBy(desc(educationalContent.createdAt))
    .limit(limit);
  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(educationalContent)
      .values({
        id: crypto.randomUUID(),
        title: payload.title,
        audience: payload.audience ?? "patient",
        category: payload.category,
        condition: payload.condition,
        summary: payload.summary,
        body: payload.body,
        referencesText: payload.references,
        status: payload.status ?? "draft",
        reviewedBy: payload.reviewed_by,
        reviewDate: payload.review_date,
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
