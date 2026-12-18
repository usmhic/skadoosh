import { createRandom, type Random } from "./random";

/**
 * Wormhole: pull back on the comet and let go. It flies off, and every planet's gravity bends
 * its path. Sink it in the wormhole to open the next level. Each level is a small puzzle of
 * angle and power; you have five comets for the whole run, a miss costs one, and a hole in one
 * gives one back.
 *
 * The world is a square 100 units wide, y pointing down. Every level is checked before it is
 * played: the generator fires a spread of test shots and keeps the level only if some go in,
 * and, from level 2, only if aiming straight at the wormhole doesn't.
 */

export const WORMHOLE = {
  STEP: 1 / 120,
  SIZE: 100,
  G: 600,
  SOFT: 2,
  COMET_R: 1.4,
  HOLE_R: 4.2,
  /** The wormhole pulls a little too, so a near miss can still drop in. */
  HOLE_MASS: 10,
  SPEED_MIN: 18,
  SPEED_MAX: 95,
  /** A slingshot pull of this many units fires at full speed. */
  PULL_FULL: 30,
  FLIGHT_MAX: 5,
  COMETS: 5,
  /** Seconds between a sink or a miss and the next shot. */
  BREAK: 0.9,
  POINTS_LEVEL: 100,
  POINTS_DUST: 25,
  DUST_R: 3,
} as const;

export interface Orbit {
  cx: number;
  cy: number;
  radius: number;
  speed: number;
  phase: number;
}

export interface Planet {
  x: number;
  y: number;
  r: number;
  mass: number;
  /** Some planets circle a point; their position depends on the time since the shot. */
  orbit?: Orbit;
}

export interface Level {
  number: number;
  start: { x: number; y: number };
  hole: { x: number; y: number };
  planets: Planet[];
  dust: Array<{ x: number; y: number; taken: boolean }>;
  /** Seconds of flight the aim line shows. */
  preview: number;
  /** One shot that goes in, found when the level was made. */
  solution: { vx: number; vy: number };
}

export interface Comet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
}

export type Outcome = "sink" | "crash" | "lost";

export interface LevelClear {
  level: number;
  shots: number;
}

export interface RunStats {
  score: number;
  levels: number;
  holesInOne: number;
  dust: number;
  shots: number;
  cleared: LevelClear[];
}

export type WormholeEvent =
  | { type: "shoot"; vx: number; vy: number }
  | { type: "dust"; x: number; y: number }
  | {
      type: "sink";
      x: number;
      y: number;
      shots: number;
      points: number;
      holeInOne: boolean;
      stars: 1 | 2 | 3;
    }
  | { type: "crash"; x: number; y: number; comets: number }
  | { type: "lost"; x: number; y: number; comets: number }
  | { type: "level"; number: number }
  | { type: "ready" }
  | { type: "over"; stats: RunStats };

export interface Game {
  rng: Random;
  level: Level;
  comet: Comet | null;
  comets: number;
  shots: number;
  state: "aim" | "fly" | "break" | "over";
  breakLeft: number;
  /** What happens when the break ends. */
  after: "next" | "retry";
  stats: RunStats;
}

export function starsForShots(shots: number): 1 | 2 | 3 {
  if (shots <= 1) return 3;
  if (shots === 2) return 2;
  return 1;
}

export function planetAt(p: Planet, t: number): { x: number; y: number } {
  if (!p.orbit) return p;
  const a = p.orbit.phase + t * p.orbit.speed;
  return {
    x: p.orbit.cx + Math.cos(a) * p.orbit.radius,
    y: p.orbit.cy + Math.sin(a) * p.orbit.radius,
  };
}

/** The velocity a slingshot pull gives: opposite the pull, faster the further it is drawn. */
export function pullVelocity(
  dx: number,
  dy: number,
): { vx: number; vy: number } {
  const pull = Math.hypot(dx, dy);
  if (pull < 1e-6) return { vx: 0, vy: 0 };
  const power = Math.min(1, pull / WORMHOLE.PULL_FULL);
  const speed =
    WORMHOLE.SPEED_MIN + (WORMHOLE.SPEED_MAX - WORMHOLE.SPEED_MIN) * power;
  return { vx: (-dx / pull) * speed, vy: (-dy / pull) * speed };
}

