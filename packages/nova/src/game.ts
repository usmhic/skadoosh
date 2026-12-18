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
  SHIELD: 2.2,
  MAX_SPEED: 95,
  /** How briskly the star closes on where you point (per second). */
  FOLLOW: 11,
  KEY_SPEED: 70,
  /** Each galaxy is this much faster and busier than the one before. */
  GALAXY_SPEEDUP: 1.16,
  POINTS_EAT: 10,
  POINTS_NEAR_MISS: 40,
  POINTS_SUPERNOVA: 500,
  POINTS_GOLDEN: 150,
  /** A golden orb is worth this many ordinary swallows of growth. */
  GOLDEN_GAIN: 2.5,
  /** Seconds each power lasts once picked up. */
  MAGNET_TIME: 6,
  SLOW_TIME: 5,
  FEVER_TIME: 4,
  /** How far the magnet reaches, in units. */
  MAGNET_RANGE: 28,
  /** Orbs move at this share of their speed while time is slowed. */
  SLOW_FACTOR: 0.45,
  /** A comet's warning shows this long before it crosses. */
  COMET_WARN: 1,
  /** Golden orbs and power-ups fade if not taken in this many seconds. */
  PICKUP_LIFE: 9,
} as const;

/** Power-ups: each one changes how you play for a few seconds. */
export type PowerKind = "magnet" | "bubble" | "slow";
export const POWERS: PowerKind[] = ["magnet", "bubble", "slow"];

/**
 * What an orb is. Plain orbs are food or danger by size. Comets always hurt, streak straight
 * across and are announced at the edge first. Hunters drift after you and can be eaten once you
 * outgrow them. Golden orbs run from you and pay big. Power-ups are picked up by touching them.
 */
export type OrbKind = "plain" | "comet" | "hunter" | "golden" | "power";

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
  kind: OrbKind;
  power?: PowerKind;
  /** Comets: seconds of warning left before they start moving. */
  warn: number;
  /** Seconds left before a pickup fades or a hunter gives up. */
  life: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  shield: number;
  /** Seconds of magnet left. */
  magnet: number;
  /** Seconds of slowed time left. */
  slow: number;
  /** A bubble takes one hit and shatters whatever hit it. */
  bubble: boolean;
  /** Seconds of fever left: reached at a full combo, scores double. */
  fever: number;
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
      type: "golden";
      x: number;
      y: number;
      r: number;
      points: number;
    }
  | { type: "power"; x: number; y: number; power: PowerKind }
  | { type: "shatter"; x: number; y: number; r: number; points: number }
  | { type: "fever"; x: number; y: number }
  | { type: "comet"; orb: Orb }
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
  goldens: number;
  powers: number;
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
  /** Countdowns to the next special orb of each kind. */
  timers: { power: number; golden: number; comet: number; hunter: number };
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
  const unit = unitFor(width, height);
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
      magnet: 0,
      slow: 0,
      bubble: false,
      fever: 0,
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
      goldens: 0,
      powers: 0,
    },
    rng: createRandom(seed),
    nextId: 1,
    spawnTimer: 0,
    timers: firstTimers(),
  };
  // Start with a calm field: a few snacks close by, the dangers further out.
  for (let i = 0; i < targetOrbCount(game); i++)
    spawnOrb(game, i < 6 ? "snack" : undefined, true);
  return game;
}

/** Keeps the game on screen after a resize or rotation, scaling everything with the arena. */
export function resize(game: Game, width: number, height: number): void {
  const unit = unitFor(width, height);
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
  if (orb.kind === "comet") return true;
  if (orb.kind === "golden" || orb.kind === "power") return false;
  return orb.r >= game.player.r;
}

/** The calm opening of every galaxy: specials arrive a little later. */
function firstTimers(): Game["timers"] {
  return { power: 9, golden: 6, comet: 4, hunter: 10 };
}

function speedFactor(game: Game): number {
  return Math.pow(NOVA.GALAXY_SPEEDUP, game.galaxy.number - 1);
}

function targetOrbCount(game: Game): number {
  return Math.min(30, 16 + game.galaxy.number * 2);
}

type Kind = "snack" | "meal" | "danger";

function pickKind(game: Game): Kind {
  const edible = game.orbs.filter(
    (o) => o.kind === "plain" && !isDanger(game, o),
  ).length;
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
    // Big fish start out swimming away, so the first seconds are for eating, not dodging.
    heading =
      kind === "danger"
        ? angle + rng.range(-0.6, 0.6)
        : rng.range(0, Math.PI * 2);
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
    kind: "plain",
    warn: 0,
    life: Infinity,
  };
  game.orbs.push(orb);
  return orb;
}

