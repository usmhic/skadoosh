import {
  aimedAt,
  createGame,
  launch,
  ORBIT,
  planetById,
  resize,
  step,
  tangent,
  type Game,
  type OrbitEvent,
  type Planet,
  type RunStats,
} from "@skaddosh/orbit";
import { buzz } from "../../lib/haptics";
import { ArcadeRunner } from "../shared/arcade-runner";

/**
 * Draws Orbit Hop and runs its loop. The engine decides where the comet goes; this file makes
 * each catch land: a ring and a pop of sparks when a planet takes hold, a gold "bullseye" for a
 * dead-centre hop, a short aim line off the comet, an orbit line that turns red as it decays,
 * and a camera that rises with you.
 */

export interface Hud {
  score: number;
  hops: number;
  chain: number;
  sector: number;
  /** 0..1 through the current sector. */
  progress: number;
}

export interface RunnerOptions {
  onHud: (hud: Hud) => void;
  onOver: (stats: RunStats) => void;
  reducedMotion: boolean;
}

const PLANET_COLORS = ["#7c9cff", "#ff9e7a", "#5ad1c8", "#c79bff", "#ffd36b"];
const COMET = "#dff6ff";
const GOLD = "#ffd36b";
const DANGER = "#ff4d6d";

export class OrbitRunner extends ArcadeRunner {
  private game: Game;
  private hudAt = 0;
  private lastCam = 0;
  private trailAt = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private options: RunnerOptions,
  ) {
    super(canvas, options.reducedMotion, ["#070b1f", "#1b2150"]);
    this.game = this.newGame(9);
    this.lastCam = this.game.camY;
    this.boot();
  }

  start(): void {
    this.game = this.newGame();
    this.lastCam = this.game.camY;
    this.mode = "play";
    this.resetEffects();
    this.pushHud(true);
  }

  private newGame(seed?: number): Game {
    const u = this.unit;
    return createGame({
      width: this.width / u,
      height: this.height / u,
      seed,
    });
  }

  // ── Input ──────────────────────────────────────────────────────────────

  private hop(): void {
    if (this.mode !== "play") return;
    const e = launch(this.game);
    if (!e) return;
    buzz(6);
    const p = this.game.player;
    for (let i = 0; i < 8; i++)
      this.spark(
        this.sx(p.x),
        this.sy(p.y),
        -p.vx * this.unit * (0.2 + Math.random() * 0.4),
        -p.vy * this.unit * (0.2 + Math.random() * 0.4),
        COMET,
      );
  }

  protected onPointer(type: "down" | "move" | "up"): void {
    if (type === "down") this.hop();
  }

  protected onKey(e: KeyboardEvent, down: boolean): void {
    if (!down || this.mode !== "play") return;
    if (e.key !== " " && e.key !== "Enter" && e.key !== "ArrowUp") return;
    e.preventDefault();
    if (!e.repeat) this.hop();
  }

  protected onResize(): void {
    const u = this.unit;
    resize(this.game, this.width / u, this.height / u);
  }

  // ── Loop ───────────────────────────────────────────────────────────────

  protected tick(dt: number): void {
    if (this.mode === "attract") this.autoplay();
    const events = step(this.game, dt);
    for (const e of events) this.react(e);
    const moved = this.game.camY - this.lastCam;
    if (moved !== 0) {
      this.scrollEffects(0, -moved * this.unit);
      this.lastCam = this.game.camY;
    }
    // A thin trail behind the comet in flight.
    const p = this.game.player;
    if (p.state === "fly" && this.game.time - this.trailAt > 0.012) {
      this.trailAt = this.game.time;
      this.spark(this.sx(p.x), this.sy(p.y), 0, 0, COMET, 0.3);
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

  /** Behind the start screen the comet plays by itself, so the game explains itself. */
  private autoplay(): void {
    const g = this.game;
    if (g.over) {
      this.game = this.newGame(9 + Math.floor(Math.random() * 100));
      this.lastCam = this.game.camY;
      return;
    }
    if (g.player.state !== "orbit" || g.player.orbitTime < 0.4) return;
    const target = aimedAt(g);
    const next =
      Math.max(...g.planets.filter((q) => q.visited).map((q) => q.index)) + 1;
    if (target && target.index === next && target.swing === 0) launch(g);
    else if (target && target.index === next && g.player.decaying) launch(g);
  }

  private pushHud(force = false): void {
    if (this.mode !== "play" && !force) return;
    const s = this.game.stats;
    this.options.onHud({
      score: s.score,
      hops: s.hops,
      chain: this.game.chain,
      sector: s.cleared.length + 1,
      progress: (s.hops % ORBIT.SECTOR) / ORBIT.SECTOR,
    });
  }

  private react(e: OrbitEvent): void {
    const playing = this.mode === "play";
    const u = this.unit;
    switch (e.type) {
      case "capture": {
        const q = e.planet;
        const color = PLANET_COLORS[q.look]!;
        this.ring(this.sx(q.x), this.sy(q.y), color, q.orbit * u, 0.5, 0.9, 3);
        this.shards(this.sx(e.x), this.sy(e.y), color, playing ? 14 : 6, 0.6);
        if (!playing || !e.fresh) return;
        this.floater(
          this.sx(e.x),
          this.sy(e.y) - u * 5,
          `+${e.points}`,
          "#ffffff",
          3.6,
        );
        if (e.bullseye) {
          this.floater(this.sx(q.x), this.sy(q.y), "bullseye!", GOLD, 4.2, 0.9);
          this.ring(this.sx(q.x), this.sy(q.y), GOLD, q.r * u, 0.45, 1.4, 4);
          this.pause(0.05);
          this.shake(0.12);
          buzz([8, 30, 12]);
        } else {
          this.pause(0.025);
          buzz(10);
        }
        if (e.skipped > 0)
          this.floater(
            this.sx(q.x),
            this.sy(q.y) + u * 8,
            e.skipped > 1 ? `skip x${e.skipped}!` : "skip!",
            "#7cf5c8",
            3.6,
            0.9,
          );
        if (e.chain >= 3)
          this.floater(
            this.sx(q.x),
            this.sy(q.y) - q.orbit * u - u * 4,
            `chain ${e.chain}`,
            "#c79bff",
            3,
          );
        return;
      }
      case "dust":
        this.shards(this.sx(e.x), this.sy(e.y), GOLD, 6, 0.4);
        if (playing) buzz(3);
        return;
      case "decay":
        if (playing)
          this.floater(this.sx(e.x), this.sy(e.y) - u * 4, "hop!", DANGER, 3);
        return;
      case "sector":
        if (!playing) return;
        this.floater(
          this.width / 2,
          this.height * 0.3,
          `Sector ${e.sector} clear`,
          GOLD,
          5.5,
          1.4,
        );
        this.floater(
          this.width / 2,
          this.height * 0.3 + u * 7,
          "★".repeat(e.stars),
          "#ff7aa8",
          5,
          1.4,
        );
        this.flashWith("#ffffff", 0.25);
        buzz([10, 40, 10, 40, 20]);
        return;
      case "crash":
      case "lost":
        if (!playing) return;
        this.shards(this.sx(e.x), this.sy(e.y), DANGER, 60, 1);
        this.shards(this.sx(e.x), this.sy(e.y), COMET, 30, 0.7);
        this.flashWith(DANGER, 0.45);
        this.shake(0.6);
        this.pause(0.08);
        buzz([30, 40, 60]);
        this.die();
        return;
      default:
        return;
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  private sx(x: number): number {
    return x * this.unit;
  }

  private sy(y: number): number {
    return (y - this.game.camY) * this.unit;
  }

  protected starScroll(): { x: number; y: number } {
    return { x: 0, y: -this.game.camY * this.unit };
  }

  protected drawWorld(clock: number): void {
    const { ctx, game } = this;
    const u = this.unit;
    const p = game.player;
    const current = planetById(game, p.planet);

    for (const r of game.rocks) {
      const x = this.sx(r.x);
      const y = this.sy(r.y);
      ctx.fillStyle = "#6b6f8f";
      ctx.beginPath();
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + clock * 0.6;
        const rr = r.r * u * (0.82 + 0.18 * Math.sin(i * 2.3));
        if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#8d91b3";
      ctx.beginPath();
      ctx.arc(
        x - r.r * u * 0.3,
        y - r.r * u * 0.3,
        r.r * u * 0.3,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    for (const d of game.dust) {
      const tw = 0.6 + 0.4 * Math.sin(clock * 5 + d.x);
      this.glow(this.sx(d.x), this.sy(d.y), u * 2.6 * tw, GOLD);
      ctx.fillStyle = "#fff6d6";
      ctx.fillRect(
        this.sx(d.x) - u * 0.4,
        this.sy(d.y) - u * 0.4,
        u * 0.8,
        u * 0.8,
      );
    }

    for (const q of game.planets) this.drawPlanet(q, q === current, clock);

    if (p.state !== "gone") {
      // A short aim line off the comet while it orbits.
      if (
        p.state === "orbit" &&
        (this.mode === "play" || this.mode === "attract")
      ) {
        const t = tangent(p);
        ctx.save();
        ctx.strokeStyle = "rgba(223,246,255,0.45)";
        ctx.lineWidth = Math.max(1, u * 0.35);
        ctx.setLineDash([u * 1.2, u * 1.4]);
        ctx.lineDashOffset = -clock * u * 12;
        ctx.beginPath();
        ctx.moveTo(this.sx(p.x), this.sy(p.y));
        ctx.lineTo(this.sx(p.x + t.x * 14), this.sy(p.y + t.y * 14));
        ctx.stroke();
        ctx.restore();
      }
      const x = this.sx(p.x);
      const y = this.sy(p.y);
      this.glow(x, y, u * 6, "#8fd8ff");
      ctx.fillStyle = COMET;
      ctx.beginPath();
      ctx.arc(x, y, ORBIT.PLAYER_R * u, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawPlanet(q: Planet, current: boolean, clock: number): void {
    const { ctx, game } = this;
    const u = this.unit;
    const x = this.sx(q.x);
    const y = this.sy(q.y);
    if (y < -q.orbit * u * 2 || y > this.height + q.orbit * u * 2) return;
    const color = PLANET_COLORS[q.look]!;
    const p = game.player;

    // The pull zone: where this planet will catch the comet.
    ctx.save();
    if (current) {
      const danger = p.decaying;
      ctx.strokeStyle = danger
        ? `rgba(255,77,109,${0.5 + 0.4 * Math.sin(clock * 18)})`
        : color + "88";
      ctx.lineWidth = Math.max(1, u * (danger ? 0.5 : 0.3));
      ctx.beginPath();
      ctx.arc(x, y, p.radius * u, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = q.visited ? "rgba(255,255,255,0.08)" : color + "55";
      ctx.lineWidth = Math.max(1, u * 0.25);
      ctx.setLineDash([u * 0.8, u * 1.6]);
      ctx.lineDashOffset = clock * u * 3;
      ctx.beginPath();
      ctx.arc(x, y, (q.orbit + ORBIT.CAPTURE_PAD) * u, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    this.glow(x, y, q.r * u * 2.4, color);
    const body = ctx.createRadialGradient(
      x - q.r * u * 0.35,
      y - q.r * u * 0.35,
      q.r * u * 0.1,
      x,
      y,
      q.r * u,
    );
    body.addColorStop(0, "#ffffff");
    body.addColorStop(0.25, color);
    body.addColorStop(1, shade(color));
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, q.r * u, 0, Math.PI * 2);
    ctx.fill();
    if (q.look % 2 === 1) {
      // A thin ring around every other planet.
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = Math.max(1, u * 0.4);
      ctx.beginPath();
      ctx.ellipse(x, y, q.r * u * 1.6, q.r * u * 0.45, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

/** A darker edge for a planet's colour. */
function shade(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) * 0.35;
  const g = ((n >> 8) & 255) * 0.35;
  const b = (n & 255) * 0.45;
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
