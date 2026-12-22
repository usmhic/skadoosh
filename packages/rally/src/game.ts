/**
 * Crab Rally: two crabs on a strip of sand volley a beach ball between them. A crab scuttles
 * sideways, which is all a paddle needs to do, and where the ball meets its shell decides the
 * angle it leaves at. The twist is the swipe: a crab still moving when it hits puts spin on the
 * ball, and spin curves it in flight, so a well-timed swipe bends a return round the other crab.
 *
 * Each beach adds something of its own to the middle of the court: rock pools that knock the ball
 * off line, gusts of wind that push it sideways, gulls that wander across and get in the way. The
 * crab across the net gets quicker and sharper beach by beach, and later aims for the far side.
 *
 * Alone, the player works up a ladder of beaches: first to five takes a beach, and losing one ends
 * the run. Two players share a keyboard or a tablet for a friendly match with no ladder.
 *
 * The court is 100 units wide and 160 long, with the player's crab at the bottom. Pure TypeScript
 * with no DOM; the web app draws it and feeds in the controls.
 */

export type Rng = () => number;

/** A small, fast seeded generator (mulberry32), so runs can be replayed in tests. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const RALLY = {
  W: 100,
  H: 160,
  /** Where each crab's shell meets the ball: the bottom crab, then the top one. */
  LINE: [150, 10] as const,
  /** Half the width of a crab's shell. */
  HALF: 11,
  BALL: 3.2,
  /** The fastest a player's crab scuttles, in units a second. */
  CRAB_SPEED: 170,
  SERVE_SPEED: 74,
  MAX_SPEED: 195,
  /** Each return is this much quicker than the last. */
  SPEEDUP: 1.08,
  /** The widest a ball leaves a shell, in radians from straight across. */
  MAX_ANGLE: (56 * Math.PI) / 180,
  /** How much a crab's own speed turns into spin, and how hard spin bends the ball. */
  SPIN_GAIN: 1 / 120,
  CURVE: 78,
  SPIN_FADE: 0.9,
  SERVE_WAIT: 0.9,
  POINT_PAUSE: 1.1,
  BEACH_PAUSE: 2.2,
  TO_WIN: 5,
  POINT: 100,
  PER_HIT: 10,
  BEACH: 500,
  FLAWLESS: 1000,
} as const;

/** 0 is the bottom crab (the player), 1 the top one. */
export type Side = 0 | 1;

export interface Crab {
  x: number;
  vx: number;
  /** Seconds since this crab last hit, for the little claw swing. */
  swing: number;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** -1 to 1: which way and how hard the ball is curving. */
  spin: number;
  /** Turns the stripes have rolled, for drawing. */
  roll: number;
}

export interface Rock {
  x: number;
  y: number;
  r: number;
}

export interface Gull {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds left before it flies in again, while it's away. */
  away: number;
  /** Seconds it stays startled after the ball hits it. */
  startled: number;
}

export interface Wind {
  /** The push on the ball right now, in units a second squared. */
  ax: number;
  target: number;
  /** Seconds until the gust turns. */
  turn: number;
}

export interface Beach {
  name: string;
  rocks: number;
  wind: number;
  gulls: number;
}

/** The beaches in order. From the last one on, the court stays the same and the crab sharpens. */
export const BEACHES: readonly Beach[] = [
  { name: "Sunny Cove", rocks: 0, wind: 0, gulls: 0 },
  { name: "Tide Pools", rocks: 2, wind: 0, gulls: 0 },
  { name: "Windy Point", rocks: 0, wind: 24, gulls: 0 },
  { name: "Gull Bay", rocks: 0, wind: 0, gulls: 1 },
  { name: "Shell Reef", rocks: 3, wind: 18, gulls: 0 },
  { name: "Lighthouse Rocks", rocks: 2, wind: 0, gulls: 1 },
  { name: "Stormy Shore", rocks: 0, wind: 30, gulls: 2 },
  { name: "Crab Cup", rocks: 2, wind: 24, gulls: 1 },
];

