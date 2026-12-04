import fs from "node:fs";
import path from "node:path";

const dir = path.join("tools", "who-lms-raw");

function parseSimpleCsv(file) {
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

function okLms(row) {
  return (
    Array.isArray(row) &&
    Number.isFinite(row[0]) &&
    Number.isFinite(row[1]) &&
    Number.isFinite(row[2]) &&
    Number.isFinite(row[3]) &&
    row[2] > 0 &&
    row[3] > 0
  );
}

function emptySexTable() {
  return { male: [], female: [] };
}

function appendRow(table, sex, row) {
  if (!okLms(row)) return;
  table[sex].push(row);
}

/**
 * RCPCH redistribution of WHO Child Growth Standards (sets 1+2).
 * Monthly rows only for completed months 0–60.
 */
function parseWho2006Monthly() {
  const lines = fs
    .readFileSync(path.join(dir, "WHO2006.csv"), "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(4);

  const byMonth = new Map();
  for (const line of lines) {
    const p = line.split(",");
    const month = Number(p[0]);
    const years = Number(p[1]);
    if (!Number.isFinite(month) || !Number.isFinite(years)) continue;
    if (Math.abs(years * 12 - month) > 1e-6) continue;
    if (month < 0 || month > 60) continue;

    const row = {
      month,
      lfa: {
        male: [month, Number(p[2]), Number(p[3]), Number(p[4])],
        female: [month, Number(p[5]), Number(p[6]), Number(p[7])],
      },
      wfa: {
        male: [month, Number(p[8]), Number(p[9]), Number(p[10])],
        female: [month, Number(p[11]), Number(p[12]), Number(p[13])],
      },
      bfa: {
        male: [month, Number(p[14]), Number(p[15]), Number(p[16])],
        female: [month, Number(p[17]), Number(p[18]), Number(p[19])],
      },
      hcfa: {
        male: [month, Number(p[20]), Number(p[21]), Number(p[22])],
        female: [month, Number(p[23]), Number(p[24]), Number(p[25])],
      },
    };
    if (
      !okLms(row.lfa.male) ||
      !okLms(row.wfa.male) ||
      !okLms(row.bfa.male) ||
      !okLms(row.hcfa.male)
    ) {
      continue;
    }
    byMonth.set(month, row);
  }

  const months = [...byMonth.keys()].sort((a, b) => a - b);
  const pick = (indicator, sex) =>
    months.map((m) => byMonth.get(m)[indicator][sex]);

  return {
    wfa: { male: pick("wfa", "male"), female: pick("wfa", "female") },
    lfa: { male: pick("lfa", "male"), female: pick("lfa", "female") },
    bfa: { male: pick("bfa", "male"), female: pick("bfa", "female") },
    hcfa: { male: pick("hcfa", "male"), female: pick("hcfa", "female") },
    months,
  };
}

/**
 * RCPCH redistribution of WHO Reference 2007 (61–228 months).
 * Weight-for-age only to 10 years (~120 months); height and BMI to 19 years.
 */
function parseWho2007() {
  const lines = fs
    .readFileSync(path.join(dir, "WHO2007.csv"), "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(4);

  const lfa = emptySexTable();
  const wfa = emptySexTable();
  const bfa = emptySexTable();

  for (const line of lines) {
    const p = line.split(",");
    const month = Number(p[0]);
    if (!Number.isFinite(month) || month < 61 || month > 228) continue;

    appendRow(lfa, "male", [month, Number(p[2]), Number(p[3]), Number(p[4])]);
    appendRow(lfa, "female", [month, Number(p[5]), Number(p[6]), Number(p[7])]);
    appendRow(wfa, "male", [month, Number(p[8]), Number(p[9]), Number(p[10])]);
    appendRow(wfa, "female", [
      month,
      Number(p[11]),
      Number(p[12]),
      Number(p[13]),
    ]);
    appendRow(bfa, "male", [
      month,
      Number(p[14]),
      Number(p[15]),
      Number(p[16]),
    ]);
    appendRow(bfa, "female", [
      month,
      Number(p[17]),
      Number(p[18]),
      Number(p[19]),
    ]);
  }

  return { lfa, wfa, bfa };
}

function mergeTables(a, b) {
  return {
    male: [...a.male, ...b.male],
    female: [...a.female, ...b.female],
  };
}

const child = parseWho2006Monthly();
const ref2007 = parseWho2007();
const wfl = {
  male: parseSimpleCsv("WHO-Boys-Weight-for-length-Percentiles.csv"),
  female: parseSimpleCsv("WHO-Girls-Weight-for-length-Percentiles.csv"),
};

const data = {
  wfa: mergeTables(child.wfa, ref2007.wfa),
  lfa: mergeTables(child.lfa, ref2007.lfa),
  bfa: mergeTables(child.bfa, ref2007.bfa),
  hcfa: child.hcfa,
  wfl,
};

const source =
  "WHO Child Growth Standards (0–60 mo) + WHO Growth Reference 2007 (61–228 mo) LMS via RCPCH redistribution; WFL from CDC NCHS WHO CSV. https://www.who.int/tools/child-growth-standards · https://www.who.int/tools/growth-reference-data-for-5to19-years · https://github.com/rcpch/growth-references";

const out = path.join("src", "lib", "who-lms-data.ts");
const body = `/** Auto-generated from WHO LMS tables. Do not edit by hand.
 * Rebuild: node tools/build-who-lms.mjs
 */
export type LmsRow = readonly [x: number, L: number, M: number, S: number];
export type LmsTable = {
  readonly male: readonly LmsRow[];
  readonly female: readonly LmsRow[];
};

export const WHO_LMS_SOURCE = ${JSON.stringify(source)};

/** Max completed months for length/height-for-age and BMI-for-age (WHO 2007). */
export const WHO_LMS_AGE_MONTHS_MAX = 228;
/** Weight-for-age ends at 10 years in WHO references. */
export const WHO_LMS_WFA_MONTHS_MAX = 120;
/** Head circumference-for-age is child standards only. */
export const WHO_LMS_HCFA_MONTHS_MAX = 60;

export const WHO_LMS = {
  wfa: ${JSON.stringify(data.wfa)} as unknown as LmsTable,
  lfa: ${JSON.stringify(data.lfa)} as unknown as LmsTable,
  bfa: ${JSON.stringify(data.bfa)} as unknown as LmsTable,
  hcfa: ${JSON.stringify(data.hcfa)} as unknown as LmsTable,
  wfl: ${JSON.stringify(data.wfl)} as unknown as LmsTable,
} as const;
`;

fs.writeFileSync(out, body);
console.log(
  "wrote",
  out,
  "wfa",
  data.wfa.male.length,
  `(${data.wfa.male[0]?.[0]}–${data.wfa.male.at(-1)?.[0]} mo)`,
  "lfa",
  data.lfa.male.length,
  `(${data.lfa.male[0]?.[0]}–${data.lfa.male.at(-1)?.[0]} mo)`,
  "bfa",
  data.bfa.male.length,
  "hcfa",
  data.hcfa.male.length,
  "wfl",
  wfl.male.length,
);
