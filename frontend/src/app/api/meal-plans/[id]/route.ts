import { and, eq, inArray, or, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { requirePremiumRoute } from "@/lib/subscription-access";
import { writeAuditLog } from "@/lib/audit.server";
import { db } from "@/lib/db";
import {
  canReviewMealPlan,
  mealPlanStatusTransitionError,
} from "@/lib/meal-plan-access";
import {
  getClinicAdminClinicName,
  canAccessPatient,
  isAdminUser,
} from "@/lib/patient-access";
import { mealPlans, patients } from "@/lib/schema";

function serialize(row: typeof mealPlans.$inferSelect) {
  return {
    id: row.id,
    title: row.title,
    patient_id: row.patientId,
    patient_name: row.patientName,
    purpose: row.purpose,
    pathway_id: row.pathwayId,
    day_count: row.dayCount,
    target_energy_kcal: row.targetEnergyKcal,
    target_protein_g: row.targetProteinG,
    status: row.status,
    reviewed_by: row.reviewedBy,
    reviewed_at: row.reviewedAt,
    review_note: row.reviewNote,
    notes: row.notes,
    meals: row.meals,
    created_by_email: row.createdByEmail,
    created_at: row.createdAt,
    created_date: row.createdAt.toISOString(),
    updated_at: row.updatedAt,
  };
}

const UpdateSchema = z.object({
  title: z.string().min(1).optional(),
  patient_id: z.string().nullable().optional(),
  patient_name: z.string().nullable().optional(),
  purpose: z.string().nullable().optional(),
  pathway_id: z.string().nullable().optional(),
  day_count: z.number().int().min(1).max(7).optional(),
  target_energy_kcal: z.number().nullable().optional(),
  target_protein_g: z.number().nullable().optional(),
  status: z.string().optional(),
  review_note: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  meals: z.array(z.record(z.string(), z.unknown())).optional(),
});

type Params = { params: Promise<{ id: string }> };

async function loadVisiblePlan(
  id: string,
  userId: number,
  email: string,
  admin: boolean,
) {
  if (admin) {
    const [row] = await db
      .select()
      .from(mealPlans)
      .where(eq(mealPlans.id, id))
      .limit(1);
    return row ?? null;
  }

  const owned = and(
    eq(mealPlans.id, id),
    sql`lower(${mealPlans.createdByEmail}) = ${email.toLowerCase()}`,
  );
  const clinic = await getClinicAdminClinicName(userId);
  if (!clinic) {
    const [row] = await db.select().from(mealPlans).where(owned).limit(1);
    return row ?? null;
  }

  const [row] = await db
    .select()
    .from(mealPlans)
    .where(
      or(
        owned,
        and(
          eq(mealPlans.id, id),
          eq(mealPlans.status, "pending_review"),
          inArray(
            mealPlans.patientId,
            db
              .select({ id: patients.id })
              .from(patients)
              .where(
                sql`lower(trim(both from coalesce(${patients.clinicName}, ''))) = ${clinic}`,
              ),
          ),
        ),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const { id } = await params;
    const row = await loadVisiblePlan(id, auth.userId, auth.email, admin);
    if (!row) return NextResponse.json({ detail: "Not found" }, { status: 404 });
    return NextResponse.json(serialize(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const existing = await loadVisiblePlan(id, auth.userId, auth.email, admin);
    if (!existing) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }

    const payload = UpdateSchema.parse(await request.json());
    const isAuthor =
      String(existing.createdByEmail ?? "").toLowerCase() ===
      auth.email.toLowerCase();
    const canReview = await canReviewMealPlan({
      userId: auth.userId,
      email: auth.email,
      createdByEmail: existing.createdByEmail,
      patientId: existing.patientId,
    });

    // Content edits: author only (or platform admin)
    const contentKeys = [
      payload.title,
      payload.patient_id,
      payload.purpose,
      payload.pathway_id,
      payload.day_count,
      payload.target_energy_kcal,
      payload.target_protein_g,
      payload.notes,
      payload.meals,
    ];
    const touchesContent = contentKeys.some((value) => value !== undefined);
    if (touchesContent && !isAuthor && !admin) {
      return NextResponse.json(
        { detail: "Only the plan author can edit meal content" },
        { status: 403 },
      );
    }
    if (
      touchesContent &&
      existing.status === "pending_review" &&
      !admin
    ) {
      return NextResponse.json(
        { detail: "Withdraw from review before editing" },
        { status: 400 },
      );
    }

    let patientName = payload.patient_name;
    if (payload.patient_id) {
      if (
        !(await canAccessPatient(auth.userId, auth.email, payload.patient_id))
      ) {
        return NextResponse.json(
          { detail: "Patient not found" },
          { status: 404 },
        );
      }
      const [patient] = await db
        .select({ fullName: patients.fullName })
        .from(patients)
        .where(eq(patients.id, payload.patient_id))
        .limit(1);
      if (!patient) {
        return NextResponse.json(
          { detail: "Patient not found" },
          { status: 404 },
        );
      }
      patientName = patient.fullName;
    } else if (payload.patient_id === null) {
      patientName = null;
    }

    let nextStatus = existing.status;
    let reviewedBy = existing.reviewedBy;
    let reviewedAt = existing.reviewedAt;
    let reviewNote = existing.reviewNote;

    if (payload.status !== undefined && payload.status !== existing.status) {
      if (
        (payload.status === "approved" || payload.status === "rejected") &&
        isAuthor
      ) {
        return NextResponse.json(
          { detail: "Authors cannot approve or reject their own plans" },
          { status: 403 },
        );
      }

      const authorError = mealPlanStatusTransitionError({
        from: existing.status,
        to: payload.status,
        isAuthor: true,
        canReview: false,
      });
      const reviewError = mealPlanStatusTransitionError({
        from: existing.status,
        to: payload.status,
        isAuthor: false,
        canReview: true,
      });
      const allowedAsAuthor = isAuthor && !authorError;
      const allowedAsReviewer = canReview && !reviewError;
      if (!allowedAsAuthor && !allowedAsReviewer) {
        return NextResponse.json(
          {
            detail:
              (isAuthor ? authorError : null) ||
              (canReview ? reviewError : null) ||
              "That status change is not allowed",
          },
          { status: 400 },
        );
      }

      nextStatus = payload.status;
      if (payload.status === "approved" || payload.status === "rejected") {
        reviewedBy = auth.email.toLowerCase();
        reviewedAt = new Date();
        reviewNote =
          payload.review_note !== undefined
            ? payload.review_note
            : existing.reviewNote;
      }
      if (payload.status === "draft") {
        reviewedBy = null;
        reviewedAt = null;
        reviewNote = null;
      }
    } else if (payload.review_note !== undefined && canReview) {
      reviewNote = payload.review_note;
    }

    const [row] = await db
      .update(mealPlans)
      .set({
        ...(payload.title !== undefined ? { title: payload.title } : {}),
        ...(payload.patient_id !== undefined
          ? { patientId: payload.patient_id }
          : {}),
        ...(payload.patient_id !== undefined
          ? { patientName }
          : admin && payload.patient_name !== undefined
            ? { patientName: payload.patient_name }
            : {}),
        ...(payload.purpose !== undefined ? { purpose: payload.purpose } : {}),
        ...(payload.pathway_id !== undefined
          ? { pathwayId: payload.pathway_id }
          : {}),
        ...(payload.day_count !== undefined
          ? { dayCount: payload.day_count }
          : {}),
        ...(payload.target_energy_kcal !== undefined
          ? { targetEnergyKcal: payload.target_energy_kcal }
          : {}),
        ...(payload.target_protein_g !== undefined
          ? { targetProteinG: payload.target_protein_g }
          : {}),
        status: nextStatus,
        reviewedBy,
        reviewedAt,
        reviewNote,
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        ...(payload.meals !== undefined ? { meals: payload.meals } : {}),
        updatedAt: new Date(),
      })
      .where(eq(mealPlans.id, id))
      .returning();

    if (!row) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }

    if (payload.status && payload.status !== existing.status) {
      const action =
        payload.status === "pending_review"
          ? "meal_plan.submitted"
          : payload.status === "approved"
            ? "meal_plan.approved"
            : payload.status === "rejected"
              ? "meal_plan.rejected"
              : payload.status === "shared"
                ? "meal_plan.shared"
                : `meal_plan.${payload.status}`;
      await writeAuditLog({
        actorEmail: auth.email,
        actorRole: admin ? "admin" : "professional",
        action,
        targetType: "MealPlan",
        targetLabel: row.title,
        details: `${row.title} · ${existing.status} → ${row.status}${
          row.reviewNote ? ` · ${row.reviewNote}` : ""
        }`,
      });
    }

    return NextResponse.json(serialize(row));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);
    const { id } = await params;
    const [deleted] = await db
      .delete(mealPlans)
      .where(
        admin
          ? eq(mealPlans.id, id)
          : and(
              eq(mealPlans.id, id),
              sql`lower(${mealPlans.createdByEmail}) = ${auth.email.toLowerCase()}`,
            ),
      )
      .returning({ id: mealPlans.id });
    if (!deleted) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
