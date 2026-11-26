import { desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { quizQuestions } from "@/lib/schema";

function serialize(row: typeof quizQuestions.$inferSelect) {
  return {
    id: row.id,
    question: row.question,
    options: row.options ?? [],
    correct_index: row.correctIndex,
    explanation: row.explanation,
    category: row.category,
    created_date: row.createdAt.toISOString(),
  };
}

const CreateSchema = z.object({
  question: z.string().min(1),
  options: z.array(z.string()).min(2),
  correct_index: z.number().int().min(0),
  explanation: z.string().optional().nullable(),
  category: z.string().optional(),
});

export async function GET() {
  const rows = await db
    .select()
    .from(quizQuestions)
    .orderBy(desc(quizQuestions.createdAt))
    .limit(100);
  return NextResponse.json({ items: rows.map(serialize) });
}

export async function POST(request: NextRequest) {
  try {
    const payload = CreateSchema.parse(await request.json());
    const [row] = await db
      .insert(quizQuestions)
      .values({
        id: crypto.randomUUID(),
        question: payload.question,
        options: payload.options,
        correctIndex: payload.correct_index,
        explanation: payload.explanation,
        category: payload.category ?? "mixed",
      })
      .returning();
    return NextResponse.json(serialize(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
