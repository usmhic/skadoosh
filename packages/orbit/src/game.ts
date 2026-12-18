import { createRandom, type Random } from "./random";

/**
 * Orbit Hop: a comet circles a planet. Tap and it leaves its orbit along the tangent, flying in
 * a straight line; fly into the pull of another planet and it is caught in a new orbit. Every new
 * planet is a hop up an endless sky. Orbits decay after a moment, so you can't wait forever, and
 * missing every planet sends the comet off into space.
 *
 * Everything is in world units: a unit is a hundredth of the screen's short side, x runs right
 * and y runs down, and the sky goes up (towards negative y). The runner draws one unit as
 * `min(width, height) / 100` pixels.
 */

export const ORBIT = {
  STEP: 1 / 120,
  PLAYER_R: 1.6,
  /** Flight and orbit speed, in units a second. */
  SPEED: 60,
  SPEED_GAIN: 1,
  SPEED_MAX: 100,
  /** Seconds in an orbit before it starts to decay, and the shortest it gets. */
  GRACE: 2.6,
  GRACE_MIN: 1.4,
  /** How fast a decaying orbit shrinks, in units a second. */
  DECAY: 5,
  /** A planet catches the comet this far outside its orbit line. */
  CAPTURE_PAD: 1.5,
  /** Flying straight at the middle of a planet: a bullseye. Fraction of its radius. */
  BULLSEYE: 0.55,
  /** Hops quicker than this after a catch keep the chain going. */
  QUICK: 1.5,
  CHAIN_MAX: 8,
  /** A sector is this many new planets; each one cleared can earn Supernova stars. */
  SECTOR: 10,
  POINTS_HOP: 10,
  POINTS_BULLSEYE: 25,
  POINTS_SKIP: 40,
  POINTS_DUST: 5,
  DUST_R: 3,
  /** Longest flight before the comet counts as lost. */
  FLIGHT_MAX: 3.5,
} as const;

export type PlanetLook = 0 | 1 | 2 | 3 | 4;

export interface Planet {
  id: number;
  /** Order up the sky: the first planet is 0. */
  index: number;
  x: number;
  y: number;
  baseX: number;
  r: number;
  orbit: number;
  /** Side-to-side swing for moving planets, 0 for still ones. */
  swing: number;
  swingSpeed: number;
  phase: number;
  look: PlanetLook;
  visited: boolean;
}

export interface Dust {
  x: number;
  y: number;
  taken: boolean;
}

export interface Rock {
  x: number;
  y: number;
  r: number;
  vx: number;
}

export interface Player {
  state: "orbit" | "fly" | "gone";
  x: number;
  y: number;
  vx: number;
  vy: number;
  planet: number;
  /** The planet it just left, which can't catch it again until it is clear of it. */
  from: number;
  clearOfFrom: boolean;
  angle: number;
  radius: number;
  dir: 1 | -1;
  orbitTime: number;
  flightTime: number;
  decaying: boolean;
}

export interface SectorClear {
  sector: number;
  seconds: number;
}

export interface RunStats {
  score: number;
  hops: number;
  bullseyes: number;
  skips: number;
  dust: number;
  bestChain: number;
  cleared: SectorClear[];
}

export type OrbitEvent =
  | { type: "launch"; x: number; y: number }
  | {
      type: "capture";
      x: number;
      y: number;
      planet: Planet;
      points: number;
      chain: number;
      bullseye: boolean;
      skipped: number;
      fresh: boolean;
    }
  | { type: "dust"; x: number; y: number }
  | { type: "decay"; x: number; y: number }
  | { type: "sector"; sector: number; seconds: number; stars: 1 | 2 | 3 }
  | { type: "crash"; x: number; y: number; into: "planet" | "rock" }
  | { type: "lost"; x: number; y: number }
  | { type: "over"; stats: RunStats };

export interface Game {
  w: number;
  h: number;
  rng: Random;
  planets: Planet[];
  dust: Dust[];
  rocks: Rock[];
  player: Player;
  /** World y at the top of the screen. */
  camY: number;
  speed: number;
  chain: number;
  time: number;
  sectorStart: number;
  stats: RunStats;
  over: boolean;
  nextId: number;
}

