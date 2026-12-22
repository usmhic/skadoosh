import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  LEVEL_COUNT,
  levelSpec,
  outOf,
  posterior,
  prior,
  scoreFor,
  starsFor,
  truth,
} from './index.ts';

const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test('one red bead from a 3:1 or a 1:3 jar makes the red-heavy jar three times likelier', () => {
  assert.ok(close(truth(levelSpec(1)), 0.75));
});

test('a rare jar stays unlikely after a little evidence', () => {
  // 1 special jar in 20; a red bead is 9 times likelier from it, but 19 plain jars outnumber it.
  assert.ok(close(truth(levelSpec(7)), 0.9 / (0.9 + 19 * 0.1)));
  assert.ok(truth(levelSpec(7)) < 0.5);
});

test('order of the beads does not matter, and a blue cancels a red', () => {
  const spec = levelSpec(10);
  const shuffled = posterior(spec, ['blue', 'red', 'red', 'red']);
  assert.ok(close(shuffled.a!, truth(spec)));
  assert.ok(close(truth(spec), truth(levelSpec(9))));
});

test('the real-world alarms come out as the sources say', () => {
  // Gigerenzer and Edwards: about 8% of positives at 1%, 80% and 10%.
  assert.ok(Math.abs(truth(levelSpec(13)) - 0.075) < 0.002);
  // OpenAI's withdrawn detector, at 1 in 10 essays: about a quarter of flags are right.
  assert.ok(Math.abs(truth(levelSpec(15)) - 0.243) < 0.002);
  // Two positive tests take a rare illness to about even odds.
  assert.ok(Math.abs(truth(levelSpec(16)) - 0.5) < 0.01);
});

test('posteriors add up to one, and evidence moves every lesson', () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const spec = levelSpec(level);
    const post = posterior(spec);
    assert.ok(
      close(
        Object.values(post).reduce((s, p) => s + p, 0),
        1,
      ),
    );
    assert.ok(
      Math.abs(post[spec.ask]! - prior(spec)[spec.ask]!) > 0.05 || level === 4,
      `level ${level}`,
    );
  }
});

test('counts out of a hundred match the odds', () => {
  const spec = levelSpec(13);
  const counts = outOf(spec, 1000);
  const ill = counts.find((c) => c.id === 'ill')!;
  const all = counts.reduce((s, c) => s + c.matching, 0);
  assert.ok(close(ill.matching / all, truth(spec)));
  assert.ok(close(ill.picked, 10));
});

test('stars and points go by how close the hunch was', () => {
  assert.equal(starsFor(0.7, 0.75), 3);
  assert.equal(starsFor(0.65, 0.75), 2);
  assert.equal(starsFor(0.55, 0.75), 1);
  assert.equal(starsFor(0.2, 0.75), 0);
  assert.ok(scoreFor(0.75, 0.75) > scoreFor(0.71, 0.75));
  assert.equal(scoreFor(0.1, 0.75), 0);
});
