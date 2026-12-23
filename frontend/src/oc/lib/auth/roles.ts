/**
 * Roles and permissions for OfficialCare Next.js Edition.
 *
 * This module is pure (no database, no server imports) so it can be unit-tested
 * and also used by client components to hide controls. Hiding a control is
 * never the protection: every server action and API route calls `can()` again.
 */

export const ACCOUNT_VIEWS = [
  "PROFESSIONAL",
  "STUDENT",
  "PATIENT",
  "GENERAL",
  "INSTITUTION_ADMIN",
] as const;
export type AccountView = (typeof ACCOUNT_VIEWS)[number];

export const ACCOUNT_VIEW_LABEL: Record<AccountView, string> = {
  PROFESSIONAL: "Health professional",
  STUDENT: "Student",
  PATIENT: "Patient",
  GENERAL: "General user",
  INSTITUTION_ADMIN: "Institution administrator",
};

/** Views a person may switch to themselves under "My view". */
export const SWITCHABLE_VIEWS: readonly AccountView[] = ["PROFESSIONAL", "STUDENT", "PATIENT", "GENERAL"];

export type PlatformRole = "SUPER_ADMIN" | "USER";
export type WorkspaceRole = "ADMIN" | "CLINICIAN" | "STUDENT" | "MEMBER";
export type WorkspaceKind = "PERSONAL" | "ORGANISATION";

export const WORKSPACE_ROLE_LABEL: Record<WorkspaceRole, string> = {
  ADMIN: "Administrator",
  CLINICIAN: "Clinician",
  STUDENT: "Student",
  MEMBER: "Member",
};

/**
 * Actions inside a workspace. There are no patient-record actions: OfficialCare
 * keeps no patient data. Extended as modules are added.
 */
export const WORKSPACE_ACTIONS = [
  "clinical.use",
  "workspace.members.manage",
  "workspace.seats.manage",
  "workspace.billing.manage",
  "workspace.settings.manage",
  "workspace.audit.view",
  "selfcare.use",
] as const;
export type WorkspaceAction = (typeof WORKSPACE_ACTIONS)[number];

/** Platform actions reserved for the OfficialCare owner. */
export const PLATFORM_ACTIONS = ["admin.access", "billing.manage", "learning.manage"] as const;
export type PlatformAction = (typeof PLATFORM_ACTIONS)[number];

export type Action = WorkspaceAction | PlatformAction;

export interface Actor {
  userId: string;
  platformRole: PlatformRole;
  view: AccountView;
  /** The active membership, or null when the person has none. */
  membership: {
    workspaceId: string;
    workspaceKind: WorkspaceKind;
    role: WorkspaceRole;
    ended: boolean;
  } | null;
}

/** The workspace a record belongs to. Omit for platform actions. */
export interface Resource {
  workspaceId: string;
}

const ROLE_ACTIONS: Record<WorkspaceRole, ReadonlySet<WorkspaceAction>> = {
  ADMIN: new Set(WORKSPACE_ACTIONS),
  CLINICIAN: new Set<WorkspaceAction>(["clinical.use", "selfcare.use"]),
  STUDENT: new Set<WorkspaceAction>(["clinical.use", "selfcare.use"]),
  MEMBER: new Set<WorkspaceAction>(["selfcare.use"]),
};

function isPlatformAction(action: Action): action is PlatformAction {
  return (PLATFORM_ACTIONS as readonly string[]).includes(action);
}

/**
 * Decides whether `actor` may perform `action` on `resource`.
 * - The owner (SUPER_ADMIN) may do everything.
 * - Platform actions are owner-only.
 * - Workspace actions need an active membership in the record's workspace and
 *   a role that includes the action.
 */
export function can(actor: Actor, action: Action, resource?: Resource): boolean {
  if (actor.platformRole === "SUPER_ADMIN") return true;
  if (isPlatformAction(action)) return false;

  const m = actor.membership;
  if (!m || m.ended) return false;
  if (resource && resource.workspaceId !== m.workspaceId) return false;
  return ROLE_ACTIONS[m.role].has(action);
}

/**
 * Whether the interface shows clinical tools for this view. As in the original
 * app, only the patient view hides them (it shows "My nutrition" instead).
 */
export function showsClinicalTools(view: AccountView): boolean {
  return view !== "PATIENT";
}
