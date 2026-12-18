/**
 * Moon Base. A crane swings modules back and forth above a launch pad on the moon. Tap to let one
 * go: it drifts down in the low gravity and lands on the stack. Land it over the module below or
 * it tumbles off; land it dead centre for a perfect dock. Stack carelessly and the weight above
 * some module ends up past its edge, and the top of the base topples. Build the base to its
 * height and it launches, and the next base starts on a fresh pad, a little harder.
 *
 * The world is 100 units wide. Heights are measured up from the pad. Later bases swing faster,
 * use narrower modules and add a sideways solar wind that pushes a falling module.
 */

export const MOON = {
  WIDTH: 100,
  PAD_WIDTH: 36,
  MODULE_HEIGHT: 9,
  /** How far above the top of the stack the crane carries the next module. */
  CRANE_GAP: 24,
  GRAVITY: 70,
  /** Landing this close to centre is a perfect dock, and snaps into line. */
  PERFECT: 1.6,
  LIVES: 3,
  POINTS_MODULE: 10,
  POINTS_PERFECT: 5,
  POINTS_LAUNCH: 50,
} as const;

export type ModuleKind = "hab" | "lab" | "dome" | "tank";

const BASE_WIDTH: Record<ModuleKind, number> = {
  hab: 26,
  lab: 22,
  dome: 19,
  tank: 16,
};

export interface Module {
  kind: ModuleKind;
  /** Centre. */
  x: number;
  w: number;
}

export interface Falling extends Module {
  /** Height of the module's bottom above the pad. */
  y: number;
  vy: number;
  vx: number;
}

export type MoonEvent =
  | { type: "drop"; x: number }
  | { type: "land"; x: number; y: number; perfect: boolean; combo: number }
  | { type: "miss"; module: Falling; side: -1 | 1 }
  | { type: "topple"; modules: Module[]; fromHeight: number; side: -1 | 1 }
  | { type: "launch"; level: number; modules: Module[] }
  | { type: "over" };

export interface MoonState {
  level: number;
  score: number;
  lives: number;
  combo: number;
  tower: Module[];
  /** Crane phase, radians. */
  phase: number;
  held: Module;
  falling: Falling | null;
  /** Mistakes on the current base, for its stars. */
  lost: number;
  cleared: Array<{ level: number; lost: number }>;
  over: boolean;
  events: MoonEvent[];
}

/** Modules needed to launch a base. */
export function targetFor(level: number): number {
  return Math.min(12, 4 + level);
}

/** Radians per second the crane swings. */
export function swingFor(level: number): number {
  return 1.2 + Math.min(1.6, (level - 1) * 0.14);
}

/** Sideways solar wind on a falling module, units per second: none until base 4. */
export function windFor(level: number): number {
  if (level < 4) return 0;
  const strength = Math.min(9, 2 + (level - 4) * 1.2);
  return level % 2 === 0 ? strength : -strength;
}

export function starsForBase(lost: number): 1 | 2 | 3 {
  return lost === 0 ? 3 : lost === 1 ? 2 : 1;
}

function newModule(level: number, rnd: () => number): Module {
  const kinds: ModuleKind[] =
    level <= 2 ? ["hab", "lab"] : ["hab", "lab", "dome", "tank"];
  const kind = kinds[Math.floor(rnd() * kinds.length)]!;
  const shrink = 1 - Math.min(0.3, (level - 1) * 0.035);
  return { kind, x: MOON.WIDTH / 2, w: BASE_WIDTH[kind] * shrink };
}

export function createGame(rnd: () => number = Math.random): MoonState {
  return {
    level: 1,
    score: 0,
    lives: MOON.LIVES,
    combo: 0,
    tower: [],
    phase: 0,
    held: newModule(1, rnd),
    falling: null,
    lost: 0,
    cleared: [],
    over: false,
    events: [],
  };
}

/** The pad the first module sits on. */
export const PAD: Module = {
  kind: "hab",
  x: MOON.WIDTH / 2,
  w: MOON.PAD_WIDTH,
};

