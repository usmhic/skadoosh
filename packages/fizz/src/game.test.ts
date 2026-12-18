import assert from "node:assert/strict";
import { test } from "node:test";
import { botPlay } from "./bot";
import {
  createGame,
  goalsLeft,
  groupAt,
  hasMove,
  levelSpec,
  LEVEL_COUNT,
  seeded,
  starsFor,
  tap,
  workLeft,
  type FizzState,
  type LevelSpec,
  type Tile,
} from "./game";
import { cheerOf, featsOf } from "./play";

/**
 * A small board, row by row: a digit is a bottle of that flavour, "c" a crate, "." no slot.
 * Ice comes as a second picture where "1" and "2" are layers.
 */
function board(
  rows: string[],
  pour: number[] = [99],
  ice?: string[],
): FizzState {
  const spec: LevelSpec = {
    level: 9,
    cols: rows[0]!.length,
    rows: rows.length,
    layout: rows.map((r) => r.replace(/[^.]/g, "o")),
    kinds: 4,
    pour: [...pour, 0, 0, 0, 0, 0, 0].slice(0, 6),
    moves: 10,
  };
  const state = createGame(spec, seeded(1));
  let id = 1;
  state.tiles = rows
    .join("")
    .split("")
    .map((ch): Tile | null =>
      ch === "."
        ? null
        : ch === "c"
          ? { id: id++, kind: -1, crate: 1 }
          : { id: id++, kind: Number(ch) },
    );
  state.nextId = id;
  if (ice)
    state.ice = ice
      .join("")
      .split("")
      .map((c) => Number(c) || 0);
  return state;
}

test("every level is a real crate with goals and moves", () => {
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const spec = levelSpec(n);
    assert.equal(spec.layout.length, spec.rows);
    assert.ok(spec.layout.every((row) => row.length === spec.cols));
    const state = createGame(spec, seeded(n));
    assert.ok(workLeft(state) > 0, `level ${n} has something to do`);
    assert.ok(hasMove(state), `level ${n} starts with a tap`);
    assert.ok(spec.moves >= 8);
  }
});

test("a lone bottle or a crate can't be tapped and costs nothing", () => {
  const state = board(["012", "c30"]);
  assert.deepEqual(tap(state, 0, seeded(1)), []);
  assert.deepEqual(tap(state, 3, seeded(1)), []);
  assert.equal(state.movesLeft, 10);
});

test("a pour takes the touching group, counts it and refills from the top", () => {
  const state = board(["0011", "0122", "3333"]);
  assert.deepEqual(groupAt(state, 0).sort(), [0, 1, 4]);
  const frames = tap(state, 0, seeded(2));
  assert.equal(frames[0]!.step.type, "pop");
  assert.equal(state.poured[0], 3);
  assert.equal(state.movesLeft, 9);
  assert.ok(state.tiles.every(Boolean), "every slot is full again");
  assert.equal(frames[1]!.step.type, "fall");
});

test("six or more leave a cork, nine or more a fountain", () => {
  // The power stays where the tap was, then drops with the bottles under it gone.
  const six = board(["000111", "000222", "333333"]);
  const [pop] = tap(six, 1, seeded(1));
  assert.deepEqual(pop!.step.type === "pop" && pop!.step.made, {
    cell: 1,
    power: "cork",
  });
  assert.equal(six.tiles[7]!.power, "cork");
  const nine = board(["000111", "000222", "000333"]);
  tap(nine, 13, seeded(1));
  assert.equal(nine.tiles[13]!.power, "fountain");
  assert.equal(nine.poured[0], 8, "the tapped bottle stays as the fountain");
});

test("a cork pops its row and column and sets off powers it reaches", () => {
  const state = board(["1230", "0123", "2301", "3012"]);
  state.tiles[5] = { ...state.tiles[5]!, power: "cork" };
  state.tiles[13] = { ...state.tiles[13]!, power: "cork" };
  const frames = tap(state, 5, seeded(3));
  const pops = frames.flatMap((f) => (f.step.type === "pop" ? [f.step] : []));
  assert.equal(pops.length, 2, "the second cork goes off in a second wave");
  assert.equal(pops[1]!.wave, 1);
  assert.equal(cheerOf(pops[1]!), "Chain!");
  assert.equal(state.powersUsed, 2);
});

test("two powers side by side go off together", () => {
  const state = board(["1230", "0123", "2301", "3012"]);
  state.tiles[5] = { ...state.tiles[5]!, power: "cork" };
  state.tiles[6] = { ...state.tiles[6]!, power: "cork" };
  const frames = tap(state, 5, seeded(3));
  const first = frames[0]!.step;
  assert.equal(first.type === "pop" && first.fired.length, 2);
  assert.equal(state.doubles, 1);
  assert.ok(featsOf(state, false).includes("double-fizz"));
});

test("a fountain beside a cork turns its flavour into corks first", () => {
  const state = board(["1230", "0123", "2301", "3012"]);
  state.tiles[0] = { ...state.tiles[0]!, power: "fountain" };
  state.tiles[1] = { ...state.tiles[1]!, power: "cork" };
  const frames = tap(state, 0, seeded(3));
  assert.equal(frames[0]!.step.type, "charge");
});

test("ice melts on and beside a pour, crates crack beside it", () => {
  const state = board(["0012", "c123", "2301"], [99], ["1200", "0001", "0000"]);
  tap(state, 0, seeded(4));
  assert.equal(state.ice[0], 0);
  assert.equal(state.ice[1], 1, "thick ice melts one layer a tap");
  assert.equal(state.ice[7], 1, "ice away from the pour stays");
  assert.ok(!state.tiles.some((t) => t?.crate), "the crate beside it broke");
  assert.equal(goalsLeft(state).crates, 0);
});

test("meeting every goal wins, with a fizz-out for the spare moves", () => {
  const state = board(["0011", "0122", "3333"], [3]);
  const frames = tap(state, 0, seeded(5));
  assert.equal(state.result, "won");
  assert.equal(state.spare, 9);
  assert.ok(frames.some((f) => f.step.type === "shower"));
  assert.deepEqual(frames.at(-1)!.step, { type: "end", result: "won" });
  assert.equal(starsFor(state.spec, state.spare), 3);
});

test("running out of moves loses", () => {
  const state = board(["0011", "0122", "3333"]);
  state.movesLeft = 1;
  tap(state, 0, seeded(6));
  assert.equal(state.result, "lost");
});

test("a fair player can finish every level within its moves most of the time", () => {
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    let won = 0;
    for (let s = 1; s <= 6; s++)
      if (
        botPlay(createGame(levelSpec(n), seeded(s * 101 + n)), seeded(s))
          .result === "won"
      )
        won++;
    assert.ok(won >= 3, `level ${n}: the test player won ${won} of 6`);
  }
});
