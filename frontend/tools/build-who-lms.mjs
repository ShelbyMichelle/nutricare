import fs from "node:fs";
import path from "node:path";

const dir = path.join("tools", "who-lms-raw");

function parseCsv(file) {
  const lines = fs
    .readFileSync(path.join(dir, file), "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1);
  return lines.map((line) => {
    const [x, L, M, S] = line.split(",");
    return [Number(x), Number(L), Number(M), Number(S)];
  });
}

const data = {
  source:
    "CDC NCHS redistribution of WHO Child Growth Standards LMS parameters (birth to 24 months). https://www.cdc.gov/growthcharts/who-data-files.htm",
  wfa: {
    male: parseCsv("WHO-Boys-Weight-for-age-Percentiles.csv"),
    female: parseCsv("WHO-Girls-Weight-for-age-Percentiles.csv"),
  },
  lfa: {
    male: parseCsv("WHO-Boys-Length-for-age-Percentiles.csv"),
    female: parseCsv("WHO-Girls-Length-for-age-Percentiles.csv"),
  },
  wfl: {
    male: parseCsv("WHO-Boys-Weight-for-length-Percentiles.csv"),
    female: parseCsv("WHO-Girls-Weight-for-length-Percentiles.csv"),
  },
};

const out = path.join("src", "lib", "who-lms-data.ts");
const body = `/** Auto-generated from CDC WHO LMS CSV tables. Do not edit by hand.
 * Rebuild: node tools/build-who-lms.mjs
 */
export type LmsRow = readonly [x: number, L: number, M: number, S: number];
export type LmsTable = {
  readonly male: readonly LmsRow[];
  readonly female: readonly LmsRow[];
};

export const WHO_LMS_SOURCE = ${JSON.stringify(data.source)};

export const WHO_LMS = {
  wfa: ${JSON.stringify(data.wfa)} as unknown as LmsTable,
  lfa: ${JSON.stringify(data.lfa)} as unknown as LmsTable,
  wfl: ${JSON.stringify(data.wfl)} as unknown as LmsTable,
} as const;
`;

fs.writeFileSync(out, body);
console.log(
  "wrote",
  out,
  "wfa",
  data.wfa.male.length,
  "lfa",
  data.lfa.male.length,
  "wfl",
  data.wfl.male.length,
);
