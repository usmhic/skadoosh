import { createRandom, type Random } from "./random";

/**
 * Nova Rush. You are a small star. Swallow orbs smaller than you to grow, dodge the bigger ones,
 * and once you're big enough you go supernova: the screen clears in a burst of light and you're
 * reborn small in a faster galaxy.
 *
 * All sizes and speeds are in "units" of one hundredth of the arena's shorter side, so the game
 * plays the same on a phone and a wide monitor. The engine is pure: the web app feeds it input
 * and a fixed time step, and draws whatever it returns.
 */

export const NOVA = {
  /** The simulation step the renderer should use, in seconds. */
  STEP: 1 / 120,
  START_RADIUS: 2.4,
  /** Reach this radius to go supernova. */
  NOVA_RADIUS: 7.2,
  /** Share of a swallowed orb's area that becomes yours. */
  EAT_GAIN: 0.42,
  /** Bigger orbs only hit when this close (a slightly forgiving hitbox). */
  HIT_FORGIVENESS: 0.8,
  /** A bigger orb that passes within this gap without hitting counts as a near miss. */
  NEAR_MISS_GAP: 1.6,
  /** Swallows within this many seconds of each other build a combo. */
  COMBO_WINDOW: 1.4,
  COMBO_MAX: 8,
  /** Seconds of shield after a rebirth. */
  SHIELD: 1.6,
  MAX_SPEED: 95,
  /** How briskly the star closes on where you point (per second). */
  FOLLOW: 11,
  KEY_SPEED: 70,
  /** Each galaxy is this much faster and busier than the one before. */
  GALAXY_SPEEDUP: 1.16,
  POINTS_EAT: 10,
  POINTS_NEAR_MISS: 40,
  POINTS_SUPERNOVA: 500,
} as const;

export interface Vec {
  x: number;
  y: number;
}

export interface Orb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** Colour slot 0..4, picked from the galaxy's palette by the renderer. */
  hue: number;
  /** Set once a near miss has been counted for this orb. */
  grazed: boolean;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  shield: number;
}

export type NovaEvent =
  | {
      type: "eat";
      x: number;
      y: number;
      r: number;
      hue: number;
      combo: number;
      points: number;
    }
  | { type: "nearMiss"; x: number; y: number; points: number }
  | {
      type: "supernova";
      x: number;
      y: number;
      galaxy: number;
      points: number;
      cleared: Orb[];
      seconds: number;
    }
  | { type: "death"; x: number; y: number; by: Orb };

export interface Galaxy {
  number: number;
  startedAt: number;
}

export interface RunStats {
  score: number;
  /** Galaxies cleared by going supernova, with how long each took. */
  cleared: Array<{ galaxy: number; seconds: number }>;
  eaten: number;
  nearMisses: number;
  bestCombo: number;
  seconds: number;
}

export interface Game {
  width: number;
  height: number;
  unit: number;
  time: number;
  player: Player;
  orbs: Orb[];
  galaxy: Galaxy;
  combo: number;
  lastEatAt: number;
  over: boolean;
  stats: RunStats;
  rng: Random;
  nextId: number;
  spawnTimer: number;
}

export interface Input {
  /** Where the star should head, in arena pixels, or null to coast. */
  target: Vec | null;
  /** Keyboard steering, each -1..1. */
  keys: Vec;
}

export const NO_INPUT: Input = { target: null, keys: { x: 0, y: 0 } };

export function createGame({
  width,
  height,
  seed = Date.now(),
}: {
  width: number;
  height: number;
  seed?: number;
}): Game {
  const unit = Math.min(width, height) / 100;
  const game: Game = {
    width,
    height,
    unit,
    time: 0,
    player: {
      x: width / 2,
      y: height / 2,
      vx: 0,
      vy: 0,
      r: NOVA.START_RADIUS * unit,
      shield: NOVA.SHIELD,
    },
    orbs: [],
    galaxy: { number: 1, startedAt: 0 },
    combo: 0,
    lastEatAt: -Infinity,
    over: false,
    stats: {
      score: 0,
      cleared: [],
      eaten: 0,
      nearMisses: 0,
      bestCombo: 0,
      seconds: 0,
    },
    rng: createRandom(seed),
    nextId: 1,
    spawnTimer: 0,
  };
  // Start with a calm field: a few snacks close by, the dangers further out.
  for (let i = 0; i < targetOrbCount(game); i++)
    spawnOrb(game, i < 6 ? "snack" : undefined, true);
  return game;
}

