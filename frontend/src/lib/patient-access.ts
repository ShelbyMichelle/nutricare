import { and, desc, eq, inArray, sql } from "drizzle-orm";
import {
  getActiveClinicIds,
  getActiveMembershipForClinic,
  getActiveMemberships,
  normalizeClinicName,
} from "@/lib/clinic-tenancy";
import { db } from "@/lib/db";
import { patients, userProfiles, users } from "@/lib/schema";

export { normalizeClinicName };

export async function isAdminUser(userId: number) {
  const [account] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return account?.role === "admin";
}

/** Latest workspace profile for a user (role + clinic). */
export async function getWorkspaceProfile(userId: number) {
  const [profile] = await db
    .select({
      roleSelected: userProfiles.roleSelected,
      clinicId: userProfiles.clinicId,
      clinicName: userProfiles.clinicName,
      userEmail: userProfiles.userEmail,
      fullName: userProfiles.fullName,
    })
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .orderBy(desc(userProfiles.updatedAt))
    .limit(1);
  return profile ?? null;
}

/**
 * Clinic id for a clinic_admin with an active membership (preferred)
 * or workspace clinic_id when role is clinic_admin.
 */
export async function getClinicAdminClinicId(userId: number) {
  const memberships = await getActiveMemberships(userId);
  const adminMembership = memberships.find((m) => m.role === "clinic_admin");
  if (adminMembership) return adminMembership.clinicId;

  const profile = await getWorkspaceProfile(userId);
  if (!profile || profile.roleSelected !== "clinic_admin") return null;
  return profile.clinicId || null;
}

/**
 * @deprecated Prefer getClinicAdminClinicId. Kept for callers that still
 * display or filter by name during transition.
 */
export async function getClinicAdminClinicName(userId: number) {
  const clinicId = await getClinicAdminClinicId(userId);
  if (!clinicId) return null;
  const profile = await getWorkspaceProfile(userId);
  const name = normalizeClinicName(profile?.clinicName);
  return name || null;
}

/** Platform admin or owning dietitian — allowed to mutate patient records. */
export async function canManagePatient(
  userId: number,
  email: string,
  patientId: string,
) {
  const admin = await isAdminUser(userId);
  const [patient] = await db
    .select({ id: patients.id })
    .from(patients)
    .where(
      admin
        ? eq(patients.id, patientId)
        : and(
            eq(patients.id, patientId),
            sql`lower(${patients.dietitianEmail}) = ${email.toLowerCase()}`,
          ),
    )
    .limit(1);
  return Boolean(patient);
}

/**
 * Read access: manage rights, or active membership on the patient's clinic_id
 * (clinic_admin, clinician, or viewer).
 */
export async function canViewPatient(
  userId: number,
  email: string,
  patientId: string,
) {
  if (await canManagePatient(userId, email, patientId)) return true;

  const [patient] = await db
    .select({ id: patients.id, clinicId: patients.clinicId })
    .from(patients)
    .where(eq(patients.id, patientId))
    .limit(1);
  if (!patient?.clinicId) return false;

  const membership = await getActiveMembershipForClinic(
    userId,
    patient.clinicId,
  );
  if (!membership) return false;
  return ["clinic_admin", "clinician", "viewer"].includes(membership.role);
}

/**
 * Legacy name used across mutation routes. Kept as manage/write access so
 * clinic members cannot mutate another clinician's records by accident.
 */
export async function canAccessPatient(
  userId: number,
  email: string,
  patientId: string,
) {
  return canManagePatient(userId, email, patientId);
}

/** Clinic ids the user can list patients for (active memberships). */
export async function getViewableClinicIds(userId: number) {
  return getActiveClinicIds(userId);
}

/** SQL-friendly: patient belongs to one of the given clinic ids. */
export function patientInClinics(
  clinicIds: string[],
) {
  if (!clinicIds.length) return sql`false`;
  return inArray(patients.clinicId, clinicIds);
}
