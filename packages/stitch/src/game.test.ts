import assert from "node:assert/strict";
import { test } from "node:test";
import { botPlay } from "./bot";
import {
  canGo,
  createGame,
  goalsLeft,
  hasMove,
  isThread,
  levelSpec,
  LEVEL_COUNT,
  seeded,
  starsFor,
  stitch,
  suggestThread,
  type LevelSpec,
  type StitchState,
  type Tile,
} from "./game";
import { cheerOf, featsOf, goalOf } from "./play";

/**
 * A small cloth, row by row: a digit is a bead of that colour, "b" a button and "B" a big one.
 * Tears come as a second picture where "1" and "2" are layers.
 */
function cloth(
  rows: string[],
  opts: { tears?: string[]; orders?: number[] } = {},
): StitchState {
  const spec: LevelSpec = {
    level: 9,
    cols: rows[0]!.length,
    rows: rows.length,
    layout: rows.map((r) => ".".repeat(r.length)),
    kinds: 4,
    orders: [...(opts.orders ?? [99]), 0, 0, 0, 0, 0, 0].slice(0, 6),
    moves: 10,
  };
  const state = createGame(spec, seeded(1));
  let id = 1;
  state.tiles = rows
    .join("")
    .split("")
    .map(
      (ch): Tile =>
        ch === "b" || ch === "B"
          ? { id: id++, kind: -1, button: ch === "B" ? 2 : 1 }
          : { id: id++, kind: Number(ch) },
    );
  state.nextId = id;
  state.tears = opts.tears
    ? opts.tears
        .join("")
        .split("")
        .map((c) => Number(c) || 0)
    : state.tiles.map(() => 0);
  return state;
}

test("every level is a real cloth with goals and moves", () => {
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const spec = levelSpec(n);
    assert.equal(spec.layout.length, spec.rows);
    assert.ok(spec.layout.every((r) => r.length === spec.cols));
    assert.ok(spec.moves > 0);
    const state = createGame(spec, seeded(n));
    assert.ok(hasMove(state), `level ${n} starts stuck`);
    const left = goalsLeft(state);
    assert.ok(
      left.orders.some((o) => o > 0) || left.tears > 0 || left.buttons > 0,
      `level ${n} asks for nothing`,
    );
    assert.ok(goalOf(spec).length > 10);
  }
});

test("a thread runs through touching beads of one colour", () => {
  const state = cloth(["0012", "1012", "2233", "3301"]);
  assert.equal(canGo(state, [0], 1), "yes");
  assert.equal(canGo(state, [0, 1], 2), "no", "another colour");
  assert.equal(canGo(state, [0], 5), "no", "not touching");
  assert.equal(canGo(state, [0, 1], 0), "no", "back over the last step");
  assert.ok(isThread(state, [0, 1, 5]));
  assert.ok(!isThread(state, [0]));
});

test("sewing a thread takes its beads, refills the cloth and costs a move", () => {
  const state = cloth(["0012", "1012", "2233", "3301"]);
  const frames = stitch(state, [0, 1, 5], seeded(2));
  const sew = frames.find((f) => f.step.type === "sew")!;
  assert.ok(sew.step.type === "sew");
  assert.deepEqual([...sew.step.cells].sort(), [0, 1, 5]);
  assert.equal(state.sewn[0], 3);
  assert.equal(state.movesLeft, 9);
  assert.equal(state.tiles.length, 16);
  assert.ok(state.tiles.every((t) => t));
});

test("a thread that isn't allowed costs nothing", () => {
  const state = cloth(["0012", "1012", "2233", "3301"]);
  assert.deepEqual(stitch(state, [0, 2], seeded(3)), []);
  assert.equal(state.movesLeft, 10);
});

test("closing a loop sews off every bead of the colour", () => {
  const state = cloth(["0012", "0013", "2230", "3301"]);
  assert.equal(canGo(state, [0, 1, 5, 4], 0), "loop");
  const frames = stitch(state, [0, 1, 5, 4, 0], seeded(4));
  const sew = frames.find((f) => f.step.type === "sew")!;
  assert.ok(sew.step.type === "sew" && sew.step.loop);
  assert.equal(sew.step.cells.length, 6);
  assert.equal(state.loops, 1);
  assert.equal(cheerOf(sew.step), "Loop!");
});

test("six in a thread leaves a needle that takes its row when sewn", () => {
  // Three across the top, down, along and down again: six 0s.
  const s2 = cloth(["000123", "120023", "323032", "232301"]);
  const path = [0, 1, 2, 8, 9, 15];
  assert.ok(isThread(s2, path));
  const frames = stitch(s2, path, seeded(5));
  const sew = frames.find((f) => f.step.type === "sew")!;
  assert.ok(sew.step.type === "sew");
  assert.equal(sew.step.made, 15);
  // Now a needle in row 1 goes and takes the row.
  const s3 = cloth(["1023", "0012", "2301", "3210"]);
  s3.tiles[5] = { id: 90, kind: 0, needle: true };
  const f3 = stitch(s3, [4, 5], seeded(6));
  const sew3 = f3.find((f) => f.step.type === "sew")!;
  assert.ok(sew3.step.type === "sew");
  assert.deepEqual(sew3.step.needles, [5]);
  assert.deepEqual(
    [...sew3.step.cells].sort((a, b) => a - b),
    [4, 5, 6, 7],
  );
});

test("sewing off a tear mends a layer, and buttons beside loosen", () => {
  const state = cloth(["00b2", "1B23", "2301", "3012"], {
    tears: ["2100", "0000", "0000", "0000"],
  });
  const frames = stitch(state, [0, 1], seeded(7));
  const sew = frames.find((f) => f.step.type === "sew")!;
  assert.ok(sew.step.type === "sew");
  assert.deepEqual([...sew.step.tears].sort(), [0, 1]);
  assert.equal(goalsLeft(state).tears, 1);
  assert.deepEqual(
    [...sew.step.loosened].sort((a, b) => a - b),
    [2, 5],
  );
  assert.deepEqual(sew.step.cleared, [2]);
  assert.equal(goalsLeft(state).buttons, 1);
  assert.equal(state.buttonsCleared, 1);
});

test("a suggestion is always a thread a player could sew", () => {
  for (let n = 1; n <= 10; n++) {
    const state = createGame(levelSpec(n), seeded(n));
    const path = suggestThread(state);
    assert.ok(path && isThread(state, path));
  }
});

test("the test player can win every level within its moves", () => {
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    let wins = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const state = createGame(levelSpec(n), seeded(seed * 31 + n));
      if (botPlay(state, seeded(seed)) !== null) wins++;
    }
    assert.ok(wins >= 4, `level ${n}: the bot won ${wins} of 6`);
  }
});

test("stars and feats", () => {
  const spec = levelSpec(5);
  assert.equal(starsFor(spec, spec.moves), 3);
  assert.equal(starsFor(spec, 0), 1);
  const state = cloth(["0123", "1230", "2301", "3012"]);
  state.loops = 3;
  assert.ok(featsOf(state, false).includes("loop-de-loop"));
});
