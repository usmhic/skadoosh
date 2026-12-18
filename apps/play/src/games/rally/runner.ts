import {
  beachOf,
  createGame,
  drain,
  predictX,
  RALLY,
  seeded,
  step,
  type Control,
  type Gull,
  type Match,
  type RallyEvent,
  type RallyState,
  type Rng,
  type Rock,
  type Side,
} from "@skaddosh/rally";
import { buzz } from "../../lib/haptics";
import { sound } from "../../lib/sound";
import { ArcadeRunner } from "../shared/arcade-runner";

/**
 * Draws Crab Rally and runs its loop. The engine (packages/rally) moves the crabs and the ball and
 * keeps score; here it's a strip of sand seen from above, with a rope across the middle, the sea
 * lapping at the sides on a wide screen, and two crabs scuttling at either end.
 *
 * A pointer steers the bottom crab to wherever it is across the court: a mouse just by moving, a
 * finger by dragging anywhere. Arrow keys or A and D work too. With two players, a finger on each
 * half steers that half's crab, and the top crab takes A and D while the bottom one takes arrows.
 */

export interface Hud {
  score: number;
  beach: number;
  beachName: string;
  me: number;
  them: number;
  rally: number;
}

export interface RunnerOptions {
  onHud: (hud: Hud) => void;
  onOver: (game: RallyState) => void;
  reducedMotion: boolean;
}

export const SAND = "#f3dfae";
const SAND_DARK = "#e2c88c";
const WET = "#d8bd84";
const SEA = "#5cc3c9";
const SEA_DEEP = "#3a9fb0";
const FOAM = "#f6fbf7";
export const INK = "#3b2a1e";
const ROPE = "#a8794a";
export const CORAL = "#e8553e";
const VIOLET = "#7a5cd0";
const TEAL = "#1f9e89";
const ROCK = "#8b8f94";
const POOL = "#7fd0d6";
export const FONT = '"Sniglet", "Geist Variable", system-ui, sans-serif';

/** The beach ball's panels, in order round the ball. */
const PANELS = [
  "#e8553e",
  "#ffd23f",
  "#3aa0e0",
  "#ffffff",
  "#5cc36b",
  "#ffffff",
];

interface Wisp {
  x: number;
  y: number;
  len: number;
  t: number;
}

export class RallyRunner extends ArcadeRunner {
  private game: RallyState;
  private rng: Rng;
  private players: 1 | 2 = 1;
  /** Where pointers want each crab, in court units: bottom, top. */
  private aim: [number | null, number | null] = [null, null];
  private pointers = new Map<number, Side>();
  private keys = new Set<string>();
  private banner: { text: string; sub: string; t: number } | null = null;
  private wisps: Wisp[] = [];
  private trail: Array<{ x: number; y: number; t: number }> = [];
  private hudAt = 0;
  private flashSide: { side: Side; t: number } | null = null;
  private attractBrain = { think: 0, target: 50 };

  constructor(
    canvas: HTMLCanvasElement,
    private options: RunnerOptions,
  ) {
    super(canvas, options.reducedMotion, [SAND, SAND]);
    this.rng = seeded(Date.now() & 0xffff);
    this.game = createGame(this.rng);
    void document.fonts?.load(`800 20px ${FONT}`);
    this.listenPointers();
    this.boot();
  }

  start(players: 1 | 2 = 1): void {
    this.players = players;
    this.rng = seeded((Date.now() * 7) & 0xfffffff);
    this.game = createGame(this.rng, players);
    drain(this.game);
    this.aim = [null, null];
    this.trail = [];
    this.mode = "play";
    this.resetEffects();
    this.flash = 0;
    this.banner =
      players === 2
        ? { text: "First to five", sub: "Coral vs Teal", t: 1.6 }
        : { text: beachOf(1).name, sub: "Beach 1 · first to five", t: 1.8 };
    this.pushHud();
  }

  // ── Space and scale ────────────────────────────────────────────────────

