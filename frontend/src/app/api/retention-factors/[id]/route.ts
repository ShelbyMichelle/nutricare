import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { writeAuditLog } from "@/lib/audit.server";
import { db } from "@/lib/db";
import { isAdminUser } from "@/lib/patient-access";
import { retentionFactors } from "@/lib/schema";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    if (!(await isAdminUser(auth.userId))) {
      return NextResponse.json(
        { detail: "Administrator access required" },
        { status: 403 },
      );
    }
    const { id } = await params;
    const body = z
      .object({
        status: z.enum(["draft", "pending_review", "approved", "rejected"]),
        review_note: z.string().optional(),
      })
      .parse(await request.json());
    const [row] = await db
      .update(retentionFactors)
      .set({
        status: body.status,
        reviewedBy: auth.email,
        reviewedAt: new Date(),
        notes: body.review_note,
      })
      .where(eq(retentionFactors.id, id))
      .returning();
    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    await writeAuditLog({
      actorEmail: auth.email,
      actorRole: "admin",
      action: `retention_factor.${body.status}`,
      targetType: "RetentionFactor",
      targetLabel: row.name,
      details: `${row.name} · ${row.nutrientCode} · ${row.cookingMethod} · ${Math.round(row.factor * 100)}%${body.review_note ? ` · ${body.review_note}` : ""}`,
    });
    return NextResponse.json({ id: row.id, status: row.status });
  } catch (error) {
    return jsonError(error);
  }
}
