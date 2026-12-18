import {
  createGame,
  planetAt,
  pullVelocity,
  shoot,
  simulate,
  step,
  WORMHOLE,
  type Game,
  type RunStats,
  type WormholeEvent,
} from "@skaddosh/wormhole";
import { buzz } from "../../lib/haptics";
import { sound } from "../../lib/sound";
import { ArcadeRunner } from "../shared/arcade-runner";

/**
 * Draws Magnet Golf and runs its loop. The engine (packages/wormhole) is a ball bent by
 * attractors on its way to a hole; here it's a steel ball on a felt table, pulled by magnets
 * into the cup. Pull back anywhere to aim: a cue line shows the pull, dots show the first part
 * of the roll (shorter on later holes), and letting go putts.
 */

export interface Hud {
  score: number;
  level: number;
  comets: number;
  shots: number;
}

export interface RunnerOptions {
  onHud: (hud: Hud) => void;
  onOver: (stats: RunStats) => void;
  reducedMotion: boolean;
}

const PLANET_COLORS = ["#e2583e", "#f2b33d", "#9db8e3", "#c9a3d8"];
const INK = "#2b2620";
const PAPER = "#fbf6ea";
const FELT = "#2f6b68";
const FELT_LIGHT = "#367874";
const WOOD = "#8a6142";
const HOLE = "#1d1a16";
const COMET = "#e9e6df";
const GOLD = "#f2b33d";
const DANGER = "#e2583e";

