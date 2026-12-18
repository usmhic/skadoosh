import {
  CONSTELLATION,
  createGame,
  drag,
  press,
  step,
  type ConstellationEvent,
  type Game,
  type RunStats,
} from "@skaddosh/constellation";
import { buzz } from "../../lib/haptics";
import { ArcadeRunner } from "../shared/arcade-runner";

/**
 * Draws Constellation and runs its loop. The engine owns the rules; this file turns a finger
 * into a line of light: it follows fast swipes cell by cell, lights each star as the line
 * reaches it, rises in pitch of vibration as the line grows, and names each finished
 * constellation before the next one fades in.
 */

export interface Hud {
  score: number;
  time: number;
  level: number;
  solved: number;
}

export interface RunnerOptions {
  onHud: (hud: Hud) => void;
  onOver: (stats: RunStats) => void;
  reducedMotion: boolean;
}

const LINE = "#9fd4ff";
const GOLD = "#ffd36b";
const STAR = "#e9f3ff";

const ADJECTIVES = [
  "Little",
  "Sleepy",
  "Great",
  "Wandering",
  "Quiet",
  "Bright",
  "Lost",
  "Dancing",
  "Hidden",
  "Brave",
  "Northern",
  "Golden",
];
const NOUNS = [
  "Kettle",
  "Heron",
  "Lantern",
  "Fox",
  "Teacup",
  "Anchor",
  "Comet",
  "Whale",
  "Kite",
  "Crown",
  "Bicycle",
  "Owl",
];

