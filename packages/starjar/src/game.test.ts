import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  aim,
  createGame,
  everyOf,
  fallOf,
  multiplierOf,
  starsForLevel,
  step,
  STARJAR,
  type StarJarEvent,
  type StarJarState,
} from './index.ts';

const DT = 1 / 120;

/**
 * A player who slides under the lowest star and steps aside from any rock about to land in
 * the jar. `care` is how far above the rim they start watching for rocks.
 */
function play(state: StarJarState, seconds: number, care = 0.3): StarJarEvent[] {
  const events: StarJarEvent[] = [];
  for (let t = 0; t < seconds && !state.over; t += DT) {
    const stars = state.fallers
      .filter((f) => f.kind !== 'rock' && f.y < STARJAR.RIM)
      .sort((a, b) => b.y - a.y);
    let want = stars[0]?.x ?? state.x;
    const danger = state.fallers.find(
      (f) =>
        f.kind === 'rock' &&
        f.y < STARJAR.RIM &&
        STARJAR.RIM - f.y < care &&
        Math.abs(f.x - want) < STARJAR.JAR + f.r,
    );
    if (danger) want = danger.x > 0.5 ? danger.x - 0.3 : danger.x + 0.3;
    aim(state, want);
    events.push(...step(state, DT));
  }
  return events;
}

test('standing still under the middle loses stars and, sooner or later, the jar', () => {
  const state = createGame(4);
  const events: StarJarEvent[] = [];
  for (let t = 0; t < 600 && !state.over; t += DT) events.push(...step(state, DT));
  assert.equal(state.over, true);
  assert.ok(events.some((e) => e.type === 'miss'));
});

test('a watchful player catches most stars and clears levels', () => {
  const state = createGame(9);
  const events = play(state, 60);
  const catches = events.filter((e) => e.type === 'catch').length;
  const misses = events.filter((e) => e.type === 'miss' && e.kind !== 'rock').length;
  assert.ok(catches > misses * 2, `${catches} caught, ${misses} missed`);
  assert.ok(state.cleared.length >= 2, `${state.cleared.length} levels`);
});

test('a rock in the jar cracks it, and the third crack ends the run', () => {
  const state = createGame(1);
  state.fallers.push({
    id: 99,
    kind: 'rock',
    x: 0.5,
    y: STARJAR.RIM - 0.01,
    vy: 1,
    vx: 0,
    r: 0.05,
    spin: 0,
  });
  state.lives = 1;
  const events = step(state, 0.05);
  assert.ok(events.some((e) => e.type === 'crack'));
  assert.equal(state.over, true);
});

test('a run of stars raises the multiplier, and a gold star mends a crack', () => {
  assert.equal(multiplierOf(0), 1);
  assert.equal(multiplierOf(5), 2);
  assert.equal(multiplierOf(99), STARJAR.MULTIPLIER_MAX);
  const state = createGame(2);
  state.lives = 2;
  state.streak = 10;
  state.fallers.push({
    id: 98,
    kind: 'gold',
    x: 0.5,
    y: STARJAR.RIM - 0.01,
    vy: 1,
    vx: 0,
    r: 0.04,
    spin: 0,
  });
  const events = step(state, 0.05);
  const catchEvent = events.find((e) => e.type === 'catch');
  assert.ok(
    catchEvent && catchEvent.type === 'catch' && catchEvent.points === STARJAR.POINTS_GOLD * 3,
  );
  assert.equal(state.lives, 3);
});

test('each level drops things sooner and faster, within limits', () => {
  assert.ok(everyOf(3) < everyOf(1));
  assert.ok(fallOf(3) > fallOf(1));
  assert.equal(everyOf(99), STARJAR.EVERY_MIN);
  assert.equal(fallOf(99), STARJAR.FALL_MAX);
});

test('a level earns three stars when at most one star gets away', () => {
  assert.equal(starsForLevel(0), 3);
  assert.equal(starsForLevel(1), 3);
  assert.equal(starsForLevel(3), 2);
  assert.equal(starsForLevel(9), 1);
});
