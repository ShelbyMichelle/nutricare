import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { userProfiles, users } from "@/lib/schema";
import { toPublicUser } from "@/lib/users";

async function assertAdmin(userId: number) {
  const [account] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (account?.role === "admin") return;

  const [profile] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);
  if (profile?.roleSelected !== "admin") {
    return NextResponse.json({ detail: "Administrator access only" }, { status: 403 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const denied = await assertAdmin(auth.userId);
    if (denied) return denied;

    const rows = await db
      .select()
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(500);

    return NextResponse.json({
      items: rows.map((row) => ({
        ...toPublicUser(row),
        id: String(row.id),
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
