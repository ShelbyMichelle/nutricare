import { describe, expect, it } from "vitest";
import { classifyMuac } from "@/oc/lib/clinical/paediatric/muac";
import { childAge, emptyChildForm, toPaedInput } from "@/oc/features/assess/child/form-state";

describe("MUAC classification (CMAM 2016 Table 4 and p. 17)", () => {
  it.each([
    [11.4, 12, "sam"], [11.5, 12, "mam"], [12.4, 30, "mam"], [12.5, 30, "none"],
    [12.9, 72, "sam"], [13.0, 72, "mam"], [14.5, 100, "none"],
    [15.9, 130, "sam"], [16.0, 130, "mam"], [18.5, 130, "none"],
  ] as const)("MUAC %s cm at %s months is %s", (muac, months, cls) => {
    const r = classifyMuac(muac, months, false);
    expect(r.ok && r.cls).toBe(cls);
  });
  it("oedema is SAM at any MUAC", () => {
    const r = classifyMuac(14, 24, true);
    expect(r.ok && r.cls).toBe("sam");
  });
  it("gives no class under 6 months or from 15 years", () => {
    expect(classifyMuac(10, 4, false).ok).toBe(false);
    expect(classifyMuac(20, 200, false).ok).toBe(false);
  });
});

describe("child form", () => {
  it("uses exact age from dates and falls back to typed months", () => {
    const s = { ...emptyChildForm(), dob: "2025-01-15", assessmentDate: "2026-01-15" };
    expect(childAge(s)).toEqual({ days: 365, source: "dates", error: null });
    expect(childAge({ ...emptyChildForm(), ageMonths: "18" }).source).toBe("months");
    expect(childAge({ ...emptyChildForm(), dob: "2027-01-01", assessmentDate: "2026-01-01" }).error).toMatch(/before/);
  });
  it("passes oedema grade to the SAM plan", () => {
    const s = { ...emptyChildForm(), ageMonths: "20", oedema: "+++", weightKg: "8" };
    const p = toPaedInput(s, childAge(s));
    expect(p.oedema).toBe(true);
    expect(p.sam?.grade).toBe("+++");
  });
});
