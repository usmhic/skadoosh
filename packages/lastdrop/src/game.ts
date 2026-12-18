/**
 * Last Drop. A glass waits under the tap of a neon soda bar with a line drawn on it. Hold to
 * pour, let go to stop, and the drink should settle on the line. Two things make that hard: the
 * stream already in the air still lands after you let go, and fizzy drinks throw up a head of
 * foam that hides the level and can run over the rim before it settles.
 *
 * Glasses change shape, so the level climbs at a different speed in every glass: slow at the
 * wide top of a cone, fast in its narrow foot. Later orders bring layered drinks (two lines, two
 * liquids) and a tap whose pressure surges and fades.
 *
 * A round is five drinks. A drink settled inside the band around its line counts; a drink short
 * of it, over it or spilled is a miss, and the third miss ends the run.
 */

export const DROP = {
  MISSES: 3,
  DRINKS_PER_ROUND: 5,
  /** Seconds a drop takes from the tap to the glass. */
  FALL: 0.22,
  /** Seconds after the last landing before a level is judged. */
  SETTLE: 0.7,
  /** Seconds the customer waits for each layer before taking it as it is. */
  PATIENCE: 9,
  POINTS_HIT: 50,
  POINTS_ACCURACY: 100,
  POINTS_PERFECT: 50,
  /** Within this share of the band counts as perfect. */
  PERFECT_SHARE: 0.3,
  POINTS_ROUND: 100,
  /** Share of foam that turns back into drink as it settles. */
  FOAM_RETURN: 0.25,
  /** Foam thrown up per volume poured, for a drink of fizz 1. */
  FOAM: 0.6,
  FILL_SECONDS: 2.6,
} as const;

export type GlassKind =
  | "highball"
  | "pint"
  | "cone"
  | "goblet"
  | "tumbler"
  | "flute";

export interface Glass {
  kind: GlassKind;
  /** Height in world units (the tallest glass is 1). */
  height: number;
  /** Inner radius at a height from 0 (foot) to 1 (rim), in the same units. */
  radius: (t: number) => number;
}

export const GLASSES: Record<GlassKind, Glass> = {
  highball: { kind: "highball", height: 1, radius: () => 0.26 },
  pint: { kind: "pint", height: 0.92, radius: (t) => 0.25 + 0.08 * t },
  cone: { kind: "cone", height: 0.62, radius: (t) => 0.03 + 0.42 * t },
  goblet: {
    kind: "goblet",
    height: 0.66,
    radius: (t) => 0.12 + 0.28 * Math.sin(Math.PI * (0.15 + 0.7 * t)),
  },
  tumbler: { kind: "tumbler", height: 0.55, radius: (t) => 0.33 + 0.03 * t },
  flute: {
    kind: "flute",
    height: 0.95,
    radius: (t) => 0.1 + 0.08 * Math.sin(Math.PI * t * 0.9),
  },
};

const SLICES = 200;
const volumeCache = new Map<GlassKind, Float64Array>();

/** Volume below each of SLICES+1 heights, foot to rim. */
function table(glass: Glass): Float64Array {
  let t = volumeCache.get(glass.kind);
  if (t) return t;
  t = new Float64Array(SLICES + 1);
  const dh = glass.height / SLICES;
  for (let i = 1; i <= SLICES; i++) {
    const r = glass.radius((i - 0.5) / SLICES);
    t[i] = t[i - 1]! + Math.PI * r * r * dh;
  }
  volumeCache.set(glass.kind, t);
  return t;
}

export function capacity(glass: Glass): number {
  return table(glass)[SLICES]!;
}

/** Volume up to a fill height (0 foot, 1 rim). */
export function volumeAt(glass: Glass, level: number): number {
  const t = table(glass);
  const x = Math.max(0, Math.min(1, level)) * SLICES;
  const i = Math.floor(x);
  if (i >= SLICES) return t[SLICES]!;
  return t[i]! + (t[i + 1]! - t[i]!) * (x - i);
}

