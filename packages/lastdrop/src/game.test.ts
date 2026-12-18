import assert from "node:assert/strict";
import { test } from "node:test";
import {
  capacity,
  createGame,
  drain,
  DROP,
  GLASSES,
  levelOf,
  LIQUIDS,
  liquidLevel,
  makeOrder,
  seeded,
  setPouring,
  step,
  volumeAt,
  type DropEvent,
  type DropState,
} from "./game.ts";

const DT = 1 / 120;

test("volume and level are each other's inverse in every glass", () => {
  for (const glass of Object.values(GLASSES)) {
    for (const level of [0, 0.1, 0.33, 0.5, 0.77, 1]) {
      const back = levelOf(glass, volumeAt(glass, level));
      assert.ok(
        Math.abs(back - level) < 1e-6,
        `${glass.kind} ${level} → ${back}`,
      );
    }
    assert.ok(levelOf(glass, capacity(glass) * 1.1) > 1);
  }
});

test("a cone fills fast at the foot and slowly at the rim", () => {
  const cone = GLASSES.cone;
  const half = volumeAt(cone, 0.5) / capacity(cone);
  assert.ok(half < 0.2, `half height holds ${half}`);
});

/**
 * A good player: pours, and lets go when the drink will settle on the line, allowing for the
 * stream in the air and the foam that turns back into drink.
 */
function bartender(state: DropState, aim = 0): void {
  if (state.pause > 0 || state.over) return;
  const layer = state.order.layers[state.layer]!;
  const glass = GLASSES[state.order.glass];
  const inAir = state.air.reduce((a, d) => a + d.volume, 0);
  const fizz = LIQUIDS[layer.liquid].fizz;
  const foam = state.foam + inAir * fizz * DROP.FOAM;
  const expected = levelOf(
    glass,
    state.volumes.reduce((a, b) => a + b, 0) + inAir + foam * DROP.FOAM_RETURN,
  );
  setPouring(
    state,
    state.started ? state.pouring && expected < layer.target + aim : true,
  );
}

function play(state: DropState, aim: number, seconds: number): DropEvent[] {
  const events: DropEvent[] = [];
  for (let t = 0; t < seconds / DT && !state.over; t++) {
    bartender(state, aim);
    step(state, DT);
    events.push(...drain(state));
  }
  return events;
}

test("a careful bartender gets through rounds without a miss", () => {
  for (const seed of [1, 2, 3]) {
    const state = createGame(seeded(seed));
    const events = play(state, 0, 400);
    const misses = events.filter((e) => e.type === "drink" && !e.ok).length;
    assert.ok(
      state.cleared.length >= 5,
      `seed ${seed}: ${state.cleared.length} rounds`,
    );
    assert.ok(misses <= 1, `seed ${seed}: ${misses} misses`);
    assert.ok(
      events.some((e) => e.type === "verdict" && e.verdict === "perfect"),
    );
  }
});

test("pouring too long is called over, or spills", () => {
  const state = createGame(seeded(5));
  const events = play(state, 0.2, 30);
  const verdicts = events.filter((e) => e.type === "verdict");
  assert.ok(verdicts.length > 0);
  assert.ok(
    verdicts.every(
      (e) =>
        e.type === "verdict" && (e.verdict === "over" || e.verdict === "spill"),
    ),
  );
});

test("holding the tap open runs the glass over", () => {
  const state = createGame(seeded(9));
  let spilled = false;
  for (let t = 0; t < 10 / DT && !spilled; t++) {
    setPouring(state, true);
    step(state, DT);
    spilled = drain(state).some(
      (e) => e.type === "verdict" && e.verdict === "spill",
    );
  }
  assert.ok(spilled);
  assert.equal(state.misses, 1);
});

test("a customer who waits too long takes the drink as it is", () => {
  const state = createGame(seeded(4));
  // A quick splash, then nothing more: the drink is short once patience runs out.
  for (let t = 0; t < 0.1 / DT; t++) {
    setPouring(state, true);
    step(state, DT);
  }
  setPouring(state, false);
  let verdict;
  for (let t = 0; t < (DROP.PATIENCE + 1) / DT && !verdict; t++) {
    step(state, DT);
    verdict = drain(state).find((e) => e.type === "verdict");
  }
  assert.equal(verdict?.type === "verdict" && verdict.verdict, "short");
  assert.ok(liquidLevel(state) < 0.2);
});

test("orders grow harder: narrower bands, shaped glasses, layers and surges", () => {
  const rng = seeded(12);
  const first = makeOrder(1, 0, rng);
  assert.equal(first.layers.length, 1);
  assert.equal(first.surge, 0);
  const later = Array.from({ length: 40 }, (_, i) => makeOrder(6, i % 5, rng));
  assert.ok(later.some((o) => o.layers.length === 2));
  assert.ok(later.some((o) => o.surge > 0));
  assert.ok(later.some((o) => o.glass === "cone"));
  assert.ok(later.every((o) => o.band < first.band));
});

test("three misses end the run", () => {
  const state = createGame(seeded(2));
  const events = play(state, 0.25, 60);
  assert.ok(state.over);
  assert.equal(state.misses, DROP.MISSES);
  assert.ok(events.some((e) => e.type === "over"));
});
