// Convert the reviewed MAFOODS CSV to the app's JSON nutrient record shape.
// Node.js port of the former Python script (same output, no extra dependencies).
//   node tools/prepare_mafoods_db_payload.mjs
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CSV_PATH = path.join(root, "frontend", "mafoods_2019_import.csv");
const OUT_PATH = path.join(root, "frontend", ".mafoods_import_records.json");

const KEYS = [
  "moisture_g", "nitrogen_g", "energy_kj", "energy_kcal", "protein_g", "carb_g", "fat_g",
  "total_carbohydrate_g", "fibre_g", "available_carbohydrate_g", "ash_g", "vitamin_a_re_ug",
  "vitamin_b6_mg", "pantothenate_mg", "biotin_ug", "vitamin_d_ug", "vitamin_e_mg",
  "saturated_fat_g", "monounsaturated_fat_g", "polyunsaturated_fat_g", "cholesterol_mg",
  "total_sugars_g", "added_sugars_g", "starch_g", "copper_mg", "manganese_ug", "iodine_ug",
  "selenium_ug", "phytate_mg", "vitamin_a_ug", "vitamin_a_rae_ug", "retinol_ug",
  "beta_carotene_ug", "alpha_carotene_ug", "beta_cryptoxanthin_ug", "vitamin_c_mg", "thiamin_mg",
  "riboflavin_mg", "niacin_mg", "folate_ug", "vitamin_b12_ug", "calcium_mg", "iron_mg",
  "zinc_mg", "magnesium_mg", "potassium_mg", "phosphorus_mg", "sodium_mg",
];
const GROUPS = {
  MW01: "staples", MW02: "legumes", MW03: "animal", MW04: "vegetables",
  MW05: "fruits", MW06: "fats", MW07: "baby_foods", MW08: "other",
};
const EXPECTED = { MW01: 70, MW02: 19, MW03: 69, MW04: 36, MW05: 25, MW06: 5, MW07: 84, MW08: 8 };
const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
const NAME_LOCAL = /^(.*?)\s*,?\s*\(([^)]+)\)\s*$/s;

/** Minimal RFC 4180 CSV reader (quoted fields, doubled quotes, embedded newlines). */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows;
  return body.map((cells) => Object.fromEntries(header.map((name, i) => [name, cells[i] ?? ""])));
}

function splitMfctName(raw) {
  const text = (raw || "").trim();
  const match = NAME_LOCAL.exec(text);
  if (!match) {
    return [text, text || null, null, text ? `MFCT food record: ${text}.` : null];
  }
  const english = match[1].replace(/[, ]+$/, "").trim() || text;
  const local = match[2].split("/").map((part) => part.trim()).filter(Boolean).join(" / ");
  const description = local
    ? `${english}. Local name(s): ${local}. Source: Malawian Food Composition Table 2019 (MAFOODS/MFCT).`
    : `${english}. Source: Malawian Food Composition Table 2019 (MAFOODS/MFCT).`;
  return [text, english, local || null, description];
}

const csvText = fs.readFileSync(CSV_PATH, "utf8").replace(/^\uFEFF/, "");
const records = [];
for (const row of parseCsv(csvText)) {
  const nutrients = Object.fromEntries(KEYS.map((k) => [k, null]));
  const qualifiers = {};
  for (const key of KEYS) {
    const raw = (row[key] ?? "").trim();
    if (!raw) continue;
    const m = /^([\[({])\s*([\s\S]*?)\s*([\])}])(\*)?$/.exec(raw);
    let marker = null;
    let rawNum;
    if (m) {
      rawNum = m[2];
      marker =
        m[1] === "[" && m[3] === "]" ? "uncertain"
        : m[1] === "(" && m[3] === ")" ? "assumed"
        : m[1] === "{" && m[3] === "}" && m[4] === "*" ? "quality_check"
        : null;
      if (!marker) throw new Error(`unrecognized qualifier ${row.food_code} ${key}: ${raw}`);
    } else rawNum = raw;
    rawNum = rawNum.replaceAll(",", "").trim();
    if (!NUMBER.test(rawNum)) throw new Error(`unreadable number ${row.food_code} ${key}: ${raw}`);
    nutrients[key] = Number(rawNum);
    if (marker) qualifiers[key] = { marker, raw_value: raw };
  }
  if (nutrients.available_carbohydrate_g !== null) {
    nutrients.carb_g = nutrients.available_carbohydrate_g;
    if ("available_carbohydrate_g" in qualifiers) qualifiers.carb_g = qualifiers.available_carbohydrate_g;
  }
  const origins = Object.fromEntries(
    Object.entries(JSON.parse(row.nutrient_origins)).map(([k, v]) => [k, v === "borrowed" ? "borrowed" : "malawi_analytical"]),
  );
  if ("available_carbohydrate_g" in origins) origins.carb_g = origins.available_carbohydrate_g;
  const [publishedName, englishName, localNames, description] = splitMfctName(row.name);
  const csvEnglish = (row.english_name || "").trim() || null;
  const csvLocal = (row.local_names || "").trim() || null;
  records.push({
    id: randomUUID(), name: publishedName,
    english_name: csvEnglish || englishName, food_code: row.food_code,
    local_names: csvLocal || localNames, description,
    food_group: GROUPS[row.food_group], preparation_state: "not_stated",
    provenance: "mafoods_2019", data_quality: "mafoods_published",
    dataset_edition: "MAFOODS 1st edition, 2019", dataset_version: "July 2019 publication",
    source: "Malawian Food Composition Table 2019 (MAFOODS)",
    source_url: "https://mafoods.luanar.ac.mw/composition-table", reference: row.reference,
    year: 2019, notes: row.notes, verified: false, revision: 1,
    nutrients, nutrient_qualifiers: qualifiers, nutrient_origins: origins,
  });
}

const counts = {};
for (const r of records) counts[r.food_code.slice(0, 4)] = (counts[r.food_code.slice(0, 4)] ?? 0) + 1;
if (records.length !== 316 || new Set(records.map((r) => r.food_code)).size !== 316) {
  throw new Error(`Expected 316 unique foods, got ${records.length}`);
}
for (const [group, n] of Object.entries(EXPECTED)) {
  if (counts[group] !== n) throw new Error(`Group ${group}: expected ${n}, got ${counts[group]}`);
}
if (!records.every((r) => r.reference && Object.keys(r.nutrient_origins).length)) {
  throw new Error("A record is missing its reference or nutrient origins.");
}
if (!records.every((r) => r.verified === false)) throw new Error("All records must start unverified.");

fs.writeFileSync(OUT_PATH, JSON.stringify(records), "utf8");
const sum = (fn) => records.reduce((total, r) => total + fn(r), 0);
console.log(JSON.stringify({
  rows: records.length,
  groups: Object.fromEntries(Object.entries(counts).sort()),
  qualifiers: sum((r) => Object.keys(r.nutrient_qualifiers).length),
  borrowedValues: sum((r) => Object.values(r.nutrient_origins).filter((v) => v === "borrowed").length),
  measuredCells: sum((r) => Object.values(r.nutrients).filter((v) => v !== null).length),
}, null, 2));
