import { describe, expect, it } from "vitest";
import { paedRequirements } from "@/oc/lib/clinical/paediatric/care";
import { isPretermBeforeTerm, pretermEnteral } from "@/oc/lib/clinical/paediatric/preterm";
import { burnRequirements, mostellerBsa } from "@/oc/lib/clinical/paediatric/burns";
import { gestationalWeightGain, pregnancyEnergyAddition } from "@/oc/lib/clinical/adult/pregnancy";
import { assessAdult } from "@/oc/lib/clinical/adult/engine";
import { runCalculator } from "@/oc/lib/clinical/hub/calculators";

describe("preterm infants (ESPGHAN 2022 enteral)", () => {
  it("never uses a term-child equation before term-equivalent age", () => {
    const r = paedRequirements({ sex: "F", ageDays: 14, ageYears: 14 / 365.25, weightKg: 1.9, heightCm: 43, dx: "growth_failure", gaWeeks: 32, birthWeightKg: 1.8 });
    expect(r.preterm).toBeTruthy();
    expect([r.energy.low, r.energy.high]).toEqual([219, 266]); // 115-140 kcal/kg x 1.9
    expect([r.protein.low, r.protein.high]).toEqual([6.7, 7.6]); // 3.5-4.0 g/kg x 1.9
    expect(r.preterm!.fluid).toMatchObject({ low: 285, high: 342 });
    expect(JSON.stringify(r.energy)).not.toMatch(/Schofield/);
  });
  it("applies only before 40 weeks postmenstrual age", () => {
    expect(isPretermBeforeTerm(32, 14)).toBe(true);
    expect(isPretermBeforeTerm(32, 57)).toBe(false);
    expect(isPretermBeforeTerm(38, 1)).toBe(false);
  });
  it("notes when birth weight is outside the paper's scope", () => {
    expect(pretermEnteral(33, 7, 2.1, 2.0).notes[0]).toMatch(/1800 g or more/);
  });
  it("growth velocity compares preterm babies with the fetal reference, not term medians", () => {
    const r = runCalculator("crgv", { sex: "F", am: "0", w1: "1.8", w2: "1.9", days: "14", ga: "32" } as never) as { res: [string, string][]; warn: string[] };
    expect(r.res[0]![1]).toBe("7.1 g/day (4 g/kg/day)");
    expect(r.res.map((x) => x[0])).not.toContain("Median gain at 0-1 mo");
    expect(r.warn[0]).toMatch(/below the term-age fetal reference/);
  });
});

describe("children with burns", () => {
  it("Galveston formula for a 6-year-old with 25% TBSA", () => {
    expect(mostellerBsa(115, 17)).toBeCloseTo(0.737, 3);
    const B = burnRequirements(6, 17, 115, 25);
    expect(B.kcal).toBe(1566); // 1800 x 0.737 + 1300 x 0.184
    expect(B.proteinG).toEqual([42.5, 68]);
    expect(B.notes[0]).toMatch(/over 10% TBSA/);
  });
  it("replaces the stress factor when burn size is entered", () => {
    const r = paedRequirements({ sex: "F", ageDays: 2192, ageYears: 6, weightKg: 17, heightCm: 115, dx: "burn", tbsaPct: 25 });
    expect(r.energy.kcal).toBe(1566);
    expect(r.protein.low).toBe(42.5);
  });
});

describe("children with neurological impairment", () => {
  it("uses reference intakes and adds ESPGHAN 2017 advice", () => {
    const r = paedRequirements({ sex: "M", ageDays: 244, ageYears: 244 / 365.25, weightKg: 7.05, heightCm: 68, dx: "neuro_impairment", activity: "light" });
    expect(r.energy.ok).toBe(true);
    expect((r.energy.steps as string[]).join(" ")).toMatch(/more than 3 hours a day/);
    expect(r.protein.method).toMatch(/IOM/);
  });
});

describe("pregnancy (IOM 2009, FAO/WHO/UNU 2004)", () => {
  it("weight gain for Mrs T at 28 weeks", () => {
    const G = gestationalWeightGain(74, 165, 86, 28);
    expect(G.preBmi).toBeCloseTo(27.18, 2);
    expect(G.group).toMatch(/Overweight/);
    expect(G.expected).toEqual([4, 7]); // 0.5-2 + 15 x 0.23-0.33
    expect(G.status).toBe("above");
  });
  it("adds trimester energy and classifies BMI before pregnancy", () => {
    expect(pregnancyEnergyAddition(28).add).toBe(475);
    const R = assessAdult({ ageYears: 32, sex: "F", lifeStage: "pregnant", heightCm: 165, weightKg: 86, prePregnancyWeightKg: 74, pregnancyWeeks: 28, setting: "outpatient" });
    const bmi = R.cards.find((c) => c.id === "bmi")!;
    expect(bmi.value).toMatch(/27\.2 kg\/m2 before pregnancy - Pre-obese/);
    expect(R.diagnoses.some((d) => d.problem === "Obesity")).toBe(false);
    expect(R.cards.find((c) => c.id === "gwg")!.status).toBe("attention");
    expect(R.targets.energy!.src).toMatch(/pregnancy addition/);
  });
});

describe("cancer cachexia and liver weight", () => {
  it("flags cachexia for 12.8% weight loss", () => {
    const R = assessAdult({ ageYears: 67, sex: "M", heightCm: 176, weightKg: 68, usualWeightKg: 78, usualTimeframe: "3m", context: "cancer" });
    expect(R.cards.find((c) => c.id === "cachexia")!.value).toMatch(/Criteria met: weight loss over 5%/);
  });
  it("ESPEN liver energy uses the dry weight chosen", () => {
    const R = assessAdult({ ageYears: 44, sex: "M", heightCm: 172, weightKg: 76.5, ascites: "severe" as never, oedema: "mild" as never, weightBasis: "dry", context: "liver", energyMethod: "weight_based", energyRowKey: "es_cirr_mal" });
    expect(R.cards.find((c) => c.id === "energy")!.steps.join(" ")).toMatch(/61\.5 kg \(weight chosen for calculations/);
  });
});

describe("hub calculators", () => {
  it("insulin teaching calculator reproduces the tutorial", () => {
    const r = runCalculator("insulin", { tdd: "34", type: "rapid", unit: "mgdl", bg: "226", target: "100", cho: "60" } as never) as { main: { v: number } };
    expect(r.main.v).toBe(6.5);
  });
  it("tube feeding plan arithmetic", () => {
    const r = runCalculator("tube", { kcal: "1566", dens: "1", feeds: "8", start: "25", step: "25" } as never) as { res: [string, string][] };
    expect(r.res[0]).toEqual(["Full volume", "1566 mL/day"]);
    expect(r.res[1]).toEqual(["Each bolus feed", "196 mL"]);
  });
});
