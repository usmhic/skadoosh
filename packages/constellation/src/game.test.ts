import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CONSTELLATION,
  createGame,
  createRandom,
  drag,
  generate,
  neighbours,
  press,
  sizeFor,
  starCount,
  starsFor,
  step,
  type ConstellationEvent,
  type Game,
} from "./index";

function run(game: Game, seconds: number): ConstellationEvent[] {
  const events: ConstellationEvent[] = [];
  for (let t = 0; t < seconds && !game.over; t += CONSTELLATION.STEP)
    events.push(...step(game, CONSTELLATION.STEP));
  return events;
}

/** Draws the puzzle's own solution, the way a finger would. */
function solveIt(game: Game): ConstellationEvent[] {
  const [first, ...rest] = game.puzzle.solution;
  const events = press(game, first!);
  for (const cell of rest) events.push(...drag(game, cell));
  return events;
}

test("every generated puzzle has a path through every star", () => {
  const rng = createRandom(1);
  for (let level = 1; level <= 14; level++) {
    for (let i = 0; i < 20; i++) {
      const p = generate(level, rng);
      const { cols, rows } = sizeFor(level);
      assert.equal(p.cols, cols);
      assert.equal(p.rows, rows);
      assert.equal(p.solution.length, starCount(p));
      assert.equal(new Set(p.solution).size, p.solution.length);
      for (let k = 1; k < p.solution.length; k++)
        assert.ok(neighbours(p, p.solution[k - 1]!).includes(p.solution[k]!));
      for (const c of p.solution) assert.equal(p.holes[c], false);
      assert.ok(
        starCount(p) >= cols * rows * 0.8,
        `level ${level}: ${starCount(p)} of ${cols * rows}`,
      );
    }
  }
});

test("the first puzzle is a full 3 by 3 field", () => {
  for (let seed = 1; seed < 20; seed++) {
    const game = createGame({ seed });
    assert.equal(starCount(game.puzzle), 9);
  }
});

test("a line grows only to free neighbouring stars", () => {
  const game = createGame({ seed: 2 });
  game.puzzle = { cols: 3, rows: 3, holes: Array(9).fill(false), solution: [] };
  press(game, 0);
  assert.deepEqual(drag(game, 4), [], "no diagonals");
  assert.equal(drag(game, 1)[0]?.type, "link");
  assert.equal(drag(game, 2)[0]?.type, "link");
  assert.deepEqual(game.path, [0, 1, 2]);
  assert.deepEqual(drag(game, 0), [], "can't cross a star twice");
});

test("holes can't be crossed", () => {
  const game = createGame({ seed: 2 });
  const holes = Array(9).fill(false);
  holes[1] = true;
  game.puzzle = { cols: 3, rows: 3, holes, solution: [] };
  press(game, 0);
  assert.deepEqual(drag(game, 1), []);
  assert.deepEqual(press(game, 1), []);
});

test("stepping back undoes, and pressing the line cuts it", () => {
  const game = createGame({ seed: 3 });
  game.puzzle = { cols: 3, rows: 3, holes: Array(9).fill(false), solution: [] };
  press(game, 0);
  drag(game, 1);
  drag(game, 2);
  drag(game, 5);
  assert.equal(drag(game, 2)[0]?.type, "undo");
  assert.deepEqual(game.path, [0, 1, 2]);
  assert.equal(press(game, 1)[0]?.type, "undo");
  assert.deepEqual(game.path, [0, 1]);
  assert.deepEqual(press(game, 1), [], "pressing the end carries on");
  assert.equal(press(game, 8)[0]?.type, "start");
  assert.deepEqual(game.path, [8]);
  assert.ok(game.fumbles >= 3);
});

test("finishing the line solves it, adds time and brings a bigger puzzle", () => {
  const game = createGame({ seed: 4 });
  run(game, 2);
  const before = game.time;
  const events = solveIt(game);
  const solve = events.find((e) => e.type === "solve");
  assert.ok(solve && solve.type === "solve");
  assert.equal(solve.clean, true);
  assert.equal(solve.stars, 3);
  assert.ok(game.time > before);
  assert.ok(game.stats.score > 0);
  assert.deepEqual(drag(game, 0), [], "no input while it shines");
  const next = run(game, 1).find((e) => e.type === "next");
  assert.ok(next && next.type === "next" && next.level === 2);
  assert.equal(game.path.length, 0);
  assert.equal(game.puzzle.cols * game.puzzle.rows, 12);
});

test("a clean, quick solve pays more than a fumbled, slow one", () => {
  const a = createGame({ seed: 5 });
  solveIt(a);
  const b = createGame({ seed: 5 });
  run(b, 9);
  press(b, b.puzzle.solution[0]!);
  drag(b, b.puzzle.solution[1]!);
  drag(b, b.puzzle.solution[0]!);
  solveIt(b);
  assert.ok(a.stats.score > b.stats.score * 2);
  assert.equal(b.stats.clean, 0);
});

test("the clock stops while a solved constellation shines", () => {
  const game = createGame({ seed: 6 });
  solveIt(game);
  const t = game.time;
  run(game, CONSTELLATION.BREAK / 2);
  assert.equal(game.time, t);
});

test("running out of time ends the run, with a warning first", () => {
  const game = createGame({ seed: 7 });
  const events = run(game, CONSTELLATION.START_TIME + 1);
  assert.ok(events.some((e) => e.type === "warning"));
  assert.ok(events.some((e) => e.type === "over"));
  assert.equal(game.over, true);
  assert.deepEqual(press(game, 0), []);
});

test("time is capped", () => {
  const game = createGame({ seed: 8 });
  game.time = CONSTELLATION.MAX_TIME - 1;
  solveIt(game);
  assert.equal(game.time, CONSTELLATION.MAX_TIME);
});

test("a long run keeps going while it is solved", () => {
  const game = createGame({ seed: 9 });
  for (let i = 0; i < 12; i++) {
    solveIt(game);
    run(game, 1);
  }
  assert.equal(game.stats.solved, 12);
  assert.equal(game.level, 13);
  assert.equal(game.stats.cleared.length, 12);
});

test("same seed, same puzzles", () => {
  const a = createGame({ seed: 42 });
  const b = createGame({ seed: 42 });
  assert.deepEqual(a.puzzle, b.puzzle);
});

test("stars by speed, with more time for bigger puzzles", () => {
  assert.equal(starsFor(5, 1), 3);
  assert.equal(starsFor(10, 1), 2);
  assert.equal(starsFor(20, 1), 1);
  assert.equal(starsFor(10, 5), 3);
});

test("a tall screen gets taller lawns that can still be mown in one go", () => {
  const rng = createRandom(7);
  for (let level = 1; level <= 12; level++) {
    const p = generate(level, rng, true);
    const { cols, rows } = sizeFor(level, true);
    assert.equal(p.cols, cols);
    assert.ok(rows > cols, "taller than wide");
    const stars = p.holes.filter((h) => !h).length;
    assert.equal(p.solution.length, stars, "the solution visits every patch");
  }
});