/** Keeps the game on screen after a resize or rotation, scaling everything with the arena. */
export function resize(game: Game, width: number, height: number): void {
  const unit = Math.min(width, height) / 100;
  const k = unit / game.unit;
  const sx = width / game.width;
  const sy = height / game.height;
  game.player.x *= sx;
  game.player.y *= sy;
  game.player.r *= k;
  for (const orb of game.orbs) {
    orb.x *= sx;
    orb.y *= sy;
    orb.r *= k;
    orb.vx *= k;
    orb.vy *= k;
  }
  game.width = width;
  game.height = height;
  game.unit = unit;
}

/** 0..1: how close the star is to going supernova. */
export function novaProgress(game: Game): number {
  const start = NOVA.START_RADIUS * game.unit;
  const goal = NOVA.NOVA_RADIUS * game.unit;
  return Math.max(0, Math.min(1, (game.player.r - start) / (goal - start)));
}

/** True when this orb can swallow the star. */
export function isDanger(game: Game, orb: Orb): boolean {
  return orb.r >= game.player.r;
}

function speedFactor(game: Game): number {
  return Math.pow(NOVA.GALAXY_SPEEDUP, game.galaxy.number - 1);
}

function targetOrbCount(game: Game): number {
  return Math.min(30, 13 + game.galaxy.number * 2);
}

type Kind = "snack" | "meal" | "danger";

function pickKind(game: Game): Kind {
  const edible = game.orbs.filter((o) => !isDanger(game, o)).length;
  // Never let the field run out of food.
  if (edible < targetOrbCount(game) * 0.45)
    return game.rng.next() < 0.7 ? "snack" : "meal";
  const roll = game.rng.next();
  const dangerShare = Math.min(0.5, 0.3 + game.galaxy.number * 0.03);
  if (roll < dangerShare) return "danger";
  return roll < dangerShare + 0.45 ? "snack" : "meal";
}

function spawnOrb(
  game: Game,
  kind: Kind = pickKind(game),
  inside = false,
): Orb {
  const { rng, unit, width, height, player } = game;
  const pr = player.r;
  const r =
    kind === "snack"
      ? Math.max(0.6 * unit, pr * rng.range(0.25, 0.55))
      : kind === "meal"
        ? pr * rng.range(0.6, 0.92)
        : pr * rng.range(1.15, 2.3) + rng.range(0, 1.5) * unit;
  const speed =
    rng.range(7, kind === "danger" ? 19 : 15) * unit * speedFactor(game);
  let x: number;
  let y: number;
  let heading: number;
  if (inside) {
    // Starting field: scattered across the screen, keeping the centre clear.
    const angle = rng.range(0, Math.PI * 2);
    const dist =
      (kind === "danger" ? rng.range(0.38, 0.6) : rng.range(0.14, 0.5)) *
      Math.min(width, height);
    x = width / 2 + Math.cos(angle) * dist * (width / Math.min(width, height));
    y = height / 2 + Math.sin(angle) * dist;
    heading = rng.range(0, Math.PI * 2);
  } else {
    // From just off an edge, heading roughly across the screen.
    const edge = Math.floor(rng.next() * 4);
    const margin = r + 2 * unit;
    x =
      edge === 0 ? -margin : edge === 1 ? width + margin : rng.range(0, width);
    y =
      edge === 2
        ? -margin
        : edge === 3
          ? height + margin
          : rng.range(0, height);
    const aim = Math.atan2(
      height / 2 + rng.range(-0.3, 0.3) * height - y,
      width / 2 + rng.range(-0.3, 0.3) * width - x,
    );
    heading = aim + rng.range(-0.5, 0.5);
  }
  const orb: Orb = {
    id: game.nextId++,
    x,
    y,
    vx: Math.cos(heading) * speed,
    vy: Math.sin(heading) * speed,
    r,
    hue: Math.floor(rng.next() * 5),
    grazed: false,
  };
  game.orbs.push(orb);
  return orb;
}