export class WormholeRunner extends ArcadeRunner {
  private game: Game;
  private hudAt = 0;
  private clock = 0;
  private aimFrom: [number, number] | null = null;
  private aimTo: [number, number] | null = null;
  private autoAt = 0;
  private trailAt = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private options: RunnerOptions,
  ) {
    super(canvas, options.reducedMotion, [FELT, FELT]);
    this.game = this.attractGame();
    this.boot();
  }

  start(): void {
    this.game = createGame();
    this.mode = "play";
    this.aimFrom = null;
    this.aimTo = null;
    this.resetEffects();
    this.pushHud(true);
  }

  private attractGame(): Game {
    const game = createGame({ seed: 12 });
    game.comets = Infinity;
    return game;
  }

  // ── Layout: the square world, as large as fits between the bars ──────

  private get view(): { x: number; y: number; s: number; ext: number } {
    const top = 64;
    const bottom = 52;
    const side = 12;
    const room = this.height - top - bottom;
    const s = Math.min(
      (this.width - side * 2) / WORMHOLE.SIZE,
      room / WORMHOLE.SIZE,
    );
    // On a tall phone the felt runs on above and below the course, up to where a shot counts
    // as lost, so the table fills the screen instead of floating in a band.
    const ext = Math.max(0, Math.min(24, (room / s - WORMHOLE.SIZE) / 2 - 4));
    return {
      x: (this.width - s * WORMHOLE.SIZE) / 2,
      y: top + (room - s * WORMHOLE.SIZE) / 2,
      s,
      ext,
    };
  }

  private px(x: number, y: number): [number, number] {
    const v = this.view;
    return [v.x + x * v.s, v.y + y * v.s];
  }

  /** The shot the current pull would fire, in world units a second. */
  private aimVelocity(): { vx: number; vy: number } | null {
    if (!this.aimFrom || !this.aimTo) return null;
    const s = this.view.s;
    const dx = (this.aimTo[0] - this.aimFrom[0]) / s;
    const dy = (this.aimTo[1] - this.aimFrom[1]) / s;
    if (Math.hypot(dx, dy) < 2) return null;
    return pullVelocity(dx, dy);
  }

  // ── Input ──────────────────────────────────────────────────────────────

  protected onPointer(
    type: "down" | "move" | "up",
    x: number,
    y: number,
  ): void {
    if (this.mode !== "play") return;
    if (type === "down") {
      if (this.game.state !== "aim") return;
      this.aimFrom = [x, y];
      this.aimTo = [x, y];
      return;
    }
    if (!this.aimFrom) return;
    this.aimTo = [x, y];
    if (type === "move") return;
    const v = this.aimVelocity();
    this.aimFrom = null;
    this.aimTo = null;
    if (v && shoot(this.game, v.vx, v.vy)) this.fired();
  }

  protected onKey(e: KeyboardEvent, down: boolean): void {
    if (!down || this.mode !== "play" || e.key !== "Escape") return;
    this.aimFrom = null;
    this.aimTo = null;
  }

  private fired(): void {
    const [x, y] = this.px(this.game.level.start.x, this.game.level.start.y);
    this.ring(x, y, COMET, this.unit * 2, 0.35, 0.8, 2);
    buzz(10);
    sound.play("putt");
  }

  // ── Loop ───────────────────────────────────────────────────────────────

  protected tick(dt: number): void {
    this.clock += dt;
    if (this.mode === "attract") this.autoplay();
    for (const e of step(this.game, dt)) this.react(e);
    const c = this.game.comet;
    if (this.game.state === "fly" && c && this.clock - this.trailAt > 0.012) {
      this.trailAt = this.clock;
      const [x, y] = this.px(c.x, c.y);
      this.spark(x, y, 0, 0, COMET, 0.35);
    }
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

  /** Behind the start screen the comet sinks each level with the shot it was checked with. */
  private autoplay(): void {
    const g = this.game;
    if (g.state !== "aim" || this.clock - this.autoAt < 0.8) return;
    this.autoAt = this.clock;
    if (shoot(g, g.level.solution.vx, g.level.solution.vy)) this.fired();
  }

  private pushHud(force = false): void {
    if (this.mode !== "play" && !force) return;
    this.options.onHud({
      score: this.game.stats.score,
      level: this.game.level.number,
      comets: this.game.comets,
      shots: this.game.shots,
    });
  }

  private react(e: WormholeEvent): void {
    const playing = this.mode === "play";
    const u = this.unit;
    switch (e.type) {
      case "dust": {
        const [x, y] = this.px(e.x, e.y);
        this.shards(x, y, GOLD, 8, 0.4);
        this.floater(x, y - u * 3, `+${WORMHOLE.POINTS_DUST}`, GOLD, 2.6, 0.6);
        if (playing) {
          buzz(4);
          sound.play("coin");
        }
        return;
      }
      case "sink": {
        const [x, y] = this.px(this.game.level.hole.x, this.game.level.hole.y);
        this.ring(x, y, GOLD, u, 0.6, 1.2, 4);
        this.ring(x, y, PAPER, u, 0.4, 0.7, 2);
        this.shards(x, y, PAPER, playing ? 40 : 14, 0.8);
        if (!playing) return;
        this.floater(x, y + u * 8, `+${e.points}`, "#ffffff", 4.4, 1);
        if (e.holeInOne) {
          this.floater(x, y - u * 7, "hole in one!", PAPER, 4.6, 1.2);
          this.flashWith(GOLD, 0.25);
          buzz([10, 40, 10, 40, 24]);
          sound.play("clear");
        } else {
          buzz([10, 40, 16]);
          sound.play("cup");
        }
        this.pause(0.06);
        this.shake(0.2);
        return;
      }
      case "crash":
      case "lost": {
        const [x, y] = this.px(e.x, e.y);
        if (e.type === "crash") {
          this.shards(x, y, DANGER, playing ? 36 : 12, 0.8);
          this.shake(0.35);
        }
        if (!playing) return;
        this.floater(
          this.width / 2,
          this.height / 2,
          e.type === "crash" ? "clunk!" : "off the table",
          "#ffffffcc",
          3.6,
          0.9,
        );
        buzz([20, 40, 20]);
        sound.play(e.type === "crash" ? "clunk" : "whoosh");
        return;
      }
      case "level":
        if (playing)
          this.floater(
            this.width / 2,
            this.height * 0.45,
            `Hole ${e.number}`,
            "#ffffff",
            5,
            1,
          );
        return;
      case "over":
        if (!playing) return;
        this.flashWith(DANGER, 0.35);
        this.die(0.8);
        return;
      default:
        return;
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  /** The room round the table: a warm floor with a faint board pattern. */
  protected drawBackdrop(): void {
    const { ctx } = this;
    ctx.fillStyle = "#3a332b";
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 2;
    const board = Math.max(40, this.unit * 9);
    for (let y = 0; y < this.height; y += board) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }
  }

  protected drawWorld(clock: number): void {
    const { ctx, game } = this;
    const { level } = game;
    const s = this.view.s;
    const t = game.comet?.t ?? 0;
    const line = Math.max(1.5, s * 0.35);

    // The table: a wooden rail round green felt.
    const ext = this.view.ext;
    const [fx, fy] = this.px(0, -ext);
    const size = WORMHOLE.SIZE * s;
    const tall = (WORMHOLE.SIZE + ext * 2) * s;
    const rail = Math.max(8, s * 3);
    ctx.beginPath();
    ctx.roundRect(fx - rail, fy - rail, size + rail * 2, tall + rail * 2, rail);
    ctx.fillStyle = WOOD;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(fx, fy, size, tall, rail * 0.4);
    ctx.fillStyle = FELT;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = FELT_LIGHT;
    ctx.lineWidth = Math.max(1, s * 2.5);
    for (let k = -tall; k < size + tall; k += s * 10) {
      ctx.beginPath();
      ctx.moveTo(fx + k, fy);
      ctx.lineTo(fx + k - tall, fy + tall);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    ctx.beginPath();
    ctx.roundRect(fx, fy, size, tall, rail * 0.4);
    ctx.stroke();

    // Magnets, with their pull drawn as rings in the felt.
    level.planets.forEach((p, i) => {
      const color = PLANET_COLORS[i % PLANET_COLORS.length]!;
      if (p.orbit) {
        const [cx, cy] = this.px(p.orbit.cx, p.orbit.cy);
        ctx.save();
        ctx.strokeStyle = "rgba(251,246,234,0.22)";
        ctx.setLineDash([s * 0.8, s * 1.4]);
        ctx.beginPath();
        ctx.arc(cx, cy, p.orbit.radius * s, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const at = planetAt(p, game.state === "fly" ? t : 0);
      const [x, y] = this.px(at.x, at.y);
      const reach = Math.sqrt(p.mass) * s * 2.6;
      ctx.strokeStyle = "rgba(251,246,234,0.1)";
      ctx.lineWidth = Math.max(1, s * 0.3);
      for (let k = 1; k <= 3; k++) {
        const pulse = ((clock * 0.5 + k / 3) % 1) * reach;
        ctx.beginPath();
        ctx.arc(x, y, p.r * s + pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
      const r = p.r * s;
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.beginPath();
      ctx.arc(x + r * 0.12, y + r * 0.18, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = color;
      ctx.fillRect(x - r, y - r, r * 2, r);
      ctx.fillStyle = PAPER;
      ctx.fillRect(x - r, y, r * 2, r);
      ctx.restore();
      ctx.strokeStyle = INK;
      ctx.lineWidth = line;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.moveTo(x - r, y);
      ctx.lineTo(x + r, y);
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = `700 ${Math.round(r * 0.75)}px "Fraunces Variable", Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("N", x, y - r * 0.45);
      ctx.fillText("S", x, y + r * 0.48);
    });

    // The cup, with its flag.
    const [hx, hy] = this.px(level.hole.x, level.hole.y);
    const hr = WORMHOLE.HOLE_R * s;
    ctx.fillStyle = "rgba(251,246,234,0.16)";
    ctx.beginPath();
    ctx.arc(hx, hy, hr * 1.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = HOLE;
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    ctx.beginPath();
    ctx.arc(hx, hy, hr * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const wave = Math.sin(clock * 3) * hr * 0.12;
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = Math.max(1.5, s * 0.4);
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx, hy - hr * 2.4);
    ctx.stroke();
    ctx.fillStyle = DANGER;
    ctx.strokeStyle = INK;
    ctx.lineWidth = line * 0.8;
    ctx.beginPath();
    ctx.moveTo(hx, hy - hr * 2.4);
    ctx.lineTo(hx + hr * 1.3, hy - hr * 2.05 + wave);
    ctx.lineTo(hx, hy - hr * 1.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Coins to roll over.
    for (const d of level.dust) {
      if (d.taken) continue;
      const [x, y] = this.px(d.x, d.y);
      const turn = Math.abs(Math.cos(clock * 2.5 + d.x));
      ctx.fillStyle = GOLD;
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1, s * 0.25);
      ctx.beginPath();
      ctx.ellipse(
        x,
        y,
        s * 1.2 * (0.3 + 0.7 * turn),
        s * 1.2,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
    }

    // The tee.
    const [sx, sy] = this.px(level.start.x, level.start.y);
    ctx.strokeStyle = "rgba(251,246,234,0.5)";
    ctx.lineWidth = Math.max(1, s * 0.3);
    ctx.setLineDash([s * 0.8, s * 0.8]);
    ctx.beginPath();
    ctx.arc(sx, sy, s * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // The ball, on the tee or rolling.
    const c = game.comet;
    if (game.state === "aim" || (game.state === "fly" && c)) {
      const [x, y] = c && game.state === "fly" ? this.px(c.x, c.y) : [sx, sy];
      const r = WORMHOLE.COMET_R * s * 1.15;
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath();
      ctx.arc(x + r * 0.2, y + r * 0.3, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COMET;
      ctx.strokeStyle = INK;
      ctx.lineWidth = line;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  protected drawOverlay(clock: number): void {
    const v = this.aimVelocity();
    if (!v || !this.aimFrom || !this.aimTo || this.game.state !== "aim") return;
    const { ctx, game } = this;
    const s = this.view.s;
    const [sx, sy] = this.px(game.level.start.x, game.level.start.y);
    const power =
      (Math.hypot(v.vx, v.vy) - WORMHOLE.SPEED_MIN) /
      (WORMHOLE.SPEED_MAX - WORMHOLE.SPEED_MIN);

    // The rubber band: from the comet back along the pull.
    const dx = this.aimTo[0] - this.aimFrom[0];
    const dy = this.aimTo[1] - this.aimFrom[1];
    const len = Math.min(Math.hypot(dx, dy), WORMHOLE.PULL_FULL * s);
    const k = len / (Math.hypot(dx, dy) || 1);
    ctx.save();
    ctx.strokeStyle = `rgba(251,246,234,${0.45 + power * 0.45})`;
    ctx.lineWidth = Math.max(2, s * 0.5);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + dx * k, sy + dy * k);
    ctx.stroke();
    ctx.fillStyle = power > 0.95 ? GOLD : PAPER;
    ctx.beginPath();
    ctx.arc(sx + dx * k, sy + dy * k, s * 1.4, 0, Math.PI * 2);
    ctx.fill();

    // The first part of the flight, as dots that fade out.
    const { path } = simulate(game.level, v.vx, v.vy, game.level.preview);
    for (let i = 0; i < path.length; i += 2) {
      const [x, y] = this.px(path[i]![0], path[i]![1]);
      ctx.globalAlpha = 0.9 * (1 - i / path.length);
      ctx.fillStyle = PAPER;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.2, s * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    void clock;
  }
}
