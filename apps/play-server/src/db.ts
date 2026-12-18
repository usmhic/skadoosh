import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "./schema";

export type Sql = postgres.Sql;
export type Db = ReturnType<typeof drizzle<typeof schema>>;

/** Opens the database and brings its tables up to date, so a deploy needs no separate step. */
export async function openDatabase(url: string, migrationsFolder: string) {
  const sql = postgres(url, { max: 10, onnotice: () => {} });
  const db = drizzle(sql, { schema });
  await migrate(db, { migrationsFolder });
  return { sql, db };
}
