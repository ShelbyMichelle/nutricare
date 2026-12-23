import { describe, expect, it } from "vitest";
import golden from "../fixtures/growth-golden.json";
import { assessGrowth, type GrowthInput } from "@/oc/lib/clinical/growth/assess";

/** Deep compare with a tight tolerance on numbers (floating point order of operations). */
function same(a: unknown, b: unknown, path = "$"): string | null {
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)) ? null : `${path}: ${a} vs ${b}`;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return `${path}: length ${a.length} vs ${b.length}`;
    for (let i = 0; i < a.length; i++) { const d = same(a[i], b[i], `${path}[${i}]`); if (d) return d; }
    return null;
  }
  if (a && b && typeof a === "object" && typeof b === "object") {
    const ka = Object.keys(a as object).filter((k) => (a as Record<string, unknown>)[k] !== undefined).sort();
    const kb = Object.keys(b as object).filter((k) => (b as Record<string, unknown>)[k] !== undefined).sort();
    if (ka.join() !== kb.join()) return `${path}: keys ${ka} vs ${kb}`;
    for (const k of ka) { const d = same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`); if (d) return d; }
    return null;
  }
  return a === b ? null : `${path}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`;
}

describe("WHO growth engine matches the original app", () => {
  const cases = golden.cases as { input: GrowthInput; output: unknown }[];
  it(`reproduces all ${cases.length} recorded cases`, () => {
    const diffs: string[] = [];
    cases.forEach((c, i) => {
      const d = same(JSON.parse(JSON.stringify(assessGrowth(c.input))), c.output);
      if (d) diffs.push(`case ${i}: ${d}`);
    });
    expect(diffs.slice(0, 5)).toEqual([]);
  });
  it("covers every branch worth checking", () => {
    const statuses = new Set(cases.flatMap((c) => (c.output as { results: { status: string }[] }).results.map((r) => r.status)));
    for (const s of ["calculated", "implausible_check_measurement", "out_of_reference_range", "invalid_input", "missing_input", "not_applicable", "not_interpretable_oedema"]) {
      expect(statuses).toContain(s);
    }
  });
});
