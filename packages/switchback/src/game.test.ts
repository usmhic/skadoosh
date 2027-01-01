import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createGame,
  gapOf,
  hop,
  speedOf,
  starsForLevel,
  step,
  SWITCHBACK,
  type SwitchbackEvent,
  type SwitchbackState,
} from './index.ts';

const DT = 1 / 120;

/** A player who hops away from a wall once it's `lead` seconds off, and never before. */
function play(state: SwitchbackState, seconds: number, lead: number): SwitchbackEvent[] {
  const events: SwitchbackEvent[] = [];
  for (let t = 0; t < seconds && !state.over; t += DT) {
    const speed = speedOf(state.level);
    const next = state.things.find(
      (w) => w.kind === 'wall' && !w.done && w.at > state.at && w.lane === state.lane,
    );
    if (next && (next.at - state.at) / speed <= lead) events.push(...hop(state));
    events.push(...step(state, DT));
  }
  return events;
}

test('a player who always hops in time is never trapped', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const state = createGame(seed);
    play(state, 180, 0.2);
    assert.equal(state.over, false, `seed ${seed} crashed at level ${state.level}`);
    assert.ok(state.level >= 10, `seed ${seed} reached level ${state.level}`);
  }
});

test('a player who never taps hits the first wall in their lane within seconds', () => {
  const state = createGame(7);
  let t = 0;
  while (!state.over && t < 10) {
    step(state, DT);
    t += DT;
  }
  assert.equal(state.over, true);
  assert.ok(t < 4, `crashed after ${t.toFixed(2)}s`);
});

test('walls that ask for a hop are always far enough apart to react', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const state = createGame(seed);
    play(state, 120, 0.2);
    // What is still ahead was all laid at the current or the previous level's pace.
    const walls = state.things.filter((t) => t.kind === 'wall').sort((a, b) => a.at - b.at);
    for (let i = 1; i < walls.length; i++) {
      if (walls[i]!.lane === walls[i - 1]!.lane) continue;
      const seconds = (walls[i]!.at - walls[i - 1]!.at) / speedOf(state.level + 1);
      assert.ok(seconds >= gapOf(state.level) - 1e-9, `${seconds.toFixed(3)}s between walls`);
    }
  }
});

test('the road speeds up each level, and a level is twelve walls', () => {
  assert.ok(speedOf(2) > speedOf(1));
  assert.equal(speedOf(99), SWITCHBACK.SPEED_MAX);
  assert.ok(gapOf(99) >= SWITCHBACK.GAP_MIN);
  const state = createGame(3);
  const events = play(state, 60, 0.2);
  const levels = events.filter((e) => e.type === 'level');
  assert.ok(levels.length >= 2);
  assert.equal(state.walls, SWITCHBACK.PER_LEVEL * state.cleared.length + state.levelWalls);
});

test('gems build a combo, and passing one by breaks it', () => {
  const state = createGame(11);
  const events = play(state, 40, 0.2);
  const gems = events.filter((e) => e.type === 'gem');
  assert.ok(gems.length > 0);
  const first = gems[0]!;
  assert.equal(
    first.type === 'gem' && first.points,
    SWITCHBACK.POINTS_GEM * (first.type === 'gem' ? first.combo : 0),
  );
  assert.ok(state.bestCombo >= 1);
});

test('hopping away from a wall at the last moment is a close call worth more', () => {
  const late = createGame(5);
  const events = play(late, 30, 0.14);
  const close = events.filter((e) => e.type === 'pass' && e.close);
  assert.ok(close.length > 0, 'late hops make close calls');
  assert.ok(close.every((e) => e.type === 'pass' && e.points === 25));
  const early = createGame(5);
  const calm = play(early, 30, 0.45).filter((e) => e.type === 'pass' && e.close);
  assert.ok(calm.length < close.length);
});

test('a level earns three stars for catching most of its gems', () => {
  assert.equal(starsForLevel(0, 0), 3);
  assert.equal(starsForLevel(7, 6), 3);
  assert.equal(starsForLevel(8, 4), 2);
  assert.equal(starsForLevel(8, 1), 1);
});
