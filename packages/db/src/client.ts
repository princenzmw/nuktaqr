import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ??
  "postgresql://nuktaqr:nuktaqr_dev_password@localhost:5432/nuktaqr";

const globalForDb = globalThis as unknown as {
  nuktaqrSql?: ReturnType<typeof postgres>;
};

export const sql =
  globalForDb.nuktaqrSql ?? postgres(connectionString, { max: 10 });

if (process.env.NODE_ENV !== "production") {
  globalForDb.nuktaqrSql = sql;
}

export const db = drizzle(sql, { schema });