/** Advances the game by one step of `dt` seconds and returns what happened. */
export function step(
  game: Game,
  dt: number,
  input: Input = NO_INPUT,
): NovaEvent[] {
  if (game.over) return [];
  const events: NovaEvent[] = [];
  const { player, unit } = game;
  game.time += dt;
  game.stats.seconds = game.time;
  player.shield = Math.max(0, player.shield - dt);

  // Steering: ease toward the pointer, or push with the keys.
  if (input.target) {
    const k = 1 - Math.exp(-NOVA.FOLLOW * dt);
    player.vx = ((input.target.x - player.x) * k) / dt;
    player.vy = ((input.target.y - player.y) * k) / dt;
  } else {
    const kx = input.keys.x * NOVA.KEY_SPEED * unit;
    const ky = input.keys.y * NOVA.KEY_SPEED * unit;
    const ease = 1 - Math.exp(-8 * dt);
    player.vx += (kx - player.vx) * ease;
    player.vy += (ky - player.vy) * ease;
  }
  const speed = Math.hypot(player.vx, player.vy);
  const max = NOVA.MAX_SPEED * unit;
  if (speed > max) {
    player.vx *= max / speed;
    player.vy *= max / speed;
  }
  player.x = Math.max(
    player.r,
    Math.min(game.width - player.r, player.x + player.vx * dt),
  );
  player.y = Math.max(
    player.r,
    Math.min(game.height - player.r, player.y + player.vy * dt),
  );

  // Orbs drift; ones that leave the arena are dropped.
  const margin = 30 * unit;
  game.orbs = game.orbs.filter((o) => {
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    return (
      o.x > -margin &&
      o.x < game.width + margin &&
      o.y > -margin &&
      o.y < game.height + margin
    );
  });

  // Swallow, collide and graze.
  const survivors: Orb[] = [];
  for (const orb of game.orbs) {
    const dist = Math.hypot(orb.x - player.x, orb.y - player.y);
    if (!isDanger(game, orb)) {
      if (dist < player.r + orb.r * 0.35) {
        const area = player.r * player.r + orb.r * orb.r * NOVA.EAT_GAIN;
        player.r = Math.sqrt(area);
        game.combo =
          game.time - game.lastEatAt <= NOVA.COMBO_WINDOW
            ? Math.min(NOVA.COMBO_MAX, game.combo + 1)
            : 1;
        game.lastEatAt = game.time;
        game.stats.bestCombo = Math.max(game.stats.bestCombo, game.combo);
        game.stats.eaten += 1;
        const points = NOVA.POINTS_EAT * game.combo * game.galaxy.number;
        game.stats.score += points;
        events.push({
          type: "eat",
          x: orb.x,
          y: orb.y,
          r: orb.r,
          hue: orb.hue,
          combo: game.combo,
          points,
        });
        continue;
      }
    } else {
      const gap = dist - player.r - orb.r;
      if (
        player.shield <= 0 &&
        dist < (player.r + orb.r) * NOVA.HIT_FORGIVENESS
      ) {
        game.over = true;
        events.push({ type: "death", x: player.x, y: player.y, by: orb });
        survivors.push(orb);
        continue;
      }
      if (
        !orb.grazed &&
        gap < NOVA.NEAR_MISS_GAP * unit &&
        player.shield <= 0
      ) {
        // Counted once, when the orb is close and already moving away.
        const closing =
          (orb.x - player.x) * (orb.vx - player.vx) +
          (orb.y - player.y) * (orb.vy - player.vy);
        if (closing > 0) {
          orb.grazed = true;
          game.stats.nearMisses += 1;
          const points = NOVA.POINTS_NEAR_MISS * game.galaxy.number;
          game.stats.score += points;
          events.push({
            type: "nearMiss",
            x: (orb.x + player.x) / 2,
            y: (orb.y + player.y) / 2,
            points,
          });
        }
      }
    }
    survivors.push(orb);
  }
  game.orbs = survivors;
  if (game.over) return events;

  // Supernova: clear the field, start the next galaxy.
  if (player.r >= NOVA.NOVA_RADIUS * unit) {
    const seconds = game.time - game.galaxy.startedAt;
    const points = NOVA.POINTS_SUPERNOVA * game.galaxy.number;
    game.stats.score += points;
    game.stats.cleared.push({ galaxy: game.galaxy.number, seconds });
    const cleared = game.orbs;
    events.push({
      type: "supernova",
      x: player.x,
      y: player.y,
      galaxy: game.galaxy.number,
      points,
      cleared,
      seconds,
    });
    game.orbs = [];
    game.galaxy = { number: game.galaxy.number + 1, startedAt: game.time };
    player.r = NOVA.START_RADIUS * unit;
    player.shield = NOVA.SHIELD;
    game.combo = 0;
    for (let i = 0; i < 5; i++) spawnOrb(game, "snack", true);
  }

  // Keep the field full.
  game.spawnTimer -= dt;
  if (game.orbs.length < targetOrbCount(game) && game.spawnTimer <= 0) {
    spawnOrb(game);
    game.spawnTimer = 0.35 / speedFactor(game);
  }
  return events;
}

/** Stars for clearing a galaxy: quicker clears earn more. */
export function starsForClear(seconds: number): 1 | 2 | 3 {
  if (seconds <= 40) return 3;
  if (seconds <= 70) return 2;
  return 1;
}
