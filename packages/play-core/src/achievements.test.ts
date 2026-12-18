import assert from "node:assert/strict";
import { test } from "node:test";
import { badgeKey, gamesPlayed, scoreFeats } from "./achievements";
import { createState, PLAY_KUDOS, recordRun, recordSolve } from "./progress";

const now = new Date("2026-12-18T10:00:00Z");

test("the first finished run earns First go, once, and pays for it", () => {
  const start = createState(now);
  const first = recordRun(
    start,
    { gameId: "croak", score: 100, galaxy: 1, clears: [] },
    now,
  );
  assert.deepEqual(first.award.badges, ["first-go"]);
  assert.ok(
    first.award.lines.some(
      (l) => l.reason === "badge" && l.amount === PLAY_KUDOS.BADGE_KUDOS,
    ),
  );
  const again = recordRun(
    first.state,
    { gameId: "croak", score: 100, galaxy: 1, clears: [] },
    now,
  );
  assert.deepEqual(again.award.badges, []);
});

test("a game's feats are granted once each", () => {
  const key = badgeKey("flawless", "conveyor");
  const a = recordRun(
    createState(now),
    { gameId: "conveyor", score: 10, galaxy: 1, clears: [], feats: [key] },
    now,
  );
  assert.ok(a.award.badges.includes(key));
  assert.equal(a.state.badges?.[key], now.toISOString());
  const b = recordRun(
    a.state,
    { gameId: "conveyor", score: 10, galaxy: 1, clears: [], feats: [key] },
    now,
  );
  assert.deepEqual(b.award.badges, []);
});

test("Explorer comes with the fifth game played", () => {
  let state = createState(now);
  let last: string[] = [];
  for (const id of ["a", "b", "c", "d", "e"]) {
    const r = recordRun(
      state,
      { gameId: id, score: 5, galaxy: 1, clears: [] },
      now,
    );
    state = r.state;
    last = r.award.badges;
  }
  assert.equal(gamesPlayed(state), 5);
  assert.deepEqual(last, ["explorer"]);
});

test("solves earn gallery badges too", () => {
  const r = recordSolve(
    createState(now),
    { gameId: "frames", roomId: "r1", checks: 1, hints: 0 },
    now,
  );
  assert.deepEqual(r.award.badges, ["first-go"]);
});

test("score badges come from the score alone", () => {
  const badges = [
    { id: "a", name: "A", hint: "", score: 100 },
    { id: "b", name: "B", hint: "", score: 1000 },
    { id: "c", name: "C", hint: "" },
  ];
  assert.deepEqual(scoreFeats("g", badges, 500), ["g/a"]);
  assert.deepEqual(scoreFeats("g", badges, 50), []);
});

test("the ledger still balances after badges", () => {
  const r = recordRun(
    createState(now),
    { gameId: "croak", score: 6000, galaxy: 1, clears: [] },
    now,
  );
  assert.equal(
    r.state.ledger.reduce((s, e) => s + e.amount, 0),
    r.state.kudos,
  );
});
