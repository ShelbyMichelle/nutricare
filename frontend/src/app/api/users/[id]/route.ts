import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { userProfiles, users } from "@/lib/schema";
import { toPublicUser } from "@/lib/users";

const UpdateSchema = z.object({
  role: z.enum(["user", "admin"]).optional(),
  full_name: z.string().nullable().optional(),
});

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

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const denied = await assertAdmin(auth.userId);
    if (denied) return denied;

    const { id } = await params;
    const userId = Number(id);
    if (!Number.isFinite(userId)) {
      return NextResponse.json({ detail: "Invalid user id" }, { status: 400 });
    }

    const payload = UpdateSchema.parse(await request.json());
    const [row] = await db
      .update(users)
      .set({
        ...(payload.role !== undefined ? { role: payload.role } : {}),
        ...(payload.full_name !== undefined
          ? { fullName: payload.full_name }
          : {}),
      })
      .where(eq(users.id, userId))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...toPublicUser(row),
      id: String(row.id),
    });
  } catch (error) {
    return jsonError(error);
  }
}