export function beachOf(n: number): Beach {
  const b = BEACHES[Math.min(n, BEACHES.length) - 1]!;
  return n > BEACHES.length
    ? { ...b, name: `${b.name} ${n - BEACHES.length + 1}` }
    : b;
}

/** How the crab across the net plays on beach `n`. */
export interface Cpu {
  /** Its top speed, in units a second. */
  speed: number;
  /** How far off it guesses where the ball will land, at most. */
  error: number;
  /** Seconds before it reacts to a return. */
  react: number;
  /** 0 to 1: how often it aims for the far side. */
  aim: number;
  /** 0 to 1: how much it swipes for spin. */
  swipe: number;
}

export function cpuFor(n: number): Cpu {
  const k = n - 1;
  return {
    speed: Math.min(150, 50 + 9 * k),
    error: Math.max(3, 17 - 1.6 * k),
    react: Math.max(0.1, 0.38 - 0.035 * k),
    aim: Math.min(0.9, 0.13 * k),
    swipe: Math.min(0.8, Math.max(0, 0.12 * (k - 2))),
  };
}

export type RallyEvent =
  | { type: "serve"; side: Side }
  | {
      type: "hit";
      side: Side;
      x: number;
      y: number;
      rally: number;
      speed: number;
      spin: number;
    }
  | { type: "wall"; x: number; y: number }
  | { type: "rock"; x: number; y: number }
  | { type: "gull"; x: number; y: number }
  | {
      type: "point";
      winner: Side;
      x: number;
      rally: number;
      points: number;
      curve: boolean;
    }
  | { type: "match"; winner: Side; beach: number; flawless: boolean }
  | { type: "beach"; beach: number }
  | { type: "over" };

export interface Match {
  beach: number;
  crabs: [Crab, Crab];
  ball: Ball;
  score: [number, number];
  /** Hits in the point being played. */
  rally: number;
  /** Who serves, and how long until they do. Null while the ball is in play. */
  serve: { side: Side; wait: number; told: boolean } | null;
  /** Seconds left in the pause after a point, before the next serve. */
  pause: number;
  rocks: Rock[];
  gulls: Gull[];
  wind: Wind | null;
  /** Who hit last, and how much spin they put on. */
  last: { side: Side; spin: number } | null;
  winner: Side | null;
}

export interface Cleared {
  beach: number;
  conceded: number;
}

export interface RallyState {
  /** 1 for the ladder against the crab across the net, 2 for two players. */
  players: 1 | 2;
  match: Match;
  score: number;
  cleared: Cleared[];
  bestRally: number;
  /** Points won straight off a curving shot. */
  curveWins: number;
  /** Seconds left before the next beach starts, after one is won. */
  between: number;
  over: boolean;
  events: RallyEvent[];
  /** The crab across the net's private state. */
  cpu: { wait: number; target: number; think: number; error: number };
}

/** How a crab is being steered this step: towards a point, or one way or the other. */
export interface Control {
  /** Where on the court the crab should head for, if a pointer is steering it. */
  target: number | null;
  /** -1, 0 or 1, if keys are steering it. */
  dir: number;
}

export interface Controls {
  bottom: Control;
  /** Only used with two players. */
  top?: Control;
}

const IDLE: Control = { target: null, dir: 0 };

// ── Setting up ───────────────────────────────────────────────────────────

function placeRocks(n: number, rng: Rng): Rock[] {
  const rocks: Rock[] = [];
  for (let tries = 0; rocks.length < n && tries < 200; tries++) {
    const r = 4.5 + rng() * 2.5;
    const x = 18 + rng() * 64;
    const y = 58 + rng() * 44;
    if (rocks.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 14))
      continue;
    rocks.push({ x, y, r });
  }
  return rocks;
}

