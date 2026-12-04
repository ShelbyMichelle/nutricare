import { FORMULAS, runTests, calculate } from "../src/lib/formulas";

const ids = ["growth_zscore", "muac_classification", "adult_fluid"] as const;

let failed = false;
for (const id of ids) {
  const formula = FORMULAS.find((item) => item.id === id);
  if (!formula) {
    console.error("missing", id);
    failed = true;
    continue;
  }
  console.log(id, formula.status);
  const tests = runTests(formula);
  console.log(" tests", tests);
  if (tests && tests.passed !== tests.total) failed = true;
}

const z = calculate(FORMULAS.find((item) => item.id === "growth_zscore")!, {
  indicator: "wfa",
  sex: "male",
  age_months: "9",
  length_cm: "70",
  measurement: "8.9014",
});
console.log("calc median", z);

const muac = calculate(
  FORMULAS.find((item) => item.id === "muac_classification")!,
  { group: "child_6_59", muac: "11.2" },
);
console.log("muac", muac.interpretation);

const fluid = calculate(FORMULAS.find((item) => item.id === "adult_fluid")!, {
  weight: "70",
  rate: "30",
});
console.log("fluid", fluid);

console.log(
  "available",
  FORMULAS.filter((item) => item.status === "available").length,
);

if (failed) process.exit(1);