export function createGame(options: {
  width: number;
  height: number;
  seed?: number;
}): Game {
  const rng = createRandom(options.seed ?? Date.now());
  const w = options.width;
  const h = options.height;
  const first: Planet = {
    id: 0,
    index: 0,
    x: w / 2,
    y: h * 0.68,
    baseX: w / 2,
    r: 7,
    orbit: 15,
    swing: 0,
    swingSpeed: 0,
    phase: 0,
    look: 0,
    visited: true,
  };
  const game: Game = {
    w,
    h,
    rng,
    planets: [first],
    dust: [],
    rocks: [],
    player: {
      state: "orbit",
      x: first.x,
      y: first.y - first.orbit,
      vx: 0,
      vy: 0,
      planet: 0,
      from: -1,
      clearOfFrom: true,
      angle: -Math.PI / 2,
      radius: first.orbit,
      dir: 1,
      orbitTime: -1.5,
      flightTime: 0,
      decaying: false,
    },
    camY: 0,
    speed: ORBIT.SPEED,
    chain: 0,
    time: 0,
    sectorStart: 0,
    stats: {
      score: 0,
      hops: 0,
      bullseyes: 0,
      skips: 0,
      dust: 0,
      bestChain: 0,
      cleared: [],
    },
    over: false,
    nextId: 1,
  };
  fillSky(game);
  return game;
}

/** Stars for a sector by how fast it was cleared. */
export function starsForSector(seconds: number): 1 | 2 | 3 {
  if (seconds <= 24) return 3;
  if (seconds <= 36) return 2;
  return 1;
}

export function planetById(game: Game, id: number): Planet | undefined {
  return game.planets.find((p) => p.id === id);
}

/** The screen changed size: keep planets that are still ahead inside the new width. */
export function resize(game: Game, width: number, height: number): void {
  game.w = width;
  game.h = height;
  for (const p of game.planets) {
    if (p.visited) continue;
    const room = Math.max(0, width / 2 - p.orbit - 3);
    p.swing = Math.min(p.swing, room * 0.7);
    p.baseX = clamp(
      p.baseX,
      p.orbit + 3 + p.swing,
      width - p.orbit - 3 - p.swing,
    );
  }
  for (const r of game.rocks) r.x = clamp(r.x, 0, width);
}

/** Leaves the orbit along the tangent. Returns false when the comet isn't in an orbit. */
export function launch(game: Game): OrbitEvent | null {
  const p = game.player;
  if (game.over || p.state !== "orbit") return null;
  const t = tangent(p);
  p.state = "fly";
  p.vx = t.x * game.speed;
  p.vy = t.y * game.speed;
  p.from = p.planet;
  p.clearOfFrom = false;
  p.flightTime = 0;
  // A quick hop keeps the chain; a slow one starts it again.
  game.chain = p.orbitTime < ORBIT.QUICK ? game.chain + 1 : 1;
  return { type: "launch", x: p.x, y: p.y };
}

/** The unit direction the comet would fly if it left its orbit now. */
export function tangent(p: Player): { x: number; y: number } {
  return { x: -Math.sin(p.angle) * p.dir, y: Math.cos(p.angle) * p.dir };
}

/**
 * Which planet the comet would be caught by if it left now, flying straight, or null. Used by
 * the attract mode behind the start screen, and by tests.
 */
export function aimedAt(game: Game): Planet | null {
  const p = game.player;
  if (p.state !== "orbit") return null;
  const t = tangent(p);
  let best: Planet | null = null;
  let bestAlong = Infinity;
  for (const q of game.planets) {
    if (q.id === p.planet) continue;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const along = dx * t.x + dy * t.y;
    if (along <= 0) continue;
    const across = Math.abs(dx * t.y - dy * t.x);
    if (across < q.orbit + capturePad(q) && along < bestAlong) {
      best = q;
      bestAlong = along;
    }
  }
  return best;
}

export function step(game: Game, dt: number): OrbitEvent[] {
  const events: OrbitEvent[] = [];
  if (game.over) return events;
  game.time += dt;

  for (const q of game.planets) {
    if (q.swing > 0)
      q.x = q.baseX + q.swing * Math.sin(q.phase + game.time * q.swingSpeed);
  }
  for (const r of game.rocks) {
    r.x += r.vx * dt;
    if (r.x < -r.r) r.x += game.w + r.r * 2;
    if (r.x > game.w + r.r) r.x -= game.w + r.r * 2;
  }

  const p = game.player;
  if (p.state === "orbit") orbitStep(game, dt, events);
  else if (p.state === "fly") flyStep(game, dt, events);

  // The camera only rises, keeping the comet in the lower part of the screen.
  const anchor =
    p.state === "orbit" ? (planetById(game, p.planet)?.y ?? p.y) : p.y;
  const target = anchor - game.h * 0.66;
  if (target < game.camY)
    game.camY += (target - game.camY) * Math.min(1, dt * 3.5);

  fillSky(game);
  return events;
}

