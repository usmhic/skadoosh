import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createGame,
  isDanger,
  novaProgress,
  NOVA,
  NO_INPUT,
  resize,
  starsForClear,
  step,
  type Game,
  type Orb,
} from "./index";

function quiet(seed = 1): Game {
  const game = createGame({ width: 1000, height: 800, seed });
  game.orbs = [];
  game.spawnTimer = Infinity;
  game.player.shield = 0;
  return game;
}

function orbAt(
  game: Game,
  x: number,
  y: number,
  r: number,
  vx = 0,
  vy = 0,
): Orb {
  const orb: Orb = {
    id: game.nextId++,
    x,
    y,
    vx,
    vy,
    r,
    hue: 0,
    grazed: false,
  };
  game.orbs.push(orb);
  return orb;
}

test("a new game starts calm: star centred, shielded, food nearby, nothing touching", () => {
  const game = createGame({ width: 400, height: 800, seed: 7 });
  assert.equal(game.player.x, 200);
  assert.ok(game.player.shield > 0);
  assert.ok(game.orbs.length >= 13);
  assert.ok(game.orbs.some((o) => !isDanger(game, o)));
  for (const o of game.orbs) {
    const gap =
      Math.hypot(o.x - game.player.x, o.y - game.player.y) -
      o.r -
      game.player.r;
    if (isDanger(game, o)) assert.ok(gap > 0, "no danger starts on the star");
  }
});

test("swallowing a smaller orb grows the star, scores and starts a combo", () => {
  const game = quiet();
  const r0 = game.player.r;
  orbAt(game, game.player.x + 1, game.player.y, r0 * 0.5);
  const events = step(game, NOVA.STEP);
  assert.equal(events[0]?.type, "eat");
  assert.ok(game.player.r > r0);
  assert.equal(game.orbs.length, 0);
  assert.equal(game.combo, 1);
  assert.equal(game.stats.score, NOVA.POINTS_EAT);
});

test("quick swallows build a combo that multiplies points", () => {
  const game = quiet();
  for (let i = 0; i < 3; i++) {
    orbAt(game, game.player.x, game.player.y, game.player.r * 0.3);
    step(game, 0.2);
  }
  assert.equal(game.combo, 3);
  assert.equal(game.stats.score, NOVA.POINTS_EAT * (1 + 2 + 3));
  // A pause breaks it.
  step(game, NOVA.COMBO_WINDOW + 0.1);
  orbAt(game, game.player.x, game.player.y, game.player.r * 0.3);
  step(game, NOVA.STEP);
  assert.equal(game.combo, 1);
});

test("touching a bigger orb ends the run, but the shield protects a new star", () => {
  const game = quiet();
  orbAt(game, game.player.x + game.player.r, game.player.y, game.player.r * 2);
  game.player.shield = 1;
  assert.deepEqual(step(game, NOVA.STEP), []);
  assert.equal(game.over, false);
  game.player.shield = 0;
  const events = step(game, NOVA.STEP);
  assert.equal(events[0]?.type, "death");
  assert.equal(game.over, true);
  assert.deepEqual(step(game, NOVA.STEP), [], "a finished run doesn't move");
});

test("the hitbox forgives a graze, and a graze that passes counts as a near miss", () => {
  const game = quiet();
  const { x, y, r } = game.player;
  const big = r * 2;
  // Edges overlap slightly, inside the forgiving margin, moving away.
  const orb = orbAt(game, x + (r + big) * 0.9, y, big, 30 * game.unit, 0);
  const events = step(game, NOVA.STEP);
  assert.equal(game.over, false);
  assert.equal(events[0]?.type, "nearMiss");
  assert.equal(game.stats.nearMisses, 1);
  assert.ok(orb.grazed);
  assert.equal(step(game, NOVA.STEP).length, 0, "counted once per orb");
});

test("reaching the supernova size clears the field and starts a faster galaxy", () => {
  const game = quiet();
  game.player.r = NOVA.NOVA_RADIUS * game.unit - 0.01;
  orbAt(game, game.player.x, game.player.y, game.player.r * 0.6);
  orbAt(game, 50, 50, game.player.r * 2, 10, 0);
  const events = step(game, NOVA.STEP);
  const nova = events.find((e) => e.type === "supernova");
  assert.ok(nova && nova.type === "supernova");
  assert.equal(nova.galaxy, 1);
  assert.equal(nova.cleared.length, 1);
  assert.equal(game.galaxy.number, 2);
  assert.equal(game.player.r, NOVA.START_RADIUS * game.unit);
  assert.ok(game.player.shield > 0);
  assert.equal(game.stats.cleared.length, 1);
  assert.ok(
    game.orbs.every((o) => !isDanger(game, o)),
    "the new galaxy opens with snacks only",
  );
  assert.equal(novaProgress(game), 0);
});

test("the star follows the pointer and stays inside the arena", () => {
  const game = quiet();
  for (let i = 0; i < 240; i++)
    step(game, NOVA.STEP, {
      target: { x: 5000, y: -5000 },
      keys: { x: 0, y: 0 },
    });
  assert.equal(game.player.x, game.width - game.player.r);
  assert.equal(game.player.y, game.player.r);
  for (let i = 0; i < 240; i++)
    step(game, NOVA.STEP, { target: null, keys: { x: -1, y: 1 } });
  assert.ok(game.player.x < game.width / 2);
});

test("the same seed and input replay the same run", () => {
  const play = () => {
    const game = createGame({ width: 600, height: 900, seed: 99 });
    for (let i = 0; i < 120 * 20 && !game.over; i++)
      step(game, NOVA.STEP, {
        target: { x: 300 + Math.sin(i / 50) * 200, y: 450 },
        keys: { x: 0, y: 0 },
      });
    return JSON.stringify(game.stats) + game.orbs.length;
  };
  assert.equal(play(), play());
});

test("the field never runs out of food over a long run", () => {
  const game = createGame({ width: 800, height: 600, seed: 3 });
  game.player.shield = Infinity; // an invincible star, to watch the field
  for (let i = 0; i < 120 * 90; i++) {
    step(game, NOVA.STEP, NO_INPUT);
    if (i > 240 && i % 120 === 0)
      assert.ok(
        game.orbs.some((o) => !isDanger(game, o)),
        `food at ${i / 120}s`,
      );
  }
});

test("resizing keeps everything in proportion", () => {
  const game = quiet();
  const ratio = game.player.r / game.unit;
  resize(game, 500, 400);
  assert.equal(game.unit, 4);
  assert.ok(Math.abs(game.player.r / game.unit - ratio) < 1e-9);
  assert.equal(game.player.x, 250);
});

test("quicker galaxy clears earn more stars", () => {
  assert.equal(starsForClear(20), 3);
  assert.equal(starsForClear(60), 2);
  assert.equal(starsForClear(200), 1);
});
