
export type WorkspaceProfile = {
  id: string;
  user_id: number;
  user_email: string;
  role_selected: string;
  full_name?: string | null;
  phone?: string | null;
  clinic_id?: string | null;
  clinic_name?: string | null;
  district?: string | null;
  professional_title?: string | null;
  license_number?: string | null;
  supervisor_name?: string | null;
  consent_privacy?: boolean | null;
  consent_date?: string | null;
  consent_version?: string | null;
  onboarded?: boolean | null;
};
