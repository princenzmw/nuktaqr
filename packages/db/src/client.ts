import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ??
  "postgresql://nuktaqr:nuktaqr_dev_password@localhost:5432/nuktaqr";

const isLocal =
  connectionString.includes("localhost") ||
  connectionString.includes("127.0.0.1") ||
  connectionString.includes("nuktaqr-postgres");

const globalForDb = globalThis as unknown as {
  nuktaqrSql?: ReturnType<typeof postgres>;
};

// Supabase Shared Pooler (Transaction mode, port 6543) requires prepare: false
// and a capped pool size in serverless/edge runtimes.
export const sql =
  globalForDb.nuktaqrSql ??
  postgres(connectionString, {
    prepare: false,
    max: process.env.NODE_ENV === "production" ? 1 : 10,
    ssl: isLocal ? false : "require",
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.nuktaqrSql = sql;
}

export const db = drizzle(sql, { schema });
