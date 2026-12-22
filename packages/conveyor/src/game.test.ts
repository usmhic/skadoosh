import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bayFor,
  chapterEndedBy,
  chapterOfShift,
  CONVEYOR,
  createGame,
  cycleQuestion,
  depthOf,
  drain,
  firstShiftOf,
  makeLayout,
  questionsIn,
  release,
  routeOf,
  seeded,
  setQuestion,
  shiftSpec,
  starsForShift,
  step,
  switchNear,
  traitsIn,
  treeText,
  type Chute,
  type ConveyorState,
  type Switch,
  type Traits,
} from './game.ts';

const DT = 1 / 60;

/** Sets every point to the question that sorts this shift right. */
function answerAll(state: ConveyorState): void {
  for (const n of state.layout.nodes) if (n.kind === 'switch') setQuestion(state, n.id, n.truth);
}

/** Plays shifts with the right questions, or with every point asking `wrong`. */
function play(state: ConveyorState, rng: () => number, shifts: number, wrong?: 'big'): void {
  let shift = 0;
  for (let t = 0; t < 60 * 1500 && !state.over && state.cleared.length < shifts; t++) {
    if (state.shift !== shift) {
      shift = state.shift;
      if (wrong) {
        for (const n of state.layout.nodes)
          if (n.kind === 'switch') setQuestion(state, n.id, wrong);
      } else answerAll(state);
    }
    if (state.held) release(state);
    step(state, DT, rng);
  }
}

test('every shift lays out its tree with bays left to right and rules down each path', () => {
  for (let shift = 1; shift <= 15; shift++) {
    const spec = shiftSpec(shift);
    const layout = makeLayout(shift, seeded(shift));
    const bays = layout.nodes.filter((n): n is Chute => n.kind === 'chute');
    assert.equal(bays.length, questionsIn(spec.tree) + 1, `shift ${shift}`);
    assert.deepEqual(
      bays.map((b) => b.value),
      bays.map((_, i) => i),
    );
    const xs = bays.map((b) => b.x);
    assert.deepEqual(
      xs,
      [...xs].sort((a, b) => a - b),
    );
    // A crate that fits a bay's rule (and anything for the rest) is sorted to that bay.
    for (const bay of bays) {
      const traits: Traits = { big: false, heavy: false, red: false, fragile: false, ...bay.rule };
      assert.equal(bayFor(spec.tree, traits), bay.value, `shift ${shift} bay ${bay.value}`);
    }
    for (const t of traitsIn(spec.tree)) assert.ok(spec.traits.includes(t));
    assert.ok(layout.nodes.every((n) => n.kind !== 'switch' || n.question === null));
  }
});

test('chapters: one question, branches, deeper trees, then noise', () => {
  assert.equal(depthOf(shiftSpec(1).tree), 1);
  assert.deepEqual(shiftSpec(2).traits, ['big', 'red'], 'a trait to ignore from shift 2');
  const five = shiftSpec(5).tree;
  assert.notEqual(five.no!.ask, five.yes!.ask, 'shift 5 asks different questions per branch');
  assert.equal(depthOf(shiftSpec(7).tree), 3);
  for (const shift of [10, 11, 12]) {
    const spec = shiftSpec(shift);
    const used = traitsIn(spec.tree);
    assert.ok(
      spec.traits.some((t) => !used.has(t)),
      `shift ${shift} has noise`,
    );
  }
  assert.equal(chapterOfShift(4), 2);
  assert.equal(firstShiftOf(4), 10);
  assert.deepEqual([3, 6, 9, 12, 15].map(chapterEndedBy), [1, 2, 3, 4, null]);
  assert.ok(shiftSpec(16).speed > shiftSpec(12).speed);
});

test('a point sends yes right and no left, by the question it asks', () => {
  const state = createGame(seeded(2));
  const root = state.layout.nodes[0] as Switch;
  release(state);
  while (!state.crates.length) step(state, DT, seeded(9));
  const crate = state.crates[0]!;
  setQuestion(state, root.id, 'big');
  assert.equal(state.layout.nodes[routeOf(state, crate)]!.id, root.out[crate.traits.big ? 1 : 0]);
});

test('a held shift waits for the belt to start', () => {
  const rng = seeded(3);
  const state = createGame(rng);
  for (let i = 0; i < 600; i++) step(state, DT, rng);
  assert.equal(state.crates.length, 0);
  assert.ok(release(state));
  for (let i = 0; i < 120; i++) step(state, DT, rng);
  assert.ok(state.crates.length > 0);
});

test('the right questions clear every chapter without a mistake', () => {
  const rng = seeded(7);
  const state = createGame(rng);
  play(state, rng, 14);
  assert.equal(state.cleared.length, 14);
  assert.ok(state.cleared.every((c) => c.mistakes === 0));
  assert.equal(state.lives, CONVEYOR.LIVES);
  assert.equal(state.cleared[2]!.tree, 'big? (no: red?) (yes: red?)');
  assert.deepEqual(state.cleared[9]!.ignored, ['heavy', 'fragile']);
});

test('the wrong question loses the run', () => {
  const rng = seeded(5);
  const state = createGame(rng, 2);
  play(state, rng, 3, 'big');
  assert.ok(state.over);
  assert.ok(drain(state).some((e) => e.type === 'over'));
});

test('tapping a point cycles through this shift’s traits', () => {
  const state = createGame(seeded(1), 4);
  const root = state.layout.nodes[0] as Switch;
  const seen: string[] = [];
  for (let i = 0; i < 4; i++) {
    assert.ok(cycleQuestion(state, root.id));
    seen.push(root.question!);
  }
  assert.deepEqual(seen, ['big', 'heavy', 'red', 'big']);
  assert.equal(treeText(state.layout).startsWith('big?'), true);
});

test('taps find the nearest point within reach', () => {
  const state = createGame(seeded(1));
  const root = state.layout.nodes[0] as Switch;
  assert.equal(switchNear(state, root.x + 2, root.y - 1, 8), root.id);
  assert.equal(switchNear(state, root.x, 99, 4), null);
});

test('stars follow mistakes', () => {
  assert.equal(starsForShift(0), 3);
  assert.equal(starsForShift(1), 2);
  assert.equal(starsForShift(4), 1);
});
