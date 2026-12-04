import { z } from "zod";

export const SPORT_OPTIONS = [
  { value: "football", label: "Football" },
  { value: "basketball", label: "Basketball" },
  { value: "athletics", label: "Athletics" },
  { value: "netball", label: "Netball" },
  { value: "volleyball", label: "Volleyball" },
  { value: "other", label: "Other" },
] as const;

export const INTENSITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "moderate", label: "Moderate" },
  { value: "high", label: "High" },
] as const;

export const PRIMARY_GOAL_OPTIONS = [
  { value: "performance", label: "Performance" },
  { value: "weight_gain", label: "Weight gain" },
  { value: "weight_cut", label: "Weight cut" },
  { value: "recovery", label: "Recovery" },
  { value: "general", label: "General fuelling" },
] as const;

export const TRAINING_DAY_OPTIONS = [
  { value: "training", label: "Training day" },
  { value: "competition", label: "Competition" },
  { value: "rest", label: "Rest day" },
  { value: "taper", label: "Taper" },
] as const;

export type AthleteSport = (typeof SPORT_OPTIONS)[number]["value"];
export type AthleteIntensity = (typeof INTENSITY_OPTIONS)[number]["value"];
export type AthletePrimaryGoal = (typeof PRIMARY_GOAL_OPTIONS)[number]["value"];
export type TrainingDayType = (typeof TRAINING_DAY_OPTIONS)[number]["value"];

export type AthleteProfile = {
  sport?: AthleteSport | string | null;
  sport_other?: string | null;
  training_days_per_week?: number | null;
  typical_session_minutes?: number | null;
  intensity?: AthleteIntensity | null;
  primary_goal?: AthletePrimaryGoal | null;
  competition_notes?: string | null;
  disordered_eating_concern?: boolean | null;
};

export type AthleteSession = {
  training_day_type?: TrainingDayType | null;
  session_timing_notes?: string | null;
  estimated_sweat_loss_ml?: number | null;
  periodization_note?: string | null;
  fuelling_notes?: string | null;
};

export const AthleteProfileSchema = z
  .object({
    sport: z.string().nullable().optional(),
    sport_other: z.string().nullable().optional(),
    training_days_per_week: z.number().min(0).max(14).nullable().optional(),
    typical_session_minutes: z.number().min(0).max(600).nullable().optional(),
    intensity: z.enum(["low", "moderate", "high"]).nullable().optional(),
    primary_goal: z
      .enum(["performance", "weight_gain", "weight_cut", "recovery", "general"])
      .nullable()
      .optional(),
    competition_notes: z.string().nullable().optional(),
    disordered_eating_concern: z.boolean().nullable().optional(),
  })
  .passthrough();

export const AthleteSessionSchema = z
  .object({
    training_day_type: z
      .enum(["training", "competition", "rest", "taper"])
      .nullable()
      .optional(),
    session_timing_notes: z.string().nullable().optional(),
    estimated_sweat_loss_ml: z.number().min(0).max(10000).nullable().optional(),
    periodization_note: z.string().nullable().optional(),
    fuelling_notes: z.string().nullable().optional(),
  })
  .passthrough();

export function emptyAthleteProfile(): AthleteProfile {
  return {
    sport: null,
    sport_other: null,
    training_days_per_week: null,
    typical_session_minutes: null,
    intensity: null,
    primary_goal: null,
    competition_notes: null,
    disordered_eating_concern: false,
  };
}

export function emptyAthleteSession(): AthleteSession {
  return {
    training_day_type: null,
    session_timing_notes: null,
    estimated_sweat_loss_ml: null,
    periodization_note: null,
    fuelling_notes: null,
  };
}

export function hasAthleteProfile(
  profile?: AthleteProfile | null,
): profile is AthleteProfile {
  if (!profile) return false;
  return Boolean(
    profile.sport ||
      profile.sport_other ||
      profile.training_days_per_week != null ||
      profile.typical_session_minutes != null ||
      profile.intensity ||
      profile.primary_goal ||
      profile.competition_notes ||
      profile.disordered_eating_concern,
  );
}

export function athleteProfileSummary(
  profile?: AthleteProfile | null,
): string | null {
  if (!hasAthleteProfile(profile)) return null;
  const sportLabel =
    profile.sport === "other"
      ? profile.sport_other || "Other sport"
      : SPORT_OPTIONS.find((s) => s.value === profile.sport)?.label ??
        profile.sport ??
        null;
  const parts: string[] = [];
  if (sportLabel) parts.push(sportLabel);
  if (profile.training_days_per_week != null) {
    parts.push(`${profile.training_days_per_week} d/wk`);
  }
  if (profile.typical_session_minutes != null) {
    parts.push(`${profile.typical_session_minutes} min`);
  }
  if (profile.intensity) {
    parts.push(
      INTENSITY_OPTIONS.find((i) => i.value === profile.intensity)?.label ??
        profile.intensity,
    );
  }
  if (profile.primary_goal) {
    parts.push(
      PRIMARY_GOAL_OPTIONS.find((g) => g.value === profile.primary_goal)
        ?.label ?? profile.primary_goal,
    );
  }
  return parts.length ? parts.join(" · ") : null;
}
