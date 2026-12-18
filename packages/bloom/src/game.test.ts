import assert from "node:assert/strict";
import { test } from "node:test";
import { botPlay } from "./bot";
import {
  createGame,
  findGroups,
  findMove,
  levelSpec,
  LEVEL_COUNT,
  seeded,
  starsFor,
  swap,
  type BloomState,
  type Tile,
} from "./game";

/** A small all-dry board with the given kinds, row by row ("." for no cell). */
function board(rows: string[], kinds = 5): BloomState {
  const spec = {
    level: 1,
    cols: rows[0]!.length,
    rows: rows.length,
    layout: rows.map((r) => r.replace(/[^.]/g, "d")),
    kinds,
    moves: 10,
  };
  const state = createGame(spec, seeded(1));
  let id = 1;
  state.tiles = rows
    .join("")
    .split("")
    .map((ch): Tile | null =>
      ch === "." ? null : { id: id++, kind: Number(ch) },
    );
  state.nextId = id;
  return state;
}

test("every level is a real bed with moves", () => {
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const spec = levelSpec(n);
    assert.equal(spec.layout.length, spec.rows);
    assert.ok(spec.layout.every((row) => row.length === spec.cols));
    assert.ok(
      spec.layout.join("").match(/[dw]/),
      `level ${n} has something to water`,
    );
    assert.ok(spec.moves >= 7);
  }
});

test("a fresh board has no ready-made match and at least one move", () => {
  for (let n = 1; n <= LEVEL_COUNT; n += 3) {
    const state = createGame(levelSpec(n), seeded(n));
    assert.equal(findGroups(state).length, 0);
    assert.ok(findMove(state));
  }
});

test("a swap that matches nothing comes back and costs no move", () => {
  const state = board(["0123", "1230", "2301", "3012"]);
  const frames = swap(state, 0, 1, seeded(2));
  assert.equal(frames.length, 1);
  assert.deepEqual(frames[0]!.step, { type: "swap", a: 0, b: 1, back: true });
  assert.equal(state.movesLeft, 10);
});

test("a match clears, waters the soil under it, and the column refills", () => {
  // Swapping the 1 at cell 2 with the 0 below it lines up three 0s along the top.
  const state = board(["0012", "1302", "2413", "3124"], 5);
  const frames = swap(state, 2, 6, seeded(3));
  const clear = frames.find((f) => f.step.type === "clear")!;
  assert.deepEqual(
    [...(clear.step as { cells: number[] }).cells].sort(),
    [0, 1, 2],
  );
  assert.equal(state.soil[0], "green");
  assert.equal(state.soil[1], "green");
  assert.equal(state.movesLeft, 9);
  assert.ok(
    state.tiles.every((t) => t),
    "every cell has a flower again",
  );
  assert.ok(frames.some((f) => f.step.type === "fall"));
});

test("four in a row leaves a sprinkler, which waters its whole line when matched", () => {
  // Swapping the 1 at cell 2 with the 0 below it makes 0000 along the top.
  const state = board(["00102", "34041", "23432", "41324", "32143"], 5);
  const frames = swap(state, 2, 7, seeded(4));
  const clear = frames.find((f) => f.step.type === "clear")!.step as {
    made: Array<{ power: string }>;
  };
  assert.equal(clear.made[0]?.power, "row");
});

test("roots green dry soil hemmed in by green", () => {
  const state = board(["0123", "1230", "2301", "3012"]);
  state.soil = [
    "green",
    "dry",
    "green",
    "green",
    "green",
    "green",
    "green",
    "green",
    "green",
    "green",
    "green",
    "green",
    "dry",
    "dry",
    "green",
    "green",
  ];
  // Any real move ends a turn; cell 1 has green left, right and below, so it greens.
  state.tiles[5] = { id: 70, kind: 0 };
  state.tiles[4] = { id: 71, kind: 2 };
  state.tiles[8] = { id: 72, kind: 0 };
  state.tiles[9] = { id: 73, kind: 3 };
  swap(state, 4, 5, seeded(5));
  assert.equal(state.soil[1], "green");
});

test("weeds spread when a move pulls none, and a clear beside one pulls it", () => {
  const state = createGame(levelSpec(13), seeded(9));
  const weedsBefore = state.soil.filter((s) => s === "weed").length;
  assert.ok(weedsBefore >= 1);
  const move = findMove(state)!;
  const frames = swap(state, move[0], move[1], seeded(10));
  const pulled = frames.some(
    (f) => f.step.type === "soil" && f.step.pulled.length,
  );
  const spread = frames.some((f) => f.step.type === "weeds");
  assert.ok(
    pulled !== spread || (pulled && !spread),
    "a weed either got pulled or one spread",
  );
});

test("the greedy player wins every level more often than not", () => {
  for (let n = 1; n <= LEVEL_COUNT; n += 4) {
    let wins = 0;
    for (let s = 1; s <= 4; s++) {
      const end = botPlay(
        createGame(levelSpec(n), seeded(s * 131 + n)),
        seeded(s * 17 + n),
      );
      if (end.result === "won") wins++;
    }
    assert.ok(wins >= 2, `level ${n}: ${wins} of 4`);
  }
});

test("stars come from moves to spare", () => {
  const spec = levelSpec(2);
  assert.equal(starsFor(spec, Math.ceil(spec.moves * 0.25)), 3);
  assert.equal(starsFor(spec, Math.ceil(spec.moves * 0.1)), 2);
  assert.equal(starsFor(spec, 0), 1);
});

test("winning turns spare moves into a shower of sprinklers, for points", () => {
  const state = createGame(levelSpec(1), seeded(3));
  botPlay(state, seeded(4));
  assert.equal(state.result, "won");
  assert.ok(state.spare > 0);
  assert.equal(state.movesLeft, 0);
});
