import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bestLamp,
  fewestArrows,
  judge,
  LEVEL_COUNT,
  levelSpec,
  nearest,
  placeStars,
  walk,
  type Item,
} from './index.ts';

const items: Item[] = [
  { word: 'man', x: 0, y: 0 },
  { word: 'woman', x: 10, y: 0 },
  { word: 'king', x: 0, y: 20 },
  { word: 'queen', x: 10, y: 20 },
];

test('nearest finds the closest first and leaves out what it is told to', () => {
  assert.deepEqual(
    nearest(items, { x: 9, y: 18 }, 2).map((i) => i.word),
    ['queen', 'king'],
  );
  assert.deepEqual(
    nearest(items, { x: 9, y: 18 }, 1, ['queen']).map((i) => i.word),
    ['king'],
  );
});

test('king − man + woman walks to queen', () => {
  assert.deepEqual(walk(items, 'king', [['man', 'woman']]), { x: 10, y: 20 });
});

test('every lesson can be won with three stars, and not by doing nothing', () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const spec = levelSpec(level);
    const goal = spec.goal;
    if (goal.kind === 'place') {
      const v = judge(spec, { probe: goal.truth });
      assert.equal(v.pass && v.stars, 3, `level ${level}: the true spot wins`);
      assert.equal(judge(spec, {}).pass, false, `level ${level}: the middle doesn't`);
    } else if (goal.kind === 'arrow') {
      assert.ok(Number.isFinite(fewestArrows(spec)), `level ${level} can be walked`);
      assert.equal(judge(spec, { start: goal.starts[0], arrows: [] }).pass, false);
    } else {
      assert.equal(bestLamp(spec, 2).stars, 3, `level ${level} has a spot for three stars`);
      const lazy = judge(spec, { probe: { x: 50, y: 50 }, k: goal.most });
      assert.ok(lazy.stars < 3, `level ${level}: fetching everything near the middle isn't best`);
    }
  }
});

test('an arrow lesson that needs two steps gives fewer stars for none', () => {
  const spec = levelSpec(7);
  assert.equal(fewestArrows(spec), 2);
  const v = judge(spec, {
    start: 'king',
    arrows: [
      ['man', 'woman'],
      ['king', 'prince'],
    ],
  });
  assert.equal(v.found[0]?.word, 'princess');
  assert.equal(v.stars, 3);
});

test("the clerk's answer follows the notes it was given", () => {
  const spec = levelSpec(15);
  const goal = spec.goal;
  assert.equal(goal.kind, 'ask');
  if (goal.kind !== 'ask') return;
  const winter = spec.items.find((i) => i.word === 'Winter hours')!;
  const summer = spec.items.find((i) => i.word === 'Summer hours')!;
  assert.equal(judge(spec, { probe: winter, k: 1 }).answer, goal.right);
  assert.equal(judge(spec, { probe: winter, k: 2 }).answer, goal.wrong, 'summer comes along');
  assert.equal(judge(spec, { probe: summer, k: 1 }).answer, goal.wrong);
  assert.equal(judge(spec, { probe: { x: 20, y: 70 }, k: 1 }).answer, goal.madeUp);
});

test('placing stars go by how close to the true spot', () => {
  assert.equal(placeStars(4), 3);
  assert.equal(placeStars(12), 2);
  assert.equal(placeStars(30), 1);
});
