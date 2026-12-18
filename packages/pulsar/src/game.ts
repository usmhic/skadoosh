import { createRandom, type Random } from "./random";

/**
 * Pulsar. You are a pulsar at the heart of a small galaxy, and meteors fall toward you from every
 * side. Tap to send out a shockwave: any meteor its edge passes through shatters. Hold first to
 * charge a wider wave that costs more energy. Let a meteor through and you lose a shield; lose
 * three and the run is over. Clear a wave and the next one comes faster.
 *
 * The timing is the game: one wave can catch several meteors at once if you wait for them to line
 * up at the same distance, and catching one right at the core pays a clutch bonus. Sizes and
 * speeds are in units of one hundredth of the arena's shorter side, like Nova Rush.
 */

export const PULSAR = {
  STEP: 1 / 120,
  CORE_RADIUS: 7,
  SHIELDS: 3,
  /** Energy pips: a tap costs one, a full charge two. */
  ENERGY_MAX: 3,
  /** Seconds to refill one pip. */
  ENERGY_REGEN: 0.85,
  /** How fast a wave's edge travels, units per second. */
  WAVE_SPEED: 115,
  /** A tap's wave dies out here; a full charge reaches further. */
  WAVE_REACH: 32,
  WAVE_REACH_CHARGED: 66,
  /** Half the thickness of a wave's edge, in units. */
  WAVE_EDGE: 3,
  /** Seconds of holding for a full charge. */
  CHARGE_TIME: 0.8,
  /** A meteor caught this close to the core earns a clutch bonus. */
  CLUTCH_RANGE: 9,
  /** Seconds between waves. */
  WAVE_BREAK: 1.8,
  /** Each wave is this much faster than the one before. */
  WAVE_SPEEDUP: 1.09,
  /** After a hit, seconds before the core can be hit again. */
  GRACE: 1,
  POINTS_HIT: 10,
  POINTS_CLUTCH: 30,
  POINTS_GOLD: 80,
  POINTS_PERFECT: 300,
} as const;

/**
 * Rocks break in one hit. Boulders are slow and take two, and the second splits them into two
 * rocks. Streaks are fast and announced by a line before they fly. Gold refills your energy and
 * pays well, but spirals in, so it's harder to catch.
 */
export type MeteorKind = "rock" | "boulder" | "streak" | "gold";

export interface Meteor {
  id: number;
  kind: MeteorKind;
  x: number;
  y: number;
  /** Speed toward the core, units per second (scaled to pixels with the game's unit). */
  speed: number;
  /** Gold spirals: sideways speed in radians per second. */
  spin: number;
  r: number;
  hp: number;
  /** Streaks: seconds of warning left before they move. */
  warn: number;
  /** Ids of waves that already struck this meteor. */
  struck: number[];
}

export interface Wave {
  id: number;
  r: number;
  reach: number;
  /** Meteors this wave has caught so far. */
  caught: number;
  charged: boolean;
}

export type PulsarEvent =
  | { type: "pulse"; wave: Wave }
  | {
      type: "break";
      x: number;
      y: number;
      kind: MeteorKind;
      r: number;
      points: number;
      /** Which catch this is for its wave: 1, 2, 3... */
      chain: number;
      clutch: boolean;
      destroyed: boolean;
    }
  | { type: "fizzle"; wave: Wave }
  | { type: "multi"; wave: Wave; count: number; points: number }
  | { type: "hit"; x: number; y: number; shields: number }
  | {
      type: "waveClear";
      wave: number;
      lost: number;
      perfect: boolean;
      points: number;
      seconds: number;
    }
  | { type: "waveStart"; wave: number }
  | { type: "over" };

export interface RunStats {
  score: number;
  /** Waves cleared, with how many shields each cost. */
  cleared: Array<{ wave: number; lost: number; seconds: number }>;
  broken: number;
  clutches: number;
  bestMulti: number;
  seconds: number;
}

