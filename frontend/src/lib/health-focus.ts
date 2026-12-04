import {
  HEALTH_FOCUS_OPTIONS,
  type HealthFocus,
} from "@/lib/nav";

export { HEALTH_FOCUS_OPTIONS, type HealthFocus };

/** Condition keywords used to match education / tips to a health focus. */
export const FOCUS_TERMS: Record<string, string[]> = {
  diabetes: ["diabetes", "blood glucose", "blood sugar"],
  weight_loss: ["weight loss", "weight management", "overweight"],
  weight_gain: ["weight gain", "underweight", "healthy weight"],
  heart_health: ["heart", "hypertension", "blood pressure"],
  pregnancy: ["pregnancy", "maternal", "antenatal"],
  child_nutrition: ["child", "children", "infant", "complementary feeding"],
  sports: ["sports", "athlete", "training", "hydration", "recovery"],
};

type FocusProfile = {
  health_focus?: string[] | null;
  health_focus_other?: string | null;
};

/** Human-readable focus chip for a profile (joined with ·). */
export function focusLabel(profile?: FocusProfile | null): string {
  return (profile?.health_focus ?? [])
    .map((focus) =>
      focus === "other"
        ? profile?.health_focus_other || "Another health goal"
        : HEALTH_FOCUS_OPTIONS.find((item) => item.value === focus)?.label,
    )
    .filter(Boolean)
    .join(" · ");
}

/** Whether an education/condition string matches the user's focuses. */
export function matchesFocus(
  condition: string | null | undefined,
  focuses: string[] | null | undefined,
): boolean {
  const list = focuses ?? [];
  if (!list.length || list.includes("general_wellness")) return true;
  const value = condition?.toLowerCase().trim();
  if (!value) return true;
  return list.some(
    (focus) =>
      focus === "other" ||
      (FOCUS_TERMS[focus] ?? []).some((term) => value.includes(term)),
  );
}

/** Short educational tip for the home dashboard (not a treatment protocol). */
export function focusTip(focuses: string[] | null | undefined): string {
  const primary = (focuses ?? [])[0] ?? "general_wellness";
  switch (primary) {
    case "diabetes":
      return "Build meals around fibre-rich staples, beans and vegetables, and keep a regular meal rhythm. Follow your dietitian’s targets for carbs and timing.";
    case "weight_loss":
      return "Track usual portions and energy intake honestly, then adjust with your care team. Progress is measured over weeks, not days.";
    case "weight_gain":
      return "Add energy-dense local foods at regular meals and snacks. Pair protein with staples, and review weight with your care team.";
    case "heart_health":
      return "Favour vegetables, legumes and less salt where you can. Your care plan sets the personal targets for fat, sodium and fluid.";
    case "pregnancy":
      return "Eat a variety of Malawi foods across the day and take supplements only as your clinic advises. Log symptoms that affect eating.";
    case "child_nutrition":
      return "Use age-appropriate portions and continue breastfeeding guidance from your clinic. Growth and MUAC belong with your care team.";
    case "sports":
      return "Time local staple meals around training, include protein for recovery, and drink enough fluid in the heat. Your care team sets personal energy and fluid targets.";
    case "other":
      return "Use your care plan, food log and education library to stay on track with the goals you set with your dietitian.";
    default:
      return "Keep a simple food and water log, and use the education library for general healthy eating ideas. Your dietitian personalises targets.";
  }
}
