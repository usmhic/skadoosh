import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addPost,
  placePost,
  closeGate,
  countRight,
  createGame,
  darkSide,
  dayCount,
  fenceLine,
  FLOCK,
  LEVEL_COUNT,
  levelSpec,
  lightLantern,
  removePost,
  seeded,
  sideOf,
  starsFor,
  trueFence,
  trueWool,
  visible,
  type Pt,
  type Sheep,
} from './game';

const sheep = (x: number, y: number, wool: 0 | 1, id = 0): Sheep => ({
  x,
  y,
  wool,
  id,
});

test("a fence runs from the meadow's edge, through its posts, to the edge", () => {
  const line = fenceLine([
    { x: 30, y: 40 },
    { x: 70, y: 60 },
  ]);
  assert.equal(line.length, 4);
  assert.deepEqual(line[0], { x: 0, y: 25 });
  assert.deepEqual(line[3], { x: 100, y: 75 });
});

test('a straight fence splits the meadow into two sides', () => {
  const posts = [
    { x: 20, y: 50 },
    { x: 80, y: 50 },
  ];
  assert.notEqual(sideOf(posts, { x: 50, y: 20 }), sideOf(posts, { x: 50, y: 80 }));
  assert.equal(sideOf(posts, { x: 5, y: 10 }), sideOf(posts, { x: 95, y: 30 }));
});

test('a bent fence round a corner puts the corner on its own side', () => {
  const posts = [
    { x: 40, y: 2 },
    { x: 40, y: 40 },
    { x: 2, y: 40 },
  ];
  const corner = sideOf(posts, { x: 10, y: 10 });
  assert.notEqual(corner, sideOf(posts, { x: 80, y: 80 }));
  assert.notEqual(corner, sideOf(posts, { x: 10, y: 80 }));
  assert.notEqual(corner, sideOf(posts, { x: 80, y: 10 }));
});

test('a fence wears whichever wool fits the day flock on each side', () => {
  const posts = [
    { x: 20, y: 50 },
    { x: 80, y: 50 },
  ];
  const flock = [sheep(50, 20, 0), sheep(40, 30, 0), sheep(50, 80, 1), sheep(60, 70, 1)];
  assert.equal(countRight(posts, darkSide(posts, flock), flock), 4);
  const flipped = flock.map((s) => ({ ...s, wool: (1 - s.wool) as 0 | 1 }));
  assert.equal(countRight(posts, darkSide(posts, flipped), flipped), 4);
});

test('posts are added on the longest stretch and never fewer than two', () => {
  const two: Pt[] = [
    { x: 10, y: 50 },
    { x: 90, y: 50 },
  ];
  const three = addPost(two);
  assert.equal(three.length, 3);
  assert.ok(Math.abs(three[1]!.x - 50) < 1);
  assert.equal(removePost(two, 0), two);
  assert.equal(removePost(three, 1).length, 2);
});

test('every level has a sensible day flock to split', () => {
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const spec = levelSpec(n);
    assert.equal(spec.chapter, Math.ceil(n / 5));
    const state = createGame(spec, seeded(n));
    assert.equal(visible(state).length, spec.seen);
    const dark = visible(state).filter((s) => s.wool === 1).length;
    assert.ok(dark > 0 && dark < spec.seen, `level ${n} shows one wool only`);
    assert.ok(spec.maxPosts >= 2);
  }
});

test('a fence along the true edge earns three stars on every level', () => {
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const spec = levelSpec(n);
    for (let s = 1; s <= 4; s++) {
      const state = createGame(spec, seeded(s * 7 + n));
      while (lightLantern(state));
      state.posts = trueFence(spec.truth, spec.maxPosts);
      const night = closeGate(state, seeded(s));
      assert.equal(night.stars, 3, `level ${n}, night ${s}`);
    }
  }
});

