import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bestCost,
  choices,
  costOf,
  height,
  hike,
  LEVEL_COUNT,
  levelSpec,
  lowest,
  slope,
  starsFor,
  type Land,
} from './index.ts';

test('the slope is the gradient of the height', () => {
  const lands: Land[] = [
    { kind: 'line', a: 0.02, m: 60, dips: [{ at: 30, depth: 5, width: 4 }] },
    { kind: 'bowl', a: 0.1, b: 0.01, mx: 40, my: 70 },
    {
      kind: 'fit',
      points: [
        [1, 2],
        [2, 5],
        [3, 7],
      ],
    },
  ];
  for (const land of lands) {
    const p = land.kind === 'bowl' ? [10, 20] : [land.kind === 'fit' ? 1.5 : 25];
    const g = slope(land, p);
    p.forEach((_, k) => {
      const e = 1e-5;
      const up = p.map((v, i) => (i === k ? v + e : v));
      const down = p.map((v, i) => (i === k ? v - e : v));
      const numeric = (height(land, up) - height(land, down)) / (2 * e);
      assert.ok(Math.abs(numeric - g[k]!) < 1e-4, `${land.kind} direction ${k}`);
    });
  }
});

test('the lowest point of a fit lesson is the least-squares slope', () => {
  const land: Land = {
    kind: 'fit',
    points: [
      [1, 2],
      [2, 4],
      [3, 6],
    ],
  };
  assert.ok(Math.abs(lowest(land).at[0]! - 2) < 1e-9);
  assert.ok(lowest(land).height < 1e-12);
});

test('too short a stride stops short, too long a stride is thrown off', () => {
  const spec = levelSpec(2);
  assert.equal(hike(spec, { stride: 1, run: 0, batch: 1 }).arrived, null);
  assert.equal(hike(spec, { stride: 100, run: 0, batch: 1 }).lost, true);
  assert.notEqual(hike(spec, { stride: 5, run: 0, batch: 1 }).arrived, null);
});

test('a run-up carries the hiker through a hollow it would stop in', () => {
  const spec = levelSpec(5);
  const still = hike(spec, { stride: 5, run: 0, batch: 1 });
  const rolling = hike(spec, { stride: 5, run: 0.5, batch: 1 });
  assert.equal(still.arrived, null);
  // Stuck near the hollow, not near the village.
  assert.ok(Math.abs(still.path.at(-1)![0]! - 35) < 6);
  assert.notEqual(rolling.arrived, null);
});

test('every lesson can be won, and the choices really differ', () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const spec = levelSpec(level);
    assert.ok(Number.isFinite(bestCost(spec)), `level ${level} can be won`);
    const outcomes = choices(spec).map((c) => costOf(spec, hike(spec, c), c));
    assert.ok(
      outcomes.some((c) => !Number.isFinite(c)),
      `level ${level} can also be lost`,
    );
  }
});

test('hikes are the same every time for the same lesson', () => {
  const spec = levelSpec(14);
  const a = hike(spec, { stride: 0.05, run: 0, batch: 5 });
  const b = hike(spec, { stride: 0.05, run: 0, batch: 5 });
  assert.deepEqual(a.path, b.path);
});

test('stars go by how close to the cheapest arrival', () => {
  assert.equal(starsFor(4, 4), 3);
  assert.equal(starsFor(5, 4), 3);
  assert.equal(starsFor(7, 4), 2);
  assert.equal(starsFor(12, 4), 1);
  assert.equal(starsFor(Infinity, 4), 0);
});