export interface Game {
  width: number;
  height: number;
  unit: number;
  cx: number;
  cy: number;
  time: number;
  shields: number;
  grace: number;
  energy: number;
  /** 0..1 while the player holds to charge; null when not holding. */
  charge: number | null;
  streak: number;
  meteors: Meteor[];
  waves: Wave[];
  wave: {
    number: number;
    toSpawn: number;
    spawnTimer: number;
    lost: number;
    startedAt: number;
    /** Seconds of break left before this wave starts spawning. */
    pause: number;
  };
  over: boolean;
  stats: RunStats;
  rng: Random;
  nextId: number;
}

export function createGame({
  width,
  height,
  seed = Date.now(),
}: {
  width: number;
  height: number;
  seed?: number;
}): Game {
  const unit = unitFor(width, height);
  return {
    width,
    height,
    unit,
    cx: width / 2,
    cy: height / 2,
    time: 0,
    shields: PULSAR.SHIELDS,
    grace: 0,
    energy: PULSAR.ENERGY_MAX,
    charge: null,
    streak: 0,
    meteors: [],
    waves: [],
    wave: newWave(1, 0, 0.5),
    over: false,
    stats: {
      score: 0,
      cleared: [],
      broken: 0,
      clutches: 0,
      bestMulti: 0,
      seconds: 0,
    },
    rng: createRandom(seed),
    nextId: 1,
  };
}

function newWave(number: number, now: number, pause: number): Game["wave"] {
  return {
    number,
    toSpawn: waveSize(number),
    spawnTimer: 0,
    lost: 0,
    startedAt: now + pause,
    pause,
  };
}

/** How many meteors a wave sends. */
export function waveSize(wave: number): number {
  return 7 + wave * 3;
}

function speedFactor(game: Game): number {
  return Math.pow(PULSAR.WAVE_SPEEDUP, game.wave.number - 1);
}

/** Keeps the game centred and in proportion after a resize or rotation. */
export function resize(game: Game, width: number, height: number): void {
  const unit = unitFor(width, height);
  const k = unit / game.unit;
  const cx = width / 2;
  const cy = height / 2;
  for (const m of game.meteors) {
    m.x = cx + (m.x - game.cx) * k;
    m.y = cy + (m.y - game.cy) * k;
  }
  game.width = width;
  game.height = height;
  game.unit = unit;
  game.cx = cx;
  game.cy = cy;
}

/** Start holding: the next wave charges while held. */
export function beginCharge(game: Game): void {
  if (game.over) return;
  game.charge = 0;
}

/** Release: send a wave if there's energy for it. Returns the wave, or null when out of energy. */
export function release(game: Game): Wave | null {
  const charge = game.charge ?? 0;
  game.charge = null;
  if (game.over || game.energy < 1) return null;
  const charged = charge >= 1 && game.energy >= 2;
  game.energy -= charged ? 2 : 1;
  // A partial hold reaches part of the way between a tap and a full charge.
  const reachUnits =
    PULSAR.WAVE_REACH +
    (PULSAR.WAVE_REACH_CHARGED - PULSAR.WAVE_REACH) *
      (charged ? 1 : Math.min(0.6, charge * 0.6));
  const wave: Wave = {
    id: game.nextId++,
    r: PULSAR.CORE_RADIUS * game.unit,
    reach: reachUnits * game.unit,
    caught: 0,
    charged,
  };
  game.waves.push(wave);
  return wave;
}

/** How far the next wave would reach right now, in pixels: shown while charging. */
export function previewReach(game: Game): number {
  const charge = game.charge ?? 0;
  const full = charge >= 1 && game.energy >= 2;
  return (
    (PULSAR.WAVE_REACH +
      (PULSAR.WAVE_REACH_CHARGED - PULSAR.WAVE_REACH) *
        (full ? 1 : Math.min(0.6, charge * 0.6))) *
    game.unit
  );
}

/** Just outside the screen's edge in that direction, so a bug is in view almost at once. */
function spawnRadius(game: Game, angle: number): number {
  const c = Math.abs(Math.cos(angle));
  const s = Math.abs(Math.sin(angle));
  const toEdge = Math.min(
    c > 1e-6 ? game.width / 2 / c : Infinity,
    s > 1e-6 ? game.height / 2 / s : Infinity,
  );
  return toEdge + 4 * game.unit;
}

