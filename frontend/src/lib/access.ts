/** Account and clinic access helpers. OfficialCare keeps no patient records, so there are no patient checks. */
import { desc, eq } from "drizzle-orm";
import { getActiveMemberships, normalizeClinicName } from "@/lib/clinic-tenancy";
import { db } from "@/lib/db";
import { userProfiles, users } from "@/lib/schema";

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
