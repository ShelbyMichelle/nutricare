import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import {
  DEFAULT_CLINIC_NAME,
  ensureClinicFromName,
  syncProfileClinicMembership,
} from "@/lib/clinic-tenancy";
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
      const clinic = await ensureClinicFromName({ name: DEFAULT_CLINIC_NAME });
      [row] = await db
        .insert(userProfiles)
        .values({
          id: crypto.randomUUID(),
          userId: claims.userId,
          userEmail: claims.email,
          roleSelected: "professional",
          fullName: null,
          clinicId: clinic?.id ?? null,
          clinicName: clinic?.name ?? DEFAULT_CLINIC_NAME,
        })
        .returning();
      if (row && clinic) {
        await syncProfileClinicMembership({
          userId: claims.userId,
          clinicId: clinic.id,
          roleSelected: "professional",
        });
      }
    }

    return NextResponse.json(serializeProfile(row));
  } catch (error) {
    return jsonError(error);
  }
}
