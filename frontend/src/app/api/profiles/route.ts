import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { requireUserRoute, isUnauthorizedResponse } from "@/lib/auth-middleware";
import {
  ensureClinicFromName,
  findClinicByNormalizedName,
  getActiveMembershipForClinic,
  getClinicById,
  syncProfileClinicMembership,
} from "@/lib/clinic-tenancy";
import { db } from "@/lib/db";
import {
  getClinicAdminClinicId,
  isAdminUser,
} from "@/lib/patient-access";
import { serializeProfile } from "@/lib/patient-serialize";
import { userProfiles } from "@/lib/schema";

const CreateSchema = z.object({
  user_id: z.union([z.number(), z.string()]),
  user_email: z.string().email(),
  full_name: z.string().nullable().optional(),
  role_selected: z.enum(["professional", "student", "patient", "clinic_admin", "admin"]).optional(),
  health_focus: z.array(z.string()).nullable().optional(),
  health_focus_other: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  clinic_id: z.string().nullable().optional(),
  clinic_name: z.string().nullable().optional(),
  district: z.string().nullable().optional(),
  professional_title: z.string().nullable().optional(),
  license_number: z.string().nullable().optional(),
  supervisor_name: z.string().nullable().optional(),
  consent_privacy: z.boolean().optional(),
  consent_date: z.string().nullable().optional(),
  consent_version: z.string().nullable().optional(),
  onboarded: z.boolean().optional(),
});

async function resolveClinicFields(args: {
  clinicId?: string | null;
  clinicName?: string | null;
  district?: string | null;
}) {
  if (args.clinicId) {
    const clinic = await getClinicById(args.clinicId);
    if (clinic) return { clinicId: clinic.id, clinicName: clinic.name };
  }
  if (args.clinicName) {
    const clinic = await ensureClinicFromName({
      name: args.clinicName,
      district: args.district,
    });
    if (clinic) return { clinicId: clinic.id, clinicName: clinic.name };
  }
  return {
    clinicId: args.clinicId ?? null,
    clinicName: args.clinicName ?? null,
  };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;

    const userIdRaw = request.nextUrl.searchParams.get("user_id");
    const userId = userIdRaw ? Number(userIdRaw) : NaN;
    const clinicIdParam = request.nextUrl.searchParams.get("clinic_id");
    const clinicParam = request.nextUrl.searchParams.get("clinic_name");
    const admin = await isAdminUser(auth.userId);

    if (clinicIdParam || clinicParam) {
      let clinicId = clinicIdParam;
      if (!clinicId && clinicParam) {
        const found = await findClinicByNormalizedName(clinicParam);
        clinicId = found?.id ?? null;
        if (!clinicId) {
          return NextResponse.json({ items: [] });
        }
      }
      const ownClinicId = await getClinicAdminClinicId(auth.userId);
      if (!admin && ownClinicId !== clinicId) {
        const membership = clinicId
          ? await getActiveMembershipForClinic(auth.userId, clinicId)
          : null;
        if (!membership) {
          return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
        }
      }
      const rows = await db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.clinicId, clinicId!))
        .orderBy(desc(userProfiles.createdAt))
        .limit(200);
      return NextResponse.json({ items: rows.map(serializeProfile) });
    }

    if (Number.isFinite(userId)) {
      if (userId !== auth.userId && !admin) {
        return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
      }
      const rows = await db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.userId, userId))
        .orderBy(desc(userProfiles.createdAt))
        .limit(20);
      return NextResponse.json({ items: rows.map(serializeProfile) });
    }

    if (!admin) {
      const rows = await db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.userId, auth.userId))
        .orderBy(desc(userProfiles.createdAt))
        .limit(20);
      return NextResponse.json({ items: rows.map(serializeProfile) });
    }

    const rows = await db
      .select()
      .from(userProfiles)
      .orderBy(desc(userProfiles.createdAt))
      .limit(500);

    return NextResponse.json({ items: rows.map(serializeProfile) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;

    const payload = CreateSchema.parse(await request.json());
    const userId = Number(payload.user_id);
    if (!Number.isFinite(userId)) {
      return NextResponse.json({ detail: "Invalid user_id" }, { status: 400 });
    }
    const requesterIsAdmin = await isAdminUser(auth.userId);
    if (userId !== auth.userId && !requesterIsAdmin) {
      return NextResponse.json({ detail: "You can only create your own profile" }, { status: 403 });
    }
    if (payload.role_selected === "admin" && !requesterIsAdmin) {
      return NextResponse.json({ detail: "Administrator access only" }, { status: 403 });
    }
    // Clinic administrator is granted by a platform/clinic admin, never self-service.
    if (payload.role_selected === "clinic_admin" && !requesterIsAdmin) {
      return NextResponse.json(
        { detail: "Clinic administrator access must be granted by an administrator" },
        { status: 403 },
      );
    }

    const clinic = await resolveClinicFields({
      clinicId: payload.clinic_id,
      clinicName: payload.clinic_name,
      district: payload.district,
    });

    const roleSelected = payload.role_selected ?? "professional";
    const [row] = await db
      .insert(userProfiles)
      .values({
        id: crypto.randomUUID(),
        userId,
        userEmail: payload.user_email,
        fullName: payload.full_name ?? null,
        roleSelected,
        healthFocus: payload.health_focus ?? [],
        healthFocusOther: payload.health_focus_other ?? null,
        phone: payload.phone ?? null,
        clinicId: clinic.clinicId,
        clinicName: clinic.clinicName,
        district: payload.district ?? null,
        professionalTitle: payload.professional_title ?? null,
        licenseNumber: payload.license_number ?? null,
        supervisorName: payload.supervisor_name ?? null,
        consentPrivacy: payload.consent_privacy ?? false,
        consentDate: payload.consent_date ?? null,
        consentVersion: payload.consent_version ?? null,
        onboarded: payload.onboarded ?? false,
      })
      .returning();

    await syncProfileClinicMembership({
      userId,
      clinicId: clinic.clinicId,
      roleSelected,
    });

    return NextResponse.json(serializeProfile(row), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
