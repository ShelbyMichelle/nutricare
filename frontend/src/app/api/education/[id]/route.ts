import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireAdminRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { educationalContent } from "@/lib/schema";

const UpdateSchema = z.object({
  title: z.string().min(1).optional(),
  audience: z.string().optional(),
  category: z.string().nullable().optional(),
  condition: z.string().nullable().optional(),
  summary: z.string().nullable().optional(),
  body: z.string().min(1).optional(),
  references: z.string().nullable().optional(),
  status: z.string().optional(),
  reviewed_by: z.string().nullable().optional(),
  review_date: z.string().nullable().optional(),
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

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireAdminRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const payload = UpdateSchema.parse(await request.json());
    const [row] = await db
      .update(educationalContent)
      .set({
        ...(payload.title !== undefined ? { title: payload.title } : {}),
        ...(payload.audience !== undefined
          ? { audience: payload.audience }
          : {}),
        ...(payload.category !== undefined
          ? { category: payload.category }
          : {}),
        ...(payload.condition !== undefined
          ? { condition: payload.condition }
          : {}),
        ...(payload.summary !== undefined ? { summary: payload.summary } : {}),
        ...(payload.body !== undefined ? { body: payload.body } : {}),
        ...(payload.references !== undefined
          ? { referencesText: payload.references }
          : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
        ...(payload.reviewed_by !== undefined
          ? { reviewedBy: payload.reviewed_by }
          : {}),
        ...(payload.review_date !== undefined
          ? { reviewDate: payload.review_date }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(educationalContent.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return NextResponse.json(serialize(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const auth = await requireAdminRoute(_request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const deleted = await db
      .delete(educationalContent)
      .where(eq(educationalContent.id, id))
      .returning();
    if (!deleted.length) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