/** Fill height (0 foot, 1 rim) for a volume; above 1 when it runs over. */
export function levelOf(glass: Glass, volume: number): number {
  const t = table(glass);
  if (volume <= 0) return 0;
  if (volume >= t[SLICES]!) return 1 + (volume - t[SLICES]!) / capacity(glass);
  let lo = 0;
  let hi = SLICES;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (t[mid]! < volume) lo = mid;
    else hi = mid;
  }
  return (lo + (volume - t[lo]!) / (t[hi]! - t[lo]!)) / SLICES;
}

export interface Liquid {
  name: string;
  /** How much foam it throws up per volume poured. */
  fizz: number;
  colour: string;
}

export const LIQUIDS = {
  lemonade: { name: "lemonade", fizz: 0.35, colour: "#f4e27a" },
  cola: { name: "cola", fizz: 0.75, colour: "#5a2a1a" },
  orange: { name: "orange juice", fizz: 0, colour: "#ff9a2e" },
  berry: { name: "berry syrup", fizz: 0, colour: "#c2185b" },
  mint: { name: "mint soda", fizz: 0.55, colour: "#7be0b0" },
  grape: { name: "grape fizz", fizz: 0.9, colour: "#8e44ad" },
  milk: { name: "milkshake", fizz: 0.15, colour: "#f7e9e4" },
} as const satisfies Record<string, Liquid>;

export type LiquidId = keyof typeof LIQUIDS;

/** One line to pour to, in one liquid. */
export interface Layer {
  liquid: LiquidId;
  /** Fill height of the line, 0 foot to 1 rim. */
  target: number;
}

export interface Order {
  glass: GlassKind;
  layers: Layer[];
  /** Half the width of the band that counts, in fill height. */
  band: number;
  /** How hard the tap runs: 0 steady, up to 1 for big surges. */
  surge: number;
}

export type Verdict = "perfect" | "good" | "short" | "over" | "spill";

export type DropEvent =
  | {
      type: "verdict";
      verdict: Verdict;
      layer: number;
      error: number;
      points: number;
    }
  | { type: "drink"; ok: boolean }
  | { type: "round"; round: number; misses: number; bonus: number }
  | { type: "next" }
  | { type: "over" };

export interface DropState {
  round: number;
  /** Drink number within the round, from 0. */
  drink: number;
  order: Order;
  /** Layer being poured. */
  layer: number;
  /** Volume settled in the glass per layer, poured so far. */
  volumes: number[];
  foam: number;
  /** Drops in the air: when each lands, and how much. */
  air: Array<{ at: number; volume: number }>;
  pouring: boolean;
  /** How hard the tap runs right now, ramping up when held. */
  flow: number;
  clock: number;
  /** Seconds since anything last landed (or the pour began). */
  quiet: number;
  /** Seconds left on the customer's patience for this layer. */
  patience: number;
  /** True once anything has been poured into this layer. */
  started: boolean;
  /** Seconds left of the pause after a drink, before the next glass slides in. */
  pause: number;
  score: number;
  misses: number;
  /** Misses in the current round, for its stars. */
  roundMisses: number;
  combo: number;
  bestCombo: number;
  perfects: number;
  cleared: Array<{ round: number; misses: number }>;
  over: boolean;
  events: DropEvent[];
}

export type Rng = () => number;

/** A seeded random source (mulberry32). */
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

function pick<T>(list: readonly T[], rng: Rng): T {
  return list[Math.floor(rng() * list.length)]!;
}

/** The order for a drink: easy and steady at first, then shapes, fizz, layers and surges. */
export function makeOrder(round: number, drink: number, rng: Rng): Order {
  const n = (round - 1) * DROP.DRINKS_PER_ROUND + drink; // 0, 1, 2, …
  const glasses: GlassKind[] =
    round === 1
      ? ["highball", "tumbler"]
      : round === 2
        ? ["highball", "pint", "tumbler", "goblet"]
        : ["highball", "pint", "tumbler", "goblet", "cone", "flute"];
  const glass = pick(glasses, rng);
  const still: LiquidId[] = ["orange", "berry", "milk"];
  const fizzy: LiquidId[] =
    round <= 2 ? ["lemonade", "mint"] : ["lemonade", "mint", "cola", "grape"];
  const liquid =
    n < 2
      ? "orange"
      : rng() < Math.min(0.75, 0.2 + n * 0.06)
        ? pick(fizzy, rng)
        : pick(still, rng);
  const band = Math.max(0.03, 0.07 - n * 0.0018);
  const layered =
    round >= 3 && rng() < Math.min(0.45, 0.15 + (round - 3) * 0.1);
  const layers: Layer[] = layered
    ? [
        {
          liquid: pick(["berry", "orange"] as LiquidId[], rng),
          target: 0.25 + rng() * 0.15,
        },
        { liquid: pick(fizzy, rng), target: 0.68 + rng() * 0.12 },
      ]
    : [
        {
          liquid,
          target: 0.45 + rng() * (LIQUIDS[liquid].fizz > 0.5 ? 0.3 : 0.38),
        },
      ];
  const surge =
    round >= 4
      ? Math.min(1, 0.3 + (round - 4) * 0.2) * (rng() < 0.6 ? 1 : 0)
      : 0;
  return { glass, layers, band, surge };
}

