import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import nextEnv from "@next/env";

const __dirname = dirname(fileURLToPath(import.meta.url));
nextEnv.loadEnvConfig(join(__dirname, ".."));
const sqlFile = join(__dirname, "ensure-schema.sql");
const connectionString =
  process.env.DATABASE_URL ??
  "postgresql://nutricare:nutricare@127.0.0.1:5433/nutricare";

const sql = postgres(connectionString, { prepare: false, onnotice: () => {} });

try {
  await sql.unsafe(readFileSync(sqlFile, "utf8"));
  console.log("Schema ensured.");
} finally {
  await sql.end();
}
