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
import { ArcadeRunner } from "../shared/arcade-runner";

/**
 * Draws Wormhole and runs its loop. Pull back anywhere on the screen to aim: a rubber band
 * shows the pull, a dotted line shows the first part of the flight (shorter on later levels),
 * and letting go fires. The wormhole swirls, planets glow with their pull, and a sink lands
 * with a spiral of sparks.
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

const PLANET_COLORS = ["#ff9e7a", "#7c9cff", "#5ad1c8", "#c79bff"];
const HOLE = "#d46bff";
const COMET = "#dff6ff";
const GOLD = "#ffd36b";
const DANGER = "#ff4d6d";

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
    super(canvas, options.reducedMotion, ["#08051a", "#231045"]);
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

  private get view(): { x: number; y: number; s: number } {
    const top = 64;
    const bottom = 52;
    const side = 12;
    const s = Math.min(
      (this.width - side * 2) / WORMHOLE.SIZE,
      (this.height - top - bottom) / WORMHOLE.SIZE,
    );
    return {
      x: (this.width - s * WORMHOLE.SIZE) / 2,
      y: top + (this.height - top - bottom - s * WORMHOLE.SIZE) / 2,
      s,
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
        if (playing) buzz(4);
        return;
      }
      case "sink": {
        const [x, y] = this.px(this.game.level.hole.x, this.game.level.hole.y);
        this.ring(x, y, HOLE, u, 0.6, 1.2, 4);
        this.ring(x, y, "#ffffff", u, 0.4, 0.7, 2);
        this.shards(x, y, HOLE, playing ? 40 : 14, 0.8);
        if (!playing) return;
        this.floater(x, y + u * 8, `+${e.points}`, "#ffffff", 4.4, 1);
        if (e.holeInOne) {
          this.floater(x, y - u * 7, "hole in one!", GOLD, 4.6, 1.2);
          this.flashWith(GOLD, 0.25);
          buzz([10, 40, 10, 40, 24]);
        } else {
          buzz([10, 40, 16]);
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
          e.type === "crash" ? "crashed" : "lost in space",
          "#ffffffcc",
          3.6,
          0.9,
        );
        buzz([20, 40, 20]);
        return;
      }
      case "level":
        if (playing)
          this.floater(
            this.width / 2,
            this.height * 0.45,
            `Level ${e.number}`,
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

  protected drawWorld(clock: number): void {
    const { ctx, game } = this;
    const { level } = game;
    const s = this.view.s;
    const t = game.comet?.t ?? 0;

    // The playing field: a soft frame so its edges read.
    const [fx, fy] = this.px(0, 0);
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    ctx.strokeRect(fx, fy, WORMHOLE.SIZE * s, WORMHOLE.SIZE * s);

    // Planets, with their pull as a faint halo.
    level.planets.forEach((p, i) => {
      const color = PLANET_COLORS[i % PLANET_COLORS.length]!;
      if (p.orbit) {
        const [cx, cy] = this.px(p.orbit.cx, p.orbit.cy);
        ctx.save();
        ctx.strokeStyle = color + "40";
        ctx.setLineDash([s * 0.8, s * 1.4]);
        ctx.beginPath();
        ctx.arc(cx, cy, p.orbit.radius * s, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const at = planetAt(p, game.state === "fly" ? t : 0);
      const [x, y] = this.px(at.x, at.y);
      ctx.globalAlpha = 0.35;
      this.glow(x, y, Math.sqrt(p.mass) * s * 3.2, color);
      ctx.globalAlpha = 1;
      const body = ctx.createRadialGradient(
        x - p.r * s * 0.35,
        y - p.r * s * 0.35,
        p.r * s * 0.1,
        x,
        y,
        p.r * s,
      );
      body.addColorStop(0, "#ffffff");
      body.addColorStop(0.25, color);
      body.addColorStop(1, "#140c2c");
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(x, y, p.r * s, 0, Math.PI * 2);
      ctx.fill();
    });

    // The wormhole: a dark middle with arms that swirl in.
    const [hx, hy] = this.px(level.hole.x, level.hole.y);
    const hr = WORMHOLE.HOLE_R * s;
    this.glow(hx, hy, hr * 3, HOLE);
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(clock * 2.2);
    for (let arm = 0; arm < 4; arm++) {
      ctx.rotate(Math.PI / 2);
      ctx.strokeStyle = arm % 2 ? "#ff7aa8" : "#b38cff";
      ctx.lineWidth = Math.max(1.5, s * 0.5);
      ctx.beginPath();
      for (let k = 0; k <= 16; k++) {
        const f = k / 16;
        const r = hr * (1.5 - f * 1.3);
        const a = f * 2.4;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = "#05020f";
    ctx.beginPath();
    ctx.arc(hx, hy, hr * 0.45, 0, Math.PI * 2);
    ctx.fill();

    for (const d of level.dust) {
      if (d.taken) continue;
      const [x, y] = this.px(d.x, d.y);
      const tw = 0.6 + 0.4 * Math.sin(clock * 5 + d.x);
      this.glow(x, y, s * 2.6 * tw, GOLD);
      ctx.fillStyle = "#fff6d6";
      ctx.fillRect(x - s * 0.4, y - s * 0.4, s * 0.8, s * 0.8);
    }

    // The launch pad.
    const [sx, sy] = this.px(level.start.x, level.start.y);
    ctx.strokeStyle = "rgba(223,246,255,0.35)";
    ctx.lineWidth = Math.max(1, s * 0.3);
    ctx.beginPath();
    ctx.arc(sx, sy, s * 3, 0, Math.PI * 2);
    ctx.stroke();

    // The comet, waiting on the pad or in flight.
    const c = game.comet;
    if (game.state === "aim" || (game.state === "fly" && c)) {
      const [x, y] = c && game.state === "fly" ? this.px(c.x, c.y) : [sx, sy];
      this.glow(x, y, s * 5, "#8fd8ff");
      ctx.fillStyle = COMET;
      ctx.beginPath();
      ctx.arc(x, y, WORMHOLE.COMET_R * s, 0, Math.PI * 2);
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
    ctx.strokeStyle = `rgba(255,255,255,${0.35 + power * 0.4})`;
    ctx.lineWidth = Math.max(2, s * 0.5);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + dx * k, sy + dy * k);
    ctx.stroke();
    ctx.fillStyle = power > 0.95 ? GOLD : "#ffffff";
    ctx.beginPath();
    ctx.arc(sx + dx * k, sy + dy * k, s * 1.4, 0, Math.PI * 2);
    ctx.fill();

    // The first part of the flight, as dots that fade out.
    const { path } = simulate(game.level, v.vx, v.vy, game.level.preview);
    for (let i = 0; i < path.length; i += 2) {
      const [x, y] = this.px(path[i]![0], path[i]![1]);
      ctx.globalAlpha = 0.9 * (1 - i / path.length);
      ctx.fillStyle = "#dff6ff";
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.2, s * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    void clock;
  }
}
