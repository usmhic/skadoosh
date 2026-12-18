import assert from "node:assert/strict";
import { test } from "node:test";
import {
  beachOf,
  BEACHES,
  createGame,
  createMatch,
  drain,
  predictX,
  RALLY,
  seeded,
  speedOf,
  starsForBeach,
  step,
  type Control,
  type RallyEvent,
  type RallyState,
} from "./game.ts";

const DT = 1 / 120;
const STILL: Control = { target: null, dir: 0 };

/** A game with the ball already in play, heading for the bottom crab. */
function inPlay(x = 50, vx = 0, vy = 90): RallyState {
  const s = createGame(seeded(1));
  const m = s.match;
  m.serve = null;
  m.ball = { x, y: 80, vx, vy, spin: 0, roll: 0 };
  return s;
}

function run(
  s: RallyState,
  seconds: number,
  bottom: Control = STILL,
  until?: (e: RallyEvent) => boolean,
): RallyEvent[] {
  const rng = seeded(7);
  const seen: RallyEvent[] = [];
  for (let t = 0; t < seconds; t += DT) {
    step(s, DT, { bottom }, rng);
    const events = drain(s);
    seen.push(...events);
    if (until && events.some(until)) break;
  }
  return seen;
}

test("the ball bounces off the side walls at the same pace", () => {
  const s = inPlay(90, 80, 40);
  const before = speedOf(s.match.ball);
  const events = run(s, 0.4, STILL, (e) => e.type === "wall");
  assert.ok(events.some((e) => e.type === "wall"));
  assert.ok(s.match.ball.vx < 0);
  assert.ok(Math.abs(speedOf(s.match.ball) - before) < 1e-6);
});

test("a crab under the ball returns it, quicker than it came", () => {
  const s = inPlay(50, 0, 90);
  const events = run(s, 2, { target: 50, dir: 0 }, (e) => e.type === "hit");
  const hit = events.find((e) => e.type === "hit");
  assert.ok(hit && hit.type === "hit");
  assert.equal(hit.side, 0);
  assert.equal(s.match.rally, 1);
  assert.ok(s.match.ball.vy < 0);
  assert.ok(Math.abs(hit.speed - 90 * RALLY.SPEEDUP) < 1e-6);
});

test("a crab out of reach lets the point go to the other side", () => {
  const s = inPlay(85, 0, 90);
  const events = run(s, 2, { target: 15, dir: 0 }, (e) => e.type === "point");
  const point = events.find((e) => e.type === "point");
  assert.ok(point && point.type === "point");
  assert.equal(point.winner, 1);
  assert.deepEqual(s.match.score, [0, 1]);
  assert.equal(s.score, 0, "points the crab across the net wins score nothing");
  assert.equal(s.match.serve?.side, 0, "the side that lost the point serves");
});

test("where the ball meets the shell decides the angle it leaves at", () => {
  for (const [crabX, way] of [
    [42, 1],
    [58, -1],
    [50, 0],
  ] as const) {
    const s = inPlay(50, 0, 90);
    s.match.crabs[0].x = crabX;
    run(s, 2, { target: crabX, dir: 0 }, (e) => e.type === "hit");
    assert.equal(
      Math.sign(Math.round(s.match.ball.vx)),
      way,
      `crab at ${crabX}`,
    );
  }
});

test("a swiping crab puts spin on the ball, and spin curves it", () => {
  const swiped = inPlay(50, 0, 90);
  swiped.match.crabs[0].x = 38;
  // Rushing right just as the ball arrives.
  const rng = seeded(7);
  for (let t = 0; t < 2 && swiped.match.rally === 0; t += DT) {
    const late = swiped.match.ball.y > RALLY.LINE[0] - 18;
    step(swiped, DT, { bottom: { target: late ? null : 38, dir: 1 } }, rng);
  }
  drain(swiped);
  assert.ok(swiped.match.ball.spin > 0.5, `spin ${swiped.match.ball.spin}`);
  const plain = inPlay(50, 0, 90);
  run(plain, 2, { target: 50, dir: 0 }, (e) => e.type === "hit");
  assert.equal(plain.match.ball.spin, 0);
  // Point both returns the same way and see the swiped one drift right.
  const a = swiped.match.ball;
  const b = plain.match.ball;
  a.x = b.x = 50;
  a.vx = b.vx = 0;
  run(swiped, 0.5, STILL);
  run(plain, 0.5, STILL);
  assert.ok(a.x > b.x + 4, `curved to ${a.x}, straight to ${b.x}`);
});

