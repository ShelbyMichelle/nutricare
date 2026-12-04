import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { sendAppointmentReminder } from "@/lib/appointment-email";
import { jsonError } from "@/lib/api-error";
import { isUnauthorizedResponse } from "@/lib/auth-middleware";
import { db } from "@/lib/db";
import { canAccessPatient, isAdminUser } from "@/lib/patient-access";
import { serializeAppointment } from "@/lib/patient-serialize";
import { appointments } from "@/lib/schema";
import { requirePremiumRoute } from "@/lib/subscription-access";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const auth = await requirePremiumRoute(request);
    if (isUnauthorizedResponse(auth)) return auth;
    const admin = await isAdminUser(auth.userId);

    const [existing] = await db
      .select()
      .from(appointments)
      .where(eq(appointments.id, id))
      .limit(1);

    if (
      !existing ||
      (!admin &&
        (!existing.patientId ||
          !(await canAccessPatient(auth.userId, auth.email, existing.patientId))))
    ) {
      return NextResponse.json({ detail: "Not found" }, { status: 404 });
    }

    if (existing.status !== "scheduled") {
      return NextResponse.json(
        { detail: "Only scheduled appointments can be reminded" },
        { status: 400 },
      );
    }

    const email = existing.patientUserEmail?.trim();
    if (!email) {
      return NextResponse.json(
        { detail: "This appointment has no portal email" },
        { status: 400 },
      );
    }

    const result = await sendAppointmentReminder({
      patientUserEmail: email,
      patientName: existing.patientName,
      clinicianName: existing.clinicianName,
      scheduledFor: existing.scheduledFor,
      title: existing.title,
      mode: existing.mode,
    });

    if (!result.sent) {
      return NextResponse.json(
        { detail: "Could not send the reminder email" },
        { status: 502 },
      );
    }

    const [row] = await db
      .update(appointments)
      .set({ reminderSentAt: new Date(), updatedAt: new Date() })
      .where(eq(appointments.id, id))
      .returning();

    return NextResponse.json(serializeAppointment(row));
  } catch (error) {
    return jsonError(error);
  }
}
