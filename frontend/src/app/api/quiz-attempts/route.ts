import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { quizAttempts } from "@/lib/schema";

function serialize(row: typeof quizAttempts.$inferSelect) {
  return {
    id: row.id,
    user_email: row.userEmail,
    score: row.score,
    total: row.total,
    category: row.category,
    answers: row.answers ?? [],
    created_date: row.createdAt.toISOString(),
  };
}

const CreateSchema = z.object({
  user_email: z.string().email(),
  score: z.number().int().min(0),
  total: z.number().int().min(0),
  category: z.string().optional(),
  answers: z.array(z.record(z.string(), z.unknown())).optional(),
});

export async function GET(request: NextRequest) {
  const userEmail = request.nextUrl.searchParams.get("user_email");
  const rows = userEmail
    ? await db
        .select()
        .from(quizAttempts)
        .where(eq(quizAttempts.userEmail, userEmail))
        .orderBy(desc(quizAttempts.createdAt))
        .limit(100)
    : await db
        .select()
        .from(quizAttempts)
        .orderBy(desc(quizAttempts.createdAt))
        .limit(100);
  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(quizAttempts)
      .values({
        id: crypto.randomUUID(),
        userEmail: payload.user_email,
        score: payload.score,
        total: payload.total,
        category: payload.category ?? "mixed",
        answers: payload.answers ?? [],
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
