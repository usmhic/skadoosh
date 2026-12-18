import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyRule,
  createRandom,
  dailyDifficulty,
  dailyRoom,
  dateKey,
  diffCount,
  EXHIBITS_PER_ROOM,
  findAmbiguities,
  foyerDrafts,
  fromRows,
  generateRoom,
  getRoom,
  gridsEqual,
  isDateKey,
  previousDateKey,
  roomIdsOf,
  shareText,
  singleRules,
  toRows,
  validateRoom,
  WINGS,
  type Grid,
  type Room,
  type Rule,
} from "./index";

const g = (...rows: string[]) => fromRows(rows);
const rows = (grid: Grid) => toRows(grid);

describe("rules", () => {
  const picture = g("V.C..", ".....", "..A..", "M....", "....G");

  it("gravity stacks paint against the wall and keeps its order", () => {
    assert.deepEqual(
      rows(
        applyRule(
          { kind: "gravity", dir: "down" },
          g("V....", "C....", ".....", "A....", "....."),
        ),
      ),
      [".....", ".....", "V....", "C....", "A...."],
    );
    assert.deepEqual(
      rows(
        applyRule(
          { kind: "gravity", dir: "right" },
          g("V.C..", ".....", ".....", ".....", "....."),
        ),
      ),
      ["...VC", ".....", ".....", ".....", "....."],
    );
  });

  it("turns, mirrors and folds undo themselves", () => {
    let turned = picture;
    for (let i = 0; i < 4; i++)
      turned = applyRule({ kind: "rotate", turns: 1 }, turned);
    assert.ok(gridsEqual(turned, picture));
    const mirror: Rule = { kind: "mirror", axis: "horizontal" };
    assert.ok(
      gridsEqual(applyRule(mirror, applyRule(mirror, picture)), picture),
    );
    assert.ok(
      gridsEqual(
        applyRule(
          { kind: "transpose" },
          applyRule({ kind: "transpose" }, picture),
        ),
        picture,
      ),
    );
    assert.deepEqual(
      rows(
        applyRule(
          { kind: "rotate", turns: 1 },
          g("VV...", ".....", ".....", ".....", "....."),
        ),
      ),
      ["....V", "....V", ".....", ".....", "....."],
    );
  });

  it("shift wraps paint around the edge", () => {
    assert.deepEqual(
      rows(
        applyRule(
          { kind: "shift", dir: "right" },
          g("....V", ".....", ".....", ".....", "C...."),
        ),
      ),
      ["V....", ".....", ".....", ".....", ".C..."],
    );
  });

  it("paint rules change only the paints they name", () => {
    assert.deepEqual(
      rows(applyRule({ kind: "swap", a: 1, b: 2 }, picture))[0],
      "C.V..",
    );
    assert.deepEqual(
      rows(applyRule({ kind: "recolor", from: 3, to: 5 }, picture))[2],
      "..M..",
    );
    assert.deepEqual(
      rows(applyRule({ kind: "erase", color: 1 }, picture))[0],
      "..C..",
    );
    assert.deepEqual(
      rows(
        applyRule(
          { kind: "invert", color: 4 },
          g("V.GGG", "GGGGG", "GGGGG", "GGGGG", "GGGGG"),
        ),
      )[0],
      ".G...",
    );
  });

  it("neighbour rules look at the four sides", () => {
    assert.deepEqual(
      rows(
        applyRule(
          { kind: "grow", color: 2 },
          g(".....", ".....", "..C..", ".....", "V...."),
        ),
      ),
      [".....", "..C..", ".CCC.", "..C..", "V...."],
    );
    assert.deepEqual(
      rows(
        applyRule(
          { kind: "lonely" },
          g("VV...", ".....", "..C..", ".....", "....A"),
        ),
      ),
      ["VV...", ".....", ".....", ".....", "....."],
    );
    assert.deepEqual(
      rows(
        applyRule(
          { kind: "fillRow", color: 3 },
          g(".....", "..A..", ".....", ".....", "....."),
        ),
      ),
      [".....", "AAAAA", ".....", ".....", "....."],
    );
    assert.deepEqual(
      rows(
        applyRule(
          { kind: "fillColumn", color: 3 },
          g(".....", "..A..", ".....", "V....", "....."),
        ),
      )[3],
      "V.A..",
    );
  });

  it("chained rules run in order", () => {
    const rule: Rule = {
      kind: "then",
      first: { kind: "recolor", from: 1, to: 2 },
      second: { kind: "erase", color: 2 },
    };
    assert.equal(
      rows(applyRule(rule, g("VC...", ".....", ".....", ".....", "....A")))[0],
      ".....",
    );
  });

  it("lists every single rule once", () => {
    const keys = singleRules().map((r) => JSON.stringify(r));
    assert.equal(new Set(keys).size, keys.length);
    assert.equal(keys.length, 70);
  });
});