function pickKind(game: Game): MeteorKind {
  const n = game.wave.number;
  const roll = game.rng.next();
  if (n >= 2 && roll < 0.06) return "gold";
  if (n >= 3 && roll < 0.2) return "streak";
  if (n >= 2 && roll < 0.38) return "boulder";
  return "rock";
}

export function spawnMeteor(
  game: Game,
  kind: MeteorKind = pickKind(game),
  angle = game.rng.range(0, Math.PI * 2),
  distance = spawnRadius(game, angle),
): Meteor {
  const sf = speedFactor(game);
  const meteor: Meteor = {
    id: game.nextId++,
    kind,
    x: game.cx + Math.cos(angle) * distance,
    y: game.cy + Math.sin(angle) * distance,
    speed:
      (kind === "boulder"
        ? 9
        : kind === "streak"
          ? 36
          : kind === "gold"
            ? 12
            : game.rng.range(12, 16)) * sf,
    spin: kind === "gold" ? (game.rng.next() < 0.5 ? -1 : 1) * 0.5 : 0,
    r:
      (kind === "boulder"
        ? 5.4
        : kind === "streak"
          ? 2.4
          : kind === "gold"
            ? 3.2
            : game.rng.range(2.9, 3.7)) * game.unit,
    hp: kind === "boulder" ? 2 : 1,
    warn: kind === "streak" ? 0.9 : 0,
    struck: [],
  };
  game.meteors.push(meteor);
  return meteor;
}

