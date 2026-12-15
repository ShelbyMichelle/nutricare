import postgres from "../frontend/node_modules/postgres/src/index.js";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.join(root, ".env");
if (!process.env.DATABASE_URL && fs.existsSync(envPath)) {
  const line = fs.readFileSync(envPath, "utf8").split(/\r?\n/).find((entry) => /^\s*DATABASE_URL\s*=/.test(entry));
  if (line) process.env.DATABASE_URL = line.replace(/^\s*DATABASE_URL\s*=\s*/, "").replace(/^['"]|['"]$/g, "");
}
const connectionString = process.env.DATABASE_URL ?? "postgresql://nutricare:nutricare@127.0.0.1:5433/nutricare";
const url = new URL(connectionString);
if (!["127.0.0.1", "localhost", "::1"].includes(url.hostname)) {
  throw new Error(`Refusing to write to non-local database host: ${url.hostname}`);
}
const recordsPath = path.join(root, "frontend", ".mafoods_import_records.json");
const records = JSON.parse(fs.readFileSync(recordsPath, "utf8"));
if (records.length !== 316 || new Set(records.map((r) => r.food_code)).size !== 316) {
  throw new Error("Import payload must contain 316 unique MAFOODS records.");
}
if (records.some((r) => r.verified || !r.reference || !Object.keys(r.nutrient_origins).length)) {
  throw new Error("Payload has a verified, unreferenced, or source-unmapped record.");
}

const sql = postgres(connectionString);
try {
  const inserted = await sql.begin(async (tx) => {
    const codes = records.map((r) => r.food_code);
    const existing = await tx`select food_code from foods where food_code = any(${codes})`;
    if (existing.length) throw new Error(`Refusing to overwrite ${existing.length} existing food codes.`);

    let count = 0;
    for (let offset = 0; offset < records.length; offset += 100) {
      const batch = records.slice(offset, offset + 100);
      const rows = await tx`
        insert into foods ${tx(batch,
          "id", "name", "english_name", "food_code", "local_names", "description", "food_group",
          "preparation_state", "provenance", "data_quality", "dataset_edition", "dataset_version",
          "source", "source_url", "reference", "year", "notes", "verified", "revision",
          "nutrients", "nutrient_qualifiers", "nutrient_origins")}
        returning food_code
      `;
      count += rows.length;
    }
    await tx`
      insert into audit_logs (id, actor_email, actor_role, action, target_type, target_label, details)
      values (${randomUUID()}, null, 'system', 'Food dataset import', 'FoodItem', '316 MAFOODS foods',
        'Authorized local import from MFCDPUBLISHED.pdf via normalized MAFOODS 2019 CSV; all records left unverified for administrator review.')
    `;
    return count;
  });
  const [summary] = await sql.unsafe(
    "select count(*)::int as total, count(*) filter (where provenance = 'mafoods_2019')::int as mafoods from foods",
  );
  console.log(JSON.stringify({ inserted, summary }, null, 2));
} finally {
  await sql.end();
}