export function createMatch(beach: number, rng: Rng, serve: Side = 0): Match {
  const b = beachOf(beach);
  const { LINE, W } = RALLY;
  return {
    beach,
    crabs: [
      { x: W / 2, vx: 0, swing: 9 },
      { x: W / 2, vx: 0, swing: 9 },
    ],
    ball: { x: W / 2, y: LINE[serve], vx: 0, vy: 0, spin: 0, roll: 0 },
    score: [0, 0],
    rally: 0,
    serve: { side: serve, wait: RALLY.SERVE_WAIT + 0.6, told: false },
    pause: 0,
    rocks: placeRocks(b.rocks, rng),
    gulls: Array.from({ length: b.gulls }, (_, i) => ({
      x: -20,
      y: 80,
      vx: 0,
      vy: 0,
      away: 2 + i * 3 + rng() * 2,
      startled: 0,
    })),
    wind: b.wind ? { ax: 0, target: b.wind, turn: 3 } : null,
    last: null,
    winner: null,
  };
}

export function createGame(rng: Rng, players: 1 | 2 = 1): RallyState {
  return {
    players,
    match: createMatch(1, rng),
    score: 0,
    cleared: [],
    bestRally: 0,
    curveWins: 0,
    between: 0,
    over: false,
    events: [],
    cpu: { wait: 0, target: RALLY.W / 2, think: 0, error: 0 },
  };
}

export function drain(state: RallyState): RallyEvent[] {
  const out = state.events;
  state.events = [];
  return out;
}

export function speedOf(ball: Ball): number {
  return Math.hypot(ball.vx, ball.vy);
}

/** Stars for a beach: three for giving away at most one point, two for at most three. */
export function starsForBeach(conceded: number): 1 | 2 | 3 {
  return conceded <= 1 ? 3 : conceded <= 3 ? 2 : 1;
}

// ── Crabs ────────────────────────────────────────────────────────────────

function steer(crab: Crab, control: Control, top: number, dt: number): void {
  const { HALF, W } = RALLY;
  let want = 0;
  if (control.target !== null)
    want = Math.max(-top, Math.min(top, (control.target - crab.x) * 16));
  else want = Math.sign(control.dir) * top;
  crab.vx += (want - crab.vx) * Math.min(1, dt * 22);
  crab.x += crab.vx * dt;
  const lo = HALF - 5;
  const hi = W - HALF + 5;
  if (crab.x < lo || crab.x > hi) {
    crab.x = Math.max(lo, Math.min(hi, crab.x));
    crab.vx = 0;
  }
  crab.swing += dt;
}

/** Where the ball will cross a crab's line, following walls, spin and wind but not obstacles. */
export function predictX(match: Match, side: Side): number {
  const { W, BALL, LINE, CURVE, SPIN_FADE } = RALLY;
  let { x, y, vx, spin } = match.ball;
  const { vy } = match.ball;
  const wind = match.wind?.ax ?? 0;
  const line = LINE[side];
  const dt = 1 / 60;
  for (let i = 0; i < 240; i++) {
    if (side === 1 ? y - BALL <= line : y + BALL >= line) return x;
    if (side === 1 ? vy >= 0 : vy <= 0) return x;
    vx += (spin * CURVE + wind) * dt;
    spin *= Math.exp(-SPIN_FADE * dt);
    x += vx * dt;
    y += vy * dt;
    if (x < BALL) {
      x = 2 * BALL - x;
      vx = Math.abs(vx);
      spin *= -0.6;
    } else if (x > W - BALL) {
      x = 2 * (W - BALL) - x;
      vx = -Math.abs(vx);
      spin *= -0.6;
    }
  }
  return x;
}