/** A point just off a random edge, and a heading across the screen through the middle. */
function edgeEntry(game: Game, r: number, spread: number) {
  const { rng, width, height, unit } = game;
  const edge = Math.floor(rng.next() * 4);
  const margin = r + 2 * unit;
  const x =
    edge === 0 ? -margin : edge === 1 ? width + margin : rng.range(0, width);
  const y =
    edge === 2 ? -margin : edge === 3 ? height + margin : rng.range(0, height);
  const heading =
    Math.atan2(
      height / 2 + rng.range(-spread, spread) * height - y,
      width / 2 + rng.range(-spread, spread) * width - x,
    ) + rng.range(-0.15, 0.15);
  return { x, y, heading };
}

function spawnSpecial(game: Game, kind: OrbKind): Orb {
  const { rng, unit, player } = game;
  const sf = speedFactor(game);
  const r =
    kind === "comet"
      ? Math.max(player.r * 1.1, 2.6 * unit)
      : kind === "hunter"
        ? player.r * rng.range(1.35, 1.6)
        : kind === "golden"
          ? Math.max(1.2 * unit, player.r * 0.6)
          : 2.2 * unit;
  const speed =
    (kind === "comet" ? 58 : kind === "hunter" ? 10 : 9) * unit * sf;
  const { x, y, heading } = edgeEntry(game, r, kind === "comet" ? 0.25 : 0.2);
  const orb: Orb = {
    id: game.nextId++,
    x,
    y,
    vx: Math.cos(heading) * speed,
    vy: Math.sin(heading) * speed,
    r,
    hue: Math.floor(rng.next() * 5),
    grazed: false,
    kind,
    warn: kind === "comet" ? NOVA.COMET_WARN : 0,
    life:
      kind === "golden" || kind === "power"
        ? NOVA.PICKUP_LIFE
        : kind === "hunter"
          ? 14
          : Infinity,
  };
  if (kind === "power") orb.power = POWERS[Math.floor(rng.next() * 3)]!;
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

  player.magnet = Math.max(0, player.magnet - dt);
  player.slow = Math.max(0, player.slow - dt);
  player.fever = Math.max(0, player.fever - dt);

  // Orbs drift (slower while time is slowed); ones that leave the arena are dropped.
  const margin = 30 * unit;
  const odt = player.slow > 0 ? dt * NOVA.SLOW_FACTOR : dt;
  const sf = speedFactor(game);
  game.orbs = game.orbs.filter((o) => {
    if (o.warn > 0) {
      // A comet waits off screen while its warning shows.
      o.warn -= dt;
      return true;
    }
    const dx = player.x - o.x;
    const dy = player.y - o.y;
    const d = Math.hypot(dx, dy) || 1;
    if (o.kind === "hunter" && o.life > 0) {
      // Turns gently toward the star.
      const speed = 10 * unit * sf;
      const k = 1 - Math.exp(-1.2 * odt);
      o.vx += ((dx / d) * speed - o.vx) * k;
      o.vy += ((dy / d) * speed - o.vy) * k;
    } else if (o.kind === "golden" && d < 24 * unit) {
      // Runs from the star, but not quite as fast as the star can chase.
      const flee = 34 * unit * sf;
      const k = 1 - Math.exp(-3 * odt);
      o.vx += ((-dx / d) * flee - o.vx) * k;
      o.vy += ((-dy / d) * flee - o.vy) * k;
    }
    if (
      player.magnet > 0 &&
      (o.kind === "plain" || o.kind === "golden" || o.kind === "power") &&
      !isDanger(game, o) &&
      d < NOVA.MAGNET_RANGE * unit
    ) {
      const pull = 60 * unit;
      o.x += (dx / d) * pull * dt;
      o.y += (dy / d) * pull * dt;
    }
    o.x += o.vx * odt;
    o.y += o.vy * odt;
    o.life -= dt;
    if (o.life <= 0 && (o.kind === "golden" || o.kind === "power"))
      return false;
    // Pickups bounce off the edges so they stay in reach while they last.
    if (o.kind === "golden" || o.kind === "power") {
      if ((o.x < o.r && o.vx < 0) || (o.x > game.width - o.r && o.vx > 0))
        o.vx *= -1;
      if ((o.y < o.r && o.vy < 0) || (o.y > game.height - o.r && o.vy > 0))
        o.vy *= -1;
    }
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
    if (orb.warn > 0) {
      survivors.push(orb);
      continue;
    }
    const dist = Math.hypot(orb.x - player.x, orb.y - player.y);
    if (orb.kind === "power") {
      if (dist < player.r + orb.r) {
        const power = orb.power!;
        if (power === "magnet") player.magnet = NOVA.MAGNET_TIME;
        else if (power === "slow") player.slow = NOVA.SLOW_TIME;
        else player.bubble = true;
        game.stats.powers += 1;
        events.push({ type: "power", x: orb.x, y: orb.y, power });
        continue;
      }
      survivors.push(orb);
      continue;
    }
    if (orb.kind === "golden") {
      if (dist < player.r + orb.r * 0.6) {
        const area =
          player.r * player.r +
          orb.r * orb.r * NOVA.EAT_GAIN * NOVA.GOLDEN_GAIN;
        player.r = Math.sqrt(area);
        const points =
          NOVA.POINTS_GOLDEN * game.galaxy.number * (player.fever > 0 ? 2 : 1);
        game.stats.score += points;
        game.stats.goldens += 1;
        events.push({ type: "golden", x: orb.x, y: orb.y, r: orb.r, points });
        continue;
      }
      survivors.push(orb);
      continue;
    }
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
        const points =
          NOVA.POINTS_EAT *
          game.combo *
          game.galaxy.number *
          (player.fever > 0 ? 2 : 1);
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
        if (game.combo === NOVA.COMBO_MAX && player.fever <= 0) {
          player.fever = NOVA.FEVER_TIME;
          events.push({ type: "fever", x: player.x, y: player.y });
        }
        continue;
      }
    } else {
      const gap = dist - player.r - orb.r;
      const hit = dist < (player.r + orb.r) * NOVA.HIT_FORGIVENESS;
      if (hit && player.shield <= 0 && player.bubble) {
        // The bubble pops and takes the orb with it, leaving snacks behind.
        player.bubble = false;
        player.shield = 0.6;
        const points = NOVA.POINTS_NEAR_MISS * 2 * game.galaxy.number;
        game.stats.score += points;
        events.push({ type: "shatter", x: orb.x, y: orb.y, r: orb.r, points });
        for (let i = 0; i < 3; i++) {
          const a = game.rng.range(0, Math.PI * 2);
          const snack = spawnOrb(game, "snack", true);
          snack.x = orb.x + Math.cos(a) * orb.r;
          snack.y = orb.y + Math.sin(a) * orb.r;
          snack.vx = Math.cos(a) * 12 * unit;
          snack.vy = Math.sin(a) * 12 * unit;
          survivors.push(game.orbs.pop()!);
        }
        continue;
      }
      if (player.shield <= 0 && hit) {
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
    player.magnet = 0;
    player.slow = 0;
    player.fever = 0;
    game.combo = 0;
    game.timers = firstTimers();
    for (let i = 0; i < 5; i++) spawnOrb(game, "snack", true);
  }

  // Specials: a power-up now and then, golden orbs to chase, comets from the second galaxy,
  // a hunter from the third. One of each at a time, so the screen stays readable.
  const t = game.timers;
  const has = (kind: OrbKind) => game.orbs.some((o) => o.kind === kind);
  t.power -= dt;
  t.golden -= dt;
  t.comet -= dt;
  t.hunter -= dt;
  if (t.power <= 0) {
    if (!has("power")) spawnSpecial(game, "power");
    t.power = game.rng.range(13, 19);
  }
  if (t.golden <= 0) {
    if (!has("golden")) spawnSpecial(game, "golden");
    t.golden = game.rng.range(9, 15);
  }
  if (t.comet <= 0) {
    if (game.galaxy.number >= 2) {
      const comet = spawnSpecial(game, "comet");
      events.push({ type: "comet", orb: comet });
    }
    t.comet = game.rng.range(5, 9) / speedFactor(game);
  }
  if (t.hunter <= 0) {
    if (game.galaxy.number >= 3 && !has("hunter")) spawnSpecial(game, "hunter");
    t.hunter = game.rng.range(12, 18);
  }

  // Keep the field full.
  game.spawnTimer -= dt;
  const plain = game.orbs.filter((o) => o.kind === "plain").length;
  if (plain < targetOrbCount(game) && game.spawnTimer <= 0) {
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

/**
 * Pixels in one unit: a hundredth of the short side, but no less than a 160th of the long side,
 * so a tall phone gets creatures big enough to read instead of specks in a long empty column.
 */
export function unitFor(width: number, height: number): number {
  return Math.max(Math.min(width, height) / 100, Math.max(width, height) / 160);
}