export function towerHeight(state: MoonState): number {
  return state.tower.length * MOON.MODULE_HEIGHT;
}

/** Where the crane holds the next module now. */
export function craneX(state: MoonState): number {
  const reach = MOON.WIDTH / 2 - state.held.w / 2 - 4;
  return MOON.WIDTH / 2 + Math.sin(state.phase) * reach;
}

export function craneHeight(state: MoonState): number {
  return towerHeight(state) + MOON.CRANE_GAP;
}

/** Lets the held module go, if none is falling. */
export function drop(state: MoonState): void {
  if (state.over || state.falling) return;
  const x = craneX(state);
  state.falling = {
    ...state.held,
    x,
    y: craneHeight(state),
    vy: 0,
    vx: windFor(state.level),
  };
  state.events.push({ type: "drop", x });
}

/**
 * The first module, from the bottom, that has more weight above it past its own edge than it can
 * hold, or -1 when the stack stands. Weight goes with width. The pad never tips.
 */
export function weakPoint(tower: readonly Module[]): number {
  for (let i = 0; i < tower.length - 1; i++) {
    const above = tower.slice(i + 1);
    const mass = above.reduce((m, a) => m + a.w, 0);
    const centre = above.reduce((m, a) => m + a.x * a.w, 0) / mass;
    if (Math.abs(centre - tower[i]!.x) > tower[i]!.w / 2) return i;
  }
  return -1;
}

function loseLife(state: MoonState, rnd: () => number): void {
  state.lives--;
  state.lost++;
  state.combo = 0;
  if (state.lives <= 0) {
    state.over = true;
    state.events.push({ type: "over" });
  } else state.held = newModule(state.level, rnd);
}

export function step(
  state: MoonState,
  dt: number,
  rnd: () => number = Math.random,
): void {
  if (state.over) return;
  state.phase += swingFor(state.level) * dt;
  const f = state.falling;
  if (!f) return;
  f.vy += MOON.GRAVITY * dt;
  f.y -= f.vy * dt;
  f.x += f.vx * dt;
  const top = towerHeight(state);
  if (f.y > top) return;

  state.falling = null;
  const below = state.tower.at(-1) ?? PAD;
  const dx = f.x - below.x;
  if (Math.abs(dx) > below.w / 2) {
    state.events.push({ type: "miss", module: f, side: dx < 0 ? -1 : 1 });
    loseLife(state, rnd);
    return;
  }
  const perfect = Math.abs(dx) < MOON.PERFECT;
  state.combo = perfect ? state.combo + 1 : 0;
  const placed: Module = { kind: f.kind, w: f.w, x: perfect ? below.x : f.x };
  state.tower.push(placed);
  state.score +=
    MOON.POINTS_MODULE +
    (perfect ? MOON.POINTS_PERFECT * Math.min(6, state.combo) : 0);
  state.events.push({
    type: "land",
    x: placed.x,
    y: top,
    perfect,
    combo: state.combo,
  });

  const weak = weakPoint(state.tower);
  if (weak >= 0) {
    const fallen = state.tower.splice(weak + 1);
    const centre =
      fallen.reduce((m, a) => m + a.x * a.w, 0) /
      fallen.reduce((m, a) => m + a.w, 0);
    state.events.push({
      type: "topple",
      modules: fallen,
      fromHeight: (weak + 1) * MOON.MODULE_HEIGHT,
      side: centre < state.tower[weak]!.x ? -1 : 1,
    });
    loseLife(state, rnd);
    return;
  }

  if (state.tower.length >= targetFor(state.level)) {
    state.events.push({
      type: "launch",
      level: state.level,
      modules: state.tower,
    });
    state.score += MOON.POINTS_LAUNCH + state.level * 10;
    state.cleared.push({ level: state.level, lost: state.lost });
    state.level++;
    state.lost = 0;
    state.tower = [];
  }
  state.held = newModule(state.level, rnd);
}

/** Hands the events since the last call to whoever draws and plays them. */
export function drain(state: MoonState): MoonEvent[] {
  const events = state.events;
  state.events = [];
  return events;
}