  /** The court on screen: its corner and how many pixels one court unit is. */
  private get court(): { x: number; y: number; k: number } {
    const top = Math.max(84, this.height * 0.11);
    const bottom = Math.max(52, this.height * 0.07);
    const room = this.height - top - bottom;
    const k = Math.min((this.width - 16) / RALLY.W, room / RALLY.H);
    return {
      x: (this.width - RALLY.W * k) / 2,
      y: top + (room - RALLY.H * k) / 2,
      k,
    };
  }
  private sx(x: number): number {
    const c = this.court;
    return c.x + x * c.k;
  }
  private sy(y: number): number {
    const c = this.court;
    return c.y + y * c.k;
  }

  // ── Input ──────────────────────────────────────────────────────────────

  private listenPointers(): void {
    const at = (e: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      const c = this.court;
      return {
        x: (e.clientX - rect.left - c.x) / c.k,
        y: (e.clientY - rect.top - c.y) / c.k,
      };
    };
    const sideOf = (y: number): Side =>
      this.players === 2 && y < RALLY.H / 2 ? 1 : 0;
    this.on(this.canvas, "pointerdown", (e: PointerEvent) => {
      const p = at(e);
      const side = sideOf(p.y);
      this.pointers.set(e.pointerId, side);
      this.aim[side] = p.x;
    });
    this.on(this.canvas, "pointermove", (e: PointerEvent) => {
      const p = at(e);
      const side =
        this.pointers.get(e.pointerId) ??
        (e.pointerType === "mouse" && this.players === 1 ? 0 : null);
      if (side === null) return;
      this.aim[side] = p.x;
    });
    const up = (e: PointerEvent) => this.pointers.delete(e.pointerId);
    this.on(this.canvas, "pointerup", up);
    this.on(this.canvas, "pointercancel", up);
  }

