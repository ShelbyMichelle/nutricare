import { inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { appointments, patients } from "@/lib/schema";

/** Caseload visibility filter shared by appointment list/summary routes. */
export function appointmentVisibilityFilter(
  email: string,
  admin: boolean,
): SQL | undefined {
  if (admin) return undefined;
  const clinicianOwnsPatient = inArray(
    appointments.patientId,
    db
      .select({ id: patients.id })
      .from(patients)
      .where(sql`lower(${patients.dietitianEmail}) = ${email.toLowerCase()}`),
  );
  const appointmentForPatient = sql`lower(${appointments.patientUserEmail}) = ${email.toLowerCase()}`;
  return or(clinicianOwnsPatient, appointmentForPatient)!;
}
