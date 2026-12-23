/**
 * Tools whose use is counted, anonymously, for the public impact page.
 * A count means "a result was shown in this tool". Nothing else is recorded.
 */
export const USAGE_TOOLS = {
  adult: "Adult assessments",
  child: "Child assessments",
  growth: "Growth checks (WHO z-scores)",
  formulas: "Child feeding plans",
  labs: "Lab results interpreted",
  mealPlan: "Meal plans made",
  recall: "Food recalls analysed",
  education: "Education topics opened",
} as const;
export type UsageTool = keyof typeof USAGE_TOOLS;
export const isUsageTool = (t: unknown): t is UsageTool => typeof t === "string" && Object.hasOwn(USAGE_TOOLS, t);

/** Month key in Malawi time, e.g. "2026-12". */
export function monthKey(d: Date = new Date()): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Blantyre", year: "numeric", month: "2-digit" }).formatToParts(d);
  return `${p.find((x) => x.type === "year")!.value}-${p.find((x) => x.type === "month")!.value}`;
}