function orbitStep(game: Game, dt: number, events: OrbitEvent[]): void {
  const p = game.player;
  const planet = planetById(game, p.planet);
  if (!planet) return;
  p.orbitTime += dt;
  const grace = Math.max(
    ORBIT.GRACE_MIN,
    ORBIT.GRACE - game.stats.hops * 0.025,
  );
  if (p.orbitTime > grace) {
    if (!p.decaying) {
      p.decaying = true;
      events.push({ type: "decay", x: p.x, y: p.y });
    }
    p.radius -= ORBIT.DECAY * dt;
  }
  p.angle += (p.dir * game.speed * dt) / Math.max(1, p.radius);
  p.x = planet.x + Math.cos(p.angle) * p.radius;
  p.y = planet.y + Math.sin(p.angle) * p.radius;
  if (p.radius <= planet.r + ORBIT.PLAYER_R) {
    end(game, events, { type: "crash", x: p.x, y: p.y, into: "planet" });
  }
}

function flyStep(game: Game, dt: number, events: OrbitEvent[]): void {
  const p = game.player;
  p.flightTime += dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  for (const d of game.dust) {
    if (d.taken) continue;
    if (Math.hypot(d.x - p.x, d.y - p.y) < ORBIT.DUST_R) {
      d.taken = true;
      game.stats.dust++;
      game.stats.score += ORBIT.POINTS_DUST;
      events.push({ type: "dust", x: d.x, y: d.y });
    }
  }

  for (const r of game.rocks) {
    if (Math.hypot(r.x - p.x, r.y - p.y) < r.r + ORBIT.PLAYER_R) {
      end(game, events, { type: "crash", x: p.x, y: p.y, into: "rock" });
      return;
    }
  }

  const from = planetById(game, p.from);
  if (
    !p.clearOfFrom &&
    (!from ||
      Math.hypot(from.x - p.x, from.y - p.y) >
        from.orbit + capturePad(from) + 0.5)
  )
    p.clearOfFrom = true;

  for (const q of game.planets) {
    if (q.id === p.from && !p.clearOfFrom) continue;
    const dx = p.x - q.x;
    const dy = p.y - q.y;
    const d = Math.hypot(dx, dy);
    if (d >= q.orbit + capturePad(q)) continue;
    capture(game, q, events);
    return;
  }

  const offSide = p.x < -6 || p.x > game.w + 6;
  const below = p.y > game.camY + game.h + 6;
  const above = p.y < game.camY - game.h * 0.5;
  if (offSide || below || above || p.flightTime > ORBIT.FLIGHT_MAX) {
    end(game, events, { type: "lost", x: p.x, y: p.y });
  }
}

function capture(game: Game, q: Planet, events: OrbitEvent[]): void {
  const p = game.player;
  const dx = p.x - q.x;
  const dy = p.y - q.y;
  const d = Math.hypot(dx, dy);
  const speed = Math.hypot(p.vx, p.vy) || 1;
  // How close the flight line passes to the planet's middle.
  const miss = Math.abs(dx * p.vy - dy * p.vx) / speed;
  const cross = dx * p.vy - dy * p.vx;

  const fresh = !q.visited;
  const top = Math.max(
    0,
    ...game.planets.filter((x) => x.visited).map((x) => x.index),
  );
  const skipped = fresh ? Math.max(0, q.index - top - 1) : 0;
  const bullseye = fresh && miss < q.r * ORBIT.BULLSEYE;

  p.state = "orbit";
  p.planet = q.id;
  p.radius = Math.min(q.orbit, Math.max(q.r + ORBIT.PLAYER_R + 2, d));
  p.angle = Math.atan2(dy, dx);
  p.dir = cross >= 0 ? 1 : -1;
  p.orbitTime = 0;
  p.decaying = false;
  p.vx = 0;
  p.vy = 0;

  let points = 0;
  if (fresh) {
    q.visited = true;
    game.stats.hops++;
    game.chain = Math.min(ORBIT.CHAIN_MAX, Math.max(1, game.chain));
    game.stats.bestChain = Math.max(game.stats.bestChain, game.chain);
    const mult = 1 + (game.chain - 1) * 0.25;
    points = ORBIT.POINTS_HOP * (1 + skipped);
    if (bullseye) {
      points += ORBIT.POINTS_BULLSEYE;
      game.stats.bullseyes++;
    }
    if (skipped > 0) {
      points += ORBIT.POINTS_SKIP * skipped;
      game.stats.skips += skipped;
      // Skipped planets count as passed, so the sky keeps moving up.
      for (const x of game.planets)
        if (x.index < q.index && !x.visited) x.visited = true;
      game.stats.hops += skipped;
    }
    points = Math.round(points * mult);
    game.stats.score += points;
    game.speed = Math.min(
      ORBIT.SPEED_MAX,
      ORBIT.SPEED + game.stats.hops * ORBIT.SPEED_GAIN,
    );
  } else {
    // Falling back to an old planet is allowed, but it breaks the chain.
    game.chain = 0;
  }
  events.push({
    type: "capture",
    x: p.x,
    y: p.y,
    planet: q,
    points,
    chain: game.chain,
    bullseye,
    skipped,
    fresh,
  });

  // Sectors: every SECTOR planets up the sky.
  const sector = Math.floor(game.stats.hops / ORBIT.SECTOR);
  while (game.stats.cleared.length < sector) {
    const seconds = game.time - game.sectorStart;
    game.sectorStart = game.time;
    const number = game.stats.cleared.length + 1;
    game.stats.cleared.push({ sector: number, seconds });
    events.push({
      type: "sector",
      sector: number,
      seconds,
      stars: starsForSector(seconds),
    });
  }
}