describe("fair rooms", () => {
  it("flags exhibits that fit a second rule", () => {
    const draft = {
      id: "unfair",
      rule: { kind: "gravity", dir: "down" } as Rule,
      inputs: [
        g("V....", ".....", ".....", ".....", "....."),
        g(".C...", ".....", ".....", ".....", "....."),
        g("..A..", ".....", ".....", ".....", "....."),
        g(".....", ".....", "..V..", ".....", "....."),
      ],
    };
    assert.ok(
      findAmbiguities(draft.rule, draft.inputs.slice(0, 3), draft.inputs[3]!)
        .length > 0,
    );
    assert.ok(validateRoom(draft).some((p) => p.includes("also fit")));
  });

  it("flags exhibits that show no change", () => {
    const still = g("V....", ".....", ".....", ".....", ".....");
    const problems = validateRoom({
      id: "still",
      rule: { kind: "erase", color: 2 },
      inputs: [still, still, still, still],
    });
    assert.ok(problems.some((p) => p.includes("doesn't change")));
  });

  it("hangs every hand-made Foyer room without a problem", () => {
    for (const draft of foyerDrafts())
      assert.deepEqual(validateRoom(draft), [], draft.id);
  });
});

function assertFair(room: Room) {
  assert.equal(room.exhibits.length, EXHIBITS_PER_ROOM, room.id);
  for (const ex of room.exhibits) {
    assert.ok(
      !gridsEqual(ex.before, ex.after),
      `${room.id}: an exhibit shows no change`,
    );
    assert.ok(
      gridsEqual(applyRule(room.rule, ex.before), ex.after),
      `${room.id}: exhibit doesn't follow the rule`,
    );
  }
  assert.ok(
    gridsEqual(applyRule(room.rule, room.test), room.answer),
    `${room.id}: answer doesn't follow the rule`,
  );
  assert.ok(
    diffCount(room.test, room.answer) > 0,
    `${room.id}: the fourth frame doesn't change`,
  );
  assert.deepEqual(
    findAmbiguities(
      room.rule,
      room.exhibits.map((e) => e.before),
      room.test,
    ),
    [],
    `${room.id} is ambiguous`,
  );
}

describe("the gallery", () => {
  it("generates every wing room fairly and the same way every time", () => {
    for (const wing of WINGS) {
      for (const id of roomIdsOf(wing)) {
        const room = getRoom(id);
        assert.ok(room, id);
        assertFair(room);
        assert.equal(room.difficulty, wing.difficulty);
      }
    }
    const again = generateRoom({
      id: "x",
      seed: "frames:v1:turns:3",
      difficulty: 2,
    });
    const once = generateRoom({
      id: "x",
      seed: "frames:v1:turns:3",
      difficulty: 2,
    });
    assert.deepEqual(again, once);
  });

  it("rejects unknown room ids", () => {
    assert.equal(getRoom("foyer-0"), undefined);
    assert.equal(getRoom("foyer-7"), undefined);
    assert.equal(getRoom("attic-1"), undefined);
    assert.equal(getRoom("daily-2026-02-31"), undefined);
  });
});

describe("the daily room", () => {
  it("is fair for two months of days and follows the weekday difficulty", () => {
    let key = "2027-02-28";
    for (let i = 0; i < 60; i++) {
      const room = dailyRoom(key);
      assertFair(room);
      assert.equal(room.difficulty, dailyDifficulty(key));
      assert.equal(room.id, `daily-${key}`);
      key = previousDateKey(key);
    }
    assert.equal(dailyDifficulty("2026-12-14"), 1); // Monday
    assert.equal(dailyDifficulty("2026-12-20"), 4); // Sunday
  });

  it("works with calendar dates", () => {
    assert.equal(dateKey(new Date(2026, 11, 18, 23, 59)), "2026-12-18");
    assert.equal(previousDateKey("2027-01-01"), "2026-12-31");
    assert.ok(isDateKey("2028-02-29"));
    assert.ok(!isDateKey("2027-02-29"));
  });
});

describe("sharing", () => {
  it("shows which rows were right without giving the answer away", () => {
    const room = getRoom("foyer-1")!;
    const wrong = room.test;
    const text = shareText({
      label: "Dec 18",
      attempts: [wrong, room.answer],
      answer: room.answer,
      solved: true,
      stars: 2,
      hintsUsed: 0,
    });
    const lines = text.split("\n");
    assert.equal(lines[0], "skaddosh Frames · Dec 18");
    assert.equal(lines[1], "✦✦· · 2 checks");
    assert.equal(lines[3], "🟪🟪🟪🟪🟪");
    assert.ok(!/[VCAGM]{2}/.test(text.split("\n").slice(2).join("")));
  });
});

describe("randomness", () => {
  it("repeats for the same seed", () => {
    const a = createRandom("seed");
    const b = createRandom("seed");
    assert.deepEqual(
      [a.next(), a.int(10), a.pick([1, 2, 3])],
      [b.next(), b.int(10), b.pick([1, 2, 3])],
    );
  });
});