  protected onKey(e: KeyboardEvent, down: boolean): void {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!["ArrowLeft", "ArrowRight", "a", "d"].includes(key)) return;
    if (this.mode !== "play") return;
    e.preventDefault();
    if (down) this.keys.add(key);
    else this.keys.delete(key);
    // Keys take over from the pointer until it moves again.
    if (down) {
      if (this.players === 1 || key.startsWith("Arrow")) this.aim[0] = null;
      else this.aim[1] = null;
    }
  }

  private control(side: Side): Control {
    const left =
      this.players === 1
        ? this.keys.has("ArrowLeft") || this.keys.has("a")
        : side === 0
          ? this.keys.has("ArrowLeft")
          : this.keys.has("a");
    const right =
      this.players === 1
        ? this.keys.has("ArrowRight") || this.keys.has("d")
        : side === 0
          ? this.keys.has("ArrowRight")
          : this.keys.has("d");
    const dir = (right ? 1 : 0) - (left ? 1 : 0);
    if (dir) return { target: null, dir };
    return { target: this.aim[side], dir: 0 };
  }

  /** On the start screen the bottom crab plays itself, a little loosely. */
  private attractControl(): Control {
    const m = this.game.match;
    const brain = this.attractBrain;
    if (m.serve || m.ball.vy <= 0) return { target: 50, dir: 0 };
    brain.think -= 1 / 120;
    if (brain.think <= 0) {
      brain.think = 0.15;
      brain.target = predictX(m, 0) + (this.rng() * 2 - 1) * 8;
    }
    return { target: brain.target, dir: 0 };
  }

  // ── Loop ───────────────────────────────────────────────────────────────

  protected tick(dt: number): void {
    const g = this.game;
    if (this.mode === "attract" && (g.over || g.match.beach > 3)) {
      this.game = createGame(this.rng);
      drain(this.game);
    }
    if (this.mode === "play" || this.mode === "attract") {
      const bottom =
        this.mode === "attract" ? this.attractControl() : this.control(0);
      step(
        this.game,
        dt,
        { bottom, top: this.players === 2 ? this.control(1) : undefined },
        this.rng,
      );
    }
    for (const e of drain(this.game)) this.react(e);

    const ball = this.game.match.ball;
    if (!this.game.match.serve && Math.abs(ball.spin) > 0.25)
      this.trail.push({ x: ball.x, y: ball.y, t: 0.3 });
    for (const p of this.trail) p.t -= dt;
    this.trail = this.trail.filter((p) => p.t > 0);
    this.blowWisps(dt);
    if (this.banner) {
      this.banner.t -= dt;
      if (this.banner.t <= 0) this.banner = null;
    }
    if (this.flashSide) {
      this.flashSide.t -= dt;
      if (this.flashSide.t <= 0) this.flashSide = null;
    }
  }

  private blowWisps(dt: number): void {
    const wind = this.game.match.wind;
    const strength = wind ? Math.abs(wind.ax) / 30 : 0;
    if (wind && this.rng() < strength * dt * 30) {
      this.wisps.push({
        x: wind.ax > 0 ? -10 : RALLY.W + 10,
        y: 10 + this.rng() * (RALLY.H - 20),
        len: 6 + this.rng() * 10,
        t: 0,
      });
    }
    for (const w of this.wisps) {
      w.x += (wind?.ax ?? 0) * 2.2 * dt;
      w.t += dt;
    }
    this.wisps = this.wisps.filter(
      (w) => w.x > -30 && w.x < RALLY.W + 30 && w.t < 6,
    );
  }

  private react(e: RallyEvent): void {
    const quiet = this.mode !== "play";
    const u = this.unit;
    switch (e.type) {
      case "hit": {
        const x = this.sx(e.x);
        const y = this.sy(e.y);
        const mine = e.side === 0 || this.players === 2;
        this.ring(x, y, "#ffffff", RALLY.BALL * this.court.k, 0.3, 0.8, 2);
        this.shards(x, y, SAND_DARK, 5, 0.5);
        if (quiet) break;
        sound.play("boing", { pitch: 1 + Math.min(16, e.rally) * 0.035 });
        if (mine) buzz(6);
        if (e.speed > RALLY.MAX_SPEED * 0.92) this.pause(0.025);
        if (mine && Math.abs(e.spin) >= 0.6)
          this.floater(x, y - 4 * u, "Curve!", INK, 4.2, 0.7);
        if (e.rally >= 10 && e.rally % 5 === 0)
          this.floater(
            this.width / 2,
            this.sy(RALLY.H / 2),
            `Rally ${e.rally}!`,
            INK,
            6,
            0.9,
          );
        break;
      }
      case "wall":
        this.shards(this.sx(e.x), this.sy(e.y), SAND_DARK, 4, 0.4);
        if (!quiet) sound.play("tick");
        break;
      case "rock":
        this.shards(this.sx(e.x), this.sy(e.y), "#c9cdd1", 8, 0.7);
        if (!quiet) sound.play("bonk");
        this.shake(0.12);
        break;
      case "gull":
        this.shards(this.sx(e.x), this.sy(e.y), "#ffffff", 12, 0.8);
        if (!quiet) {
          sound.play("squawk");
          this.floater(
            this.sx(e.x),
            this.sy(e.y) - 5 * u,
            "Squawk!",
            INK,
            4,
            0.8,
          );
        }
        break;
      case "serve":
        break;
      case "point": {
        if (quiet) break;
        const mine = e.winner === 0;
        const y = this.sy(mine ? 4 : RALLY.H - 4);
        const x = this.sx(Math.max(8, Math.min(RALLY.W - 8, e.x)));
        this.flashSide = { side: mine ? 1 : 0, t: 0.5 };
        if (this.players === 1) {
          if (mine) {
            sound.play("coin");
            this.floater(x, y + 6 * u, `+${e.points}`, INK, 5.5);
            if (e.curve) this.floater(x, y + 12 * u, "Curveball!", CORAL, 4.5);
          } else {
            sound.play("splash");
            this.shake(0.25);
            buzz([12, 40, 12]);
          }
        } else {
          sound.play("coin");
          buzz(10);
        }
        this.pushHud();
        break;
      }
      case "match":
        if (quiet) break;
        if (this.players === 1 && e.winner === 0) {
          sound.play("clear");
          this.banner = {
            text: e.flawless ? "Clean sweep!" : "Beach won!",
            sub: `${beachOf(e.beach).name} is yours`,
            t: RALLY.BEACH_PAUSE,
          };
          this.flashWith("#fff6d8", 0.4);
        }
        break;
      case "beach":
        if (quiet) break;
        sound.play("start");
        this.banner = {
          text: beachOf(e.beach).name,
          sub: `Beach ${e.beach}${this.newThing(e.beach)}`,
          t: 2,
        };
        this.pushHud();
        break;
      case "over":
        if (!quiet) this.die(this.players === 2 ? 0.6 : 0.9);
        break;
    }
  }

  /** What a beach adds, for its banner. */
  private newThing(n: number): string {
    const b = beachOf(n);
    const prev = n > 1 ? beachOf(n - 1) : null;
    if (n > 8) return " · quicker crab";
    if (b.gulls > (prev?.gulls ?? 0)) return " · watch for gulls";
    if (b.wind && !prev?.wind) return " · mind the wind";
    if (b.rocks > (prev?.rocks ?? 0)) return " · rock pools";
    return "";
  }

  protected finish(): void {
    this.options.onOver(this.game);
  }

  protected afterFrame(now: number): void {
    if (this.mode !== "play" || now - this.hudAt < 150) return;
    this.hudAt = now;
    this.pushHud();
  }

  private pushHud(): void {
    const g = this.game;
    this.options.onHud({
      score: g.score,
      beach: g.match.beach,
      beachName: beachOf(g.match.beach).name,
      me: g.match.score[0],
      them: g.match.score[1],
      rally: g.match.rally,
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  protected drawBackdrop(clock: number): void {
    const { ctx, width, height } = this;
    const c = this.court;
    ctx.fillStyle = SAND;
    ctx.fillRect(0, 0, width, height);
    // The sea at either side, when there's room for it.
    const room = c.x - 6;
    if (room > 24) {
      for (const side of [0, 1]) {
        const edge = side === 0 ? room * 0.45 : width - room * 0.45;
        const out = side === 0 ? 0 : width;
        ctx.fillStyle = WET;
        ctx.fillRect(
          Math.min(edge, side === 0 ? edge + 18 : edge - 18),
          0,
          18,
          height,
        );
        ctx.fillStyle = SEA;
        ctx.beginPath();
        ctx.moveTo(out, 0);
        for (let y = 0; y <= height + 20; y += 20) {
          const wave = Math.sin(y / 34 + clock * 1.4) * 5;
          ctx.lineTo(edge + (side === 0 ? wave : -wave), y);
        }
        ctx.lineTo(out, height);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = FOAM;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let y = 0; y <= height + 20; y += 20) {
          const wave = Math.sin(y / 34 + clock * 1.4) * 5;
          const x = edge + (side === 0 ? wave : -wave);
          if (y === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = SEA_DEEP;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(
          side === 0 ? 0 : width - room * 0.18,
          0,
          room * 0.18,
          height,
        );
        ctx.globalAlpha = 1;
      }
    }
    // A scatter of shells and pebbles, fixed in place.
    for (const st of this.stars.slice(0, 40)) {
      const x = st.x;
      const y = st.y;
      ctx.fillStyle = st.z > 0.7 ? "#fbefd3" : SAND_DARK;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.ellipse(x, y, 1.5 + st.z * 2.5, 1 + st.z * 1.5, st.t, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  protected drawWorld(clock: number): void {
    const { ctx } = this;
    const c = this.court;
    const m = this.game.match;
    const w = RALLY.W * c.k;
    const h = RALLY.H * c.k;

    // The court: smoothed sand, with a lighter end where the last point was won.
    ctx.fillStyle = "#f8e8bf";
    this.roundRect(c.x, c.y, w, h, 3 * c.k);
    ctx.fill();
    if (this.flashSide) {
      ctx.globalAlpha = this.flashSide.t;
      ctx.fillStyle = "#ffffff";
      const half = this.flashSide.side === 0 ? c.y + h / 2 : c.y;
      ctx.fillRect(c.x, half, w, h / 2);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = SAND_DARK;
    ctx.lineWidth = Math.max(2, 0.9 * c.k);
    ctx.setLineDash([2.5 * c.k, 2 * c.k]);
    this.roundRect(c.x, c.y, w, h, 3 * c.k);
    ctx.stroke();
    ctx.setLineDash([]);

    // The rope across the middle, on two posts.
    const mid = this.sy(RALLY.H / 2);
    ctx.strokeStyle = ROPE;
    ctx.lineWidth = Math.max(2, 1.1 * c.k);
    ctx.beginPath();
    ctx.moveTo(c.x - 2 * c.k, mid);
    for (let i = 1; i <= 8; i++) {
      const x = c.x - 2 * c.k + ((w + 4 * c.k) * i) / 8;
      ctx.quadraticCurveTo(x - w / 16, mid + 1.2 * c.k, x, mid);
    }
    ctx.stroke();
    for (const x of [c.x - 2 * c.k, c.x + w + 2 * c.k]) {
      ctx.fillStyle = "#7a5634";
      ctx.beginPath();
      ctx.arc(x, mid, 1.8 * c.k, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const rock of m.rocks) this.drawRock(rock, clock);
    for (const wisp of this.wisps) this.drawWisp(wisp);

    this.drawCrab(m, 0, clock);
    this.drawCrab(m, 1, clock);

    // The curve trail, then the ball and its shadow.
    for (const p of this.trail) {
      ctx.globalAlpha = (p.t / 0.3) * 0.35;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(
        this.sx(p.x),
        this.sy(p.y),
        RALLY.BALL * c.k * (p.t / 0.3),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (m.pause <= 0 && m.winner === null) this.drawBall(m);

    for (const g of m.gulls) if (g.away <= 0) this.drawGull(g, clock);
    this.drawWindFlag(m, clock);
    if (this.banner) this.drawBanner(this.banner);
  }

  private roundRect(x: number, y: number, w: number, h: number, r: number) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  private drawRock(rock: Rock, clock: number): void {
    const { ctx } = this;
    const k = this.court.k;
    const x = this.sx(rock.x);
    const y = this.sy(rock.y);
    // A tide pool round the rock, with a ripple.
    ctx.fillStyle = POOL;
    ctx.beginPath();
    ctx.ellipse(
      x,
      y + 0.6 * k,
      (rock.r + 3.2) * k,
      (rock.r + 2.4) * k,
      0.3,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.6)";
    ctx.lineWidth = 1.5;
    const ripple = (clock * 0.6 + rock.x) % 1;
    ctx.globalAlpha = 1 - ripple;
    ctx.beginPath();
    ctx.ellipse(
      x,
      y + 0.6 * k,
      (rock.r + 1 + ripple * 3) * k,
      (rock.r + 0.6 + ripple * 2.2) * k,
      0.3,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = ROCK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.5, 0.5 * k);
    ctx.beginPath();
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const bump = 1 + 0.12 * Math.sin(a * 3 + rock.x);
      const px = x + Math.cos(a) * rock.r * k * bump;
      const py = y + Math.sin(a) * rock.r * k * bump;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#b5babf";
    ctx.beginPath();
    ctx.ellipse(
      x - rock.r * 0.3 * k,
      y - rock.r * 0.35 * k,
      rock.r * 0.4 * k,
      rock.r * 0.25 * k,
      -0.4,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  private drawWisp(w: Wisp): void {
    const { ctx } = this;
    const k = this.court.k;
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = Math.max(1.5, 0.45 * k);
    ctx.lineCap = "round";
    ctx.globalAlpha = Math.min(1, w.t * 2) * 0.8;
    ctx.beginPath();
    const x = this.sx(w.x);
    const y = this.sy(w.y);
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (w.len * k) / 2, y - 1.2 * k, x + w.len * k, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  private drawWindFlag(m: Match, clock: number): void {
    if (!m.wind) return;
    const { ctx } = this;
    const k = this.court.k;
    const x = this.sx(RALLY.W) + 2 * k;
    const y = this.sy(RALLY.H / 2) - 4 * k;
    const ax = m.wind.ax / 30;
    ctx.strokeStyle = "#7a5634";
    ctx.lineWidth = Math.max(1.5, 0.5 * k);
    ctx.beginPath();
    ctx.moveTo(x, y + 4 * k);
    ctx.lineTo(x, y - 6 * k);
    ctx.stroke();
    ctx.fillStyle = CORAL;
    ctx.beginPath();
    ctx.moveTo(x, y - 6 * k);
    const len = 2 + Math.abs(ax) * 6;
    const flutter = Math.sin(clock * 12) * 0.6 * k;
    ctx.lineTo(x + Math.sign(ax || 1) * len * k, y - 4.8 * k + flutter);
    ctx.lineTo(x, y - 3.6 * k);
    ctx.closePath();
    ctx.fill();
  }

  private drawCrab(m: Match, side: Side, clock: number): void {
    const { ctx } = this;
    const k = this.court.k;
    const crab = m.crabs[side];
    const colour = side === 0 ? CORAL : this.players === 2 ? TEAL : VIOLET;
    const face = side === 0 ? -1 : 1; // Which way the net is.
    const x = this.sx(crab.x);
    const line = this.sy(RALLY.LINE[side]);
    const bw = RALLY.HALF * k;
    const bh = 4.6 * k;
    const cy = line - face * bh * 0.9;
    const walk = Math.sin(clock * 22) * Math.min(1, Math.abs(crab.vx) / 60);

    ctx.save();
    // Shadow.
    ctx.fillStyle = "rgba(90,60,20,0.16)";
    ctx.beginPath();
    ctx.ellipse(x, cy + 1.6 * k, bw * 1.05, bh * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.5, 0.55 * k);
    ctx.lineCap = "round";
    // Legs, three a side, ticking as it scuttles.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const lx = x + s * bw * (0.55 + i * 0.13);
        const ly = cy - face * bh * (0.1 - i * 0.35);
        const lift = (i % 2 ? walk : -walk) * 1.2 * k;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + s * 3 * k, ly - face * (1 + i * 0.4) * k * -1 + lift);
        ctx.stroke();
      }
    }
    // Claws reaching toward the net, snapping shut on a hit.
    const snap = crab.swing < 0.15 ? 1 - crab.swing / 0.15 : 0;
    for (const s of [-1, 1]) {
      const ax = x + s * bw * 0.78;
      const ay = cy + face * bh * 0.55;
      const tx = ax + s * 1.2 * k;
      const ty = ay + face * 2.6 * k;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(tx, ty + face * 0.6 * k, 2.1 * k, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // The pincer's gap.
      const open = (1 - snap) * 0.55;
      ctx.strokeStyle = "#f8e8bf";
      ctx.beginPath();
      ctx.moveTo(tx, ty + face * 0.6 * k);
      ctx.lineTo(
        tx + Math.sin(open) * s * -2.2 * k,
        ty + face * 0.6 * k + face * Math.cos(open) * 2.2 * k,
      );
      ctx.stroke();
      ctx.strokeStyle = INK;
    }
    // The shell.
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(x, cy, bw * 0.78, bh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.beginPath();
    ctx.ellipse(
      x - bw * 0.25,
      cy - face * bh * 0.05 - bh * 0.3,
      bw * 0.28,
      bh * 0.28,
      -0.3,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    // Eyes on stalks, looking at the ball.
    const ball = m.ball;
    const lookX = Math.max(-1, Math.min(1, (ball.x - crab.x) / 30));
    for (const s of [-1, 1]) {
      const ex = x + s * bw * 0.28;
      const ey = cy + face * bh * 1.25;
      ctx.beginPath();
      ctx.moveTo(x + s * bw * 0.2, cy + face * bh * 0.6);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(ex, ey, 1.55 * k, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(
        ex + lookX * 0.6 * k,
        ey + face * 0.4 * k,
        0.75 * k,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();
  }

  private drawBall(m: Match): void {
    const { ctx } = this;
    const k = this.court.k;
    const ball = m.ball;
    const x = this.sx(ball.x);
    const y = this.sy(ball.y);
    const r = RALLY.BALL * k;
    if (y < -r * 3 || y > this.height + r * 3) return;
    ctx.fillStyle = "rgba(90,60,20,0.2)";
    ctx.beginPath();
    ctx.ellipse(x + r * 0.35, y + r * 0.6, r, r * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
    const turn = ball.roll * Math.PI * 2 + ball.spin * 2;
    for (let i = 0; i < PANELS.length; i++) {
      const a0 = turn + (i / PANELS.length) * Math.PI * 2;
      const a1 = turn + ((i + 1) / PANELS.length) * Math.PI * 2;
      ctx.fillStyle = PANELS[i]!;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, r, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.5, 0.45 * k);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  private drawGull(g: Gull, clock: number): void {
    const { ctx } = this;
    const k = this.court.k;
    const x = this.sx(g.x);
    const y = this.sy(g.y);
    const dir = Math.sign(g.vx || 1);
    const flap = Math.sin(clock * (g.startled ? 26 : 9)) * 0.8;
    ctx.fillStyle = "rgba(90,60,20,0.15)";
    ctx.beginPath();
    ctx.ellipse(x + 3 * k, y + 6 * k, 4 * k, 1.6 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.5, 0.45 * k);
    // Wings.
    ctx.fillStyle = "#dfe3e6";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, y + s * 0.6 * k);
      ctx.quadraticCurveTo(
        x - dir * 1.5 * k,
        y + s * (4 + flap * 2) * k,
        x - dir * 3.2 * k,
        y + s * (6 + flap * 1.6) * k,
      );
      ctx.lineTo(x + dir * 1.5 * k, y + s * 1.2 * k);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Body, head, beak.
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(x, y, 3.6 * k, 1.9 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + dir * 3.4 * k, y, 1.5 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f2a33a";
    ctx.beginPath();
    ctx.moveTo(x + dir * 4.6 * k, y - 0.5 * k);
    ctx.lineTo(x + dir * 6.4 * k, y);
    ctx.lineTo(x + dir * 4.6 * k, y + 0.5 * k);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x + dir * 3.8 * k, y - 0.5 * k, 0.4 * k, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawBanner(b: { text: string; sub: string; t: number }): void {
    const { ctx } = this;
    const fade = Math.min(1, b.t * 3);
    const y = this.sy(RALLY.H / 2);
    const size = Math.max(22, Math.min(46, this.court.k * 9));
    ctx.globalAlpha = fade;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 ${size}px ${FONT}`;
    ctx.lineWidth = size * 0.22;
    ctx.strokeStyle = "#fff8e6";
    ctx.lineJoin = "round";
    ctx.strokeText(b.text, this.width / 2, y - size * 0.45);
    ctx.fillStyle = INK;
    ctx.fillText(b.text, this.width / 2, y - size * 0.45);
    ctx.font = `400 ${Math.round(size * 0.48)}px ${FONT}`;
    ctx.lineWidth = size * 0.14;
    ctx.strokeText(b.sub, this.width / 2, y + size * 0.42);
    ctx.fillText(b.sub, this.width / 2, y + size * 0.42);
    ctx.globalAlpha = 1;
  }
}
