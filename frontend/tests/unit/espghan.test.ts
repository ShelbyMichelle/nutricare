import { describe, expect, it } from "vitest";
import { ENERGY_TABLE, espghanPn } from "@/oc/lib/clinical/paediatric/espghan";

const days = (years: number) => Math.round(years * 365.25);

describe("ESPGHAN 2018 parenteral guide (values checked against the PDFs)", () => {
  it("energy table matches Table 2, p. 2311 (2016 columns)", () => {
    expect(ENERGY_TABLE.map((r) => [r.band, r.recovery, r.stable, r.acute])).toEqual([
      ["0-1 years", [75, 85], [60, 65], [45, 50]],
      ["1-7 years", [65, 75], [55, 60], [40, 45]],
      ["7-12 years", [55, 65], [40, 55], [30, 40]],
      ["12-18 years", [30, 55], [25, 40], [20, 30]],
    ]);
  });

  it("works out kcal/day and amino acids for a stable 5-year-old of 18 kg", () => {
    const r = espghanPn({ ageDays: days(5), weightKg: 18, phase: "stable" });
    expect(r.energy!.perKg).toEqual([55, 60]);
    expect(r.energy!.kcal).toEqual([990, 1080]);
    expect(r.aminoAcids!.perKg).toEqual([1, 2]);
    expect(r.aminoAcids!.g).toEqual([18, 36]);
    expect(r.aminoAcids!.basis).toMatch(/R 3\.8/);
  });

  it("uses the band edges as printed: 1 year goes to 1-7, 12 years to 12-18", () => {
    expect(espghanPn({ ageDays: days(1), weightKg: 10, phase: "recovery" }).energy!.basis).toMatch(/1-7 years/);
    expect(espghanPn({ ageDays: days(0.5), weightKg: 7, phase: "recovery" }).energy!.basis).toMatch(/0-1 years/);
    expect(espghanPn({ ageDays: days(12), weightKg: 40, phase: "recovery" }).energy!.basis).toMatch(/12-18 years/);
    expect(espghanPn({ ageDays: days(18.1), weightKg: 60, phase: "recovery" }).ok).toBe(false);
  });

  it("gives no amino acid figure in the acute phase (guideline suggests considering withholding PN for a week)", () => {
    const r = espghanPn({ ageDays: days(3), weightKg: 14, phase: "acute" });
    expect(r.energy!.perKg).toEqual([40, 45]);
    expect(r.aminoAcids!.g).toBeUndefined();
    expect(r.aminoAcids!.basis).toMatch(/withholding/);
  });

  it("term newborns: 1.5-3.0 g/kg; 1 month to 3 years: at least 1.0 with Table 3's 2.5", () => {
    expect(espghanPn({ ageDays: 10, weightKg: 3.5, phase: "recovery" }).aminoAcids!.perKg).toEqual([1.5, 3]);
    expect(espghanPn({ ageDays: 200, weightKg: 7, phase: "recovery" }).aminoAcids!.text).toMatch(/At least 1\.0 .*2\.5/);
  });

  it("preterm newborns: day 1 and growing values", () => {
    const d1 = espghanPn({ ageDays: 0, weightKg: 1.2, phase: "preterm_day1" });
    expect(d1.energy!.perKg).toEqual([45, 55]);
    expect(d1.aminoAcids!.perKg).toEqual([1.5, 2.5]);
    const g = espghanPn({ ageDays: 10, weightKg: 1.2, phase: "preterm_growing" });
    expect(g.energy!.perKg).toEqual([90, 120]);
    expect(g.energy!.kcal).toEqual([108, 144]);
    expect(g.aminoAcids!.perKg).toEqual([2.5, 3.5]);
  });

  it("needs a weight", () => {
    expect(espghanPn({ ageDays: 100, weightKg: null, phase: "stable" }).ok).toBe(false);
  });
});
