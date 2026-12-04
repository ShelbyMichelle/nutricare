import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import nextEnv from "@next/env";

const __dirname = dirname(fileURLToPath(import.meta.url));
nextEnv.loadEnvConfig(join(__dirname, ".."));
const migrationsFolder = join(__dirname, "..", "drizzle");
const connectionString =
  process.env.DATABASE_URL ??
  "postgresql://nutricare:nutricare@127.0.0.1:5433/nutricare";

const client = postgres(connectionString, { prepare: false, max: 1 });
const db = drizzle(client);

try {
  await migrate(db, { migrationsFolder });
  console.log("Migrations applied.");
} finally {
  await client.end();
}
