import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { cleanName, createApp, LIMITS } from "./server.mjs";

let app;
let base;
let clock = 1_800_000_000_000;

before(async () => {
  const dist = mkdtempSync(join(tmpdir(), "skadoosh-dist-"));
  mkdirSync(join(dist, "assets"));
  writeFileSync(join(dist, "index.html"), "<title>skadoosh</title>");
  writeFileSync(join(dist, "assets", "app.js"), "console.log(1)".repeat(200));
  app = await createApp({ distDir: dist, now: () => clock });
  await new Promise((resolve) => app.server.listen(0, resolve));
  base = `http://127.0.0.1:${app.server.address().port}`;
});
after(() => app.close());

const call = (path, { method = "GET", body, token } = {}) =>
  fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  }).then(async (res) => ({ status: res.status, body: await res.json() }));

const guest = async (name, country) =>
  (await call("/api/guests", { method: "POST", body: { name, country } })).body;

const run = (token, game, score, points = 0) => {
  clock += 5000;
  return call("/api/runs", {
    method: "POST",
    token,
    body: { game, score, level: 1, points, rank: "spark" },
  });
};

test("serves the app, with hashed assets cached for good", async () => {
  const page = await fetch(base + "/anything");
  assert.match(await page.text(), /skadoosh/);
  assert.match(page.headers.get("content-security-policy"), /default-src/);
  const asset = await fetch(base + "/assets/app.js");
  assert.match(asset.headers.get("cache-control"), /immutable/);
  assert.equal((await fetch(base + "/healthz")).status, 200);
});

test("names are tidied and checked", () => {
  assert.equal(cleanName("  Ada   <b>Lovelace</b> "), "Ada bLovelaceb");
  assert.equal(cleanName("é"), null);
  assert.equal(cleanName("x".repeat(LIMITS.NAME_MAX + 1)), null);
  assert.equal(cleanName("Zoë"), "Zoë");
});

test("a guest plays and shows on the boards, filtered by game and country", async () => {
  const ada = await guest("Ada", "gb");
  assert.equal(ada.country, "GB");
  assert.match(ada.token, /^[a-f0-9]{64}$/);
  const ben = await guest("Ben", "MA");

  assert.equal((await run(ada.token, "nova", 120, 300)).status, 201);
  assert.equal((await run(ada.token, "nova", 80, 320)).body.best, 120);
  await run(ben.token, "nova", 200, 100);

  const nova = (await call("/api/leaderboard?game=nova", { token: ada.token }))
    .body;
  assert.deepEqual(
    nova.rows.map((r) => [r.place, r.name, r.value]),
    [
      [1, "Ben", 200],
      [2, "Ada", 120],
    ],
  );
  assert.equal(nova.me.place, 2);

  const overall = (await call("/api/leaderboard")).body;
  assert.equal(overall.rows[0].name, "Ada");
  assert.equal(overall.rows[0].value, 320);

  const morocco = (await call("/api/leaderboard?game=nova&country=MA")).body;
  assert.deepEqual(
    morocco.rows.map((r) => r.name),
    ["Ben"],
  );
});

test("bad input and unknown guests are turned away", async () => {
  assert.equal(
    (
      await call("/api/guests", {
        method: "POST",
        body: { name: "A", country: "GB" },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await call("/api/guests", {
        method: "POST",
        body: { name: "Al", country: "XX" },
      })
    ).status,
    400,
  );
  assert.equal((await run("f".repeat(64), "nova", 1)).status, 401);
  const cleo = await guest("Cleo", "FR");
  assert.equal((await run(cleo.token, "Nova!", 1)).status, 400);
  assert.equal((await run(cleo.token, "nova", -4)).status, 400);
  assert.equal(
    (await run(cleo.token, "nova", LIMITS.SCORE_MAX + 1)).status,
    400,
  );
});

test("runs too close together are refused, and points climb only so far", async () => {
  const dev = await guest("Dev", "IN");
  await run(dev.token, "pulsar", 10, 10_000_000);
  clock += 500;
  const quick = await call("/api/runs", {
    method: "POST",
    token: dev.token,
    body: { game: "pulsar", score: 10, level: 1, points: 0 },
  });
  assert.equal(quick.status, 429);
  const board = (await call("/api/leaderboard?country=IN")).body;
  assert.equal(board.rows[0].value, LIMITS.POINTS_STEP);
});

test("a guest can rename and start over", async () => {
  const esme = await guest("Esme", "ES");
  const renamed = await call("/api/guests/me", {
    method: "PUT",
    token: esme.token,
    body: { name: "Esme R", country: "PT" },
  });
  assert.deepEqual([renamed.body.name, renamed.body.country], ["Esme R", "PT"]);
  await run(esme.token, "orbit", 50, 5);
  assert.equal(
    (await call("/api/guests/me", { method: "DELETE", token: esme.token }))
      .status,
    200,
  );
  assert.equal((await run(esme.token, "orbit", 1)).status, 401);
  const orbit = (await call("/api/leaderboard?game=orbit")).body;
  assert.equal(orbit.total, 0);
});
