import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hydrationLogs } from "@/lib/schema";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  await db.delete(hydrationLogs).where(eq(hydrationLogs.id, id));
  return new NextResponse(null, { status: 204 });
}
