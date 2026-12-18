import assert from "node:assert/strict";
import { describe, it, test } from "node:test";
import {
  createState,
  currentStreak,
  gameOf,
  ledgerBalances,
  loadState,
  PLAY_KUDOS,
  recordRun,
  levelStars,
  unlockedLevel,
  recordSolve,
  saveState,
  spendOnHint,
  starsFor,
  STORAGE_KEY,
  supernovaCount,
  totalStars,
} from "./index";
import { GALLERY_BADGES } from "./achievements";
import type { PlayState } from "./progress";

/** A new state that already holds the gallery badges, so these tests count only their own Kudos. */
function withBadges(now?: Date): PlayState {
  return {
    ...createState(now),
    badges: Object.fromEntries(GALLERY_BADGES.map((b) => [b.id, "earlier"])),
  };
}

const now = new Date("2026-12-18T10:00:00Z");
const game = "frames";

describe("stars", () => {
  it("rewards first-try solves", () => {
    assert.equal(starsFor({ checks: 1, hints: 0 }), 3);
    assert.equal(starsFor({ checks: 1, hints: 1 }), 2);
    assert.equal(starsFor({ checks: 3, hints: 0 }), 2);
    assert.equal(starsFor({ checks: 4, hints: 0 }), 1);
    assert.equal(starsFor({ checks: 2, hints: 2 }), 1);
  });
});

describe("Kudos", () => {
  it("starts with the signup grant and keeps the ledger in step", () => {
    const s = withBadges(now);
    assert.equal(s.kudos, PLAY_KUDOS.STARTER_GRANT);
    assert.ok(ledgerBalances(s));
  });

  it("pays only for stars not earned before", () => {
    let s = withBadges(now);
    let r = recordSolve(
      s,
      { gameId: game, roomId: "a", checks: 4, hints: 0 },
      now,
    );
    assert.equal(r.award.kudos, 1 * PLAY_KUDOS.PER_STAR);
    s = r.state;
    r = recordSolve(s, { gameId: game, roomId: "a", checks: 1, hints: 0 }, now);
    assert.equal(r.award.newStars, 2);
    assert.equal(r.award.kudos, 2 * PLAY_KUDOS.PER_STAR);
    s = r.state;
    r = recordSolve(s, { gameId: game, roomId: "a", checks: 5, hints: 3 }, now);
    assert.equal(r.award.kudos, 0);
    assert.equal(gameOf(r.state, game).rooms.a!.stars, 3);
    assert.equal(gameOf(r.state, game).rooms.a!.bestChecks, 1);
    assert.ok(ledgerBalances(r.state));
  });

  it("charges for hints and refuses when the balance is short", () => {
    let s: ReturnType<typeof createState> | null = withBadges(now);
    for (
      let i = 0;
      i < PLAY_KUDOS.STARTER_GRANT / PLAY_KUDOS.HINT_COST - 0.5;
      i++
    )
      s = spendOnHint(s!, game, "a", now);
    assert.ok(s);
    assert.equal(s.kudos, PLAY_KUDOS.STARTER_GRANT % PLAY_KUDOS.HINT_COST);
    assert.equal(spendOnHint(s, game, "a", now), null);
    assert.ok(ledgerBalances(s));
  });
});

describe("Supernova stars", () => {
  it("goes supernova once, when every room in a wing has three stars", () => {
    const group = { id: "foyer", roomIds: ["f1", "f2"] };
    let s = withBadges(now);
    let r = recordSolve(
      s,
      { gameId: game, roomId: "f1", checks: 1, hints: 0, group },
      now,
    );
    assert.equal(r.award.supernova, null);
    r = recordSolve(
      r.state,
      { gameId: game, roomId: "f2", checks: 2, hints: 0, group },
      now,
    );
    assert.equal(r.award.supernova, null);
    r = recordSolve(
      r.state,
      { gameId: game, roomId: "f2", checks: 1, hints: 0, group },
      now,
    );
    assert.equal(r.award.supernova, "foyer");
    assert.ok(
      r.award.lines.some(
        (l) =>
          l.reason === "supernova" && l.amount === PLAY_KUDOS.SUPERNOVA_BONUS,
      ),
    );
    s = r.state;
    r = recordSolve(
      s,
      { gameId: game, roomId: "f1", checks: 1, hints: 0, group },
      now,
    );
    assert.equal(r.award.supernova, null);
    assert.equal(supernovaCount(r.state, game), 1);
    assert.equal(totalStars(r.state, game), 6);
  });
});

