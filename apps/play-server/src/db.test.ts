import assert from "node:assert/strict";
import { join } from "node:path";
import { after, test } from "node:test";
import postgres from "postgres";
import { ensureDatabase, migrateDatabase } from "./db";

const ADMIN_URL =
  process.env.TEST_DATABASE_URL ??
  "postgres://postgres@localhost:5433/postgres";
const name = `play_fresh_${process.pid}_${Date.now()}`;
const admin = postgres(ADMIN_URL, { max: 1, onnotice: () => {} });
const url = new URL(ADMIN_URL);
url.pathname = `/${name}`;
const migrations = join(import.meta.dirname, "..", "drizzle");

after(async () => {
  await admin.unsafe(`drop database if exists ${name} with (force)`);
  await admin.end();
});

test("a missing database is created, once, even when servers start together", async () => {
  const made = await Promise.all(
    [1, 2, 3].map(() => ensureDatabase(url.toString())),
  );
  assert.ok(made.includes(true));
  assert.equal(await ensureDatabase(url.toString()), false);
});

test("migrations run once, even when servers start together", async () => {
  await Promise.all([
    migrateDatabase(url.toString(), migrations),
    migrateDatabase(url.toString(), migrations),
    migrateDatabase(url.toString(), migrations),
  ]);
  const db = postgres(url.toString(), { max: 1, onnotice: () => {} });
  try {
    const applied = await db<{ n: number }[]>`
      select count(*)::int as n from drizzle.__drizzle_migrations`;
    const files = (
      await import("../drizzle/meta/_journal.json", { with: { type: "json" } })
    ).default.entries.length;
    assert.equal(applied[0]!.n, files);
    const tables = await db<{ t: string }[]>`
      select table_name as t from information_schema.tables
      where table_schema = 'public' order by 1`;
    assert.deepEqual(
      tables.map((r) => r.t),
      ["account", "progress", "run", "session", "user", "verification"],
    );
    // Running again changes nothing.
    await migrateDatabase(url.toString(), migrations);
    const again = await db<{ n: number }[]>`
      select count(*)::int as n from drizzle.__drizzle_migrations`;
    assert.equal(again[0]!.n, files);
  } finally {
    await db.end();
  }
});
