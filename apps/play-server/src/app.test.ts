import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import postgres from "postgres";
import { cleanName, LIMITS } from "./api";
import { createApp } from "./app";
import { readEnv } from "./env";

// Needs a Postgres to talk to: TEST_DATABASE_URL, or a local one on port 5433. Each run makes
// its own throwaway database and drops it at the end.
const ADMIN_URL =
  process.env.TEST_DATABASE_URL ??
  "postgres://postgres@localhost:5433/postgres";
const name = `play_test_${process.pid}_${Date.now()}`;
const admin = postgres(ADMIN_URL, { max: 1, onnotice: () => {} });
let app: Awaited<ReturnType<typeof createApp>>;
let base = "";
let clock = Date.parse("2026-12-01T10:00:00Z");

before(async () => {
  await admin.unsafe(`create database ${name}`);
  const url = new URL(ADMIN_URL);
  url.pathname = `/${name}`;
  const dist = mkdtempSync(join(tmpdir(), "play-dist-"));
  writeFileSync(
    join(dist, "index.html"),
    "<!doctype html><title>skadoosh</title>",
  );
  const env = readEnv({
    DATABASE_URL: url.toString(),
    PORT: "0",
    DIST_DIR: dist,
  });
  app = await createApp(env, {
    migrationsFolder: join(import.meta.dirname, "..", "drizzle"),
    now: () => clock,
  });
  await new Promise<void>((r) => app.server.listen(0, r));
  base = `http://localhost:${(app.server.address() as AddressInfo).port}`;
  // Better Auth checks the Origin of cookie requests against PUBLIC_URL, which in the test is
  // the port the env was read with; the test sends that origin.
});

after(async () => {
  await app.close();
  await admin.unsafe(`drop database if exists ${name} with (force)`);
  await admin.end();
});

