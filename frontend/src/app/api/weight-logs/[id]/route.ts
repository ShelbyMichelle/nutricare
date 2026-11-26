import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { weightLogs } from "@/lib/schema";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  await db.delete(weightLogs).where(eq(weightLogs.id, id));
  return new NextResponse(null, { status: 204 });
}