function end(game: Game, events: OrbitEvent[], why: OrbitEvent): void {
  game.player.state = "gone";
  game.over = true;
  events.push(why, { type: "over", stats: game.stats });
}

/** Keeps planets generated a screen and a half above the top, and drops ones long gone. */
function fillSky(game: Game): void {
  let top = game.planets[game.planets.length - 1]!;
  while (top.y > game.camY - game.h * 1.5) {
    top = addPlanet(game, top);
  }
  const floor = game.camY + game.h + 40;
  const p = game.player;
  game.planets = game.planets.filter(
    (q) => q.y < floor || q.id === p.planet || q.id === p.from,
  );
  game.dust = game.dust.filter((d) => d.y < floor && !d.taken);
  game.rocks = game.rocks.filter((r) => r.y < floor);
}

/** How far outside its orbit a planet still catches you: generous for the first few. */
export function capturePad(q: Planet): number {
  return ORBIT.CAPTURE_PAD + Math.max(0, 4 - q.index) * 1.2;
}

function addPlanet(game: Game, prev: Planet): Planet {
  const { rng, w } = game;
  const n = prev.index + 1;
  const r = rng.range(4.2, 7.2) - Math.min(1.4, n * 0.025);
  const orbit = r + rng.range(5.5, 8.5) - Math.min(1.8, n * 0.03);
  // The first hops are short, so a new player lands a few before the sky opens up.
  const gap =
    n < 4 ? rng.range(4, 7) : rng.range(6, 12) + Math.min(10, n * 0.18);
  const y = prev.y - (prev.orbit + orbit + gap);

  const margin = 3;
  let swing = 0;
  if (n >= 8 && rng.next() < Math.min(0.6, 0.25 + n * 0.01)) {
    swing = Math.max(0, w / 2 - orbit - margin) * rng.range(0.25, 0.6);
  }
  const lo = orbit + margin + swing;
  const hi = w - orbit - margin - swing;
  // Lean away from the last planet, so the next hop is rarely straight up.
  let x = lo < hi ? rng.range(lo, hi) : w / 2;
  if (lo < hi && Math.abs(x - prev.baseX) < orbit && rng.next() < 0.6)
    x = clamp(prev.baseX + (rng.next() < 0.5 ? -1 : 1) * (orbit * 2), lo, hi);

  const planet: Planet = {
    id: game.nextId++,
    index: n,
    x,
    y,
    baseX: x,
    r,
    orbit,
    swing,
    swingSpeed: swing > 0 ? rng.range(0.6, 1.1) : 0,
    phase: rng.range(0, Math.PI * 2),
    look: (n % 5) as PlanetLook,
    visited: false,
  };
  game.planets.push(planet);

  // A few motes of stardust on the way, to reward a clean line.
  const count = 3;
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    const sx = prev.baseX + (x - prev.baseX) * t;
    const sy = prev.y + (y - prev.y) * t;
    if (Math.hypot(sx - prev.baseX, sy - prev.y) < prev.orbit + 3) continue;
    if (Math.hypot(sx - x, sy - y) < orbit + 3) continue;
    game.dust.push({ x: sx, y: sy, taken: false });
  }

  // Later on, rocks drift across some gaps.
  if (n >= 12 && rng.next() < Math.min(0.55, 0.2 + n * 0.008)) {
    game.rocks.push({
      x: rng.range(0, w),
      y: (prev.y - prev.orbit + y + orbit) / 2,
      r: rng.range(1.8, 2.6),
      vx:
        (rng.next() < 0.5 ? -1 : 1) * rng.range(10, 20 + Math.min(14, n * 0.2)),
    });
  }
  return planet;
}

function clamp(v: number, lo: number, hi: number): number {
  if (lo > hi) return (lo + hi) / 2;
  return Math.max(lo, Math.min(hi, v));
}
