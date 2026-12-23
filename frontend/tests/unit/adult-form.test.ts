import { describe, expect, it } from "vitest";
import { assessAdult } from "@/oc/lib/clinical/adult/engine";
import { emptyAdultForm, parseNumber, toAdultInput } from "@/oc/features/assess/adult/form-state";
import { summaryLines } from "@/oc/features/assess/adult/summary";

describe("adult form", () => {
  it("reads blanks as missing, accepts a decimal comma and keeps nonsense visible to validation", () => {
    expect(parseNumber("")).toBeNull();
    expect(parseNumber(" 1,5 ")).toBe(1.5);
    expect(Number.isNaN(parseNumber("abc"))).toBe(true);
  });
  it("starts empty except today's date", () => {
    const s = emptyAdultForm();
    expect(s.assessmentDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Object.entries(s).filter(([k, v]) => k !== "assessmentDate" && v !== "")).toEqual([]);
  });
  it("drops pregnancy for male patients and defaults oedema/ascites to none, as the original form did", () => {
    const s = { ...emptyAdultForm(), sex: "M", lifeStage: "pregnant" };
    const i = toAdultInput(s);
    expect(i.lifeStage).toBeNull();
    expect(i.oedema).toBe("none");
    expect(i.ascites).toBe("none");
  });
  it("gives a Harris-Benedict energy for a complete simple case (female, 40 y, 60 kg, 160 cm)", () => {
    const R = assessAdult(toAdultInput({ ...emptyAdultForm(), sex: "F", ageYears: "40", weightKg: "60", heightCm: "160" }));
    const e = R.cards.find((c) => c.id === "energy")!;
    // BEE = 655.1 + 9.6*60 + 1.9*160 - 4.7*40 = 1347.1; no stress (1.0); default activity bedridden midpoint 1.15
    expect(e.num?.bee).toBeCloseTo(1347.1, 6);
    expect(e.num?.energy).toBeCloseTo(1347.1 * 1.15, 6);
    expect(R.targets.energy?.value).toBe(Math.round(1347.1 * 1.15));
  });
  it("summary says it is not saved and never contains a patient name field", () => {
    const s = { ...emptyAdultForm(), sex: "F", ageYears: "40", weightKg: "60", heightCm: "160" };
    const i = toAdultInput(s);
    const text = summaryLines(i, s.assessmentDate, assessAdult(i), "").join("\n");
    expect(text).toMatch(/Not saved by OfficialCare/);
    expect(text).not.toMatch(/Patient:/);
  });
});