/** One step of flight. Returns how it ended, or null while it flies on. */
export function advance(
  level: Level,
  comet: Comet,
  dt: number,
): Outcome | null {
  let ax = 0;
  let ay = 0;
  const pull = (x: number, y: number, mass: number) => {
    const dx = x - comet.x;
    const dy = y - comet.y;
    const d2 = dx * dx + dy * dy + WORMHOLE.SOFT * WORMHOLE.SOFT;
    const f = (WORMHOLE.G * mass) / d2 / Math.sqrt(d2);
    ax += dx * f;
    ay += dy * f;
  };
  for (const p of level.planets) {
    const at = planetAt(p, comet.t);
    pull(at.x, at.y, p.mass);
  }
  pull(level.hole.x, level.hole.y, WORMHOLE.HOLE_MASS);
  comet.vx += ax * dt;
  comet.vy += ay * dt;
  comet.x += comet.vx * dt;
  comet.y += comet.vy * dt;
  comet.t += dt;

  if (
    Math.hypot(level.hole.x - comet.x, level.hole.y - comet.y) < WORMHOLE.HOLE_R
  )
    return "sink";
  for (const p of level.planets) {
    const at = planetAt(p, comet.t);
    if (Math.hypot(at.x - comet.x, at.y - comet.y) < p.r + WORMHOLE.COMET_R)
      return "crash";
  }
  const out = 30;
  if (
    comet.x < -out ||
    comet.x > WORMHOLE.SIZE + out ||
    comet.y < -out ||
    comet.y > WORMHOLE.SIZE + out ||
    comet.t > WORMHOLE.FLIGHT_MAX
  )
    return "lost";
  return null;
}

/** Flies a shot to its end, for checking levels and drawing the aim line. */
export function simulate(
  level: Level,
  vx: number,
  vy: number,
  seconds: number = WORMHOLE.FLIGHT_MAX,
): { outcome: Outcome | null; path: Array<[number, number]> } {
  const comet: Comet = { ...level.start, vx, vy, t: 0 };
  const path: Array<[number, number]> = [[comet.x, comet.y]];
  let outcome: Outcome | null = null;
  let n = 0;
  while (comet.t < seconds) {
    outcome = advance(level, comet, WORMHOLE.STEP);
    if (++n % 3 === 0 || outcome) path.push([comet.x, comet.y]);
    if (outcome) break;
  }
  return { outcome, path };
}

/** Planets for a level number: one at first, up to four, some moving from level 6. */
export function makeLevel(number: number, rng: Random, label = number): Level {
  for (let attempt = 0; number <= 1 || attempt < 40; attempt++) {
    const level = tryLevel(number, rng, label);
    const result = check(level, number, rng);
    if (result) return result;
  }
  // A layout this hard didn't come up quickly; an easier one keeps the game moving.
  return makeLevel(Math.max(1, number - 2), rng, label);
}

function tryLevel(number: number, rng: Random, label = number): Level {
  const S = WORMHOLE.SIZE;
  const start = { x: rng.range(15, 85), y: rng.range(84, 90) };
  const hole = { x: rng.range(14, 86), y: rng.range(10, 34) };
  const count = Math.min(
    4,
    1 + Math.floor((number - 1) / 3) + (number > 1 && rng.next() < 0.3 ? 1 : 0),
  );
  const planets: Planet[] = [];
  let tries = 0;
  while (planets.length < count && tries++ < 200) {
    const r = rng.range(4, 8);
    const x = rng.range(10, S - 10);
    const y = rng.range(30, 74);
    const clear =
      Math.hypot(x - start.x, y - start.y) > r + 12 &&
      Math.hypot(x - hole.x, y - hole.y) > r + 9 &&
      planets.every((p) => Math.hypot(p.x - x, p.y - y) > p.r + r + 8);
    if (!clear) continue;
    const planet: Planet = { x, y, r, mass: r * r };
    if (number >= 6 && rng.next() < Math.min(0.6, 0.2 + number * 0.03)) {
      planet.orbit = {
        cx: x,
        cy: y,
        radius: rng.range(4, 8),
        speed: (rng.next() < 0.5 ? -1 : 1) * rng.range(0.8, 1.6),
        phase: rng.range(0, Math.PI * 2),
      };
    }
    planets.push(planet);
  }
  return {
    number: label,
    start,
    hole,
    planets,
    dust: [],
    preview: Math.max(0.25, 0.8 - number * 0.04),
    solution: { vx: 0, vy: 0 },
  };
}

/**
 * Fires a spread of test shots. Keeps the level if some go in, but not too many, and (after the
 * first level) not the shot aimed straight at the wormhole. Puts stardust on a winning path.
 */
