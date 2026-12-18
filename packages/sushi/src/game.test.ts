import assert from "node:assert/strict";
import { test } from "node:test";
import { botPlay } from "./bot";
import {
  createGame,
  findLines,
  goalsLeft,
  hasMove,
  isLocked,
  levelSpec,
  LEVEL_COUNT,
  seeded,
  slide,
  starsFor,
  type LevelSpec,
  type SushiState,
  type Tile,
} from "./game";
import { cheerOf, featsOf, goalOf } from "./play";

/**
 * A small belt, row by row: a digit is a plate of that kind. Pins come as a list of cells, and
 * spills as a second picture where "1" and "2" are layers.
 */
function belt(
  rows: string[],
  opts: { pins?: number[]; spills?: string[]; orders?: number[] } = {},
): SushiState {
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
    .map((ch): Tile => ({ id: id++, kind: Number(ch) }));
  for (const i of opts.pins ?? []) state.tiles[i]!.pinned = true;
  state.nextId = id;
  state.spills = opts.spills
    ? opts.spills
        .join("")
        .split("")
        .map((c) => Number(c) || 0)
    : state.tiles.map(() => 0);
  return state;
}

test("every level is a real belt with orders and moves", () => {
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const spec = levelSpec(n);
    assert.equal(spec.layout.length, spec.rows);
    assert.ok(spec.layout.every((r) => r.length === spec.cols));
    assert.ok(spec.moves > 0);
    const state = createGame(spec, seeded(n));
    assert.equal(findLines(state).length, 0, `level ${n} starts with a line`);
    assert.ok(hasMove(state), `level ${n} starts stuck`);
    const left = goalsLeft(state);
    assert.ok(
      left.orders.some((o) => o > 0) || left.spills > 0 || left.pins > 0,
      `level ${n} asks for nothing`,
    );
    assert.ok(goalOf(spec).length > 10);
  }
});

test("a row slides round and the plate off one end comes back on the other", () => {
  const state = belt(["2022", "1301", "3110", "0133"]);
  const frames = slide(state, { axis: "row", index: 0, by: -1 }, seeded(2));
  assert.ok(frames.length > 0);
  assert.deepEqual(
    frames[0]!.tiles.slice(0, 4).map((t) => t.kind),
    [0, 2, 2, 2],
  );
  assert.equal(state.movesLeft, 9);
});

test("a slide that serves nothing costs no move and changes nothing", () => {
  const state = belt(["0123", "1230", "2301", "3012"]);
  const before = JSON.stringify(state.tiles);
  assert.deepEqual(
    slide(state, { axis: "col", index: 1, by: 1 }, seeded(3)),
    [],
  );
  assert.equal(state.movesLeft, 10);
  assert.equal(JSON.stringify(state.tiles), before);
});

test("a pinned plate locks its row and column until it's served", () => {
  const state = belt(["0122", "1301", "2310", "3023"], { pins: [0] });
  assert.ok(isLocked(state, "row", 0));
  assert.ok(isLocked(state, "col", 0));
  assert.ok(!isLocked(state, "row", 1));
  assert.deepEqual(
    slide(state, { axis: "row", index: 0, by: -1 }, seeded(4)),
    [],
  );
});

test("serving a pinned plate from the other way frees it", () => {
  // Column 0 is locked, but sliding row 2 lines up three 0s down it, through the pin.
  const state = belt(["0123", "0231", "1032", "3210"], { pins: [0] });
  const frames = slide(state, { axis: "row", index: 2, by: -1 }, seeded(5));
  assert.ok(frames.length > 0);
  const serve = frames.find((f) => f.step.type === "serve")!;
  assert.ok(serve.step.type === "serve" && serve.step.pins.includes(0));
  assert.equal(state.pinsFreed, 1);
  assert.equal(goalsLeft(state).pins, 0);
});

test("four in a line leaves wasabi on the plate that slid", () => {
  const state = belt(["0123", "0231", "1032", "0310", "2132"]);
  const frames = slide(state, { axis: "row", index: 2, by: -1 }, seeded(6));
  const serve = frames.find((f) => f.step.type === "serve")!;
  assert.ok(serve.step.type === "serve");
  assert.deepEqual(serve.step.made, [{ cell: 8, power: "wasabi" }]);
  assert.equal(state.longest, 4);
  assert.equal(serve.step.cells.length, 3);
});