test("on a curved meadow, a straight fence can't match the true edge", () => {
  for (let n = 11; n <= 15; n++) {
    const spec = levelSpec(n);
    let straight = 0;
    let curved = 0;
    for (let s = 1; s <= 6; s++) {
      const state = createGame(spec, seeded(s + n));
      const edge = trueFence(spec.truth, 24);
      state.posts = [edge[0]!, edge[edge.length - 1]!];
      straight += closeGate(state, seeded(s)).held;
      state.posts = trueFence(spec.truth, spec.maxPosts);
      curved += closeGate(state, seeded(s)).held;
    }
    assert.ok(curved - straight >= 4 * 6, `level ${n}: ${straight} vs ${curved}`);
  }
});

test('the true edge itself loses about the share of sheep that wander', () => {
  const spec = levelSpec(10);
  let lost = 0;
  let seen = 0;
  for (let s = 1; s <= 40; s++) {
    const state = createGame(spec, seeded(s));
    state.posts = trueFence(spec.truth, 2);
    const night = closeGate(state, seeded(s + 100));
    lost += night.night.length - night.best;
    seen += night.night.length;
  }
  assert.ok(Math.abs(lost / seen - spec.noise) < 0.03);
});

test('the fog hides most of the day flock until lanterns are lit', () => {
  const spec = levelSpec(16);
  const state = createGame(spec, seeded(3));
  assert.equal(dayCount(state).of, spec.seen);
  assert.ok(lightLantern(state));
  assert.equal(visible(state).length, spec.seen + FLOCK.LANTERN_SHOWS);
  while (lightLantern(state));
  assert.equal(state.lanternsLeft, 0);
  const night = closeGate(state, seeded(4));
  assert.equal(night.lanternsUsed, spec.lanterns);
});

test('stars count how close the fence came to the true edge', () => {
  assert.equal(starsFor(80, 80), 3);
  assert.equal(starsFor(76, 80), 3);
  assert.equal(starsFor(72, 80), 2);
  assert.equal(starsFor(64, 80), 1);
  assert.equal(starsFor(50, 80), 0);
  assert.equal(trueWool({ kind: 'round', c: { x: 0, y: 0 }, r: 50 }, { x: 10, y: 10 }), 1);
});

test('among wanderers, a fence bent round every one does worse at night than a straight one', () => {
  const spec = levelSpec(7);
  let straight = 0;
  let bent = 0;
  for (let s = 1; s <= 4; s++) {
    const state = createGame(spec, seeded(s * 11 + 7));
    const day = visible(state);
    const score = (posts: Pt[]) => countRight(posts, darkSide(posts, day), day);
    // The best straight fence by day, from edge to edge.
    const edge = (k: number): Pt => {
      const t = (k / 32) * 400;
      if (t < 100) return { x: t, y: 2 };
      if (t < 200) return { x: 98, y: t - 100 };
      if (t < 300) return { x: 300 - t, y: 98 };
      return { x: 2, y: 400 - t };
    };
    let line: Pt[] = [];
    let most = -1;
    for (let a = 0; a < 32; a++)
      for (let b = a + 1; b < 32; b++) {
        const n = score([edge(a), edge(b)]);
        if (n > most) [most, line] = [n, [edge(a), edge(b)]];
      }
    // Then bent, post by post, to catch as many day sheep as it can.
    const rng = seeded(s + 99);
    let posts = Array.from({ length: spec.maxPosts }, (_, i) => {
      const f = i / (spec.maxPosts - 1);
      return placePost({
        x: line[0]!.x + (line[1]!.x - line[0]!.x) * f,
        y: line[0]!.y + (line[1]!.y - line[0]!.y) * f,
      });
    });
    let best = score(posts);
    for (let it = 0; it < 1500; it++) {
      const i = Math.floor(rng() * posts.length);
      const step = 4 + rng() * 20;
      const next = posts.map((p, j) =>
        j === i ? placePost({ x: p.x + (rng() - 0.5) * step, y: p.y + (rng() - 0.5) * step }) : p,
      );
      const n = score(next);
      if (n >= best) [best, posts] = [n, next];
    }
    state.posts = line.map(placePost);
    straight += closeGate(state, seeded(s)).held;
    state.posts = posts;
    bent += closeGate(state, seeded(s)).held;
  }
  assert.ok(bent < straight, `bent ${bent} vs straight ${straight}`);
});
