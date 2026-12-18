import assert from "node:assert/strict";
import { test } from "node:test";
import {
  aimedAt,
  createGame,
  launch,
  ORBIT,
  planetById,
  resize,
  starsForSector,
  step,
  type Game,
  type OrbitEvent,
  type Planet,
} from "./index";

function run(game: Game, seconds: number): OrbitEvent[] {
  const events: OrbitEvent[] = [];
  for (let t = 0; t < seconds && !game.over; t += ORBIT.STEP)
    events.push(...step(game, ORBIT.STEP));
  return events;
}

/** Orbits until the comet points at a new planet, then leaves. */
function hopWhenAimed(game: Game, limit = 6): OrbitEvent[] {
  const events: OrbitEvent[] = [];
  for (let t = 0; t < limit && !game.over; t += ORBIT.STEP) {
    const target = aimedAt(game);
    const next =
      Math.max(...game.planets.filter((q) => q.visited).map((q) => q.index)) +
      1;
    if (target && target.index === next) {
      launch(game);
      for (let k = 0; k < 600 && !game.over && game.player.state === "fly"; k++)
        events.push(...step(game, ORBIT.STEP));
      return events;
    }
    events.push(...step(game, ORBIT.STEP));
  }
  return events;
}

/** A clean sky: one planet straight above the first, nothing else. */
function twoPlanets(): { game: Game; next: Planet } {
  const game = createGame({ width: 100, height: 180, seed: 3 });
  const first = game.planets[0]!;
  const next: Planet = {
    ...first,
    id: 99,
    index: 1,
    y: first.y - 50,
    baseX: first.x,
    r: 5,
    orbit: 11,
    visited: false,
  };
  game.planets = [first, next];
  game.dust = [];
  game.rocks = [];
  return { game, next };
}

test("the comet starts in orbit around the first planet", () => {
  const game = createGame({ width: 100, height: 180, seed: 1 });
  assert.equal(game.player.state, "orbit");
  assert.ok(game.planets.length > 3, "the sky ahead is filled");
  const before = game.player.angle;
  step(game, 0.1);
  assert.notEqual(game.player.angle, before);
});

test("leaving the orbit flies along the tangent", () => {
  const { game } = twoPlanets();
  const p = game.player;
  // At the top of the orbit moving clockwise the tangent points right.
  p.angle = -Math.PI / 2;
  p.dir = 1;
  assert.ok(launch(game));
  assert.equal(p.state, "fly");
  assert.ok(p.vx > 0 && Math.abs(p.vy) < 1e-9);
  assert.equal(launch(game), null, "can't launch again mid-flight");
});

test("flying into another planet's pull is a catch that scores", () => {
  const { game, next } = twoPlanets();
  const p = game.player;
  // Point straight up from the left side of the first planet's orbit.
  p.angle = Math.PI;
  p.dir = 1;
  p.x = game.planets[0]!.x - p.radius;
  p.y = game.planets[0]!.y;
  next.x = p.x;
  next.baseX = p.x;
  launch(game);
  const events = run(game, 2);
  const capture = events.find((e) => e.type === "capture");
  assert.ok(capture && capture.type === "capture");
  assert.equal(capture.planet.id, next.id);
  assert.equal(capture.bullseye, true, "dead centre is a bullseye");
  assert.equal(game.player.planet, next.id);
  assert.equal(game.stats.hops, 1);
  assert.equal(
    game.stats.score,
    Math.round(ORBIT.POINTS_HOP + ORBIT.POINTS_BULLSEYE),
  );
});

test("an off-centre catch is a plain hop and sets the orbit direction", () => {
  const { game, next } = twoPlanets();
  const p = game.player;
  p.angle = Math.PI;
  p.dir = 1;
  next.x = game.planets[0]!.x - p.radius + next.orbit - 1;
  next.baseX = next.x;
  launch(game);
  const events = run(game, 2);
  const capture = events.find((e) => e.type === "capture");
  assert.ok(capture && capture.type === "capture");
  assert.equal(capture.bullseye, false);
  assert.ok(game.player.radius <= next.orbit);
});

test("missing every planet loses the comet", () => {
  const { game } = twoPlanets();
  const p = game.player;
  // Straight down, away from everything.
  p.angle = 0;
  p.dir = 1;
  launch(game);
  const events = run(game, 5);
  assert.ok(events.some((e) => e.type === "lost"));
  assert.ok(events.some((e) => e.type === "over"));
  assert.equal(game.over, true);
});

test("waiting too long lets the orbit decay into the planet", () => {
  const { game } = twoPlanets();
  const events = run(game, 10);
  assert.ok(events.some((e) => e.type === "decay"));
  const crash = events.find((e) => e.type === "crash");
  assert.ok(crash && crash.type === "crash" && crash.into === "planet");
});

