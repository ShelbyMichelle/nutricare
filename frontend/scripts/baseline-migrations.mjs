/**
 * Mark pending Drizzle migrations as applied without running SQL.
 * Use once on a database that already matches the schema (e.g. after db:ensure / db:push).
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import nextEnv from "@next/env";

const __dirname = dirname(fileURLToPath(import.meta.url));
nextEnv.loadEnvConfig(join(__dirname, ".."));
const migrationsFolder = join(__dirname, "..", "drizzle");
const connectionString =
  process.env.DATABASE_URL ??
  "postgresql://nutricare:nutricare@127.0.0.1:5433/nutricare";

const journal = JSON.parse(
  readFileSync(join(migrationsFolder, "meta", "_journal.json"), "utf8"),
);

const sql = postgres(connectionString, { prepare: false, max: 1 });

try {
  await sql.unsafe(`
    CREATE SCHEMA IF NOT EXISTS "drizzle";
    CREATE TABLE IF NOT EXISTS "drizzle"."__drizzle_migrations" (
      id SERIAL PRIMARY KEY,
      hash text NOT NULL,
      created_at bigint
    );
  `);

  const applied = await sql`
    select hash from drizzle.__drizzle_migrations
  `;
  const appliedHashes = new Set(applied.map((row) => row.hash));

  let inserted = 0;
  for (const entry of journal.entries) {
    const query = readFileSync(
      join(migrationsFolder, `${entry.tag}.sql`),
      "utf8",
    );
    const hash = createHash("sha256").update(query).digest("hex");
    if (appliedHashes.has(hash)) continue;

    await sql`
      insert into drizzle.__drizzle_migrations ("hash", "created_at")
      values (${hash}, ${entry.when})
    `;
    inserted += 1;
    console.log(`Baselined ${entry.tag}`);
  }

  if (inserted === 0) {
    console.log("No pending migrations to baseline.");
  } else {
    console.log(`Baselined ${inserted} migration(s).`);
  }
} finally {
  await sql.end();
}
