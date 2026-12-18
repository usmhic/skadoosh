import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createGame,
  createRandom,
  makeLevel,
  planetAt,
  pullVelocity,
  shoot,
  simulate,
  starsForShots,
  step,
  WORMHOLE,
  type Game,
  type Level,
  type WormholeEvent,
} from "./index";

function run(game: Game, seconds: number): WormholeEvent[] {
  const events: WormholeEvent[] = [];
  for (let t = 0; t < seconds && game.state !== "over"; t += WORMHOLE.STEP)
    events.push(...step(game, WORMHOLE.STEP));
  return events;
}

/** A level with nothing in the way: the hole straight above the start. */
function openLevel(): Level {
  return {
    number: 1,
    start: { x: 50, y: 88 },
    hole: { x: 50, y: 20 },
    planets: [],
    dust: [],
    preview: 0.5,
    solution: { vx: 0, vy: -60 },
  };
}

test("every level can be won with the shot it was checked with", () => {
  const rng = createRandom(3);
  for (let n = 1; n <= 12; n++) {
    const level = makeLevel(n, rng);
    assert.equal(level.number, n);
    const shot = simulate(level, level.solution.vx, level.solution.vy);
    assert.equal(shot.outcome, "sink", `level ${n}`);
    assert.equal(level.dust.length, 2);
  }
});

test("from level 2, aiming straight at the wormhole doesn't go in", () => {
  const rng = createRandom(4);
  for (let n = 2; n <= 8; n++) {
    const level = makeLevel(n, rng);
    const dx = level.hole.x - level.start.x;
    const dy = level.hole.y - level.start.y;
    const d = Math.hypot(dx, dy);
    for (let s = WORMHOLE.SPEED_MIN; s <= WORMHOLE.SPEED_MAX; s += 7)
      assert.notEqual(
        simulate(level, (dx / d) * s, (dy / d) * s).outcome,
        "sink",
      );
  }
});

test("levels get more planets, and some start to move", () => {
  const rng = createRandom(5);
  const early = makeLevel(1, rng);
  assert.equal(early.planets.length, 1);
  let moving = 0;
  let most = 0;
  for (let i = 0; i < 6; i++) {
    const late = makeLevel(10, rng);
    most = Math.max(most, late.planets.length);
    moving += late.planets.filter((p) => p.orbit).length;
  }
  assert.ok(most >= 3);
  assert.ok(moving > 0);
});

test("gravity bends the path towards a planet", () => {
  const level = openLevel();
  const straight = simulate(level, 0, -40, 0.6).path.at(-1)!;
  level.planets = [{ x: 62, y: 60, r: 4, mass: 40 }];
  level.hole = { x: 50, y: -100 };
  const bent = simulate(level, 0, -40, 0.6).path.at(-1)!;
  assert.ok(bent[0] > straight[0] + 0.5, "pulled right, towards the planet");
});

test("a pull back fires the other way, faster the further it is drawn", () => {
  const a = pullVelocity(0, 10);
  const b = pullVelocity(0, 30);
  assert.ok(a.vy < 0 && b.vy < 0);
  assert.ok(Math.abs(b.vy) > Math.abs(a.vy));
  assert.ok(Math.abs(pullVelocity(0, 300).vy) <= WORMHOLE.SPEED_MAX + 1e-9);
});

test("a hole in one scores double, gives a comet back and opens the next level", () => {
  const game = createGame({ seed: 1 });
  game.comets = 4;
  game.level = openLevel();
  assert.ok(shoot(game, 0, -60));
  assert.equal(shoot(game, 0, -60), false, "one comet at a time");
  const events = run(game, 3);
  const sink = events.find((e) => e.type === "sink");
  assert.ok(sink && sink.type === "sink");
  assert.equal(sink.holeInOne, true);
  assert.equal(sink.stars, 3);
  assert.equal(game.comets, 5);
  assert.ok(events.some((e) => e.type === "level" && e.number === 2));
  assert.equal(game.state, "aim");
  assert.equal(game.shots, 0);
});

test("a miss costs a comet and the level stays", () => {
  const game = createGame({ seed: 2 });
  game.level = openLevel();
  shoot(game, 60, 0);
  const events = run(game, 6);
  assert.ok(events.some((e) => e.type === "lost"));
  assert.equal(game.comets, WORMHOLE.COMETS - 1);
  assert.equal(game.state, "aim");
  assert.equal(game.level.number, 1);
});

test("hitting a planet is a crash", () => {
  const game = createGame({ seed: 2 });
  game.level = { ...openLevel(), planets: [{ x: 50, y: 60, r: 5, mass: 1 }] };
  shoot(game, 0, -60);
  const events = run(game, 2);
  assert.ok(events.some((e) => e.type === "crash"));
});

test("a second-shot sink pays less and earns two stars", () => {
  const game = createGame({ seed: 3 });
  game.level = openLevel();
  shoot(game, 60, 0);
  run(game, 6);
  shoot(game, 0, -60);
  const sink = run(game, 3).find((e) => e.type === "sink");
  assert.ok(sink && sink.type === "sink");
  assert.equal(sink.holeInOne, false);
  assert.equal(sink.stars, 2);
});

test("stardust on the path is collected once", () => {
  const game = createGame({ seed: 4 });
  game.level = { ...openLevel(), dust: [{ x: 50, y: 50, taken: false }] };
  shoot(game, 0, -60);
  const events = run(game, 3);
  assert.equal(events.filter((e) => e.type === "dust").length, 1);
  assert.equal(game.stats.dust, 1);
});

test("running out of comets ends the run", () => {
  const game = createGame({ seed: 5 });
  game.level = openLevel();
  const events: WormholeEvent[] = [];
  for (let i = 0; i < WORMHOLE.COMETS; i++) {
    shoot(game, 60, 0);
    events.push(...run(game, 7));
  }
  assert.ok(events.some((e) => e.type === "over"));
  assert.equal(game.state, "over");
  assert.equal(shoot(game, 0, -60), false);
});

test("moving planets follow their orbit", () => {
  const p = {
    x: 0,
    y: 0,
    r: 4,
    mass: 16,
    orbit: { cx: 50, cy: 50, radius: 5, speed: 1, phase: 0 },
  };
  const a = planetAt(p, 0);
  const b = planetAt(p, Math.PI / 2);
  assert.ok(Math.abs(a.x - 55) < 1e-9);
  assert.ok(Math.abs(b.y - 55) < 1e-9);
});

test("same seed, same levels", () => {
  const a = createGame({ seed: 9 });
  const b = createGame({ seed: 9 });
  assert.deepEqual(a.level, b.level);
});

test("stars by shots", () => {
  assert.equal(starsForShots(1), 3);
  assert.equal(starsForShots(2), 2);
  assert.equal(starsForShots(4), 1);
});