function check(level: Level, difficulty: number, rng: Random): Level | null {
  const wins: Array<{ vx: number; vy: number; path: Array<[number, number]> }> =
    [];
  let total = 0;
  for (let deg = 180; deg < 360; deg += 4) {
    const a = (deg * Math.PI) / 180;
    for (
      let speed = WORMHOLE.SPEED_MIN;
      speed <= WORMHOLE.SPEED_MAX;
      speed += 7
    ) {
      total++;
      const vx = Math.cos(a) * speed;
      const vy = Math.sin(a) * speed;
      const shot = simulate(level, vx, vy);
      if (shot.outcome === "sink") wins.push({ vx, vy, path: shot.path });
    }
  }
  if (!wins.length) return null;
  if (difficulty >= 3 && wins.length / total > 0.12) return null;
  if (difficulty >= 2) {
    const dx = level.hole.x - level.start.x;
    const dy = level.hole.y - level.start.y;
    const d = Math.hypot(dx, dy);
    for (
      let speed = WORMHOLE.SPEED_MIN;
      speed <= WORMHOLE.SPEED_MAX;
      speed += 7
    ) {
      if (
        simulate(level, (dx / d) * speed, (dy / d) * speed).outcome === "sink"
      )
        return null;
    }
  }
  const win = wins[Math.floor(rng.next() * wins.length)]!;
  level.solution = { vx: win.vx, vy: win.vy };
  for (const f of [0.4, 0.7]) {
    const [x, y] = win.path[Math.floor(win.path.length * f)]!;
    level.dust.push({ x, y, taken: false });
  }
  return level;
}

export function createGame(options: { seed?: number } = {}): Game {
  const rng = createRandom(options.seed ?? Date.now());
  return {
    rng,
    level: makeLevel(1, rng),
    comet: null,
    comets: WORMHOLE.COMETS,
    shots: 0,
    state: "aim",
    breakLeft: 0,
    after: "retry",
    stats: {
      score: 0,
      levels: 0,
      holesInOne: 0,
      dust: 0,
      shots: 0,
      cleared: [],
    },
  };
}

/** Fires the comet. Returns false when it isn't the moment to aim. */
export function shoot(game: Game, vx: number, vy: number): boolean {
  if (game.state !== "aim") return false;
  const speed = Math.hypot(vx, vy);
  if (speed < 1e-6) return false;
  const clamped = Math.min(
    WORMHOLE.SPEED_MAX,
    Math.max(WORMHOLE.SPEED_MIN, speed),
  );
  game.comet = {
    ...game.level.start,
    vx: (vx / speed) * clamped,
    vy: (vy / speed) * clamped,
    t: 0,
  };
  game.state = "fly";
  game.shots++;
  game.stats.shots++;
  return true;
}

export function step(game: Game, dt: number): WormholeEvent[] {
  const events: WormholeEvent[] = [];
  if (game.state === "break") {
    game.breakLeft -= dt;
    if (game.breakLeft > 0) return events;
    if (game.after === "next") {
      game.level = makeLevel(game.level.number + 1, game.rng);
      game.shots = 0;
      events.push({ type: "level", number: game.level.number });
    }
    game.comet = null;
    game.state = "aim";
    events.push({ type: "ready" });
    return events;
  }
  if (game.state !== "fly" || !game.comet) return events;
  const comet = game.comet;
  const outcome = advance(game.level, comet, dt);

  for (const d of game.level.dust) {
    if (d.taken) continue;
    if (Math.hypot(d.x - comet.x, d.y - comet.y) < WORMHOLE.DUST_R) {
      d.taken = true;
      game.stats.dust++;
      game.stats.score += WORMHOLE.POINTS_DUST;
      events.push({ type: "dust", x: d.x, y: d.y });
    }
  }
  if (!outcome) return events;

  if (outcome === "sink") {
    const holeInOne = game.shots === 1;
    const points = Math.round(
      WORMHOLE.POINTS_LEVEL *
        (1 + (game.level.number - 1) * 0.2) *
        (holeInOne ? 2 : game.shots === 2 ? 1.25 : 1),
    );
    game.stats.score += points;
    game.stats.levels++;
    if (holeInOne) {
      game.stats.holesInOne++;
      game.comets = Math.min(WORMHOLE.COMETS, game.comets + 1);
    }
    game.stats.cleared.push({ level: game.level.number, shots: game.shots });
    events.push({
      type: "sink",
      x: comet.x,
      y: comet.y,
      shots: game.shots,
      points,
      holeInOne,
      stars: starsForShots(game.shots),
    });
    game.state = "break";
    game.after = "next";
    game.breakLeft = WORMHOLE.BREAK;
    return events;
  }

  game.comets--;
  events.push({ type: outcome, x: comet.x, y: comet.y, comets: game.comets });
  if (game.comets <= 0) {
    game.state = "over";
    events.push({ type: "over", stats: game.stats });
    return events;
  }
  game.state = "break";
  game.after = "retry";
  game.breakLeft = WORMHOLE.BREAK * 0.7;
  return events;
}
