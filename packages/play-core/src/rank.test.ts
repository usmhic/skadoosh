import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  byRecent,
  createState,
  gameOf,
  localLeaderboard,
  PLAY_KUDOS,
  RANKS,
  rankEntry,
  rankOf,
  rankPoints,
  recordOpen,
  recordRun,
  recordSolve,
  runGroupOf,
  scorePoints,
  starCensus,
  starTypeFor,
  type PlayState,
} from "./index";

const now = new Date("2026-12-18T10:00:00Z");

function run(
  state: PlayState,
  gameId: string,
  clears: Array<[number, 1 | 2 | 3]>,
  score = 0,
) {
  return recordRun(
    state,
    {
      gameId,
      score,
      galaxy: clears.length + 1,
      clears: clears.map(([n, stars]) => ({ id: `sector-${n}`, stars })),
    },
    now,
  );
}

describe("star types", () => {
  it("come from the best stars on a stage", () => {
    assert.equal(starTypeFor(0), null);
    assert.equal(starTypeFor(1), "red-dwarf");
    assert.equal(starTypeFor(2), "yellow-sun");
    assert.equal(starTypeFor(3), "blue-giant");
  });

  it("count each stage once, at its best", () => {
    let s = run(createState(now), "orbit", [[1, 1]]).state;
    s = run(s, "orbit", [
      [1, 3],
      [2, 2],
    ]).state;
    const census = starCensus(s);
    assert.equal(census["red-dwarf"], 0);
    assert.equal(census["yellow-sun"], 1);
    assert.equal(census["blue-giant"], 1);
  });
});

describe("rank points", () => {
  it("add stars by type and a square root of each best score", () => {
    const s = run(createState(now), "orbit", [[1, 3]], 400).state;
    assert.equal(scorePoints(400), 20);
    assert.equal(rankPoints(s), 30 + 20);
  });

  it("start every player at Stardust", () => {
    const info = rankOf(createState(now));
    assert.equal(info.rank.id, "stardust");
    assert.equal(info.level, 1);
    assert.equal(info.next?.id, "comet");
    assert.equal(info.progress, 0);
  });

  it("need the right star types as well as points", () => {
    // Plenty of points from red dwarfs alone, but Moon asks for a blue giant.
    const clears: Array<[number, 1]> = Array.from({ length: 40 }, (_, i) => [
      i + 1,
      1,
    ]);
    let s = run(createState(now), "orbit", clears).state;
    let info = rankOf(s);
    assert.ok(info.points >= 150);
    assert.equal(info.rank.id, "comet");
    assert.deepEqual(info.missing.stars, { type: "blue-giant", count: 1 });
    s = run(s, "orbit", [[1, 3]]).state;
    info = rankOf(s);
    assert.equal(info.rank.id, "moon");
  });

  it("climb in order", () => {
    for (let i = 1; i < RANKS.length; i++) {
      assert.ok(RANKS[i]!.points > RANKS[i - 1]!.points);
    }
  });
});

describe("supernovas in action games", () => {
  it("group stages in fives", () => {
    assert.deepEqual(runGroupOf("sector-7"), {
      id: "sector-6-10",
      label: "Sectors 6 to 10",
      ids: ["sector-6", "sector-7", "sector-8", "sector-9", "sector-10"],
    });
    assert.equal(runGroupOf("daily-2026-12-18"), null);
  });

  it("go supernova once all five stages hold three stars", () => {
    const first = run(createState(now), "orbit", [
      [1, 3],
      [2, 3],
      [3, 3],
      [4, 3],
      [5, 2],
    ]);
    assert.deepEqual(first.award.supernovas, []);
    const second = run(first.state, "orbit", [[5, 3]]);
    assert.deepEqual(second.award.supernovas, [
      { id: "sector-1-5", label: "Sectors 1 to 5" },
    ]);
    assert.ok(
      second.award.lines.some(
        (l) =>
          l.reason === "supernova" && l.amount === PLAY_KUDOS.SUPERNOVA_BONUS,
      ),
    );
    assert.deepEqual(gameOf(second.state, "orbit").supernovas, ["sector-1-5"]);
    // Only once.
    const third = run(second.state, "orbit", [[5, 3]]);
    assert.deepEqual(third.award.supernovas, []);
    assert.equal(starCensus(third.state).supernova, 1);
  });

  it("report a rank up", () => {
    const { award } = run(createState(now), "orbit", [[1, 3]], 900);
    // 30 + 30 = 60 points: past Comet.
    assert.equal(award.rankUp?.id, "comet");
  });

  it("report a rank up from a Frames solve too", () => {
    let s = createState(now);
    let last = null;
    for (const room of ["a", "b"]) {
      const r = recordSolve(
        s,
        { gameId: "frames", roomId: room, checks: 1, hints: 0 },
        now,
      );
      s = r.state;
      last = r.award;
    }
    assert.equal(last?.rankUp?.id, "comet");
  });
});

describe("recently opened", () => {
  it("puts the last opened game first and keeps the rest in order", () => {
    const games = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    let s = recordOpen(createState(now), "c", new Date("2026-12-18T10:00:00Z"));
    s = recordOpen(s, "b", new Date("2026-12-18T11:00:00Z"));
    assert.deepEqual(
      byRecent(games, s).map((g) => g.id),
      ["b", "c", "a", "d"],
    );
  });
});

describe("leaderboard", () => {
  it("keeps one row per name on this device", async () => {
    const data = new Map<string, string>();
    const store = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    };
    const board = localLeaderboard(store);
    const s = run(createState(now), "orbit", [[1, 3]], 2500).state;
    await board.submit(rankEntry(s, "me", now));
    await board.submit(rankEntry(s, "me", now));
    const rows = await board.top(10);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]!.bests.orbit, 2500);
    assert.equal(rows[0]!.points, rankPoints(s));
  });
});