export function createGame(rng: Rng, firstRound = 1): DropState {
  const state: DropState = {
    round: firstRound,
    drink: 0,
    order: makeOrder(firstRound, 0, rng),
    layer: 0,
    volumes: [0],
    foam: 0,
    air: [],
    pouring: false,
    flow: 0,
    clock: 0,
    quiet: 0,
    patience: DROP.PATIENCE,
    started: false,
    pause: 0,
    score: 0,
    misses: 0,
    roundMisses: 0,
    combo: 0,
    bestCombo: 0,
    perfects: 0,
    cleared: [],
    over: false,
    events: [],
  };
  return attachRng(state, rng);
}

export function glassOf(state: DropState): Glass {
  return GLASSES[state.order.glass];
}

/** Everything settled in the glass so far. */
export function settled(state: DropState): number {
  return state.volumes.reduce((a, b) => a + b, 0);
}

/** The settled fill height (0 foot, 1 rim). */
export function liquidLevel(state: DropState): number {
  return levelOf(glassOf(state), settled(state));
}

/** The top of the foam (0 foot, 1 rim, above 1 when it runs over). */
export function foamLevel(state: DropState): number {
  return levelOf(glassOf(state), settled(state) + state.foam);
}

/**
 * Volume a full-pressure tap pours each second. Bar staff turn the tap down for small glasses,
 * so any glass fills from empty in about `FILL_SECONDS`; the shape still decides where the
 * level climbs fast and where it crawls.
 */
export function tapRate(glass: Glass): number {
  return capacity(glass) / DROP.FILL_SECONDS;
}

/** The tap's pressure now, 0.55–1.15 when surging, 1 when steady. */
export function pressure(state: DropState): number {
  const s = state.order.surge;
  if (!s) return 1;
  return (
    1 +
    s * 0.3 * Math.sin(state.clock * 3.1) +
    s * 0.12 * Math.sin(state.clock * 7.3)
  );
}

export function setPouring(state: DropState, on: boolean): void {
  if (state.over || state.pause > 0) {
    state.pouring = false;
    return;
  }
  state.pouring = on;
}

export function step(state: DropState, dt: number): void {
  if (state.over) return;
  state.clock += dt;
  if (state.pause > 0) {
    state.pause -= dt;
    if (state.pause <= 0) nextDrink(state);
    return;
  }
  const glass = glassOf(state);
  const liquid = LIQUIDS[state.order.layers[state.layer]!.liquid];

  // The tap opens over a tenth of a second and shuts at once.
  state.flow = state.pouring ? Math.min(1, state.flow + dt * 10) : 0;
  if (state.flow > 0) {
    state.started = true;
    state.air.push({
      at: state.clock + DROP.FALL,
      volume: tapRate(glass) * state.flow * pressure(state) * dt,
    });
  }

  // What lands this step goes in, with its foam.
  let landed = 0;
  while (state.air.length && state.air[0]!.at <= state.clock)
    landed += state.air.shift()!.volume;
  if (landed > 0) {
    state.volumes[state.layer]! += landed;
    state.foam += landed * liquid.fizz * DROP.FOAM;
    state.quiet = 0;
  } else {
    state.quiet += dt;
  }
  // Foam sinks, and some of it turns back into drink.
  const sink = state.foam * Math.min(1, 1.5 * dt);
  state.foam -= sink;
  state.volumes[state.layer]! += sink * DROP.FOAM_RETURN;
  if (state.foam < capacity(glass) * 0.002) {
    state.volumes[state.layer]! += state.foam * DROP.FOAM_RETURN;
    state.foam = 0;
  }

  if (settled(state) + state.foam > capacity(glass)) {
    judge(state, "spill");
    return;
  }

  if (state.started) state.patience -= dt;
  const resting =
    state.started &&
    !state.pouring &&
    state.air.length === 0 &&
    state.quiet >= DROP.SETTLE &&
    state.foam === 0;
  if (resting || state.patience <= 0) judge(state);
}