export class ConstellationRunner extends ArcadeRunner {
  private game: Game;
  private hudAt = 0;
  private appearAt = 0;
  private clock = 0;
  private solvedAt = -10;
  private lastPoint: [number, number] | null = null;
  private autoAt = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private options: RunnerOptions,
  ) {
    super(canvas, options.reducedMotion, ["#060a1c", "#15183d"]);
    this.game = this.attractGame();
    this.boot();
  }

  start(): void {
    this.game = createGame();
    this.mode = "play";
    this.resetEffects();
    this.appearAt = this.clock;
    this.pushHud(true);
  }

  private attractGame(): Game {
    const game = createGame({ seed: 21 });
    game.time = Infinity;
    return game;
  }

  // ── Layout ─────────────────────────────────────────────────────────────

  private layout(): { x: number; y: number; cell: number } {
    const { cols, rows } = this.game.puzzle;
    const top = 76;
    const bottom = 64;
    const cell = Math.min(
      (this.width - 32) / cols,
      (this.height - top - bottom) / rows,
      110,
    );
    return {
      x: (this.width - cell * cols) / 2,
      y: top + (this.height - top - bottom - cell * rows) / 2,
      cell,
    };
  }

  private centre(c: number): [number, number] {
    const { x, y, cell } = this.layout();
    const cols = this.game.puzzle.cols;
    return [
      x + ((c % cols) + 0.5) * cell,
      y + (Math.floor(c / cols) + 0.5) * cell,
    ];
  }

  /** The cell under a point, if the point is close enough to its middle. */
  private hit(px: number, py: number, reach: number): number | null {
    const { x, y, cell } = this.layout();
    const { cols, rows } = this.game.puzzle;
    const cx = Math.floor((px - x) / cell);
    const cy = Math.floor((py - y) / cell);
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return null;
    const mx = x + (cx + 0.5) * cell;
    const my = y + (cy + 0.5) * cell;
    if (Math.hypot(px - mx, py - my) > cell * reach) return null;
    return cy * cols + cx;
  }

  // ── Input ──────────────────────────────────────────────────────────────

  protected onPointer(
    type: "down" | "move" | "up",
    x: number,
    y: number,
  ): void {
    if (this.mode !== "play") return;
    if (type === "down") {
      const cell = this.hit(x, y, 0.7);
      this.lastPoint = [x, y];
      if (cell !== null) this.apply(press(this.game, cell));
      return;
    }
    if (type === "up") {
      this.lastPoint = null;
      return;
    }
    // Walk along the swipe so a fast finger still passes through each cell in turn.
    const from = this.lastPoint ?? [x, y];
    const { cell } = this.layout();
    const steps = Math.max(
      1,
      Math.ceil(Math.hypot(x - from[0], y - from[1]) / (cell * 0.2)),
    );
    for (let i = 1; i <= steps; i++) {
      const px = from[0] + ((x - from[0]) * i) / steps;
      const py = from[1] + ((y - from[1]) * i) / steps;
      const c = this.hit(px, py, 0.42);
      if (c !== null) this.apply(drag(this.game, c));
    }
    this.lastPoint = [x, y];
  }

  // ── Loop ───────────────────────────────────────────────────────────────

  protected tick(dt: number): void {
    this.clock += dt;
    if (this.mode === "attract") this.autoplay();
    this.apply(step(this.game, dt));
  }

  protected afterFrame(now: number): void {
    if (this.mode === "play" && now - this.hudAt > 90) {
      this.hudAt = now;
      this.pushHud();
    }
  }

  protected finish(): void {
    this.options.onOver(this.game.stats);
  }

  /** Behind the start screen the stars join themselves, one by one. */
  private autoplay(): void {
    const g = this.game;
    if (g.breakLeft > 0 || this.clock - this.autoAt < 0.16) return;
    this.autoAt = this.clock;
    const next = g.puzzle.solution[g.path.length];
    if (next === undefined) return;
    this.apply(g.path.length ? drag(g, next) : press(g, next));
  }

  private pushHud(force = false): void {
    if (this.mode !== "play" && !force) return;
    this.options.onHud({
      score: this.game.stats.score,
      time: Math.max(0, this.game.time),
      level: this.game.level,
      solved: this.game.stats.solved,
    });
  }

  private apply(events: ConstellationEvent[]): void {
    const playing = this.mode === "play";
    for (const e of events) {
      switch (e.type) {
        case "start":
        case "link": {
          const [x, y] = this.centre(e.cell);
          this.ring(x, y, LINE, this.layout().cell * 0.1, 0.35, 0.5, 2);
          this.shards(x, y, LINE, 4, 0.25);
          if (playing)
            buzz(e.type === "link" ? Math.min(14, 3 + e.length / 2) : 4);
          break;
        }
        case "undo":
          if (playing) buzz(2);
          break;
        case "solve":
          this.solved(e, playing);
          break;
        case "next":
          this.appearAt = this.clock;
          break;
        case "warning":
          if (playing) {
            this.floater(
              this.width / 2,
              this.height - 90,
              "10 seconds!",
              "#ff4d6d",
              3.6,
              1,
            );
            buzz([20, 60, 20]);
          }
          break;
        case "over":
          if (playing) {
            this.flashWith("#ff4d6d", 0.35);
            buzz([30, 40, 60]);
            this.die(0.8);
          }
          break;
      }
    }
  }

  private solved(
    e: Extract<ConstellationEvent, { type: "solve" }>,
    playing: boolean,
  ): void {
    this.solvedAt = this.clock;
    const { cell } = this.layout();
    for (const c of this.game.path) {
      const [x, y] = this.centre(c);
      this.shards(x, y, GOLD, playing ? 10 : 4, 0.5);
    }
    if (!playing) return;
    const name = `The ${pick(ADJECTIVES)} ${pick(NOUNS)}`;
    const { y } = this.layout();
    this.floater(
      this.width / 2,
      Math.max(90, y - cell * 0.1),
      name,
      GOLD,
      4.2,
      1.3,
    );
    this.floater(
      this.width / 2,
      this.height / 2,
      `+${e.points}`,
      "#ffffff",
      6,
      1,
    );
    this.floater(
      this.width / 2,
      this.height / 2 + this.unit * 7,
      `${e.clean ? "clean! " : ""}+${e.bonusTime.toFixed(1)}s`,
      e.clean ? "#7cf5c8" : "#ffffffcc",
      3.4,
      1,
    );
    this.flashWith(GOLD, 0.18);
    this.pause(0.05);
    buzz([10, 40, 10, 40, 24]);
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  protected drawWorld(clock: number): void {
    const { ctx, game } = this;
    const { puzzle, path } = game;
    const { cell } = this.layout();
    const appear = Math.min(1, (this.clock - this.appearAt) / 0.35);
    const shine = Math.max(0, 1 - (this.clock - this.solvedAt) / 0.9);
    const done = game.breakLeft > 0;
    const lineColor = done ? GOLD : LINE;

    // The line, glow first, then a bright core.
    if (path.length > 1) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const [width, alpha] of [
        [cell * 0.22, 0.18],
        [cell * 0.1, 0.5],
        [cell * 0.04, 1],
      ] as const) {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = width < cell * 0.05 ? "#ffffff" : lineColor;
        ctx.lineWidth = Math.max(1.5, width);
        ctx.beginPath();
        path.forEach((c, i) => {
          const [x, y] = this.centre(c);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
      ctx.restore();
    }

    for (let c = 0; c < puzzle.holes.length; c++) {
      const [x, y] = this.centre(c);
      if (puzzle.holes[c]) {
        ctx.fillStyle = "rgba(255,255,255,0.07)";
        ctx.beginPath();
        ctx.arc(x, y, cell * 0.03, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      const on = path.includes(c);
      const end = c === path[path.length - 1];
      const twinkle = 0.85 + 0.15 * Math.sin(clock * 3 + c * 1.7);
      const size =
        cell *
        (on ? 0.16 : 0.12) *
        twinkle *
        easeOut(appear) *
        (end && !done ? 1 + 0.15 * Math.sin(clock * 8) : 1) *
        (1 + shine * 0.4);
      this.glow(x, y, size * 3.2, on ? lineColor : "#8aa4ff");
      drawSparkle(ctx, x, y, size, on ? "#ffffff" : STAR);
    }
  }
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.38;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function easeOut(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}

/** Seconds left as a short label: 45 or 9.4. */
export function timeLabel(seconds: number): string {
  return seconds >= 10 ? String(Math.ceil(seconds)) : seconds.toFixed(1);
}

export const START_TIME = CONSTELLATION.START_TIME;
