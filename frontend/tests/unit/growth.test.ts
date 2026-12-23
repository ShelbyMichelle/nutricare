import { describe, expect, it } from "vitest";
import { assessGrowth, PRETERM_NO_REFERENCE_WARNING, referenceCurves } from "@/oc/lib/clinical/growth/assess";
import { lmsAt } from "@/oc/lib/clinical/growth/references";

const base = { assessmentDate: "2026-06-15" } as const;

describe("WHO growth engine", () => {
  it("gives z = 0 at the WHO median (boy, birth weight)", () => {
    const m = lmsAt("wfa", "M", 0)!.m;
    const r = assessGrowth({ ...base, sex: "M", dateOfBirth: "2026-06-15", weightKg: m }).results.find((x) => x.indicator === "wfa")!;
    expect(r.status).toBe("calculated");
    expect(r.z).toBeCloseTo(0, 10);
    expect(r.percentile).toBeCloseTo(50, 8);
  });

  it("produces no result and names no restricted reference under 50 weeks postmenstrual age", () => {
    const a = assessGrowth({ ...base, sex: "F", dateOfBirth: "2026-06-01", gestationalAgeWeeks: 28, weightKg: 1.2, lengthHeightCm: 38 });
    expect(a.warnings).toContain(PRETERM_NO_REFERENCE_WARNING);
    expect(a.results.every((r) => r.status === "no_reference_in_edition" && r.z === undefined)).toBe(true);
    expect(a.results.every((r) => r.reference === undefined)).toBe(true);
  });

  it("uses corrected age for a preterm infant past 50 weeks", () => {
    const a = assessGrowth({ ...base, sex: "M", dateOfBirth: "2026-01-15", gestationalAgeWeeks: 32, weightKg: 5 });
    expect(a.ageBasis).toBe("corrected");
    expect(a.ageDaysUsed).toBe(a.ageDaysChronological - 56);
  });

  it("flags oedema and never interprets weight-based indices", () => {
    const a = assessGrowth({ ...base, sex: "F", dateOfBirth: "2024-06-15", weightKg: 9, lengthHeightCm: 80, bilateralOedema: true });
    expect(a.results.find((r) => r.indicator === "wfa")!.status).toBe("not_interpretable_oedema");
    expect(a.summary.wasting).toBe("Bilateral oedema: severe acute malnutrition");
  });

  it("switches to the WHO 2007 reference after 5 years and to adult BMI after 19", () => {
    const a = assessGrowth({ ...base, sex: "M", dateOfBirth: "2018-06-15", weightKg: 25, lengthHeightCm: 128 });
    expect(a.referenceSystem).toMatch(/WHO 2007/);
    expect(a.results.map((r) => r.indicator)).toEqual(["wfa07", "hfa07", "bmi07", "wfh"]);
    const adult = assessGrowth({ ...base, sex: "F", dateOfBirth: "2006-01-01", weightKg: 60, lengthHeightCm: 165 });
    expect(adult.results).toHaveLength(0);
    expect(adult.warnings.at(-1)).toMatch(/Use adult BMI/);
  });

  it("rejects entries outside the allowed range", () => {
    const a = assessGrowth({ ...base, sex: "M", dateOfBirth: "2025-06-15", weightKg: 90 });
    expect(a.results[0]!.status).toBe("invalid_input");
    expect(a.warnings[0]).toMatch(/outside the allowed entry range/);
  });

  it("returns SD curves whose 0 line is the median", () => {
    const c = referenceCurves("hfa", "F", 30);
    expect(c[0]!.values[0]).toBeCloseTo(lmsAt("hfa", "F", 0)!.m, 10);
  });
});
