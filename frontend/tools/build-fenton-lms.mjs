/**
 * Build licensed Fenton 2013 LMS tables into src/lib/fenton-lms-data.ts.
 *
 * Expected files in tools/fenton-lms-raw/ (CSV, no header or with header Month/Week,L,M,S):
 *   Fenton-Boys-Weight.csv
 *   Fenton-Girls-Weight.csv
 *   Fenton-Boys-Length.csv
 *   Fenton-Girls-Length.csv
 *   Fenton-Boys-HC.csv
 *   Fenton-Girls-HC.csv
 *
 * Each row: week,L,M,S  (PMA in weeks, typically 22–50)
 *
 * LMS parameters are available from the author by licence only and must not be
 * redistributed without permission.
 */
import fs from "node:fs";
import path from "node:path";

const dir = path.join("tools", "fenton-lms-raw");
const required = [
  "Fenton-Boys-Weight.csv",
  "Fenton-Girls-Weight.csv",
  "Fenton-Boys-Length.csv",
  "Fenton-Girls-Length.csv",
  "Fenton-Boys-HC.csv",
  "Fenton-Girls-HC.csv",
];

function parseCsv(file) {
  const text = fs.readFileSync(path.join(dir, file), "utf8").trim();
  const lines = text.split(/\r?\n/);
  const start = /[a-zA-Z]/.test(lines[0].split(",")[0]) ? 1 : 0;
  return lines.slice(start).map((line) => {
    const [x, L, M, S] = line.split(",");
    return [Number(x), Number(L), Number(M), Number(S)];
  });
}

if (!fs.existsSync(dir)) {
  console.error(
    "Missing tools/fenton-lms-raw/. Obtain a Fenton 2013 LMS licence, place CSVs there, and re-run.",
  );
  process.exit(1);
}

for (const file of required) {
  if (!fs.existsSync(path.join(dir, file))) {
    console.error(`Missing ${file}`);
    process.exit(1);
  }
}

const data = {
  weight: {
    male: parseCsv("Fenton-Boys-Weight.csv"),
    female: parseCsv("Fenton-Girls-Weight.csv"),
  },
  length: {
    male: parseCsv("Fenton-Boys-Length.csv"),
    female: parseCsv("Fenton-Girls-Length.csv"),
  },
  hc: {
    male: parseCsv("Fenton-Boys-HC.csv"),
    female: parseCsv("Fenton-Girls-HC.csv"),
  },
};

const source =
  "Fenton 2013 preterm growth charts (licensed LMS). Fenton TR, Kim JH. BMC Pediatrics. 2013;13:59.";

const out = path.join("src", "lib", "fenton-lms-data.ts");
const body = `/** Auto-generated from licensed Fenton LMS CSVs. Do not edit by hand.
 * Rebuild: node tools/build-fenton-lms.mjs
 * Do not commit licensed raw CSVs.
 */
export type FentonLmsRow = readonly [week: number, L: number, M: number, S: number];
export type FentonLmsTable = {
  readonly male: readonly FentonLmsRow[];
  readonly female: readonly FentonLmsRow[];
};

export const FENTON_LMS_AVAILABLE = true;

export const FENTON_LMS_SOURCE = ${JSON.stringify(source)};

export const FENTON_LMS = {
  weight: ${JSON.stringify(data.weight)} as unknown as FentonLmsTable,
  length: ${JSON.stringify(data.length)} as unknown as FentonLmsTable,
  hc: ${JSON.stringify(data.hc)} as unknown as FentonLmsTable,
} as const;
`;

fs.writeFileSync(out, body);
console.log(
  "wrote",
  out,
  "weight",
  data.weight.male.length,
  "length",
  data.length.male.length,
  "hc",
  data.hc.male.length,
);
