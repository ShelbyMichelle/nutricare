import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { patients, users } from "@/lib/schema";

export async function isAdminUser(userId: number) {
  const [account] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return account?.role === "admin";
}

export async function canAccessPatient(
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
