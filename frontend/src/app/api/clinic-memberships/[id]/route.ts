import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import {
  CLINIC_MEMBER_ROLES,
  serializeClinicMembership,
} from "@/lib/clinic-tenancy";
import { db } from "@/lib/db";
import {
  getClinicAdminClinicId,
  isAdminUser,
} from "@/lib/patient-access";
import { clinicMemberships } from "@/lib/schema";

const UpdateSchema = z.object({
  role: z.enum(CLINIC_MEMBER_ROLES).optional(),
  status: z.enum(["active", "invited", "revoked"]).optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const [existing] = await db
      .select()
      .from(clinicMemberships)
      .where(eq(clinicMemberships.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }

    const admin = await isAdminUser(auth.userId);
    const clinicAdminId = await getClinicAdminClinicId(auth.userId);
    if (!admin && clinicAdminId !== existing.clinicId) {
      return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
    }

    const payload = UpdateSchema.parse(await request.json());
    const [row] = await db
      .update(clinicMemberships)
      .set({
        ...(payload.role !== undefined ? { role: payload.role } : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(clinicMemberships.id, id))
      .returning();
    return NextResponse.json(serializeClinicMembership(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const [existing] = await db
      .select()
      .from(clinicMemberships)
      .where(eq(clinicMemberships.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }

    const admin = await isAdminUser(auth.userId);
    const clinicAdminId = await getClinicAdminClinicId(auth.userId);
    if (!admin && clinicAdminId !== existing.clinicId) {
      return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
    }

    const [row] = await db
      .update(clinicMemberships)
      .set({ status: "revoked", updatedAt: new Date() })
      .where(eq(clinicMemberships.id, id))
      .returning();
    return NextResponse.json(serializeClinicMembership(row));
  } catch (error) {
    return jsonError(error);
  }
}
