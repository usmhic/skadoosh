import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CONVEYOR,
  beltLength,
  beltPoints,
  bitsOf,
  chapterEndedBy,
  chapterOfShift,
  createGame,
  drain,
  firstShiftOf,
  flip,
  makeLayout,
  routeOf,
  seeded,
  shiftSpec,
  starsForShift,
  step,
  switchNear,
  valueOf,
  type Chute,
  type ConveyorState,
  type Switch,
} from './game.ts';

const DT = 1 / 60;

/** The way a switch should point for a crate bound for `value`, reading its lamps. */
function wayFor(state: ConveyorState, node: number, value: number): 0 | 1 {
  const leads = (id: number): boolean => {
    const m = state.layout.nodes[id]!;
    return m.kind === 'chute' ? m.value === value : leads(m.out[0]) || leads(m.out[1]);
  };
  return leads((state.layout.nodes[node] as Switch).out[0]) ? 0 : 1;
}

/**
 * Points each switch for the nearest crate heading into it, once that crate is within `sight`
 * units of it. A small sight is a slow player.
 */
function autopilot(state: ConveyorState, sight = Infinity): void {
  const nearest = new Map<number, { value: number; left: number }>();
  for (const crate of state.crates) {
    const n = state.layout.nodes[crate.to]!;
    if (n.kind !== 'switch') continue;
    const left = beltLength(beltPoints(state.layout, crate.from, crate.to)) - crate.d;
    const seen = nearest.get(n.id);
    if (!seen || left < seen.left) nearest.set(n.id, { value: crate.value, left });
  }
  for (const [id, { value, left }] of nearest) {
    if (left > sight) continue;
    const n = state.layout.nodes[id] as Switch;
    const want = wayFor(state, id, value);
    // A flipper swings after each crate, so it is set again for each one.
    if (n.way !== want) flip(state, id);
  }
}

test('every shift is a full tree with its bays numbered left to right', () => {
  for (let shift = 1; shift <= 16; shift++) {
    for (let seed = 1; seed <= 10; seed++) {
      const layout = makeLayout(shift, seeded(seed * 31 + shift));
      const spec = shiftSpec(shift);
      const bays = layout.nodes.filter((n): n is Chute => n.kind === 'chute');
      assert.equal(bays.length, 2 ** spec.depth, `shift ${shift}`);
      assert.deepEqual(
        bays.map((b) => b.value),
        bays.map((_, i) => i),
      );
      const xs = bays.map((c) => c.x);
      assert.deepEqual(
        xs,
        [...xs].sort((a, b) => a - b),
        'bays left to right',
      );
      for (const n of layout.nodes) assert.ok(n.x > 0 && n.x < 100);
      // Colours only in the first two shifts, one per bay.
      if (spec.label === 'colour')
        assert.equal(new Set(bays.map((b) => b.colour)).size, bays.length);
      else assert.ok(bays.every((b) => b.colour === -1));
    }
  }
});

test('the way to a bay is its number in binary, top switch first', () => {
  for (const shift of [2, 5, 8]) {
    const state = createGame(seeded(shift), shift);
    const { layout } = state;
    for (const bay of layout.nodes.filter((n): n is Chute => n.kind === 'chute')) {
      // Walk down by the lamps: lit goes right.
      let node = layout.root;
      for (const lit of bitsOf(bay.value, layout.depth))
        node = (layout.nodes[node] as Switch).out[lit ? 1 : 0];
      assert.equal(node, bay.id);
    }
  }
  assert.deepEqual(bitsOf(5, 3), [true, false, true]);
  assert.equal(valueOf([true, false, true]), 5);
  assert.equal(valueOf(bitsOf(6, 3)), 6);
});

test('chapters run three shifts each, and the last carries on', () => {
  assert.equal(chapterOfShift(1), 1);
  assert.equal(chapterOfShift(3), 1);
  assert.equal(chapterOfShift(4), 2);
  assert.equal(chapterOfShift(12), 4);
  assert.equal(chapterOfShift(20), 4);
  assert.equal(firstShiftOf(3), 7);
  assert.deepEqual([1, 2, 3, 6, 9, 12, 15].map(chapterEndedBy), [null, null, 1, 2, 3, 4, null]);
  assert.equal(shiftSpec(3).label, 'lamps');
  assert.equal(shiftSpec(4).depth, 3);
  assert.equal(shiftSpec(7).label, 'number');
  assert.equal(shiftSpec(9).flippers, 0);
  assert.equal(shiftSpec(10).flippers, 1);
  assert.ok(shiftSpec(20).speed > shiftSpec(12).speed);
});