test("rocks in the way end the flight", () => {
  const { game } = twoPlanets();
  const p = game.player;
  p.angle = -Math.PI / 2;
  p.dir = 1;
  game.rocks = [{ x: p.x + 10, y: p.y, r: 2, vx: 0 }];
  launch(game);
  const events = run(game, 1);
  const crash = events.find((e) => e.type === "crash");
  assert.ok(crash && crash.type === "crash" && crash.into === "rock");
});

test("stardust on the line is collected", () => {
  const { game } = twoPlanets();
  const p = game.player;
  p.angle = -Math.PI / 2;
  p.dir = 1;
  game.dust = [{ x: p.x + 20, y: p.y, taken: false }];
  launch(game);
  const events = run(game, 0.6);
  assert.ok(events.some((e) => e.type === "dust"));
  assert.equal(game.stats.dust, 1);
});

test("the planet just left can't catch the comet straight away", () => {
  const { game } = twoPlanets();
  launch(game);
  const events = run(game, 0.05);
  assert.equal(
    events.filter((e) => e.type === "capture").length,
    0,
    "no instant re-catch",
  );
});

test("skipping a planet pays a bonus", () => {
  const { game, next } = twoPlanets();
  const p = game.player;
  const far: Planet = { ...next, id: 100, index: 2, y: next.y - 60 };
  // Move the middle planet aside so the line goes past it.
  next.x = 90;
  next.baseX = 90;
  game.planets.push(far);
  p.angle = Math.PI;
  p.dir = 1;
  p.x = game.planets[0]!.x - p.radius;
  far.x = p.x;
  far.baseX = p.x;
  launch(game);
  const events = run(game, 3);
  const capture = events.find((e) => e.type === "capture");
  assert.ok(capture && capture.type === "capture");
  assert.equal(capture.planet.id, far.id);
  assert.equal(capture.skipped, 1);
  assert.equal(game.stats.hops, 2);
});

test("quick hops build a chain", () => {
  const game = createGame({ width: 100, height: 180, seed: 7 });
  let best = 0;
  for (let i = 0; i < 6 && !game.over; i++) {
    hopWhenAimed(game);
    best = Math.max(best, game.chain);
  }
  assert.ok(game.stats.hops >= 3, `hopped ${game.stats.hops}`);
  assert.ok(best >= 2);
});

test("a long run clears sectors and keeps the sky filled", () => {
  const game = createGame({ width: 100, height: 180, seed: 3 });
  const events: OrbitEvent[] = [];
  for (let i = 0; i < 40 && !game.over; i++) events.push(...hopWhenAimed(game));
  assert.ok(game.stats.hops >= 10, `hopped ${game.stats.hops}`);
  assert.ok(events.some((e) => e.type === "sector"));
  const top = Math.min(...game.planets.map((p) => p.y));
  assert.ok(top < game.camY, "planets wait above the screen");
  assert.ok(game.speed > ORBIT.SPEED, "it speeds up");
});

test("moving planets carry the comet with them", () => {
  const { game, next } = twoPlanets();
  next.swing = 10;
  next.swingSpeed = 1;
  const p = game.player;
  p.angle = Math.PI;
  p.dir = 1;
  p.x = game.planets[0]!.x - p.radius;
  next.baseX = p.x;
  next.phase = 0;
  launch(game);
  run(game, 0.01);
  next.swing = 0;
  next.x = next.baseX;
  run(game, 2);
  assert.equal(game.player.planet, next.id);
  next.swing = 10;
  run(game, 0.3);
  const planet = planetById(game, next.id)!;
  assert.ok(
    Math.abs(
      Math.hypot(game.player.x - planet.x, game.player.y - planet.y) -
        game.player.radius,
    ) < 1e-6,
  );
});

test("same seed, same sky", () => {
  const a = createGame({ width: 100, height: 180, seed: 42 });
  const b = createGame({ width: 100, height: 180, seed: 42 });
  assert.deepEqual(
    a.planets.map((p) => [p.x, p.y, p.r]),
    b.planets.map((p) => [p.x, p.y, p.r]),
  );
});

test("a narrower screen keeps planets ahead inside it", () => {
  const game = createGame({ width: 180, height: 100, seed: 5 });
  resize(game, 60, 120);
  for (const p of game.planets.filter((q) => !q.visited)) {
    assert.ok(p.baseX - p.swing >= p.orbit, "inside on the left");
    assert.ok(p.baseX + p.swing <= 60 - p.orbit, "inside on the right");
  }
});

test("stars per sector", () => {
  assert.equal(starsForSector(20), 3);
  assert.equal(starsForSector(30), 2);
  assert.equal(starsForSector(60), 1);
});