function thinkCpu(state: RallyState, dt: number, rng: Rng): Control {
  const m = state.match;
  const cpu = state.cpu;
  const brain = cpuFor(m.beach);
  const crab = m.crabs[1];
  const coming = !m.serve && m.ball.vy < 0;
  if (!coming) {
    // Drift back to the middle, or sit under the ball while serving.
    cpu.wait = brain.react;
    const home = m.serve?.side === 1 ? crab.x : RALLY.W / 2;
    return { target: home + (crab.x - home) * 0.4, dir: 0 };
  }
  if (cpu.wait > 0) {
    cpu.wait -= dt;
    return { target: crab.x, dir: 0 };
  }
  cpu.think -= dt;
  if (cpu.think <= 0) {
    cpu.think = 0.12;
    const land = predictX(m, 1);
    // Aim off the edge of the shell to send it to the far side, now and then.
    const player = m.crabs[0].x;
    const toFar = player < RALLY.W / 2 ? 1 : -1;
    const offset = rng() < brain.aim ? toFar * (0.35 + rng() * 0.35) : 0;
    // Faster balls are harder to read, so its guess gets looser as a rally heats up.
    const heat = 0.6 + (0.4 * speedOf(m.ball)) / RALLY.SERVE_SPEED;
    if (cpu.error === 0) cpu.error = (rng() * 2 - 1) * brain.error * heat;
    cpu.target = land - offset * RALLY.HALF + cpu.error;
  }
  // A late swipe for spin on the sharper beaches.
  const near = Math.abs(m.ball.y - RALLY.LINE[1]) < 14;
  if (near && brain.swipe > 0 && Math.abs(cpu.target - crab.x) < 4) {
    const dir = m.crabs[0].x < RALLY.W / 2 ? 1 : -1;
    return { target: crab.x + dir * brain.swipe * 9, dir: 0 };
  }
  return { target: cpu.target, dir: 0 };
}

// ── The ball ─────────────────────────────────────────────────────────────

function launch(m: Match, side: Side, rng: Rng): void {
  const { SERVE_SPEED, LINE, BALL } = RALLY;
  const angle = (rng() * 2 - 1) * 0.35;
  const speed = SERVE_SPEED + (m.beach - 1) * 3;
  const crab = m.crabs[side];
  m.ball = {
    x: crab.x,
    y: side === 0 ? LINE[0] - BALL : LINE[1] + BALL,
    vx: Math.sin(angle) * speed,
    vy: Math.cos(angle) * speed * (side === 0 ? -1 : 1),
    spin: 0,
    roll: m.ball.roll,
  };
  m.serve = null;
  m.rally = 0;
  m.last = { side, spin: 0 };
}

function hit(state: RallyState, side: Side): void {
  const m = state.match;
  const { HALF, MAX_ANGLE, SPEEDUP, MAX_SPEED, SPIN_GAIN, LINE, BALL } = RALLY;
  const crab = m.crabs[side];
  const ball = m.ball;
  const offset = Math.max(-1, Math.min(1, (ball.x - crab.x) / HALF));
  const angle = offset * MAX_ANGLE;
  const speed = Math.min(MAX_SPEED, speedOf(ball) * SPEEDUP);
  ball.vx = Math.sin(angle) * speed;
  ball.vy = Math.cos(angle) * speed * (side === 0 ? -1 : 1);
  ball.y = side === 0 ? LINE[0] - BALL : LINE[1] + BALL;
  ball.spin = Math.max(-1, Math.min(1, crab.vx * SPIN_GAIN));
  crab.swing = 0;
  m.rally++;
  m.last = { side, spin: ball.spin };
  state.cpu.error = 0;
  state.cpu.think = 0;
  state.bestRally = Math.max(state.bestRally, m.rally);
  state.events.push({
    type: "hit",
    side,
    x: ball.x,
    y: ball.y,
    rally: m.rally,
    speed,
    spin: ball.spin,
  });
}