/** Judges the layer being poured. */
function judge(state: DropState, forced?: Verdict): void {
  const glass = glassOf(state);
  const layer = state.order.layers[state.layer]!;
  // Anything still in the air lands for the judging.
  const level = levelOf(
    glass,
    settled(state) + state.air.reduce((a, d) => a + d.volume, 0),
  );
  const error = level - layer.target;
  const band = state.order.band;
  let verdict: Verdict;
  if (forced) verdict = forced;
  else if (Math.abs(error) <= band * DROP.PERFECT_SHARE) verdict = "perfect";
  else if (Math.abs(error) <= band) verdict = "good";
  else verdict = error < 0 ? "short" : "over";
  const ok = verdict === "perfect" || verdict === "good";
  let points = 0;
  if (ok) {
    state.combo = verdict === "perfect" ? state.combo + 1 : 0;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    if (verdict === "perfect") state.perfects++;
    points = Math.round(
      DROP.POINTS_HIT +
        DROP.POINTS_ACCURACY * (1 - Math.abs(error) / band) +
        (verdict === "perfect"
          ? DROP.POINTS_PERFECT * Math.min(5, state.combo)
          : 0),
    );
    state.score += points;
  } else state.combo = 0;
  state.events.push({
    type: "verdict",
    verdict,
    layer: state.layer,
    error,
    points,
  });
  state.pouring = false;
  state.flow = 0;
  state.air = [];

  if (ok && state.layer + 1 < state.order.layers.length) {
    // On to the next layer, in a new liquid.
    state.layer++;
    state.volumes.push(0);
    state.patience = DROP.PATIENCE;
    state.started = false;
    state.quiet = 0;
    return;
  }
  state.events.push({ type: "drink", ok });
  if (!ok) {
    state.misses++;
    state.roundMisses++;
    if (state.misses >= DROP.MISSES) {
      state.over = true;
      state.events.push({ type: "over" });
      return;
    }
  }
  state.pause = 1.3;
}

function nextDrink(state: DropState): void {
  state.drink++;
  if (state.drink >= DROP.DRINKS_PER_ROUND) {
    const bonus =
      DROP.POINTS_ROUND * state.round +
      (state.roundMisses === 0 ? DROP.POINTS_ROUND : 0);
    state.score += bonus;
    state.cleared.push({ round: state.round, misses: state.roundMisses });
    state.events.push({
      type: "round",
      round: state.round,
      misses: state.roundMisses,
      bonus,
    });
    state.round++;
    state.drink = 0;
    state.roundMisses = 0;
  }
  state.order = makeOrderFor(state);
  state.layer = 0;
  state.volumes = [0];
  state.foam = 0;
  state.air = [];
  state.flow = 0;
  state.quiet = 0;
  state.patience = DROP.PATIENCE;
  state.started = false;
  state.pause = 0;
  state.events.push({ type: "next" });
}

/** Orders come from a sequence seeded by the run, so a run can be replayed. */
const rngs = new WeakMap<DropState, Rng>();
function attachRng(state: DropState, rng: Rng): DropState {
  rngs.set(state, rng);
  return state;
}
function makeOrderFor(state: DropState): Order {
  return makeOrder(state.round, state.drink, rngs.get(state) ?? Math.random);
}

export function starsForRound(misses: number): 1 | 2 | 3 {
  return misses === 0 ? 3 : misses === 1 ? 2 : 1;
}

export function drain(state: DropState): DropEvent[] {
  const events = state.events;
  state.events = [];
  return events;
}