test("wasabi going off serves its 3x3", () => {
  const state = belt(["0123", "1230", "2301", "3012"]);
  state.tiles[5] = { id: 50, kind: 2, power: "wasabi" };
  // Row 1 is 1,2,3,0 with wasabi on the 2. Line it up in column 1: 1,2,3,0 down column 1 is
  // 1,2,3,0. Slide row 0 so a 2 sits over it and row 2 so a 2 sits under it.
  state.tiles[1] = { id: 51, kind: 2 };
  state.tiles[8] = { id: 52, kind: 3 };
  state.tiles[9] = { id: 53, kind: 0 };
  state.tiles[10] = { id: 54, kind: 2 };
  // Column 1 is now 2, 2(wasabi), 0, 0. Slide row 2 left: 0,2,1,3 -> column 1 gets 2.
  state.tiles[11] = { id: 55, kind: 1 };
  const frames = slide(state, { axis: "row", index: 2, by: -1 }, seeded(7));
  const serve = frames.find((f) => f.step.type === "serve")!;
  assert.ok(serve.step.type === "serve");
  assert.equal(serve.step.fired[0]?.power, "wasabi");
  assert.ok(serve.step.cells.length >= 8);
});

test("a gold plate serves its whole kind", () => {
  const state = belt(["0123", "1230", "2301", "3012"]);
  state.tiles[0] = { id: 70, kind: 1, power: "gold" };
  state.tiles[4] = { id: 71, kind: 1 };
  state.tiles[12] = { id: 72, kind: 1 };
  // Column 0 is 1g,1,2,1. Slide row 2 left so a 1 lands in column 0? Row 2 is 2,3,0,1: by +1
  // makes it 1,2,3,0.
  const frames = slide(state, { axis: "row", index: 2, by: 1 }, seeded(8));
  const serve = frames.find((f) => f.step.type === "serve")!;
  assert.ok(serve.step.type === "serve");
  assert.equal(serve.step.fired[0]?.power, "gold");
  const ones = frames[0]!.tiles.filter((t) => t.kind === 1).length;
  // The four in column 0 leaves wasabi on the plate that slid in; every other 1 goes.
  assert.equal(serve.step.cells.length, ones - 1);
});

test("serving a plate wipes one layer of spill under it", () => {
  const state = belt(["0123", "0231", "1032", "3210"], {
    spills: ["2000", "1000", "0000", "0000"],
  });
  const frames = slide(state, { axis: "row", index: 2, by: -1 }, seeded(9));
  const serve = frames.find((f) => f.step.type === "serve")!;
  assert.ok(serve.step.type === "serve");
  assert.deepEqual(serve.step.spills.sort(), [0, 4]);
  assert.equal(state.spills[0], 1);
  assert.equal(state.spills[4], 0);
});

test("cascades multiply points and are counted", () => {
  let best = 0;
  for (let seed = 1; seed < 60 && best < 2; seed++) {
    const state = createGame(levelSpec(1), seeded(seed));
    botPlay(state, seeded(seed + 100));
    best = Math.max(best, state.bestCombo);
  }
  assert.ok(best >= 2);
});

test("the test player can win every level within its moves", () => {
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    let wins = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const state = createGame(levelSpec(n), seeded(seed * 31 + n));
      if (botPlay(state, seeded(seed)) !== null) wins++;
    }
    assert.ok(wins >= 2, `level ${n}: the bot won ${wins} of 3`);
  }
});

test("stars and cheers", () => {
  const spec = levelSpec(5);
  assert.equal(starsFor(spec, spec.moves), 3);
  assert.equal(starsFor(spec, 0), 1);
  assert.equal(
    cheerOf({
      type: "serve",
      cells: [],
      fired: [],
      made: [],
      spills: [],
      pins: [],
      points: 0,
      wave: 3,
    }),
    "Omakase!",
  );
  const state = belt(["0123", "1230", "2301", "3012"]);
  state.longest = 5;
  assert.ok(featsOf(state, false).includes("gold-plate"));
});
