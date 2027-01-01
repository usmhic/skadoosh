import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createGame,
  growOf,
  letGo,
  multiplierOf,
  press,
  PUFF,
  ringOf,
  starsForLevel,
  step,
  type PuffEvent,
  type PuffState,
} from './index.ts';

const DT = 1 / 120;

/** Blows the current balloon until it reaches `aim` of the way through its ring, then lets go. */
function blow(state: PuffState, aim: number): PuffEvent[] {
  const { from, to } = state.balloon.ring;
  const stop = from + (to - from) * aim;
  const events: PuffEvent[] = [];
  press(state);
  while (state.blowing && state.balloon.size < stop) events.push(...step(state, DT));
  if (state.blowing) events.push(...letGo(state));
  return events;
}

test('letting go inside the ring ties the balloon off for points', () => {
  const state = createGame(1);
  const events = blow(state, 0.5);
  const tie = events.find((e) => e.type === 'tie');
  assert.ok(tie && tie.type === 'tie');
  assert.equal(tie.bullseye, true);
  assert.equal(tie.points, PUFF.POINTS * 2);
  assert.equal(state.lives, PUFF.LIVES);
});

test('too soon fizzles, too long pops, and three lost balloons end the run', () => {
  const state = createGame(2);
  assert.equal(blow(state, -0.5)[0]!.type, 'fizzle');
  assert.equal(blow(state, 2)[0]!.type, 'pop');
  const last = blow(state, 2);
  assert.deepEqual(
    last.map((e) => e.type),
    ['pop', 'over'],
  );
  assert.equal(state.over, true);
});

test('a tap without blowing does nothing', () => {
  const state = createGame(3);
  press(state);
  assert.deepEqual(letGo(state), []);
  assert.equal(state.lives, PUFF.LIVES);
});

test('five balloons make a level, and good ones in a row raise the multiplier', () => {
  const state = createGame(4);
  const events: PuffEvent[] = [];
  for (let i = 0; i < PUFF.PER_LEVEL; i++) events.push(...blow(state, 0.25));
  const level = events.find((e) => e.type === 'level');
  assert.ok(level && level.type === 'level' && level.stars === 3);
  assert.equal(state.level, 2);
  assert.equal(multiplierOf(state.streak), 2);
  assert.ok(state.score > PUFF.PER_LEVEL * PUFF.POINTS);
});

test('a long streak gives a lost balloon back', () => {
  const state = createGame(5);
  blow(state, 3);
  assert.equal(state.lives, PUFF.LIVES - 1);
  const events: PuffEvent[] = [];
  for (let i = 0; i < PUFF.MEND; i++) events.push(...blow(state, 0.5));
  assert.ok(events.some((e) => e.type === 'mend'));
  assert.equal(state.lives, PUFF.LIVES);
});

test('each level grows faster and thins the ring, within limits', () => {
  assert.ok(growOf(2) > growOf(1));
  assert.ok(ringOf(2) < ringOf(1));
  assert.equal(growOf(99), PUFF.GROW_MAX);
  assert.equal(ringOf(99), PUFF.RING_MIN);
  for (let seed = 1; seed < 30; seed++) {
    const { ring } = createGame(seed).balloon;
    assert.ok(ring.from > PUFF.START + 0.2 && ring.to < 1, `ring ${ring.from}..${ring.to}`);
  }
});

test('a level earns three stars only when all five balloons float away', () => {
  assert.equal(starsForLevel(5), 3);
  assert.equal(starsForLevel(4), 2);
  assert.equal(starsForLevel(1), 1);
});
