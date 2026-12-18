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
import { sound } from "../../lib/sound";
import { ArcadeRunner } from "../shared/arcade-runner";

/**
 * Draws Mow and runs its loop. The engine (packages/constellation) asks for one path through
 * every open cell of a grid; here each cell is a patch of long grass and the path is the
 * mower's track. It follows fast swipes cell by cell, cuts each patch as the mower reaches it,
 * walls off flower beds the mower must go round, and names each finished lawn.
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

const INK = "#2b2620";
const GOLD = "#e8a21a";
const LONG = "#6f9e4c";
const LONG_DARK = "#5a8a3c";
const MOWN = "#b6d27e";
const MOWN_STRIPE = "#a7c66f";
const SURROUND = "#e4e8c8";
const CORAL = "#e2583e";

const ADJECTIVES = [
  "Vicarage",
  "Sunday",
  "Orchard",
  "Village",
  "Bowling",
  "Croquet",
  "Back",
  "Front",
  "Rectory",
  "Allotment",
  "Riverside",
  "Cricket",
];
const NOUNS = ["Lawn", "Green", "Garden", "Patch", "Common", "Paddock"];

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
    super(canvas, options.reducedMotion, [SURROUND, SURROUND]);
    this.game = this.attractGame();
    this.boot();
  }

  start(): void {
    // Space between the top and bottom bars decides whether lawns run tall.
    const tall = this.height - 140 > this.width * 1.25;
    this.game = createGame({ tall });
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
      (this.width - 24) / cols,
      (this.height - top - bottom - 16) / rows,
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
          this.shards(x, y, LONG_DARK, 6, 0.3);
          if (playing) {
            buzz(e.type === "link" ? Math.min(14, 3 + e.length / 2) : 4);
            sound.play("mow", {
              pitch: e.type === "link" ? 1 + Math.min(e.length, 30) * 0.012 : 1,
            });
          }
          break;
        }
        case "undo":
          if (playing) {
            buzz(2);
            sound.play("snip");
          }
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
              CORAL,
              3.6,
              1,
            );
            buzz([20, 60, 20]);
            sound.play("tick");
          }
          break;
        case "over":
          if (playing) {
            this.flashWith(CORAL, 0.35);
            buzz([30, 40, 60]);
            sound.play("wrong");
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
      this.shards(x, y, LONG, playing ? 10 : 4, 0.5);
    }
    if (!playing) return;
    const name = `${pick(ADJECTIVES)} ${pick(NOUNS)}`;
    const { y } = this.layout();
    this.floater(
      this.width / 2,
      Math.max(90, y - cell * 0.1),
      name,
      INK,
      4.2,
      1.3,
    );
    this.floater(this.width / 2, this.height / 2, `+${e.points}`, INK, 6, 1);
    this.floater(
      this.width / 2,
      this.height / 2 + this.unit * 7,
      `${e.clean ? "clean! " : ""}+${e.bonusTime.toFixed(1)}s`,
      e.clean ? "#3f7f4f" : "#2b2620cc",
      3.4,
      1,
    );
    this.flashWith(GOLD, 0.18);
    this.pause(0.05);
    buzz([10, 40, 10, 40, 24]);
    sound.play("clear");
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  protected drawBackdrop(): void {
    const { ctx } = this;
    ctx.fillStyle = SURROUND;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.fillStyle = "#d7ddb6";
    for (const s of this.stars) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, 1 + s.z * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  protected drawWorld(clock: number): void {
    const { ctx, game } = this;
    const { puzzle, path } = game;
    const { cell, x: ox, y: oy } = this.layout();
    const appear = easeOut(Math.min(1, (this.clock - this.appearAt) / 0.35));
    const shine = Math.max(0, 1 - (this.clock - this.solvedAt) / 0.9);
    const done = game.breakLeft > 0;
    const cols = puzzle.cols;
    const rows = puzzle.rows;
    const line = Math.max(1.5, cell * 0.035);
    const onPath = new Set(path);

    // The lawn's edge: a printed outline round the whole grid.
    ctx.save();
    ctx.globalAlpha = appear;
    roundRect(
      ctx,
      ox - cell * 0.08,
      oy - cell * 0.08,
      cols * cell + cell * 0.16,
      rows * cell + cell * 0.16,
      cell * 0.2,
    );
    ctx.fillStyle = "#cfdca6";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = line * 1.2;
    ctx.stroke();

    for (let c = 0; c < puzzle.holes.length; c++) {
      const [x, y] = this.centre(c);
      const s = cell * 0.92;
      if (puzzle.holes[c]) {
        this.drawBed(x, y, cell, c, line);
        continue;
      }
      const cut = onPath.has(c);
      roundRect(ctx, x - s / 2, y - s / 2, s, s, cell * 0.14);
      ctx.fillStyle = cut ? (done && shine > 0 ? "#c7e08f" : MOWN) : LONG;
      ctx.fill();
      if (cut) {
        // Stripes in the direction the mower crossed this patch.
        const i = path.indexOf(c);
        const prev = path[i - 1] ?? path[i + 1];
        const across = prev !== undefined && Math.abs(prev - c) === 1;
        ctx.save();
        ctx.clip();
        ctx.fillStyle = MOWN_STRIPE;
        for (let k = 0; k < 2; k++) {
          if (across)
            ctx.fillRect(
              x - s / 2,
              y - s / 2 + (k * 2 + 0.5) * (s / 4),
              s,
              s / 4,
            );
          else
            ctx.fillRect(
              x - s / 2 + (k * 2 + 0.5) * (s / 4),
              y - s / 2,
              s / 4,
              s,
            );
        }
        ctx.restore();
      } else {
        // Long grass: a few tufts that sway.
        ctx.strokeStyle = LONG_DARK;
        ctx.lineWidth = Math.max(1, cell * 0.03);
        ctx.lineCap = "round";
        const sway = Math.sin(clock * 2 + c) * cell * 0.03;
        for (let k = 0; k < 4; k++) {
          const tx =
            x + ((k % 2) - 0.5) * s * 0.42 + (k > 1 ? s * 0.08 : -s * 0.06);
          const ty = y + (k > 1 ? 0.25 : -0.12) * s;
          ctx.beginPath();
          ctx.moveTo(tx - s * 0.07 + sway, ty - s * 0.16);
          ctx.lineTo(tx, ty);
          ctx.lineTo(tx + s * 0.06 + sway, ty - s * 0.18);
          ctx.stroke();
        }
      }
      roundRect(ctx, x - s / 2, y - s / 2, s, s, cell * 0.14);
      ctx.strokeStyle = INK;
      ctx.lineWidth = line;
      ctx.stroke();
    }

    // The mower's track and the mower itself.
    if (path.length > 1) {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(43,38,32,0.35)";
      ctx.lineWidth = Math.max(1.5, cell * 0.05);
      ctx.setLineDash([cell * 0.06, cell * 0.1]);
      ctx.beginPath();
      path.forEach((c, i) => {
        const [x, y] = this.centre(c);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (path.length) {
      const last = path[path.length - 1]!;
      const before = path[path.length - 2];
      const [x, y] = this.centre(last);
      let heading = -Math.PI / 2;
      if (before !== undefined) {
        const [bx, by] = this.centre(before);
        heading = Math.atan2(y - by, x - bx);
      }
      this.drawMower(x, y, cell * (done ? 0.36 : 0.32), heading, line, clock);
    }
    ctx.restore();
  }

  /** A flower bed the mower has to go round. */
  private drawBed(
    x: number,
    y: number,
    cell: number,
    c: number,
    line: number,
  ): void {
    const { ctx } = this;
    const s = cell * 0.86;
    roundRect(ctx, x - s / 2, y - s / 2, s, s, cell * 0.3);
    ctx.fillStyle = "#8a6142";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    ctx.stroke();
    const colours = ["#f4a3ad", "#fbf6ea", "#f2c14e", "#c9a3d8"];
    for (let k = 0; k < 3; k++) {
      const a = c * 1.3 + k * 2.1;
      const fx = x + Math.cos(a) * s * 0.22;
      const fy = y + Math.sin(a) * s * 0.22;
      ctx.fillStyle = colours[(c + k) % colours.length]!;
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = line * 0.7;
      ctx.stroke();
    }
  }

  /** A little push mower, pointing the way it last moved. */
  private drawMower(
    x: number,
    y: number,
    r: number,
    heading: number,
    line: number,
    clock: number,
  ): void {
    const { ctx } = this;
    const bounce = Math.sin(clock * 20) * r * 0.03;
    ctx.save();
    ctx.translate(x, y + bounce);
    ctx.rotate(heading);
    ctx.lineWidth = line;
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.fillRect(-r * 0.75, -r * 0.82, r * 0.5, r * 0.32);
    ctx.fillRect(-r * 0.75, r * 0.5, r * 0.5, r * 0.32);
    ctx.fillRect(r * 0.25, -r * 0.82, r * 0.5, r * 0.32);
    ctx.fillRect(r * 0.25, r * 0.5, r * 0.5, r * 0.32);
    roundRect(ctx, -r * 0.8, -r * 0.6, r * 1.6, r * 1.2, r * 0.3);
    ctx.fillStyle = CORAL;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, 0);
    ctx.lineTo(-r * 1.6, 0);
    ctx.moveTo(-r * 1.6, -r * 0.45);
    ctx.lineTo(-r * 1.6, r * 0.45);
    ctx.lineWidth = line * 1.4;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.fillStyle = "#fbf6ea";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = line;
    ctx.stroke();
    ctx.restore();
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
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
