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
  type OrbKind,
} from "./index";

function quiet(seed = 1): Game {
  const game = createGame({ width: 1000, height: 800, seed });
  game.orbs = [];
  game.spawnTimer = Infinity;
  game.timers = {
    power: Infinity,
    golden: Infinity,
    comet: Infinity,
    hunter: Infinity,
  };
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
    kind: "plain",
    warn: 0,
    life: Infinity,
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

function special(game: Game, kind: OrbKind, x: number, y: number, r: number) {
  const orb = orbAt(game, x, y, r);
  orb.kind = kind;
  return orb;
}

test("power-ups: magnet pulls food in, slow time slows orbs, a bubble takes one hit", () => {
  const game = quiet();
  const { player, unit } = game;
  const magnet = special(game, "power", player.x + player.r, player.y, unit);
  magnet.power = "magnet";
  let events = step(game, NOVA.STEP);
  assert.equal(events[0]?.type, "power");
  assert.ok(player.magnet > 0);
  const food = orbAt(game, player.x + 20 * unit, player.y, unit);
  const before = food.x;
  step(game, NOVA.STEP * 10);
  assert.ok(food.x < before, "the magnet pulled the snack closer");

  const slow = special(game, "power", player.x, player.y, unit);
  slow.power = "slow";
  step(game, NOVA.STEP);
  assert.ok(player.slow > 0);
  const drifter = orbAt(game, 100, 100, unit, 100, 0);
  step(game, 0.1);
  assert.ok(drifter.x - 100 < 100 * 0.1 * 0.5, "orbs crawl while time is slow");

  game.orbs = [];
  const bubble = special(game, "power", player.x, player.y, unit);
  bubble.power = "bubble";
  step(game, NOVA.STEP);
  assert.equal(player.bubble, true);
  orbAt(game, player.x + player.r, player.y, player.r * 2);
  events = step(game, NOVA.STEP);
  assert.equal(game.over, false, "the bubble saved the star");
  assert.ok(events.some((e) => e.type === "shatter"));
  assert.equal(player.bubble, false);
});

test("golden orbs run away, pay big and grow the star fast", () => {
  const game = quiet();
  const { player, unit } = game;
  const gold = special(
    game,
    "golden",
    player.x + 15 * unit,
    player.y,
    unit * 1.5,
  );
  step(game, 0.2);
  assert.ok(gold.x > player.x + 15 * unit, "it fled");
  const r = player.r;
  gold.x = player.x;
  gold.y = player.y;
  const events = step(game, NOVA.STEP);
  const golden = events.find((e) => e.type === "golden");
  assert.ok(golden && golden.points >= NOVA.POINTS_GOLDEN);
  assert.ok(player.r > r);
});

test("comets are announced before they move and always hurt", () => {
  const game = quiet();
  game.galaxy.number = 2;
  game.timers.comet = 0;
  const events = step(game, NOVA.STEP);
  const comet = events.find((e) => e.type === "comet");
  assert.ok(comet && comet.type === "comet");
  const { x } = comet.orb;
  step(game, NOVA.COMET_WARN / 2);
  assert.equal(comet.orb.x, x, "still waiting at the edge");
  assert.equal(isDanger(game, comet.orb), true);
  game.player.r = comet.orb.r * 3;
  assert.equal(isDanger(game, comet.orb), true, "even for a big star");
});

test("a full combo starts a fever that doubles points", () => {
  const game = quiet();
  const { player, unit } = game;
  let fever = false;
  for (let i = 0; i < NOVA.COMBO_MAX; i++) {
    orbAt(game, player.x, player.y, unit * 0.6);
    if (step(game, NOVA.STEP).some((e) => e.type === "fever")) fever = true;
  }
  assert.ok(fever);
  assert.ok(player.fever > 0);
});

test("specials arrive on their own during a long run", () => {
  const game = createGame({ width: 900, height: 700, seed: 7 });
  game.player.shield = Infinity;
  game.galaxy.number = 3;
  const kinds = new Set<string>();
  for (let i = 0; i < 120 * 40; i++) {
    step(game, NOVA.STEP);
    for (const o of game.orbs) kinds.add(o.kind);
  }
  for (const kind of ["power", "golden", "comet", "hunter"])
    assert.ok(kinds.has(kind), `${kind} appeared`);
});
