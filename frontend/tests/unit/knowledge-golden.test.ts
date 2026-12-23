import { describe, expect, it } from "vitest";
import golden from "../fixtures/knowledge-golden.json";
import { runCalculator, type CalcInput } from "@/oc/lib/clinical/hub/calculators";
import { interpretLab, type LabEntry } from "@/oc/lib/clinical/labs/interpret";
import { same } from "../support/same";

type CalcCase = { id: string; d: CalcInput; out: unknown };
type LabCase = { input: Record<string, unknown> & { dob?: string | null }; ageYears: number | null; out: Record<string, unknown> };
const G = golden as unknown as { calc: CalcCase[]; lab: LabCase[] };

describe("Knowledge hub calculators match the original engine", () => {
  it(`${G.calc.length} cases across 14 calculators`, () => {
    const bad: string[] = [];
    for (const c of G.calc) { const d = same(runCalculator(c.id, { ...c.d }), c.out); if (d) bad.push(`${c.id} ${JSON.stringify(c.d)}: ${d}`); }
    expect(bad.slice(0, 5)).toEqual([]);
  });
});

describe("Laboratory interpretation matches the original engine", () => {
  it(`${G.lab.length} results (age, sex and CRP typed, never saved)`, () => {
    const bad: string[] = [];
    for (const c of G.lab) {
      const { dob: _dob, ...rest } = c.input;
      void _dob;
      const entry = { ...rest, ageYears: c.ageYears } as unknown as LabEntry;
      const got = interpretLab(entry) as unknown as Record<string, unknown>;
      const { test: _t, ...port } = got;
      void _t;
      const d = same(port, c.out);
      if (d) bad.push(`${c.input.test}: ${d}`);
    }
    expect(bad.slice(0, 5)).toEqual([]);
  });
});
