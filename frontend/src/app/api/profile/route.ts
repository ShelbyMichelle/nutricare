import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { serializeProfile } from "@/lib/patient-serialize";
import { readRequestUser } from "@/lib/request-user";
import { userProfiles } from "@/lib/schema";

export async function GET(request: NextRequest) {
  try {
    const claims = await readRequestUser(request);
    if (!claims) {
      return NextResponse.json({ detail: "Not authenticated" }, { status: 401 });
    }

    let [row] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, claims.userId))
      .limit(1);

    if (!row) {
      [row] = await db
        .insert(userProfiles)
        .values({
          id: crypto.randomUUID(),
          userId: claims.userId,
          userEmail: claims.email,
          roleSelected: "professional",
          fullName: null,
          clinicName: "NutriCare Clinic",
        })
        .returning();
    }

    return NextResponse.json(serializeProfile(row));
  } catch (error) {
    return jsonError(error);
  }
}