describe("daily streak", () => {
  it("grows on consecutive days and resets after a gap", () => {
    let s = withBadges(now);
    const solve = (day: string) => {
      const r = recordSolve(
        s,
        {
          gameId: game,
          roomId: `daily-${day}`,
          checks: 1,
          hints: 0,
          dailyKey: day,
        },
        now,
      );
      s = r.state;
      return r.award;
    };
    assert.equal(solve("2026-12-16").streak, 1);
    const second = solve("2026-12-17");
    assert.equal(second.streak, 2);
    assert.equal(
      second.kudos,
      3 * PLAY_KUDOS.PER_STAR +
        PLAY_KUDOS.DAILY_BONUS +
        2 * PLAY_KUDOS.STREAK_BONUS_PER_DAY,
    );
    assert.equal(currentStreak(gameOf(s, game), "2026-12-18"), 2);
    assert.equal(currentStreak(gameOf(s, game), "2026-12-19"), 0);
    assert.equal(solve("2026-12-20").streak, 1);
    assert.equal(gameOf(s, game).streak.best, 2);
    // Solving the same daily again pays no second daily bonus.
    const again = recordSolve(
      s,
      {
        gameId: game,
        roomId: "daily-2026-12-20",
        checks: 1,
        hints: 0,
        dailyKey: "2026-12-20",
      },
      now,
    );
    assert.equal(again.award.kudos, 0);
  });
});

describe("storage", () => {
  it("round-trips and recovers from junk", () => {
    const map = new Map<string, string>();
    const store = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
    };
    const { state } = recordSolve(
      withBadges(now),
      { gameId: game, roomId: "a", checks: 1, hints: 0 },
      now,
    );
    saveState(store, state);
    assert.deepEqual(loadState(store, now), state);
    map.set(STORAGE_KEY, "{not json");
    assert.equal(loadState(store, now).kudos, PLAY_KUDOS.STARTER_GRANT);
    assert.equal(loadState(undefined, now).kudos, PLAY_KUDOS.STARTER_GRANT);
  });
});

it("a run pays capped Kudos, stars once per clear, and keeps the best score", () => {
  let state = withBadges(new Date("2026-01-01T00:00:00Z"));
  const first = recordRun(state, {
    gameId: "nova",
    score: 2500,
    galaxy: 3,
    clears: [
      { id: "galaxy-1", stars: 3 },
      { id: "galaxy-2", stars: 1 },
    ],
  });
  state = first.state;
  assert.equal(first.award.best, true);
  assert.equal(first.award.newStars, 4);
  assert.equal(first.award.kudos, 4 + 4 * PLAY_KUDOS.PER_STAR);
  assert.equal(gameOf(state, "nova").best?.score, 2500);
  assert.ok(ledgerBalances(state));

  const second = recordRun(state, {
    gameId: "nova",
    score: 999999,
    galaxy: 2,
    clears: [{ id: "galaxy-2", stars: 2 }],
  });
  assert.equal(second.award.newStars, 1);
  assert.equal(
    second.award.lines.find((l) => l.reason === "run")?.amount,
    PLAY_KUDOS.RUN_KUDOS_MAX,
  );
  assert.equal(second.award.bestScore, 999999);

  const weak = recordRun(second.state, {
    gameId: "nova",
    score: 10,
    galaxy: 1,
    clears: [],
  });
  assert.equal(weak.award.best, false);
  assert.equal(weak.award.kudos, 0);
  assert.equal(weak.award.bestScore, 999999);
});

test("level maps read their stars and the next open level", () => {
  let state = createState(new Date("2026-01-01"));
  assert.equal(unlockedLevel(state, "bloom"), 1);
  state = recordRun(state, {
    gameId: "bloom",
    score: 100,
    galaxy: 1,
    clears: [{ id: "level-1", stars: 2 }],
  }).state;
  state = recordRun(state, {
    gameId: "bloom",
    score: 100,
    galaxy: 2,
    clears: [{ id: "level-2", stars: 3 }],
  }).state;
  assert.equal(levelStars(state, "bloom", 1), 2);
  assert.equal(levelStars(state, "bloom", 3), 0);
  assert.equal(unlockedLevel(state, "bloom"), 3);
});
