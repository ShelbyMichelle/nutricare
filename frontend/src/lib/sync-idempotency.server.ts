import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { syncOps } from "@/lib/schema";

export async function findSyncOp(clientOpId: string) {
  const [row] = await db
    .select()
    .from(syncOps)
    .where(eq(syncOps.clientOpId, clientOpId))
    .limit(1);
  return row ?? null;
}

export async function rememberSyncOp(args: {
  clientOpId: string;
  userEmail: string;
  method: string;
  path: string;
  responseStatus: number;
  responseBody: unknown;
}) {
  const existing = await findSyncOp(args.clientOpId);
  if (existing) return existing;
  try {
    const [row] = await db
      .insert(syncOps)
      .values({
        id: crypto.randomUUID(),
        clientOpId: args.clientOpId,
        userEmail: args.userEmail,
        method: args.method,
        path: args.path,
        responseStatus: args.responseStatus,
        responseBody: (args.responseBody ?? null) as Record<string, unknown> | null,
      })
      .returning();
    return row;
  } catch {
    return findSyncOp(args.clientOpId);
  }
}

export function clientOpIdFromRequest(
  request: Request,
  body?: { client_op_id?: string | null; id?: string | null },
) {
  return (
    request.headers.get("idempotency-key")?.trim() ||
    body?.client_op_id?.trim() ||
    null
  );
}

export async function replayOrRun(
  request: Request,
  args: {
    userEmail: string;
    method: string;
    path: string;
    clientOpId: string | null;
    run: () => Promise<{ status: number; body: unknown }>;
  },
) {
  if (args.clientOpId) {
    const existing = await findSyncOp(args.clientOpId);
    if (existing) {
      if (existing.responseStatus === 204 || existing.responseBody == null) {
        return new NextResponse(null, { status: existing.responseStatus });
      }
      return NextResponse.json(existing.responseBody, {
        status: existing.responseStatus,
      });
    }
  }

  const result = await args.run();
  if (args.clientOpId) {
    await rememberSyncOp({
      clientOpId: args.clientOpId,
      userEmail: args.userEmail,
      method: args.method,
      path: args.path,
      responseStatus: result.status,
      responseBody: result.body,
    });
  }
  if (result.status === 204 || result.body == null) {
    return new NextResponse(null, { status: result.status });
  }
  return NextResponse.json(result.body, { status: result.status });
}
