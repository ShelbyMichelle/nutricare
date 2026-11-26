import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { practiceSubmissions } from "@/lib/schema";

function serialize(row: typeof practiceSubmissions.$inferSelect) {
  return {
    id: row.id,
    user_email: row.userEmail,
    case_id: row.caseId,
    case_title: row.caseTitle,
    section: row.section,
    content: row.content,
    status: row.status,
    created_date: row.createdAt.toISOString(),
  };
}

const CreateSchema = z.object({
  user_email: z.string().email(),
  case_id: z.string().optional().nullable(),
  case_title: z.string().optional().nullable(),
  section: z.string().optional(),
  content: z.string().min(1),
  status: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const userEmail = request.nextUrl.searchParams.get("user_email");
  const rows = userEmail
    ? await db
        .select()
        .from(practiceSubmissions)
        .where(eq(practiceSubmissions.userEmail, userEmail))
        .orderBy(desc(practiceSubmissions.createdAt))
        .limit(100)
    : await db
        .select()
        .from(practiceSubmissions)
        .orderBy(desc(practiceSubmissions.createdAt))
        .limit(100);
  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(practiceSubmissions)
      .values({
        id: crypto.randomUUID(),
        userEmail: payload.user_email,
        caseId: payload.case_id,
        caseTitle: payload.case_title,
        section: payload.section ?? "pes",
        content: payload.content,
        status: payload.status ?? "submitted",
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