/** A browser: keeps its cookie and sends the server's own origin. */
function browser() {
  let cookie = "";
  return async (
    path: string,
    init: { method?: string; body?: unknown } = {},
  ) => {
    const res = await fetch(base + path, {
      method: init.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:0",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    const set = res.headers.getSetCookie();
    if (set.length)
      cookie = set
        .map((c) => c.split(";")[0] ?? "")
        .filter((c) => !c.endsWith("="))
        .join("; ");
    const type = res.headers.get("content-type") ?? "";
    return {
      status: res.status,
      token: res.headers.get("set-auth-token"),
      body: (type.includes("json")
        ? await res.json()
        : await res.text()) as any,
    };
  };
}

async function guest(nameValue: string, country: string) {
  const b = browser();
  const signed = await b("/api/auth/sign-in/anonymous", {
    method: "POST",
    body: {},
  });
  assert.equal(signed.status, 200, JSON.stringify(signed.body));
  const named = await b("/api/me", {
    method: "PUT",
    body: { name: nameValue, country },
  });
  assert.equal(named.status, 200, JSON.stringify(named.body));
  return { b, token: signed.token };
}

const run = (b: ReturnType<typeof browser>, body: object) => {
  clock += 5000;
  return b("/api/runs", { method: "POST", body });
};

test("serves the page and says it is healthy", async () => {
  const page = await fetch(base + "/");
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<title>skadoosh/);
  assert.match(
    page.headers.get("content-security-policy") ?? "",
    /default-src 'self'/,
  );
  assert.equal((await fetch(base + "/healthz")).status, 200);
});

test("names are tidied and checked", () => {
  assert.equal(cleanName("  Ada   <b>Lovelace</b> "), "Ada bLovelaceb");
  assert.equal(cleanName("x"), null);
  assert.equal(cleanName("x".repeat(LIMITS.NAME_MAX + 1)), null);
});

test("a guest plays, and shows on the boards by game and country", async () => {
  const ada = await guest("Ada", "GB");
  const kim = await guest("Kim", "KR");
  assert.equal(
    (
      await run(ada.b, {
        game: "bigfish",
        score: 900,
        level: 3,
        points: 120,
        rank: "comet",
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await run(kim.b, {
        game: "bigfish",
        score: 400,
        level: 2,
        points: 300,
        rank: "moon",
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await run(kim.b, {
        game: "croak",
        score: 50,
        level: 1,
        points: 310,
        rank: "moon",
      })
    ).status,
    201,
  );

  const all = (await ada.b("/api/leaderboard?game=all")).body;
  assert.deepEqual(
    all.rows.map((r: any) => [r.place, r.name, r.value]),
    [
      [1, "Kim", 310],
      [2, "Ada", 120],
    ],
  );
  assert.equal(all.me.name, "Ada");

  const fish = (await ada.b("/api/leaderboard?game=bigfish")).body;
  assert.deepEqual(
    fish.rows.map((r: any) => [r.name, r.value, r.me]),
    [
      ["Ada", 900, true],
      ["Kim", 400, false],
    ],
  );

  const korea = (await fetch(base + "/api/leaderboard?country=KR").then((r) =>
    r.json(),
  )) as any;
  assert.deepEqual(
    korea.rows.map((r: any) => r.name),
    ["Kim"],
  );
  assert.equal(korea.me, null);
});

test("bad input, missing sign-in and fast runs are refused", async () => {
  const anon = browser();
  assert.equal(
    (
      await anon("/api/runs", {
        method: "POST",
        body: { game: "croak", score: 1, level: 1, points: 1 },
      })
    ).status,
    401,
  );
  const sam = await guest("Sam", "FR");
  assert.equal(
    (
      await sam.b("/api/me", {
        method: "PUT",
        body: { name: "!", country: "FR" },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await sam.b("/api/me", {
        method: "PUT",
        body: { name: "Sam", country: "XX" },
      })
    ).status,
    400,
  );
  assert.equal(
    (await run(sam.b, { game: "Bad Id", score: 1, level: 1, points: 1 }))
      .status,
    400,
  );
  assert.equal(
    (await run(sam.b, { game: "croak", score: -1, level: 1, points: 1 }))
      .status,
    400,
  );
  assert.equal(
    (await run(sam.b, { game: "croak", score: 10, level: 1, points: 10 }))
      .status,
    201,
  );
  // Within two seconds of the last run.
  assert.equal(
    (
      await sam.b("/api/runs", {
        method: "POST",
        body: { game: "croak", score: 10, level: 1, points: 10 },
      })
    ).status,
    429,
  );
  // Rank points can only climb so far in one run.
  await run(sam.b, {
    game: "croak",
    score: 10,
    level: 1,
    points: LIMITS.POINTS_MAX,
  });
  const me = (await sam.b("/api/leaderboard?country=FR")).body.me;
  assert.equal(me.value, 10 + LIMITS.POINTS_STEP);
});

test("signing in keeps the guest's runs (the app's claim)", async () => {
  const guestPlay = await guest("Nova", "DE");
  await run(guestPlay.b, {
    game: "croak",
    score: 777,
    level: 4,
    points: 500,
    rank: "moon",
  });
  assert.ok(guestPlay.token, "the server hands the app a bearer token");

  // Someone who already has an account: a second guest turned into a full user, as Google would.
  const account = await guest("Lin", "DE");
  const [lin] = await app.sql<
    { id: string }[]
  >`select id from "user" where nickname = 'Lin'`;
  await app.sql`update "user" set is_anonymous = false, nickname = null, email = 'lin@example.com' where id = ${lin!.id}`;

  const claimed = await account.b("/api/me/claim", {
    method: "POST",
    body: { guestToken: guestPlay.token },
  });
  assert.equal(claimed.status, 200, JSON.stringify(claimed.body));
  assert.equal(claimed.body.merged, true);
  assert.equal(
    claimed.body.player.name,
    "Nova",
    "the account takes the guest's name when it had none",
  );
  const board = (await account.b("/api/leaderboard?game=croak&country=DE"))
    .body;
  assert.deepEqual(
    board.rows.map((r: any) => [r.name, r.value, r.me]),
    [["Nova", 777, true]],
  );
  // The guest is gone, so its token is no good any more.
  assert.equal((await guestPlay.b("/api/me")).body.player, null);
});

test("signed-in players keep progress on the server; guests can't", async () => {
  const g = await guest("Pip", "NL");
  assert.equal(
    (
      await g.b("/api/me/progress", {
        method: "PUT",
        body: { state: { kudos: 5 }, points: 5 },
      })
    ).status,
    400,
  );
  const [pip] = await app.sql<
    { id: string }[]
  >`select id from "user" where nickname = 'Pip'`;
  await app.sql`update "user" set is_anonymous = false where id = ${pip!.id}`;
  assert.equal(
    (
      await g.b("/api/me/progress", {
        method: "PUT",
        body: { state: { kudos: 5 }, points: 5 },
      })
    ).status,
    200,
  );
  assert.deepEqual((await g.b("/api/me/progress")).body.state, { kudos: 5 });
});

test("a player can delete themselves and their runs", async () => {
  const g = await guest("Gone", "IT");
  await run(g.b, { game: "croak", score: 5, level: 1, points: 5 });
  assert.equal((await g.b("/api/me", { method: "DELETE" })).status, 200);
  const [count] = await app.sql<
    { n: number }[]
  >`select count(*)::int as n from "user" where nickname = 'Gone'`;
  assert.equal(count!.n, 0);
  const board = (await fetch(base + "/api/leaderboard?country=IT").then((r) =>
    r.json(),
  )) as any;
  assert.equal(board.total, 0);
});

test("the config lists no providers until their keys are set", async () => {
  const config = (await fetch(base + "/api/config").then((r) =>
    r.json(),
  )) as any;
  assert.deepEqual(config.providers, []);
});
