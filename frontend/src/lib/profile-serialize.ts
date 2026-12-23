import type { UserProfile } from "@/lib/schema";

export function serializeProfile(row: UserProfile) {
  return {
    id: row.id,
    user_id: row.userId,
    user_email: row.userEmail,
    role_selected: row.roleSelected,
    full_name: row.fullName,
    phone: row.phone,
    clinic_id: row.clinicId,
    clinic_name: row.clinicName,
    district: row.district,
    professional_title: row.professionalTitle,
    license_number: row.licenseNumber,
    supervisor_name: row.supervisorName,
    consent_privacy: row.consentPrivacy,
    consent_date: row.consentDate,
    consent_version: row.consentVersion,
    onboarded: row.onboarded,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}
