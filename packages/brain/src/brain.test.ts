import assert from "node:assert/strict";
import { test } from "node:test";
import {
  balance,
  createRandom,
  createRun,
  cutter,
  finishLevel,
  glue,
  miss,
  pantry,
  postRoom,
  seating,
  starsForMistakes,
} from "./index";

const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

test("a run ends on the third mistake and stars fall with mistakes", () => {
  let run = createRun();
  run = miss(run);
  run = finishLevel(run, 5);
  assert.deepEqual(run.cleared, [{ level: 1, stars: 2 }]);
  assert.equal(run.level, 2);
  assert.ok(run.score > 100);
  run = miss(miss(run));
  assert.equal(run.over, true);
  assert.equal(
    finishLevel(run, 1).level,
    2,
    "nothing moves once the run is over",
  );
  assert.deepEqual([0, 1, 2, 5].map(starsForMistakes), [3, 2, 1, 1]);
});

test("post room: every letter has one right side, and the rule keeps changing", () => {
  for (const seed of SEEDS) {
    const shift = postRoom.makeShift(4, createRandom(seed));
    assert.equal(shift.letters.length, postRoom.LETTERS_PER_SHIFT);
    const switches = shift.rules.filter(
      (r, i) => i > 0 && r !== shift.rules[i - 1],
    ).length;
    assert.ok(switches >= 2, `rule switched ${switches} times`);
    for (const [i, letter] of shift.letters.entries()) {
      const side = postRoom.sideFor(letter, shift.rules[i]!);
      assert.ok(side === "left" || side === "right");
    }
  }
  const letter = { id: 0, stamp: "red" as const, number: 12, town: "Wells" };
  assert.equal(postRoom.sideFor(letter, "stamp"), "left");
  assert.equal(postRoom.sideFor(letter, "number"), "right");
  assert.equal(postRoom.sideFor(letter, "town"), "right");
});

test("seating: every plan has exactly one answer and no wasted note", () => {
  for (const level of [1, 3, 6]) {
    for (const seed of SEEDS.slice(0, 12)) {
      const puzzle = seating.makeSeating(level, createRandom(seed));
      const all = seating.permutations(puzzle.guests);
      const fits = all.filter((plan) =>
        puzzle.clues.every((c) => seating.holds(c, plan)),
      );
      assert.equal(fits.length, 1);
      assert.deepEqual(fits[0], [...puzzle.answer]);
      assert.deepEqual(seating.broken(puzzle, puzzle.answer), []);
      for (const [i] of puzzle.clues.entries()) {
        const without = puzzle.clues.filter((_, j) => j !== i);
        assert.ok(
          all.filter((plan) => without.every((c) => seating.holds(c, plan)))
            .length > 1,
        );
      }
    }
  }
});

test("seating: notes read naturally", () => {
  assert.equal(
    seating.describe({ kind: "rightNext", a: "Ada", b: "Ben" }),
    "Ada sits just right of Ben",
  );
  assert.equal(
    seating.holds({ kind: "rightNext", a: "Ada", b: "Ben" }, [
      "Ben",
      "Ada",
      "Cleo",
    ]),
    true,
  );
  assert.equal(
    seating.holds({ kind: "end", a: "Cleo" }, ["Ben", "Ada", "Cleo"]),
    true,
  );
});

test("pantry: the changes are real and as many as the level asks", () => {
  for (const level of [1, 5, 8, 12]) {
    for (const seed of SEEDS) {
      const round = pantry.makePantry(level, createRandom(seed));
      const { changes } = pantry.sizeFor(level);
      assert.equal(round.before.length, round.rows * round.cols);
      assert.ok(
        round.changed.length >= changes,
        `${round.changed.length} spots changed`,
      );
      assert.deepEqual(
        round.changed,
        pantry.changedSpots(round.before, round.after),
      );
    }
  }
});

test("cookie cutter: only turned copies fit, never the mirror image", () => {
  for (const level of [1, 4, 9]) {
    for (const seed of SEEDS) {
      const round = cutter.makeCutters(level, createRandom(seed));
      assert.equal(round.options.length, 4);
      assert.ok(round.fits.length >= 1);
      round.options.forEach((shape, i) => {
        assert.equal(
          cutter.sameShape(shape, round.target),
          round.fits.includes(i),
          `option ${i}`,
        );
      });
      assert.ok(!cutter.sameShape(cutter.mirror(round.target), round.target));
    }
  }
  const l = [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 2],
  ] as const;
  assert.ok(cutter.sameShape(l, cutter.rotate(l, 3)));
  assert.ok(!cutter.sameShape(l, cutter.mirror(l)));
});

test("balance: every parcel can be balanced, and the fewest count is right", () => {
  for (const level of [1, 5, 8, 11]) {
    for (const seed of SEEDS) {
      const round = balance.makeBalance(level, createRandom(seed));
      assert.ok(round.fewest >= 2);
      assert.equal(
        balance.fewestWeights(round.parcel, round.weights, round.bothPans),
        round.fewest,
      );
    }
  }
  // 2 = 3 - 1: the 1 goes on the parcel's pan.
  assert.equal(balance.fewestWeights(2, [27, 9, 3, 1], true), 2);
  assert.equal(balance.fewestWeights(2, [27, 9, 3, 1], false), null);
  assert.equal(balance.tilt(2, [3], [1]), 0);
});

test("word glue: tiles pair up only the intended way", () => {
  for (const level of [1, 4, 8]) {
    for (const seed of SEEDS) {
      const board = glue.makeGlue(level, createRandom(seed));
      assert.equal(board.tiles.length, glue.pairsFor(level) * 2);
      assert.equal(new Set(board.tiles).size, board.tiles.length);
      for (const [a, b] of board.pairs) assert.ok(glue.glues(a, b));
      for (const a of board.tiles)
        for (const b of board.tiles) {
          if (a === b) continue;
          const paired = board.pairs.some(
            ([x, y]) => (x === a && y === b) || (x === b && y === a),
          );
          assert.equal(glue.glues(a, b), paired, `${a} + ${b}`);
        }
    }
  }
  assert.equal(glue.wordOf("flower", "sun"), "sunflower");
});
