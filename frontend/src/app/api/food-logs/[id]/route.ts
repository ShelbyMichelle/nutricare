import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { foodLogs } from "@/lib/schema";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  await db.delete(foodLogs).where(eq(foodLogs.id, id));
  return new NextResponse(null, { status: 204 });
}
