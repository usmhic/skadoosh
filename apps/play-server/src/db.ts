import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "./schema";

export type Sql = postgres.Sql;
export type Db = ReturnType<typeof drizzle<typeof schema>>;

/** Any number; the same for every copy of the server, so they take turns migrating. */
const MIGRATION_LOCK = 72_616_401;

/** Postgres's code for "database does not exist". */
const NO_DATABASE = "3D000";

const quiet = { onnotice: () => {} };

/**
 * Creates the database named in the URL when it doesn't exist yet, by connecting to the server's
 * built-in "postgres" database. Needs a role that may create databases; a managed database that
 * already exists never gets here.
 */
export async function ensureDatabase(url: string): Promise<boolean> {
  const probe = postgres(url, { max: 1, ...quiet });
  try {
    await probe`select 1`;
    return false;
  } catch (error) {
    if ((error as { code?: string }).code !== NO_DATABASE) throw error;
  } finally {
    await probe.end();
  }
  const target = new URL(url);
  const name = decodeURIComponent(target.pathname.slice(1));
  if (!name) throw new Error("DATABASE_URL names no database");
  const admin = new URL(url);
  admin.pathname = "/postgres";
  const server = postgres(admin.toString(), { max: 1, ...quiet });
  try {
    await server.unsafe(`create database "${name.replaceAll('"', '""')}"`);
  } catch (error) {
    // Another copy of the server created it a moment ago (Postgres says so either way).
    const code = (error as { code?: string }).code;
    if (code !== "42P04" && code !== "23505") throw error;
    return false;
  } finally {
    await server.end();
  }
  return true;
}

/**
 * Brings the tables up to date with the migration files in drizzle/, in order, each once. Drizzle
 * records what it applied in drizzle.__drizzle_migrations and runs each file in a transaction, so
 * a failed migration leaves the schema as it was. An advisory lock makes copies of the server that
 * start together take turns, and the second finds nothing left to do.
 */
export async function migrateDatabase(url: string, migrationsFolder: string) {
  const conn = postgres(url, { max: 1, ...quiet });
  try {
    await conn`select pg_advisory_lock(${MIGRATION_LOCK})`;
    try {
      await migrate(drizzle(conn), { migrationsFolder });
    } finally {
      await conn`select pg_advisory_unlock(${MIGRATION_LOCK})`;
    }
  } finally {
    await conn.end();
  }
}

/** Opens the database, creating it and bringing its tables up to date first, so a deploy needs no separate step. */
export async function openDatabase(url: string, migrationsFolder: string) {
  if (await ensureDatabase(url)) console.log("Created the database");
  await migrateDatabase(url, migrationsFolder);
  const sql = postgres(url, { max: 10, ...quiet });
  const db = drizzle(sql, { schema });
  return { sql, db };
}
