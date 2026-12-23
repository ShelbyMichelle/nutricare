import { describe, expect, it } from "vitest";
import table from "@/oc/lib/data/foods/mfct-2019.json";
import { createFoodIndex, type Food, type NutrientDef } from "@/oc/lib/clinical/foods/engine";
import { createMealPlanner } from "@/oc/lib/clinical/foods/meal-plan";
import { HOSPITAL_PORTIONS, inHospitalPortions, portionNutrients } from "@/oc/lib/clinical/foods/hospital-portions";

const idx = createFoodIndex(table.foods as unknown as Food[], table.meta.nutrients as NutrientDef[]);
const P = createMealPlanner(idx.foodByCode);

describe("meal plan portions follow the calculated requirements", () => {
  it.each([[1300, 60], [2000, 75], [2800, 120]])("adult %i kcal / %i g protein within 5%", (e, p) => {
    const r = P.generatePlan({ energyKcal: e, proteinG: p, pattern: "3+2", ageYears: 40, seed: 0 });
    if (!r.ok) throw new Error(r.error);
    const m = P.planMatch(r.plan);
    expect(Math.abs(m.energyPct - 100)).toBeLessThanOrEqual(5);
    expect(Math.abs(m.proteinPct - 100)).toBeLessThanOrEqual(5);
    expect(m.notes).toEqual([]);
  });
  it("says why when a young child's plan cannot match protein", () => {
    const r = P.generatePlan({ energyKcal: 600, proteinG: 15, pattern: "3+2", ageYears: 1, seed: 0 });
    if (!r.ok) throw new Error(r.error);
    expect(P.planMatch(r.plan).notes[0]).toMatch(/Protein is \d+% of the target because the staple/);
  });
});

describe("QECH hospital portions", () => {
  const n = (k: string) => portionNutrients(HOSPITAL_PORTIONS.find((p) => p.key === k)!, idx.foodByCode);
  it("reproduces the correct rows of the QECH sheet from MFCT", () => {
    expect(n("nsima")).toMatchObject({ ENERGY_KCAL: 317.5, CHO_TOT: 62.6, PROT: 9.7, FAT: 3.5 });
    expect(n("rice")).toMatchObject({ ENERGY_KCAL: 126, PROT: 2.1 });
    expect(n("beans")).toMatchObject({ ENERGY_KCAL: 51.9, CHO_TOT: 8.1, PROT: 3.1 });
    expect(n("egg")).toMatchObject({ ENERGY_KCAL: 82, PROT: 7, FAT: 5.7 });
  });
  it("corrects chicken and fills phala and milk", () => {
    expect(n("chicken").ENERGY_KCAL).toBe(98.9);
    expect(n("phala")).toMatchObject({ ENERGY_KCAL: 183.5, PROT: 5.5 });
    expect(n("milk")).toMatchObject({ ENERGY_KCAL: 167.5, PROT: 7.3 });
  });
  it("shows planned amounts in hospital portions", () => {
    expect(inHospitalPortions("MW01_0031", 600)).toBe("about 1¼ hospital portions (QECH portion 441 g)");
    expect(inHospitalPortions("MW03_0013", 100)).toBe("about 2 eggs");
    expect(inHospitalPortions("MW02_0008", 100)).toBeNull();
  });
});
