import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createGame,
  craneX,
  drain,
  drop,
  MOON,
  PAD,
  starsForBase,
  step,
  targetFor,
  weakPoint,
  type MoonState,
} from "./game";

const fixed = () => 0;

/** Swing until the crane is at `x`, then drop and let the module land. */
function dropAt(state: MoonState, x: number): void {
  state.phase = Math.asin(
    (x - MOON.WIDTH / 2) / (MOON.WIDTH / 2 - state.held.w / 2 - 4),
  );
  // Freeze the swing for the test: phase moves, but the module falls from where it left.
  drop(state);
  for (let i = 0; i < 2000 && state.falling; i++) step(state, 1 / 120, fixed);
}

test("a centred drop docks perfectly and pays a bonus", () => {
  const state = createGame(fixed);
  dropAt(state, PAD.x);
  const events = drain(state);
  const land = events.find((e) => e.type === "land");
  assert.ok(land && land.type === "land" && land.perfect);
  assert.equal(state.tower.length, 1);
  assert.equal(state.score, MOON.POINTS_MODULE + MOON.POINTS_PERFECT);
});

test("a module that misses the stack costs a life", () => {
  const state = createGame(fixed);
  dropAt(state, PAD.x + PAD.w / 2 + 3);
  assert.equal(state.tower.length, 0);
  assert.equal(state.lives, MOON.LIVES - 1);
  assert.ok(drain(state).some((e) => e.type === "miss"));
});

test("weight past a module's edge topples what's above it", () => {
  assert.equal(
    weakPoint([
      { kind: "hab", x: 50, w: 20 },
      { kind: "hab", x: 59, w: 20 },
      { kind: "hab", x: 68, w: 20 },
    ]),
    0,
  );
  assert.equal(
    weakPoint([
      { kind: "hab", x: 50, w: 20 },
      { kind: "hab", x: 55, w: 20 },
    ]),
    -1,
  );
});

test("building to the target launches the base and starts the next", () => {
  const state = createGame(fixed);
  for (let i = 0; i < targetFor(1); i++) dropAt(state, PAD.x);
  const events = drain(state);
  assert.ok(events.some((e) => e.type === "launch"));
  assert.equal(state.level, 2);
  assert.equal(state.tower.length, 0);
  assert.deepEqual(state.cleared, [{ level: 1, lost: 0 }]);
});

test("three lost modules end the run", () => {
  const state = createGame(fixed);
  for (let i = 0; i < 3; i++) dropAt(state, PAD.x + PAD.w / 2 + 5);
  assert.equal(state.over, true);
  drop(state);
  assert.equal(state.falling, null);
});

test("stars and the crane stay in range", () => {
  assert.deepEqual([0, 1, 2, 5].map(starsForBase), [3, 2, 1, 1]);
  const state = createGame(fixed);
  for (let i = 0; i < 100; i++) {
    state.phase = i * 0.3;
    const x = craneX(state);
    assert.ok(x - state.held.w / 2 >= 0 && x + state.held.w / 2 <= MOON.WIDTH);
  }
});