/** Advances the game by `dt` seconds. */
export function step(game: Game, dt: number): PulsarEvent[] {
  if (game.over) return [];
  const events: PulsarEvent[] = [];
  const { unit, cx, cy } = game;
  game.time += dt;
  game.stats.seconds = game.time;
  game.grace = Math.max(0, game.grace - dt);
  game.energy = Math.min(
    PULSAR.ENERGY_MAX,
    game.energy + dt / PULSAR.ENERGY_REGEN,
  );
  if (game.charge !== null)
    game.charge = Math.min(1, game.charge + dt / PULSAR.CHARGE_TIME);

  // Waves spread out; one that dies having caught nothing breaks the streak.
  for (const wave of game.waves) wave.r += PULSAR.WAVE_SPEED * unit * dt;
  game.waves = game.waves.filter((wave) => {
    if (wave.r < wave.reach) return true;
    if (wave.caught === 0) {
      game.streak = 0;
      events.push({ type: "fizzle", wave });
    } else if (wave.caught >= 2) {
      const points =
        PULSAR.POINTS_HIT * wave.caught * wave.caught * game.wave.number;
      game.stats.score += points;
      game.stats.bestMulti = Math.max(game.stats.bestMulti, wave.caught);
      events.push({ type: "multi", wave, count: wave.caught, points });
    }
    return false;
  });

  // Meteors fall inward; gold spirals.
  const core = PULSAR.CORE_RADIUS * unit;
  const survivors: Meteor[] = [];
  for (const m of game.meteors) {
    if (m.warn > 0) {
      m.warn -= dt;
      survivors.push(m);
      continue;
    }
    const dx = m.x - cx;
    const dy = m.y - cy;
    const d = Math.hypot(dx, dy) || 1;
    let angle = Math.atan2(dy, dx);
    const nd = d - m.speed * unit * dt;
    if (m.spin) angle += m.spin * dt * Math.min(2, (40 * unit) / d);
    m.x = cx + Math.cos(angle) * nd;
    m.y = cy + Math.sin(angle) * nd;

    // Struck by a wave's edge?
    let gone = false;
    for (const wave of game.waves) {
      if (m.struck.includes(wave.id)) continue;
      if (Math.abs(nd - wave.r) > PULSAR.WAVE_EDGE * unit + m.r) continue;
      m.struck.push(wave.id);
      wave.caught += 1;
      m.hp -= wave.charged ? 2 : 1;
      const destroyed = m.hp <= 0;
      const clutch = nd < (PULSAR.CORE_RADIUS + PULSAR.CLUTCH_RANGE) * unit;
      game.streak += 1;
      const streakBonus = 1 + Math.min(8, game.streak - 1) * 0.25;
      let points = Math.round(
        PULSAR.POINTS_HIT * wave.caught * game.wave.number * streakBonus,
      );
      if (clutch) {
        points += PULSAR.POINTS_CLUTCH * game.wave.number;
        game.stats.clutches += 1;
      }
      if (m.kind === "gold") {
        points += PULSAR.POINTS_GOLD * game.wave.number;
        game.energy = PULSAR.ENERGY_MAX;
      }
      game.stats.score += points;
      events.push({
        type: "break",
        x: m.x,
        y: m.y,
        kind: m.kind,
        r: m.r,
        points,
        chain: wave.caught,
        clutch,
        destroyed,
      });
      if (destroyed) {
        game.stats.broken += 1;
        if (m.kind === "boulder") {
          // Splits into two rocks, flung a little outward to either side.
          for (const side of [-0.5, 0.5]) {
            const rock = spawnMeteor(game, "rock", angle + side, nd + 6 * unit);
            rock.struck.push(wave.id);
            rock.speed *= 0.8;
          }
        }
        gone = true;
        break;
      }
      // A cracked boulder slows a little.
      m.speed *= 0.75;
      m.r *= 0.8;
    }
    if (gone) continue;

    if (nd <= core + m.r * 0.6) {
      // It got through.
      if (game.grace <= 0) {
        game.shields -= 1;
        game.wave.lost += 1;
        game.grace = PULSAR.GRACE;
        game.streak = 0;
        events.push({ type: "hit", x: m.x, y: m.y, shields: game.shields });
      }
      continue;
    }
    survivors.push(m);
  }
  // Rocks split off a boulder join the list during the loop and are moved like any other, so
  // the survivors already include them.
  game.meteors = survivors;

  if (game.shields <= 0) {
    game.over = true;
    events.push({ type: "over" });
    return events;
  }

  // Waves of meteors: spawn this wave's share, then wait for the field to clear.
  const w = game.wave;
  if (w.pause > 0) {
    w.pause -= dt;
    if (w.pause <= 0) events.push({ type: "waveStart", wave: w.number });
    return events;
  }
  if (w.toSpawn > 0) {
    w.spawnTimer -= dt;
    if (w.spawnTimer <= 0) {
      spawnMeteor(game);
      w.toSpawn -= 1;
      const gap = Math.max(0.32, 1.35 * Math.pow(0.9, w.number - 1));
      w.spawnTimer = gap * game.rng.range(0.6, 1.3);
    }
  } else if (game.meteors.length === 0) {
    const seconds = game.time - w.startedAt;
    const perfect = w.lost === 0;
    const points = perfect ? PULSAR.POINTS_PERFECT * w.number : 0;
    game.stats.score += points;
    game.stats.cleared.push({ wave: w.number, lost: w.lost, seconds });
    events.push({
      type: "waveClear",
      wave: w.number,
      lost: w.lost,
      perfect,
      points,
      seconds,
    });
    game.energy = PULSAR.ENERGY_MAX;
    game.wave = newWave(w.number + 1, game.time, PULSAR.WAVE_BREAK);
  }
  return events;
}

/** Stars for clearing a wave: fewer shields lost earns more. */
export function starsForWave(lost: number): 1 | 2 | 3 {
  if (lost === 0) return 3;
  if (lost === 1) return 2;
  return 1;
}

/**
 * Pixels in one unit: a hundredth of the short side, but no less than a 160th of the long side,
 * so a tall phone gets creatures big enough to read instead of specks in a long empty column.
 */
export function unitFor(width: number, height: number): number {
  return Math.max(Math.min(width, height) / 100, Math.max(width, height) / 160);
}
