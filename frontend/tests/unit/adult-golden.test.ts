import { describe, expect, it } from "vitest";
import golden from "../fixtures/adult-golden.json";
import { assessAdult, type AdultInput } from "@/oc/lib/clinical/adult/engine";
import { same } from "../support/same";

describe("adult engine matches the original app", () => {
  const cases = golden.cases as { input: AdultInput; output: unknown }[];
  it(`reproduces all ${cases.length} recorded cases`, () => {
    const diffs: string[] = [];
    cases.forEach((c, i) => {
      const d = same(JSON.parse(JSON.stringify(assessAdult(c.input))), c.output);
      if (d) diffs.push(`case ${i}: ${d}`);
    });
    expect(diffs.slice(0, 5)).toEqual([]);
  });
});
