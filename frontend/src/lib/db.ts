import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/lib/schema";

const connectionString =
  process.env.DATABASE_URL ??
  "postgresql://nutricare:nutricare@127.0.0.1:5433/nutricare";

const client = postgres(connectionString, { prepare: false });

export const db = drizzle(client, { schema });
