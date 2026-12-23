import { describe, expect, it } from "vitest";
import golden from "../fixtures/foods-golden.json";
import table from "@/oc/lib/data/foods/mfct-2019.json";
import { createFoodIndex, recallTotals, type CustomFood, type Food, type NutrientDef, type RecallItem } from "@/oc/lib/clinical/foods/engine";
import { createMealPlanner, type Plan, type PlanRequest } from "@/oc/lib/clinical/foods/meal-plan";
import { same } from "../support/same";

const json = (x: unknown) => JSON.parse(JSON.stringify(x));
const idx = createFoodIndex(table.foods as unknown as Food[], table.meta.nutrients as NutrientDef[]);
const planner = createMealPlanner(idx.foodByCode);
const strip = (x: unknown) => { const o = json(x); if (o.plan) delete o.plan.generatedAt; return o; };

describe("food engines match the original app", () => {
  it(`meal plans, plan totals and regenerated meals: ${golden.plans.length} cases`, () => {
    const diffs: string[] = [];
    golden.plans.forEach((c, i) => {
      const out = planner.generatePlan(json(c.input) as PlanRequest);
      const d = same(strip(out), c.output);
      if (d) diffs.push(`plan ${i}: ${d}`);
      if (out.ok) {
        const t = json(planner.planTotals(out.plan, []));
        const td = same(t.day, (c.totals as { day: unknown }).day) || same(t.meals.map((m: { tot: unknown }) => m.tot), (c.totals as { meals: { tot: unknown }[] }).meals.map((m) => m.tot));
        if (td) diffs.push(`totals ${i}: ${td}`);
        const inp = c.input as PlanRequest;
        const r = (c.regen as { plan: Plan });
        // which meal was regenerated is recorded implicitly: compare against every index and accept a match
        const ok = [0, 1, 2].some((k) => !same(strip({ plan: planner.regenerateMeal(json(out.plan), k, inp.prefs, inp.ageYears) }), r));
        if (!ok) diffs.push(`regen ${i}`);
      }
    });
    expect(diffs.slice(0, 5)).toEqual([]);
  });
  it(`24-hour recall totals: ${golden.recalls.length} cases`, () => {
    const diffs: string[] = [];
    golden.recalls.forEach((c, i) => {
      const inp = c.input as { items: RecallItem[]; customs: CustomFood[] };
      const d = same(json(recallTotals(json(inp.items), json(inp.customs), idx.foodByCode)), c.output);
      if (d) diffs.push(`recall ${i}: ${d}`);
    });
    expect(diffs.slice(0, 5)).toEqual([]);
  });
  it(`food search: ${golden.searches.length} queries`, () => {
    for (const c of golden.searches) {
      const { q, group } = c.input as { q: string; group?: string };
      expect(idx.searchFoods(q, { group, limit: 25 }).map((f) => f.code)).toEqual(c.output);
    }
  });
});
