import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import {
  normalizeClinicName,
  serializeClinic,
} from "@/lib/clinic-tenancy";
import { db } from "@/lib/db";
import {
  getClinicAdminClinicId,
  isAdminUser,
} from "@/lib/patient-access";
import { clinics, patients, userProfiles } from "@/lib/schema";

const UpdateSchema = z.object({
  name: z.string().min(1).optional(),
  district: z.string().nullable().optional(),
  active: z.boolean().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const [row] = await db.select().from(clinics).where(eq(clinics.id, id)).limit(1);
    if (!row) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    return NextResponse.json(serializeClinic(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const { id } = await params;
    const admin = await isAdminUser(auth.userId);
    const clinicAdminId = await getClinicAdminClinicId(auth.userId);
    if (!admin && clinicAdminId !== id) {
      return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
    }

    const payload = UpdateSchema.parse(await request.json());
    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (payload.name !== undefined) {
      const name = payload.name.trim().replace(/\s+/g, " ");
      patch.name = name;
      patch.normalizedName = normalizeClinicName(name);
    }
    if (payload.district !== undefined) patch.district = payload.district;
    if (payload.active !== undefined) {
      if (!admin) {
        return NextResponse.json(
          { detail: "Only platform admins can activate or deactivate clinics" },
          { status: 403 },
        );
      }
      patch.active = payload.active;
    }

    const [row] = await db
      .update(clinics)
      .set(patch)
      .where(eq(clinics.id, id))
      .returning();
    if (!row) return NextResponse.json({ detail: "Not found" }, { status: 404 });

    if (payload.name !== undefined) {
      await db
        .update(userProfiles)
        .set({ clinicName: row.name, updatedAt: new Date() })
        .where(eq(userProfiles.clinicId, id));
      await db
        .update(patients)
        .set({ clinicName: row.name, updatedAt: new Date() })
        .where(eq(patients.clinicId, id));
    }

    return NextResponse.json(serializeClinic(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    if (!(await isAdminUser(auth.userId))) {
      return NextResponse.json({ detail: "Administrator access only" }, { status: 403 });
    }
    const { id } = await params;
    const [row] = await db
      .update(clinics)
      .set({ active: false, updatedAt: new Date() })
      .where(eq(clinics.id, id))
      .returning();
    if (!row) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    return NextResponse.json(serializeClinic(row));
  } catch (error) {
    return jsonError(error);
  }
}
