import postgres from "../frontend/node_modules/postgres/src/index.js";
import fs from "node:fs";
import path from "node:path";

// Read only DATABASE_URL from the repository's local env file; never print it.
const envPaths = [path.resolve(".env.local"), path.resolve(".env"), path.resolve("../.env.local"), path.resolve("../.env")];
for (const envPath of envPaths) {
if (!process.env.DATABASE_URL && fs.existsSync(envPath)) {
  const line = fs.readFileSync(envPath, "utf8").split(/\r?\n/).find((entry) => /^\s*DATABASE_URL\s*=/.test(entry));
  if (line) process.env.DATABASE_URL = line.replace(/^\s*DATABASE_URL\s*=\s*/, "").replace(/^['"]|['"]$/g, "");
}
}
const connectionString = process.env.DATABASE_URL ??
  "postgresql://nutricare:nutricare@127.0.0.1:5433/nutricare";
const connectionUrl = new URL(connectionString);
const sql = postgres(connectionString);
try {
  const schemaColumns = await sql.unsafe(
    "select table_name, column_name from information_schema.columns where table_schema = 'public' and table_name in ('foods','user_profiles','recipes')",
  );
  const columnSet = new Set(schemaColumns.map((row) => `${row.table_name}.${row.column_name}`));
  const expectedColumns = {
    foods: ["id", "name", "english_name", "food_code", "local_names", "regional_names", "food_group", "preparation_state", "description", "edible_portion_percent", "density_g_per_ml", "household_measure", "serving_size_g", "provenance", "data_quality", "dataset_edition", "dataset_version", "source", "source_url", "reference", "year", "seasonality", "market_price_mwk_per_kg", "market_price_source", "market_price_date", "notes", "image_url", "image_credit", "verified", "verified_by", "verified_at", "revision", "nutrients", "nutrient_qualifiers", "nutrient_origins", "created_at"],
    user_profiles: ["id", "user_id", "user_email", "role_selected", "health_focus", "health_focus_other", "full_name", "phone", "clinic_name", "district", "professional_title", "license_number", "supervisor_name", "consent_privacy", "consent_date", "consent_version", "onboarded", "created_at", "updated_at"],
    recipes: ["id", "created_by_email", "name", "description", "purpose", "servings", "cooking_yield_percent", "cooking_method", "retains_cooking_liquid", "yield_factor_id", "calculation_version", "final_weight_g", "retention_note", "notes", "ingredients", "created_at", "updated_at"],
  };
  const missingColumns = Object.entries(expectedColumns).flatMap(([table, columns]) => columns.filter((column) => !columnSet.has(`${table}.${column}`)).map((column) => `${table}.${column}`));
  const foodQuery = await sql.unsafe(`select ${expectedColumns.foods.map((c) => `"${c}"`).join(", ")} from foods order by name desc limit 1`);
  const profileQuery = await sql.unsafe(`select ${expectedColumns.user_profiles.map((c) => `"${c}"`).join(", ")} from user_profiles where user_id = 5 order by created_at desc limit 20`);
  const recipeQuery = await sql.unsafe(`select ${expectedColumns.recipes.map((c) => `"${c}"`).join(", ")} from recipes order by created_at desc`);
  const [summary] = await sql.unsafe(
    "select count(*)::int as total, count(*) filter (where food_code is not null)::int as coded from foods",
  );
  const rows = await sql.unsafe(
    "select food_code, name, nutrients, nutrient_qualifiers, nutrient_origins, reference, provenance from foods where food_code like 'MW0%' order by food_code",
  );
  const csv = fs.readFileSync(path.resolve("mafoods_2019_import.csv"), "utf8");
  const [header, ...lines] = csv.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  // Codes and nutrient source data are from the trusted generated CSV; get the exact codes from its first column.
  const codes = lines.map((line) => line.match(/^"?(MW0[1-8]_\d{4})"?,/)?.[1]).filter(Boolean);
  const existing = new Map(rows.map((r) => [r.food_code, r]));
  const missing = codes.filter((code) => !existing.has(code));
  const matches = codes.filter((code) => existing.has(code));
  const nutrientFields = csv.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0].split(",").slice(15);
  const incomplete = matches.map((code) => {
    const row = existing.get(code);
    const n = row.nutrients ?? {};
    const recorded = nutrientFields.filter((key) => n[key] !== null && n[key] !== undefined).length;
    return { code, recorded, total: nutrientFields.length };
  }).filter((r) => r.recorded < r.total);
  const qualified = rows.reduce((count, row) => count + Object.keys(row.nutrient_qualifiers ?? {}).length, 0);
  const borrowed = rows.reduce((count, row) => count + Object.values(row.nutrient_origins ?? {}).filter((origin) => origin === "borrowed").length, 0);
  console.log(JSON.stringify({ databaseHost: connectionUrl.hostname, databaseName: connectionUrl.pathname.slice(1), missingColumns, routeQueries: { foods: "ok", profilesUser5: "ok", recipes: "ok" }, rowCounts: { profilesUser5: profileQuery.length, recipes: recipeQuery.length }, summary, csvCodes: codes.length, missingCodes: missing.length, matchedCodes: matches.length, rowsWithMissingPublishedValues: incomplete.length, missingPublishedValueCells: incomplete.reduce((count, row) => count + row.total - row.recorded, 0), qualifierEntries: qualified, borrowedOriginEntries: borrowed, referenceNotListed: rows.filter((row) => row.reference === "Not specified in MAFOODS 2019 table").length }, null, 2));
} finally {
  await sql.end();
}
