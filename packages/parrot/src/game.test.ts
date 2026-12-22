import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  emptyModel,
  favourite,
  fewestReads,
  hear,
  judge,
  LEVEL_COUNT,
  levelSpec,
  modelFor,
  nextCounts,
  oddsOf,
  oddsOfSaying,
  outcomes,
  readings,
  say,
  seeded,
  speak,
  starsFor,
  TEMPERATURES,
  tokens,
  tryTask,
  words,
} from './index.ts';

test('words come apart into pieces and back', () => {
  assert.deepEqual(tokens('pip can un|lock it'), ['pip', 'can', 'un', '~lock', 'it']);
  assert.deepEqual(words(['un', '~pack', '~able', 'box']), ['unpackable', 'box']);
  assert.equal(say(tokens('it is un|pack|able')), 'it is unpackable');
});

test('Pip says what most often came next', () => {
  const model = emptyModel(1);
  hear(model, 'pip wants a cracker');
  hear(model, 'pip wants a nap', 2);
  assert.deepEqual(nextCounts(model, ['pip', 'wants', 'a']), [
    ['nap', 2],
    ['cracker', 1],
  ]);
  assert.equal(say(favourite(model).said), 'pip wants a nap');
  // Level counts are a tie, which the level doesn't count as said.
  hear(model, 'pip wants a cracker');
  assert.notEqual(favourite(model).tie, null);
});

test('two words back tells apart what one word cannot', () => {
  const lines = ['the cat saw the bird', 'the dog saw the bird', 'the cat ran'];
  const one = emptyModel(1);
  const two = emptyModel(2);
  for (const line of lines) {
    hear(one, line);
    hear(two, line);
  }
  // One word back, "the" leads to cat as often as to bird.
  assert.equal(nextCounts(one, ['the', 'cat', 'saw', 'the']).length, 3);
  assert.deepEqual(nextCounts(two, ['the', 'cat', 'saw', 'the']), [['bird', 2]]);
});

test('temperature sharpens or flattens the odds', () => {
  const counts: Array<[string, number]> = [
    ['nap', 3],
    ['cracker', 1],
  ];
  assert.deepEqual(oddsOf(counts, 0), [
    ['nap', 1],
    ['cracker', 0],
  ]);
  assert.equal(oddsOf(counts, 1)[0]![1], 0.75);
  assert.equal(oddsOf(counts, 0.5)[0]![1], 0.9);
  assert.ok(oddsOf(counts, 2)[0]![1] < 0.75);
  for (const t of TEMPERATURES)
    assert.ok(Math.abs(oddsOf(counts, t).reduce((s, [, p]) => s + p, 0) - 1) < 1e-9);
});

test('rolled lines match the odds worked out for them', () => {
  const spec = levelSpec(15);
  const model = modelFor(spec, []);
  const rng = seeded(4);
  const task = spec.goal.kind === 'tune' ? spec.goal.tasks[0]! : null;
  assert.ok(task && task.want === 'exact');
  let hits = 0;
  const n = 4000;
  for (let i = 0; i < n; i++) if (say(speak(model, 1, rng, task.prompt).said) === task.line) hits++;
  const expected = oddsOfSaying(model, task.line, 1, tokens(task.prompt).length);
  assert.ok(Math.abs(hits / n - expected) < 0.03, `${hits / n} vs ${expected}`);
});

test('a line Pip never heard is fresh; a loop that never ends rambles', () => {
  const model = emptyModel(1);
  hear(model, 'la la');
  // la → la or end, evenly: some lines run past the limit.
  const { ramble, fresh } = outcomes(model, 1, ['la la']);
  assert.ok(ramble > 0 && ramble < 0.01);
  // "la" and "la la la" are new; "la la" is not.
  assert.ok(Math.abs(fresh - (1 - ramble - 0.25)) < 1e-9);
});

test('every level can be won, and not without reading to Pip', () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const spec = levelSpec(level);
    const fewest = fewestReads(spec);
    assert.ok(fewest !== null, `level ${level} can be won`);
    if (spec.goal.kind !== 'tune') {
      assert.equal(judge(spec, []).pass, false, `level ${level} needs reading`);
      assert.ok(fewest < spec.reads || level === 1, `level ${level} leaves room for a slip`);
    }
  }
});

test('the tune level needs a different temperature for each task', () => {
  const spec = levelSpec(15);
  const goal = spec.goal;
  assert.equal(goal.kind, 'tune');
  if (goal.kind !== 'tune') return;
  const model = modelFor(spec, []);
  const ok = (i: number) =>
    TEMPERATURES.filter((t) => tryTask(model, goal.tasks[i]!, t, spec.heard).pass);
  const facts = ok(0);
  const songs = ok(1);
  assert.ok(facts.length && songs.length);
  assert.ok(Math.max(...facts) < Math.min(...songs), 'facts want it cool, songs want it warm');
  assert.equal(judge(spec, [], [0, 2]).pass, true);
  assert.equal(judge(spec, [], [2, 2]).pass, false);
});

test('in the last chapter Pip builds words it never heard whole', () => {
  for (const level of [18, 19, 20]) {
    const spec = levelSpec(level);
    const target = say(tokens(spec.target!)).split(' ');
    const heardWords = new Set(
      [...spec.heard, ...spec.shelf].flatMap((s) => say(tokens(s)).split(' ')),
    );
    assert.ok(
      target.some((w) => !heardWords.has(w)),
      `level ${level} has a new word`,
    );
  }
});

test('readings count every mix of cards once', () => {
  assert.equal(readings(3, 2).length, 1 + 3 + 6);
  assert.deepEqual(readings(2, 0), [[]]);
  assert.equal(starsFor(2, 2), 3);
  assert.equal(starsFor(3, 2), 2);
  assert.equal(starsFor(5, 2), 1);
});