test("predictX follows walls and matches where the ball actually lands", () => {
  const s = inPlay(20, -70, 60);
  const guess = predictX(s.match, 0);
  run(s, 3, { target: guess, dir: 0 }, (e) => e.type === "hit");
  assert.equal(s.match.rally, 1);
});

/** A steady player that reads the ball well but not perfectly. */
function player(err: number, react: number) {
  const rng = seeded(99);
  const mem = { wait: 0, e: 0, think: 0, target: 50 };
  return (s: RallyState): Control => {
    const m = s.match;
    if (m.serve || m.ball.vy <= 0) {
      mem.wait = react;
      mem.e = (rng() * 2 - 1) * err;
      return { target: 50, dir: 0 };
    }
    if (mem.wait > 0) {
      mem.wait -= DT;
      return { target: m.crabs[0].x, dir: 0 };
    }
    mem.think -= DT;
    if (mem.think <= 0) {
      mem.think = 0.1;
      mem.target = predictX(m, 0) + mem.e;
    }
    return { target: mem.target, dir: 0 };
  };
}

function wins(beach: number, err: number, react: number, games: number) {
  let won = 0;
  for (let k = 0; k < games; k++) {
    const rng = seeded(k * 31 + beach);
    const s = createGame(rng);
    s.match = createMatch(beach, rng);
    const me = player(err, react);
    for (let t = 0; s.match.winner === null && t < 600; t += DT) {
      step(s, DT, { bottom: me(s) }, rng);
      drain(s);
    }
    if (s.match.winner === 0) won++;
  }
  return won;
}

test("the first beach is easy and the eighth is a real match", () => {
  assert.ok(wins(1, 9, 0.25, 10) >= 9, "a casual player takes Sunny Cove");
  const late = wins(8, 9, 0.25, 10);
  assert.ok(
    late >= 1 && late <= 7,
    `a casual player takes Crab Cup ${late}/10`,
  );
});

test("winning a beach moves on to the next, and losing one ends the run", () => {
  const rng = seeded(3);
  const s = createGame(rng);
  s.match.score = [RALLY.TO_WIN - 1, 0];
  s.match.serve = null;
  s.match.ball = { x: 50, y: 20, vx: 0, vy: -90, spin: 0, roll: 0 };
  s.match.crabs[1].x = 95;
  // Keep the crab across the net away from the ball.
  s.match.crabs[1].vx = 0;
  const events: RallyEvent[] = [];
  for (let t = 0; t < 4; t += DT) {
    step(s, DT, { bottom: STILL }, rng);
    events.push(...drain(s));
    if (events.some((e) => e.type === "beach")) break;
  }
  const match = events.find((e) => e.type === "match");
  assert.ok(
    match && match.type === "match" && match.winner === 0 && match.flawless,
  );
  assert.deepEqual(s.cleared, [{ beach: 1, conceded: 0 }]);
  assert.equal(s.score, RALLY.POINT + RALLY.BEACH + RALLY.FLAWLESS);
  assert.equal(s.match.beach, 2);
  assert.equal(s.match.rocks.length, BEACHES[1]!.rocks);

  s.match.score = [0, RALLY.TO_WIN - 1];
  s.match.serve = null;
  s.match.ball = { x: 90, y: 140, vx: 0, vy: 90, spin: 0, roll: 0 };
  s.match.crabs[0].x = 10;
  const end: RallyEvent[] = [];
  for (let t = 0; t < 2 && !s.over; t += DT) {
    step(s, DT, { bottom: { target: 10, dir: 0 } }, rng);
    end.push(...drain(s));
  }
  assert.ok(s.over);
  assert.ok(end.some((e) => e.type === "over"));
});

test("two players play one friendly match with no score", () => {
  const rng = seeded(5);
  const s = createGame(rng, 2);
  s.match.score = [0, RALLY.TO_WIN - 1];
  s.match.serve = null;
  s.match.ball = { x: 90, y: 140, vx: 0, vy: 90, spin: 0, roll: 0 };
  for (let t = 0; t < 2 && !s.over; t += DT) {
    step(s, DT, { bottom: { target: 10, dir: 0 }, top: STILL }, rng);
    drain(s);
  }
  assert.ok(s.over);
  assert.equal(s.score, 0);
  assert.deepEqual(s.cleared, []);
});

test("beaches past the last keep its court and get a number", () => {
  assert.equal(beachOf(1).name, "Sunny Cove");
  assert.equal(beachOf(BEACHES.length + 2).name, "Crab Cup 3");
  assert.equal(starsForBeach(0), 3);
  assert.equal(starsForBeach(3), 2);
  assert.equal(starsForBeach(4), 1);
});
