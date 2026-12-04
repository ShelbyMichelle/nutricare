import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import {
  ensureClinicFromName,
  getClinicById,
  syncProfileClinicMembership,
} from "@/lib/clinic-tenancy";
import { db } from "@/lib/db";
import { serializeProfile } from "@/lib/patient-serialize";
import { userProfiles } from "@/lib/schema";
import { isAdminUser } from "@/lib/patient-access";

const UpdateSchema = z.object({
  role_selected: z.enum(["professional", "student", "patient", "clinic_admin", "admin"]).optional(),
  health_focus: z.array(z.string()).nullable().optional(),
  health_focus_other: z.string().nullable().optional(),
  full_name: z.string().nullable().optional(),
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
  user_email: z.string().optional(),
  user_id: z.union([z.number(), z.string()]).optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireUserRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;

    const { id } = await params;
    const payload = UpdateSchema.parse(await request.json());
    const [existing] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ detail: "Profile not found" }, { status: 404 });
    }
    const requesterIsAdmin = await isAdminUser(auth.userId);
    if (existing.userId !== auth.userId && !requesterIsAdmin) {
      return NextResponse.json({ detail: "You can only update your own profile" }, { status: 403 });
    }
    if (payload.role_selected === "admin" && !requesterIsAdmin) {
      return NextResponse.json({ detail: "Administrator access only" }, { status: 403 });
    }
    if (
      payload.role_selected === "clinic_admin" &&
      payload.role_selected !== existing.roleSelected &&
      !requesterIsAdmin
    ) {
      return NextResponse.json(
        { detail: "Clinic administrator access must be granted by an administrator" },
        { status: 403 },
      );
    }

    let clinicId = existing.clinicId;
    let clinicName = existing.clinicName;
    if (payload.clinic_id !== undefined) {
      if (payload.clinic_id) {
        const clinic = await getClinicById(payload.clinic_id);
        clinicId = clinic?.id ?? null;
        clinicName = clinic?.name ?? null;
      } else {
        clinicId = null;
        clinicName = payload.clinic_name ?? null;
      }
    } else if (payload.clinic_name !== undefined) {
      if (payload.clinic_name) {
        const clinic = await ensureClinicFromName({
          name: payload.clinic_name,
          district: payload.district ?? existing.district,
        });
        clinicId = clinic?.id ?? null;
        clinicName = clinic?.name ?? payload.clinic_name;
      } else {
        clinicId = null;
        clinicName = null;
      }
    }

    const roleSelected = payload.role_selected ?? existing.roleSelected;

    const [row] = await db
      .update(userProfiles)
      .set({
        ...(payload.role_selected !== undefined
          ? { roleSelected: payload.role_selected }
          : {}),
        ...(payload.health_focus !== undefined
          ? { healthFocus: payload.health_focus ?? [] }
          : {}),
        ...(payload.health_focus_other !== undefined
          ? { healthFocusOther: payload.health_focus_other }
          : {}),
        ...(payload.full_name !== undefined
          ? { fullName: payload.full_name }
          : {}),
        ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
        clinicId,
        clinicName,
        ...(payload.district !== undefined
          ? { district: payload.district }
          : {}),
        ...(payload.professional_title !== undefined
          ? { professionalTitle: payload.professional_title }
          : {}),
        ...(payload.license_number !== undefined
          ? { licenseNumber: payload.license_number }
          : {}),
        ...(payload.supervisor_name !== undefined
          ? { supervisorName: payload.supervisor_name }
          : {}),
        ...(payload.consent_privacy !== undefined
          ? { consentPrivacy: payload.consent_privacy }
          : {}),
        ...(payload.consent_date !== undefined
          ? { consentDate: payload.consent_date }
          : {}),
        ...(payload.consent_version !== undefined
          ? { consentVersion: payload.consent_version }
          : {}),
        ...(payload.onboarded !== undefined
          ? { onboarded: payload.onboarded }
          : {}),
        ...(payload.user_email !== undefined
          ? { userEmail: payload.user_email }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(userProfiles.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Profile not found" }, { status: 404 });
    }

    await syncProfileClinicMembership({
      userId: row.userId,
      clinicId: row.clinicId,
      roleSelected,
    });

    return NextResponse.json(serializeProfile(row));
  } catch (error) {
    return jsonError(error);
  }
}
