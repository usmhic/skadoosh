import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CONVEYOR,
  beltLength,
  beltPoints,
  chutesFor,
  createGame,
  drain,
  flip,
  makeLayout,
  routeOf,
  seeded,
  starsForShift,
  step,
  switchNear,
  type ConveyorState,
  type Switch,
} from "./game.ts";

const DT = 1 / 60;

/** Plays perfectly: points each switch at the chute of the nearest crate heading into it. */
function autopilot(state: ConveyorState): void {
  const nearest = new Map<number, { colour: number; left: number }>();
  for (const crate of state.crates) {
    const n = state.layout.nodes[crate.to]!;
    if (n.kind !== "switch") continue;
    const left =
      beltLength(beltPoints(state.layout, crate.from, crate.to)) - crate.d;
    const seen = nearest.get(n.id);
    if (!seen || left < seen.left)
      nearest.set(n.id, { colour: crate.colour, left });
  }
  const leads = (node: number, colour: number): boolean => {
    const m = state.layout.nodes[node]!;
    return m.kind === "chute"
      ? m.colour === colour
      : leads(m.out[0], colour) || leads(m.out[1], colour);
  };
  for (const [id, { colour }] of nearest) {
    const n = state.layout.nodes[id] as Switch;
    const want = leads(n.out[0], colour) ? 0 : 1;
    if (n.way !== want) flip(state, id);
  }
}

test("layouts have the shift's chutes, each colour reachable", () => {
  for (let shift = 1; shift <= 9; shift++) {
    for (let seed = 1; seed <= 20; seed++) {
      const layout = makeLayout(shift, seeded(seed * 31 + shift));
      const chutes = layout.nodes.filter((n) => n.kind === "chute");
      const [min, max] = chutesFor(shift);
      assert.ok(chutes.length >= min && chutes.length <= max, `shift ${shift}`);
      for (const c of layout.colours)
        assert.ok(chutes.some((x) => x.kind === "chute" && x.colour === c));
      const xs = chutes.map((c) => c.x);
      assert.deepEqual(
        xs,
        [...xs].sort((a, b) => a - b),
        "chutes left to right",
      );
      for (const n of layout.nodes) assert.ok(n.x > 0 && n.x < 100);
    }
  }
});

test("flippers only from shift 4, never every switch", () => {
  for (let seed = 1; seed < 30; seed++) {
    const early = makeLayout(3, seeded(seed));
    assert.ok(early.nodes.every((n) => n.kind !== "switch" || !n.flipper));
    const late = makeLayout(8, seeded(seed));
    const switches = late.nodes.filter((n): n is Switch => n.kind === "switch");
    assert.ok(switches.some((s) => !s.flipper));
  }
});

test("a perfect player clears shifts and keeps every life", () => {
  const rng = seeded(7);
  const state = createGame(rng);
  for (let t = 0; t < 60 * 600 && state.cleared.length < 10; t++) {
    autopilot(state);
    step(state, DT, rng);
  }
  assert.equal(state.cleared.length, 10);
  assert.ok(state.cleared.every((c) => c.mistakes === 0));
  assert.equal(state.lives, CONVEYOR.LIVES);
  assert.ok(state.score > 0);
  assert.ok(state.bestStreak >= 30);
});

test("a player who never touches anything loses the run", () => {
  const rng = seeded(3);
  const state = createGame(rng);
  for (let t = 0; t < 60 * 300 && !state.over; t++) step(state, DT, rng);
  assert.ok(state.over);
  assert.equal(state.lives, 0);
  assert.ok(drain(state).some((e) => e.type === "over"));
});

test("a wrong chute resets the streak and costs a life", () => {
  const rng = seeded(11);
  const state = createGame(rng);
  // Send the first crate the wrong way on purpose.
  while (state.crates.length === 0) step(state, DT, rng);
  const crate = state.crates[0]!;
  const root = state.layout.nodes[state.layout.root] as Switch;
  const wrong = state.layout.nodes[routeOf(state, crate)]!;
  if (wrong.kind === "chute" && wrong.colour === crate.colour)
    flip(state, root.id);
  drain(state);
  let event;
  while (!event) {
    step(state, DT, rng);
    event = drain(state).find(
      (e) => e.type === "wrong" || e.type === "deliver",
    );
  }
  assert.equal(event.type, "wrong");
  assert.equal(state.lives, CONVEYOR.LIVES - 1);
  assert.equal(state.streak, 0);
});

test("taps find the nearest switch within reach", () => {
  const state = createGame(seeded(1));
  const root = state.layout.nodes[0] as Switch;
  assert.equal(switchNear(state, root.x + 2, root.y - 1, 8), root.id);
  assert.equal(switchNear(state, root.x, 99, 4), null);
  const before = root.way;
  assert.ok(flip(state, root.id));
  assert.notEqual(root.way, before);
});

test("stars follow mistakes", () => {
  assert.equal(starsForShift(0), 3);
  assert.equal(starsForShift(1), 2);
  assert.equal(starsForShift(4), 1);
});
