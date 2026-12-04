import { and, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import {
  CLINIC_MEMBER_ROLES,
  serializeClinicMembership,
  upsertClinicMembership,
} from "@/lib/clinic-tenancy";
import { db } from "@/lib/db";
import {
  getClinicAdminClinicId,
  isAdminUser,
} from "@/lib/patient-access";
import { clinicMemberships, userProfiles, users } from "@/lib/schema";

const CreateSchema = z
  .object({
    clinic_id: z.string().min(1),
    user_id: z.number().int().positive().optional(),
    email: z.string().email().optional(),
    role: z.enum(CLINIC_MEMBER_ROLES).optional(),
    status: z.enum(["active", "invited", "revoked"]).optional(),
  })
  .refine((value) => value.user_id != null || Boolean(value.email?.trim()), {
    message: "user_id or email is required",
  });

export async function GET(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const clinicId = request.nextUrl.searchParams.get("clinic_id");
    const userIdRaw = request.nextUrl.searchParams.get("user_id");
    const clinicAdminId = await getClinicAdminClinicId(auth.userId);

    if (clinicId) {
      if (!admin && clinicAdminId !== clinicId) {
        return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
      }
      const rows = await db
        .select({
          membership: clinicMemberships,
          email: users.email,
          fullName: userProfiles.fullName,
          roleSelected: userProfiles.roleSelected,
        })
        .from(clinicMemberships)
        .leftJoin(users, eq(users.id, clinicMemberships.userId))
        .leftJoin(userProfiles, eq(userProfiles.userId, clinicMemberships.userId))
        .where(eq(clinicMemberships.clinicId, clinicId))
        .orderBy(desc(clinicMemberships.updatedAt));
      return NextResponse.json({
        items: rows.map((row) => ({
          ...serializeClinicMembership(row.membership),
          user_email: row.email,
          full_name: row.fullName,
          role_selected: row.roleSelected,
        })),
      });
    }

    const userId = userIdRaw ? Number(userIdRaw) : auth.userId;
    if (!admin && userId !== auth.userId) {
      return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
    }
    const rows = await db
      .select()
      .from(clinicMemberships)
      .where(eq(clinicMemberships.userId, userId))
      .orderBy(desc(clinicMemberships.updatedAt));
    return NextResponse.json({ items: rows.map(serializeClinicMembership) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const payload = CreateSchema.parse(await request.json());
    const admin = await isAdminUser(auth.userId);
    const clinicAdminId = await getClinicAdminClinicId(auth.userId);
    if (!admin && clinicAdminId !== payload.clinic_id) {
      return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
    }

    const role = payload.role ?? "clinician";
    if (!admin && role === "clinic_admin" && clinicAdminId !== payload.clinic_id) {
      return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
    }

    let userId = payload.user_id;
    if (!userId && payload.email) {
      const [byEmail] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, payload.email.trim().toLowerCase()))
        .limit(1);
      userId = byEmail?.id;
    }
    if (!userId) {
      return NextResponse.json({ detail: "User not found" }, { status: 404 });
    }

    const [account] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!account) {
      return NextResponse.json({ detail: "User not found" }, { status: 404 });
    }

    const row = await upsertClinicMembership({
      clinicId: payload.clinic_id,
      userId,
      role,
      status: payload.status ?? "active",
    });

    // Keep profile clinic pointer in sync for primary membership
    await db
      .update(userProfiles)
      .set({
        clinicId: payload.clinic_id,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(userProfiles.userId, userId),
        ),
      );

    return NextResponse.json(serializeClinicMembership(row!), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
