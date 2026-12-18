import assert from "node:assert/strict";
import { test } from "node:test";
import {
  beginCharge,
  createGame,
  previewReach,
  PULSAR,
  release,
  resize,
  spawnMeteor,
  starsForWave,
  step,
  waveSize,
  type Game,
  type PulsarEvent,
} from "./index";

/** A game with no wave running, so each test places its own meteors. */
function quiet(seed = 1): Game {
  const game = createGame({ width: 1000, height: 800, seed });
  game.wave.pause = Infinity;
  return game;
}

function run(game: Game, seconds: number): PulsarEvent[] {
  const events: PulsarEvent[] = [];
  for (let t = 0; t < seconds; t += PULSAR.STEP)
    events.push(...step(game, PULSAR.STEP));
  return events;
}

/** Places a meteor `units` away from the core, straight to the right. */
function at(
  game: Game,
  units: number,
  kind: Parameters<typeof spawnMeteor>[1] = "rock",
) {
  const m = spawnMeteor(game, kind, 0, units * game.unit);
  m.warn = 0;
  return m;
}

test("a meteor that reaches the core costs a shield, then there's a moment of grace", () => {
  const game = quiet();
  at(game, 20);
  at(game, 21);
  const events = run(game, 3);
  assert.equal(events.filter((e) => e.type === "hit").length, 1);
  assert.equal(game.shields, PULSAR.SHIELDS - 1);
  assert.equal(game.meteors.length, 0);
});

test("a tap sends a wave that shatters the meteor its edge passes and scores", () => {
  const game = quiet();
  at(game, 20);
  beginCharge(game);
  const wave = release(game);
  assert.ok(wave);
  assert.equal(game.energy, PULSAR.ENERGY_MAX - 1);
  const events = run(game, 0.5);
  const hit = events.find((e) => e.type === "break");
  assert.ok(hit && hit.type === "break" && hit.destroyed);
  assert.ok(game.stats.score > 0);
  assert.equal(game.shields, PULSAR.SHIELDS);
});

test("a wave only reaches so far: tap short, hold to charge further for two energy", () => {
  const game = quiet();
  at(game, 50);
  release(game);
  let events = run(game, 0.6);
  assert.ok(
    events.some((e) => e.type === "fizzle"),
    "the tap died out short",
  );
  assert.equal(game.streak, 0);

  const far = quiet();
  at(far, 55);
  beginCharge(far);
  run(far, PULSAR.CHARGE_TIME + 0.05);
  assert.ok(previewReach(far) >= PULSAR.WAVE_REACH_CHARGED * far.unit - 0.001);
  const wave = release(far);
  assert.ok(wave?.charged);
  assert.ok(far.energy < PULSAR.ENERGY_MAX - 1.5);
  events = run(far, 0.7);
  assert.ok(events.some((e) => e.type === "break"));
});

test("no energy, no wave", () => {
  const game = quiet();
  game.energy = 0.5;
  assert.equal(release(game), null);
});

test("several meteors caught by one wave make a multi, worth more each", () => {
  const game = quiet();
  for (const a of [0, 2, 4]) {
    const m = spawnMeteor(game, "rock", a, 25 * game.unit);
    m.warn = 0;
  }
  release(game);
  const events = run(game, 0.6);
  const breaks = events.filter((e) => e.type === "break");
  assert.equal(breaks.length, 3);
  const multi = events.find((e) => e.type === "multi");
  assert.ok(multi && multi.type === "multi" && multi.count === 3);
  assert.equal(game.stats.bestMulti, 3);
});

test("catching a meteor right at the core is a clutch", () => {
  const game = quiet();
  at(game, PULSAR.CORE_RADIUS + 4);
  release(game);
  const events = run(game, 0.2);
  const hit = events.find((e) => e.type === "break");
  assert.ok(hit && hit.type === "break" && hit.clutch);
  assert.equal(game.stats.clutches, 1);
});

test("a boulder takes two waves, and the second splits it into rocks", () => {
  const game = quiet();
  const boulder = at(game, 24, "boulder");
  release(game);
  let events = run(game, 0.25);
  assert.ok(events.some((e) => e.type === "break" && !e.destroyed));
  assert.equal(boulder.hp, 1);
  release(game);
  events = run(game, 0.3);
  assert.ok(events.some((e) => e.type === "break" && e.destroyed));
  assert.equal(game.meteors.filter((m) => m.kind === "rock").length, 2);
});

test("a charged wave breaks a boulder in one go", () => {
  const game = quiet();
  at(game, 40, "boulder");
  beginCharge(game);
  run(game, PULSAR.CHARGE_TIME + 0.05);
  release(game);
  const events = run(game, 0.5);
  assert.ok(events.some((e) => e.type === "break" && e.destroyed));
});

test("streaks wait for their warning before they fly", () => {
  const game = quiet();
  const streak = spawnMeteor(game, "streak");
  const { x } = streak;
  run(game, 0.4);
  assert.equal(streak.x, x);
  run(game, 0.8);
  assert.notEqual(streak.x, x);
});

test("gold refills energy", () => {
  const game = quiet();
  at(game, 22, "gold");
  release(game);
  game.energy = 0;
  run(game, 0.3);
  assert.equal(Math.round(game.energy), PULSAR.ENERGY_MAX);
});

test("clearing a wave starts a faster, bigger one; a wave with no hits is perfect", () => {
  const game = createGame({ width: 900, height: 900, seed: 3 });
  game.wave.toSpawn = 1;
  game.wave.pause = 0;
  const events: PulsarEvent[] = [];
  for (
    let i = 0;
    i < 120 * 10 && !events.some((e) => e.type === "waveClear");
    i++
  ) {
    // Fire whenever a meteor comes into reach.
    const close = game.meteors.some(
      (m) => Math.hypot(m.x - game.cx, m.y - game.cy) < 22 * game.unit,
    );
    if (close && game.waves.length === 0) release(game);
    events.push(...step(game, PULSAR.STEP));
  }
  const clear = events.find((e) => e.type === "waveClear");
  assert.ok(clear && clear.type === "waveClear" && clear.perfect);
  assert.equal(game.wave.number, 2);
  assert.equal(game.wave.toSpawn, waveSize(2));
  assert.ok(waveSize(2) > waveSize(1));
});

test("three hits end the run", () => {
  const game = quiet();
  const events: PulsarEvent[] = [];
  for (let i = 0; i < 3; i++) {
    at(game, 12);
    events.push(...run(game, 1.6));
  }
  assert.equal(game.over, true);
  assert.ok(events.some((e) => e.type === "over"));
  assert.deepEqual(step(game, PULSAR.STEP), []);
});

test("the same seed replays the same run", () => {
  const play = () => {
    const game = createGame({ width: 800, height: 600, seed: 9 });
    for (let i = 0; i < 120 * 20; i++) {
      if (i % 90 === 0) release(game);
      step(game, PULSAR.STEP);
    }
    return game.stats;
  };
  assert.deepEqual(play(), play());
});

test("resizing keeps meteors where they were relative to the core", () => {
  const game = quiet();
  const m = at(game, 30);
  resize(game, 500, 400);
  assert.ok(
    Math.abs(Math.hypot(m.x - game.cx, m.y - game.cy) - 30 * game.unit) < 1e-6,
  );
});

test("stars for a wave follow the shields it cost", () => {
  assert.equal(starsForWave(0), 3);
  assert.equal(starsForWave(1), 2);
  assert.equal(starsForWave(2), 1);
});
