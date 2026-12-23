import { sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { readRequestUser } from "@/lib/request-user";
import { db } from "@/lib/db";
import { usageCounts } from "@/lib/schema";
import { isUsageTool, monthKey } from "@/oc/lib/usage/tools";

/** One count per person per tool every 20 seconds, so repeated clicks do not inflate the figures. */
const recent = new Map<string, number>();
const GAP_MS = 20_000;

/**
 * POST /api/usage {"tool": "adult"}: adds one to this month's anonymous count
 * for that tool. Signed-in people only (so the public figures cannot be
 * spammed), but who counted is not stored: the row is only month + tool + total.
 */
export async function POST(request: NextRequest) {
  const user = await readRequestUser(request);
  if (!user) return new NextResponse(null, { status: 204 });
  let tool: unknown;
  try {
    tool = ((await request.json()) as { tool?: unknown }).tool;
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  if (!isUsageTool(tool)) return NextResponse.json({ error: "Unknown tool" }, { status: 400 });
  const key = `${user.userId}:${tool}`;
  const now = Date.now();
  if ((recent.get(key) ?? 0) > now - GAP_MS) return new NextResponse(null, { status: 204 });
  recent.set(key, now);
  if (recent.size > 50_000) recent.clear();
  await db
    .insert(usageCounts)
    .values({ month: monthKey(), tool, count: 1 })
    .onConflictDoUpdate({ target: [usageCounts.month, usageCounts.tool], set: { count: sql`${usageCounts.count} + 1` } });
  return new NextResponse(null, { status: 204 });
}
