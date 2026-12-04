import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { patients, userProfiles, users } from "@/lib/schema";

export function normalizeClinicName(value: string | null | undefined) {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export async function isAdminUser(userId: number) {
  const [account] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return account?.role === "admin";
}

/** Latest workspace profile for a user (role + clinic_name). */
export async function getWorkspaceProfile(userId: number) {
  const [profile] = await db
    .select({
      roleSelected: userProfiles.roleSelected,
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
 * Clinic name for a clinic_admin with a non-empty organisation field.
 * Returns null for other roles or blank clinic names.
 */
export async function getClinicAdminClinicName(userId: number) {
  const profile = await getWorkspaceProfile(userId);
  if (!profile || profile.roleSelected !== "clinic_admin") return null;
  const clinic = normalizeClinicName(profile.clinicName);
  return clinic || null;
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
 * Read access: platform admin, owning dietitian, or clinic_admin whose
 * clinic_name matches the patient (case-normalized).
 */
export async function canViewPatient(
  userId: number,
  email: string,
  patientId: string,
) {
  if (await canManagePatient(userId, email, patientId)) return true;
  const clinic = await getClinicAdminClinicName(userId);
  if (!clinic) return false;
  const [patient] = await db
    .select({ id: patients.id })
    .from(patients)
    .where(
      and(
        eq(patients.id, patientId),
        sql`lower(trim(both from coalesce(${patients.clinicName}, ''))) = ${clinic}`,
      ),
    )
    .limit(1);
  return Boolean(patient);
}

/**
 * Legacy name used across mutation routes. Kept as manage/write access so
 * clinic_admin oversight cannot mutate another clinician's records by accident.
 */
export async function canAccessPatient(
  userId: number,
  email: string,
  patientId: string,
) {
  return canManagePatient(userId, email, patientId);
}