/** Bounces the ball off a round obstacle, moving with velocity (ox, oy). */
function bounceOff(
  ball: Ball,
  cx: number,
  cy: number,
  r: number,
  ox = 0,
  oy = 0,
): boolean {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const d = Math.hypot(dx, dy);
  const reach = r + RALLY.BALL;
  if (d >= reach || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  const rvx = ball.vx - ox;
  const rvy = ball.vy - oy;
  const along = rvx * nx + rvy * ny;
  if (along >= 0) {
    ball.x = cx + nx * reach;
    ball.y = cy + ny * reach;
    return false;
  }
  const speed = speedOf(ball);
  ball.vx = rvx - 2 * along * nx + ox;
  ball.vy = rvy - 2 * along * ny + oy;
  const s = speedOf(ball) || 1;
  ball.vx *= speed / s;
  ball.vy *= speed / s;
  ball.x = cx + nx * reach;
  ball.y = cy + ny * reach;
  ball.spin *= 0.4;
  return true;
}

/** Keeps the ball from crawling sideways: it always has some way to go up or down the court. */
function keepHeading(ball: Ball): void {
  const speed = speedOf(ball);
  const minVy = speed * 0.42;
  if (Math.abs(ball.vy) >= minVy) return;
  const sy = ball.vy === 0 ? 1 : Math.sign(ball.vy);
  ball.vy = sy * minVy;
  ball.vx = Math.sign(ball.vx || 1) * Math.sqrt(speed * speed - minVy * minVy);
}

function moveBall(state: RallyState, dt: number, rng: Rng): void {
  const m = state.match;
  const ball = m.ball;
  const { W, H, BALL, CURVE, SPIN_FADE, LINE, HALF } = RALLY;
  const speed = speedOf(ball);
  ball.vx += (ball.spin * CURVE + (m.wind?.ax ?? 0)) * dt;
  // Curving changes the heading, not the pace.
  const s = speedOf(ball) || 1;
  ball.vx *= speed / s;
  ball.vy *= speed / s;
  keepHeading(ball);
  ball.spin *= Math.exp(-SPIN_FADE * dt);
  const py = ball.y;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.roll += (speed * dt) / 20;

  if (ball.x < BALL || ball.x > W - BALL) {
    ball.x = ball.x < BALL ? 2 * BALL - ball.x : 2 * (W - BALL) - ball.x;
    ball.vx = -ball.vx;
    ball.spin *= -0.6;
    state.events.push({ type: "wall", x: ball.x, y: ball.y });
  }
  for (const rock of m.rocks)
    if (bounceOff(ball, rock.x, rock.y, rock.r)) {
      keepHeading(ball);
      state.events.push({ type: "rock", x: ball.x, y: ball.y });
    }
  for (const g of m.gulls) {
    if (g.away > 0) continue;
    if (bounceOff(ball, g.x, g.y, 5, g.vx, g.vy)) {
      keepHeading(ball);
      g.startled = 1.2;
      g.vy = -30 - rng() * 10;
      g.vx = Math.sign(g.vx || 1) * 70;
      state.events.push({ type: "gull", x: ball.x, y: ball.y });
    }
  }

  // The shells. A crab only returns a ball coming its way that crosses its line on its shell.
  const reach = HALF + BALL * 0.9;
  if (
    ball.vy > 0 &&
    py + BALL <= LINE[0] + 1 &&
    ball.y + BALL >= LINE[0] &&
    Math.abs(ball.x - m.crabs[0].x) <= reach
  )
    hit(state, 0);
  else if (
    ball.vy < 0 &&
    py - BALL >= LINE[1] - 1 &&
    ball.y - BALL <= LINE[1] &&
    Math.abs(ball.x - m.crabs[1].x) <= reach
  )
    hit(state, 1);

  if (ball.y - BALL > H) point(state, 1);
  else if (ball.y + BALL < 0) point(state, 0);
}

function point(state: RallyState, winner: Side): void {
  const m = state.match;
  m.score[winner]++;
  const curve =
    m.last?.side === winner && Math.abs(m.last.spin) >= 0.6 && m.rally > 0;
  let points = 0;
  if (state.players === 1 && winner === 0) {
    points = RALLY.POINT + RALLY.PER_HIT * m.rally;
    if (curve) state.curveWins++;
  }
  state.score += points;
  state.events.push({
    type: "point",
    winner,
    x: m.ball.x,
    rally: m.rally,
    points,
    curve,
  });
  m.ball.vx = m.ball.vy = 0;
  m.ball.spin = 0;
  m.ball.y = winner === 0 ? -20 : RALLY.H + 20;
  m.last = null;
  if (m.score[winner] >= RALLY.TO_WIN) {
    m.winner = winner;
    const flawless = m.score[winner === 0 ? 1 : 0] === 0;
    state.events.push({ type: "match", winner, beach: m.beach, flawless });
    if (state.players === 2) {
      state.over = true;
      state.events.push({ type: "over" });
      return;
    }
    if (winner === 0) {
      state.score += RALLY.BEACH * m.beach + (flawless ? RALLY.FLAWLESS : 0);
      state.cleared.push({ beach: m.beach, conceded: m.score[1] });
      state.between = RALLY.BEACH_PAUSE;
    } else {
      state.over = true;
      state.events.push({ type: "over" });
    }
    return;
  }
  // The side that lost the point serves the next one.
  m.pause = RALLY.POINT_PAUSE;
  m.serve = { side: winner === 0 ? 1 : 0, wait: RALLY.SERVE_WAIT, told: false };
}

// ── The court ────────────────────────────────────────────────────────────

function moveGulls(m: Match, dt: number, rng: Rng): void {
  for (const g of m.gulls) {
    if (g.away > 0) {
      g.away -= dt;
      if (g.away <= 0) {
        const fromLeft = rng() < 0.5;
        g.x = fromLeft ? -8 : RALLY.W + 8;
        g.y = 55 + rng() * 50;
        g.vx = (fromLeft ? 1 : -1) * (14 + rng() * 10);
        g.vy = 0;
        g.startled = 0;
      }
      continue;
    }
    g.startled = Math.max(0, g.startled - dt);
    // Wanders gently up and down as it crosses.
    if (!g.startled) g.vy += (rng() - 0.5) * 30 * dt - g.vy * dt;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    if (g.x < -12 || g.x > RALLY.W + 12 || g.y < -12) {
      g.away = 2 + rng() * 4;
    }
  }
}

function blowWind(m: Match, dt: number, rng: Rng): void {
  const w = m.wind;
  if (!w) return;
  w.turn -= dt;
  if (w.turn <= 0) {
    const top = beachOf(m.beach).wind;
    w.target = (rng() < 0.5 ? -1 : 1) * top * (0.5 + rng() * 0.5);
    w.turn = 3.5 + rng() * 3;
  }
  w.ax += (w.target - w.ax) * Math.min(1, dt * 1.5);
}

/** One step of `dt` seconds. */
export function step(
  state: RallyState,
  dt: number,
  controls: Controls,
  rng: Rng,
): void {
  if (state.over) return;
  const m = state.match;

  if (state.between > 0) {
    state.between -= dt;
    steer(m.crabs[0], controls.bottom, RALLY.CRAB_SPEED, dt);
    if (state.between <= 0) {
      const beach = m.beach + 1;
      state.match = createMatch(beach, rng, 0);
      state.events.push({ type: "beach", beach });
    }
    return;
  }

  const top =
    state.players === 2 ? (controls.top ?? IDLE) : thinkCpu(state, dt, rng);
  const topSpeed =
    state.players === 2 ? RALLY.CRAB_SPEED : cpuFor(m.beach).speed;
  steer(m.crabs[0], controls.bottom, RALLY.CRAB_SPEED, dt);
  steer(m.crabs[1], top, topSpeed, dt);
  moveGulls(m, dt, rng);
  blowWind(m, dt, rng);
  if (m.winner !== null) return;

  if (m.pause > 0) {
    m.pause -= dt;
    return;
  }
  if (m.serve) {
    const crab = m.crabs[m.serve.side];
    m.ball.x = crab.x;
    m.ball.y =
      m.serve.side === 0
        ? RALLY.LINE[0] - RALLY.BALL - 1
        : RALLY.LINE[1] + RALLY.BALL + 1;
    if (!m.serve.told) {
      m.serve.told = true;
      state.events.push({ type: "serve", side: m.serve.side });
    }
    m.serve.wait -= dt;
    if (m.serve.wait <= 0) launch(m, m.serve.side, rng);
    return;
  }
  moveBall(state, dt, rng);
}