test('flippers only in the last chapter, never every switch', () => {
  for (let seed = 1; seed < 30; seed++) {
    for (let shift = 1; shift <= 9; shift++)
      assert.ok(
        makeLayout(shift, seeded(seed)).nodes.every((n) => n.kind !== 'switch' || !n.flipper),
      );
    for (const shift of [10, 12, 14]) {
      const switches = makeLayout(shift, seeded(seed)).nodes.filter(
        (n): n is Switch => n.kind === 'switch',
      );
      assert.equal(switches.filter((s) => s.flipper).length, shiftSpec(shift).flippers);
      assert.ok(switches.some((s) => !s.flipper));
    }
  }
});

test('a perfect player clears every chapter and keeps every life', () => {
  const rng = seeded(7);
  const state = createGame(rng);
  for (let t = 0; t < 60 * 1200 && state.cleared.length < 14; t++) {
    autopilot(state);
    step(state, DT, rng);
  }
  assert.equal(state.cleared.length, 14);
  assert.ok(state.cleared.every((c) => c.mistakes === 0));
  assert.equal(state.lives, CONVEYOR.LIVES);
  assert.ok(state.bestStreak >= 100);
  // Each cleared shift keeps an example crate and, with flippers, how often they swung.
  for (const c of state.cleared) {
    assert.ok(c.example && c.example.depth === shiftSpec(c.shift).depth);
    if (c.shift >= 10) assert.ok(c.autoFlips > 0);
    else assert.equal(c.autoFlips, 0);
  }
});

test('a player who reacts late still clears the early chapters', () => {
  // Sets a switch only when its crate is within 12 units: about the last second.
  for (const seed of [2, 5, 9]) {
    const rng = seeded(seed);
    const state = createGame(rng);
    for (let t = 0; t < 60 * 900 && !state.over && state.cleared.length < 9; t++) {
      autopilot(state, 12);
      step(state, DT, rng);
    }
    assert.ok(state.cleared.length >= 9, `seed ${seed}: ${state.cleared.length}`);
  }
});

test('a player who never touches anything loses the run', () => {
  const rng = seeded(3);
  const state = createGame(rng);
  for (let t = 0; t < 60 * 300 && !state.over; t++) step(state, DT, rng);
  assert.ok(state.over);
  assert.equal(state.lives, 0);
  assert.ok(drain(state).some((e) => e.type === 'over'));
});

test('a run can start at a later chapter', () => {
  const state = createGame(seeded(4), firstShiftOf(3));
  assert.equal(state.shift, 7);
  assert.equal(state.layout.label, 'number');
});

test('a wrong bay resets the streak and costs a life', () => {
  const rng = seeded(11);
  const state = createGame(rng);
  // Send the first crate the wrong way on purpose.
  while (state.crates.length === 0) step(state, DT, rng);
  const crate = state.crates[0]!;
  const root = state.layout.nodes[state.layout.root] as Switch;
  const bay = state.layout.nodes[routeOf(state, crate)]!;
  if (bay.kind === 'chute' && bay.value === crate.value) flip(state, root.id);
  drain(state);
  let event;
  while (!event) {
    step(state, DT, rng);
    event = drain(state).find((e) => e.type === 'wrong' || e.type === 'deliver');
  }
  assert.equal(event.type, 'wrong');
  assert.equal(state.lives, CONVEYOR.LIVES - 1);
  assert.equal(state.streak, 0);
});

test('taps find the nearest switch within reach', () => {
  const state = createGame(seeded(1));
  const root = state.layout.nodes[0] as Switch;
  assert.equal(switchNear(state, root.x + 2, root.y - 1, 8), root.id);
  assert.equal(switchNear(state, root.x, 99, 4), null);
  const before = root.way;
  assert.ok(flip(state, root.id));
  assert.notEqual(root.way, before);
});

test('stars follow mistakes', () => {
  assert.equal(starsForShift(0), 3);
  assert.equal(starsForShift(1), 2);
  assert.equal(starsForShift(4), 1);
});
