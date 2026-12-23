import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  clinicMemberships,
  clinics,
  type ClinicMembershipRow,
  type ClinicRow,
} from "@/lib/schema";

export function normalizeClinicName(value: string | null | undefined) {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export const CLINIC_MEMBER_ROLES = [
  "clinic_admin",
  "clinician",
  "viewer",
] as const;

export type ClinicMemberRole = (typeof CLINIC_MEMBER_ROLES)[number];

export const CLINIC_MEMBER_STATUSES = [
  "active",
  "invited",
  "revoked",
] as const;

export type ClinicMemberStatus = (typeof CLINIC_MEMBER_STATUSES)[number];

export const DEFAULT_CLINIC_NAME = "OfficialCare Clinic";

export function membershipRoleForWorkspaceRole(
  roleSelected: string | null | undefined,
): ClinicMemberRole {
  if (roleSelected === "clinic_admin") return "clinic_admin";
  if (roleSelected === "student") return "viewer";
  return "clinician";
}

export function serializeClinic(row: ClinicRow) {
  return {
    id: row.id,
    name: row.name,
    normalized_name: row.normalizedName,
    district: row.district,
    active: row.active,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

export function serializeClinicMembership(row: ClinicMembershipRow) {
  return {
    id: row.id,
    clinic_id: row.clinicId,
    user_id: row.userId,
    role: row.role,
    status: row.status,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

export async function getClinicById(clinicId: string | null | undefined) {
  if (!clinicId) return null;
  const [row] = await db
    .select()
    .from(clinics)
    .where(eq(clinics.id, clinicId))
    .limit(1);
  return row ?? null;
}

export async function findClinicByNormalizedName(name: string) {
  const normalized = normalizeClinicName(name);
  if (!normalized) return null;
  const [row] = await db
    .select()
    .from(clinics)
    .where(eq(clinics.normalizedName, normalized))
    .limit(1);
  return row ?? null;
}

/** Resolve or create a clinic from a display name. */
export async function ensureClinicFromName(args: {
  name: string;
  district?: string | null;
}) {
  const display = String(args.name ?? "").trim().replace(/\s+/g, " ");
  const normalized = normalizeClinicName(display);
  if (!normalized) return null;
  const existing = await findClinicByNormalizedName(normalized);
  if (existing) return existing;
  try {
    const [row] = await db
      .insert(clinics)
      .values({
        id: crypto.randomUUID(),
        name: display,
        normalizedName: normalized,
        district: args.district ?? null,
        active: true,
      })
      .returning();
    return row ?? null;
  } catch {
    return findClinicByNormalizedName(normalized);
  }
}

export async function getActiveMemberships(userId: number) {
  return db
    .select()
    .from(clinicMemberships)
    .where(
      and(
        eq(clinicMemberships.userId, userId),
        eq(clinicMemberships.status, "active"),
      ),
    );
}

export async function getActiveClinicIds(userId: number) {
  const rows = await getActiveMemberships(userId);
  return rows.map((row) => row.clinicId);
}

export async function getActiveMembershipForClinic(
  userId: number,
  clinicId: string,
) {
  const [row] = await db
    .select()
    .from(clinicMemberships)
    .where(
      and(
        eq(clinicMemberships.userId, userId),
        eq(clinicMemberships.clinicId, clinicId),
        eq(clinicMemberships.status, "active"),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function upsertClinicMembership(args: {
  clinicId: string;
  userId: number;
  role: ClinicMemberRole;
  status?: ClinicMemberStatus;
}) {
  const status = args.status ?? "active";
  const [existing] = await db
    .select()
    .from(clinicMemberships)
    .where(
      and(
        eq(clinicMemberships.clinicId, args.clinicId),
        eq(clinicMemberships.userId, args.userId),
      ),
    )
    .limit(1);
  if (existing) {
    const [row] = await db
      .update(clinicMemberships)
      .set({
        role: args.role,
        status,
        updatedAt: new Date(),
      })
      .where(eq(clinicMemberships.id, existing.id))
      .returning();
    return row;
  }
  const [row] = await db
    .insert(clinicMemberships)
    .values({
      id: crypto.randomUUID(),
      clinicId: args.clinicId,
      userId: args.userId,
      role: args.role,
      status,
    })
    .returning();
  return row;
}

export async function revokeOtherClinicMemberships(
  userId: number,
  keepClinicId: string | null,
) {
  const rows = await db
    .select()
    .from(clinicMemberships)
    .where(
      and(
        eq(clinicMemberships.userId, userId),
        eq(clinicMemberships.status, "active"),
      ),
    );
  const toRevoke = rows.filter((row) => row.clinicId !== keepClinicId);
  if (!toRevoke.length) return;
  await db
    .update(clinicMemberships)
    .set({ status: "revoked", updatedAt: new Date() })
    .where(
      inArray(
        clinicMemberships.id,
        toRevoke.map((row) => row.id),
      ),
    );
}

export async function syncProfileClinicMembership(args: {
  userId: number;
  clinicId: string | null | undefined;
  roleSelected: string | null | undefined;
}) {
  if (!args.clinicId) {
    await revokeOtherClinicMemberships(args.userId, null);
    return null;
  }
  if (args.roleSelected === "patient") {
    await revokeOtherClinicMemberships(args.userId, null);
    return null;
  }
  const role = membershipRoleForWorkspaceRole(args.roleSelected);
  const membership = await upsertClinicMembership({
    clinicId: args.clinicId,
    userId: args.userId,
    role,
    status: "active",
  });
  await revokeOtherClinicMemberships(args.userId, args.clinicId);
  return membership;
}
