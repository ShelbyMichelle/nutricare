import type { PageId } from "@/oc/lib/navigation";

/**
 * The state of each module (see docs/ROADMAP.md):
 * - done: works.
 * - building: arrives in the given build phase; the page says so and saves nothing.
 * - paused: built or planned, but switched off until a licence is confirmed (see the licensing register).
 * - removed: not offered, because it would store patient records (OfficialCare keeps no patient data).
 */
export type ModuleStatus =
  | { kind: "done" }
  | { kind: "building"; phase: number }
  | { kind: "paused"; licences: string[]; reason: string }
  | { kind: "removed"; reason: string };

const NO_RECORDS = "OfficialCare is an on-demand assessment tool and keeps no patient records, so this module is not offered.";

export const MODULE_STATUS: Record<PageId, ModuleStatus> = {
  home: { kind: "done" },
  adult: { kind: "done" },
  child: { kind: "done" },
  growth: { kind: "done" },
  formulas: { kind: "done" },
  foods: { kind: "done" },
  mealPlan: { kind: "done" },
  hub: { kind: "done" },
  labs: { kind: "done" },
  organisation: { kind: "done" },
  education: { kind: "done" },
  learn: { kind: "done" },
  about: { kind: "done" },
  privacy: { kind: "done" },
  impact: { kind: "done" },
  billing: { kind: "done" },
  admin: { kind: "done" },
  patients: { kind: "removed", reason: NO_RECORDS },
  clinic: { kind: "removed", reason: NO_RECORDS },
  clinicReports: { kind: "removed", reason: NO_RECORDS },
  charts: { kind: "removed", reason: NO_RECORDS },
  growthSummary: { kind: "removed", reason: NO_RECORDS },
};

export const isRemoved = (id: PageId) => MODULE_STATUS[id].kind === "removed";
