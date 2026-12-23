import { describe, expect, it } from "vitest";
import golden from "../fixtures/paediatric-golden.json";
import { hollidaySegar, paedRequirements, pctMet, type PaedInput } from "@/oc/lib/clinical/paediatric/care";
import { tee, type TeeRequest } from "@/oc/lib/clinical/paediatric/formulas";
import { same } from "../support/same";

const json = (x: unknown) => JSON.parse(JSON.stringify(x));

describe("paediatric engines match the original app", () => {
  const check = <I,>(cases: { input: I; output: unknown }[], run: (i: I) => unknown) => {
    const diffs: string[] = [];
    cases.forEach((c, i) => {
      const d = same(json(run(json(c.input))), c.output);
      if (d) diffs.push(`case ${i}: ${d}`);
    });
    return diffs.slice(0, 5);
  };
  it(`energy, protein and SAM feeding: ${golden.requirements.length} cases`, () => {
    expect(check(golden.requirements as { input: PaedInput; output: unknown }[], (i) => paedRequirements(i))).toEqual([]);
  });
  it(`Holliday-Segar fluid: ${golden.fluids.length} cases`, () => {
    expect(check(golden.fluids as { input: [unknown, unknown]; output: unknown }[], ([w, a]) => hollidaySegar(w, a))).toEqual([]);
  });
  it(`intake % met: ${golden.pct.length} cases`, () => {
    expect(check(golden.pct as { input: [unknown, { low: number; high: number } | null]; output: unknown }[], ([x, r]) => pctMet(x, r))).toEqual([]);
  });
  it(`total energy (REE x one factor): ${golden.tee.length} cases`, () => {
    expect(check(golden.tee as { input: TeeRequest; output: unknown }[], (i) => tee(i))).toEqual([]);
  });
});
