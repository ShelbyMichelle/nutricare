import { and, eq, sql } from "drizzle-orm";
import {
  getClinicAdminClinicId,
  isAdminUser,
} from "@/lib/access";
import { db } from "@/lib/db";
import { clinicMemberships, users } from "@/lib/schema";

/**
 * SQL: e-mails of active members of a clinic. Plans are shared for review with the
 * author's clinic (OfficialCare keeps no patient records, so plans are not linked to patients).
 */
export function clinicMemberEmails(clinicId: string) {
  return db
    .select({ email: sql<string>`lower(${users.email})` })
    .from(clinicMemberships)
    .innerJoin(users, eq(users.id, clinicMemberships.userId))
    .where(and(eq(clinicMemberships.clinicId, clinicId), eq(clinicMemberships.status, "active")));
}

export const MEAL_PLAN_STATUSES = [
  "draft",
  "pending_review",
  "approved",
  "rejected",
  "shared",
  "archived",
] as const;

export type MealPlanStatus = (typeof MEAL_PLAN_STATUSES)[number];

export function isMealPlanStatus(value: string): value is MealPlanStatus {
  return (MEAL_PLAN_STATUSES as readonly string[]).includes(value);
}

/** Platform admin or clinic_admin of the author's clinic; authors cannot self-approve. */
export async function canReviewMealPlan(args: {
  userId: number;
  email: string;
  createdByEmail: string | null | undefined;
}) {
  const actor = args.email.toLowerCase();
  const author = String(args.createdByEmail ?? "").toLowerCase();
  if (author && author === actor) return false;

  if (await isAdminUser(args.userId)) return true;

  const clinicId = await getClinicAdminClinicId(args.userId);
  if (!clinicId || !author) return false;
  const members = await clinicMemberEmails(clinicId);
  return members.some((m) => m.email === author);
}

/**
 * Author-driven and reviewer-driven transitions. Returns an error message
 * when the transition is illegal.
 */
export function mealPlanStatusTransitionError(args: {
  from: string;
  to: string;
  isAuthor: boolean;
  canReview: boolean;
}): string | null {
  const from = args.from as MealPlanStatus;
  const to = args.to as MealPlanStatus;
  if (from === to) return null;
  if (!isMealPlanStatus(to)) return "Invalid meal plan status";

  if (args.isAuthor) {
    if (from === "draft" && to === "pending_review") return null;
    if (from === "rejected" && to === "draft") return null;
    if (from === "approved" && to === "shared") return null;
    if (
      (from === "draft" ||
        from === "approved" ||
        from === "shared" ||
        from === "rejected") &&
      to === "archived"
    ) {
      return null;
    }
    if (from === "shared" && to === "approved") return null;
    return "That status change is not allowed for the plan author";
  }

  if (args.canReview) {
    if (from === "pending_review" && (to === "approved" || to === "rejected")) {
      return null;
    }
    if (from === "approved" && to === "shared") return null;
    if (
      (from === "approved" || from === "shared" || from === "rejected") &&
      to === "archived"
    ) {
      return null;
    }
    return "Reviewers may only approve, reject, share, or archive eligible plans";
  }

  return "Not allowed to change meal plan status";
}
