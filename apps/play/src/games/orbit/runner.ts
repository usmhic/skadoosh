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
import { sound } from "../../lib/sound";
import { ArcadeRunner } from "../shared/arcade-runner";

/**
 * Draws Bumble and runs its loop. The engine (packages/orbit) is the physics of a body caught
 * by one pull after another; here it's a bee looping round flowers up a summer meadow. Each
 * landing pops a ring and a puff of pollen, a dead-centre landing says "bullseye", a short aim
 * line shows where the bee will dart, and the loop line turns coral as the bee tires.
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

/** Petal and heart colours for the five kinds of flower. */
const PETALS = ["#fbf6ea", "#f4a3ad", "#f2c14e", "#9db8e3", "#c9a3d8"];
const HEARTS = ["#f2b33d", "#e2583e", "#6b4226", "#f2b33d", "#e2583e"];
const PLANET_COLORS = PETALS;
const INK = "#2b2620";
const COMET = "#f2c14e";
const GOLD = "#e8a21a";
const DANGER = "#e2583e";
const MEADOW = "#e6ebcd";

export class OrbitRunner extends ArcadeRunner {
  private game: Game;
  private hudAt = 0;
  private lastCam = 0;
  private trailAt = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private options: RunnerOptions,
  ) {
    super(canvas, options.reducedMotion, [MEADOW, MEADOW]);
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
    sound.play("dart");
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
          INK,
          3.6,
        );
        if (e.bullseye) {
          this.floater(
            this.sx(q.x),
            this.sy(q.y),
            "bullseye!",
            DANGER,
            4.2,
            0.9,
          );
          this.ring(this.sx(q.x), this.sy(q.y), GOLD, q.r * u, 0.45, 1.4, 4);
          this.pause(0.05);
          this.shake(0.12);
          buzz([8, 30, 12]);
          sound.play("land", { pitch: 1.5 });
        } else {
          this.pause(0.025);
          buzz(10);
          sound.play("land", { pitch: 1 + Math.min(e.chain, 8) * 0.06 });
        }
        if (e.skipped > 0)
          this.floater(
            this.sx(q.x),
            this.sy(q.y) + u * 8,
            e.skipped > 1 ? `skip x${e.skipped}!` : "skip!",
            "#3f7f4f",
            3.6,
            0.9,
          );
        if (e.chain >= 3)
          this.floater(
            this.sx(q.x),
            this.sy(q.y) - q.orbit * u - u * 4,
            `chain ${e.chain}`,
            "#6d4c8f",
            3,
          );
        return;
      }
      case "dust":
        this.shards(this.sx(e.x), this.sy(e.y), GOLD, 6, 0.4);
        if (playing) {
          buzz(3);
          sound.play("pollen");
        }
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
          `Field ${e.sector} clear`,
          INK,
          5.5,
          1.4,
        );
        this.floater(
          this.width / 2,
          this.height * 0.3 + u * 7,
          "★".repeat(e.stars),
          GOLD,
          5,
          1.4,
        );
        this.flashWith("#ffffff", 0.25);
        buzz([10, 40, 10, 40, 20]);
        sound.play("clear");
        return;
      case "crash":
      case "lost":
        if (!playing) return;
        this.shards(this.sx(e.x), this.sy(e.y), DANGER, 60, 1);
        this.shards(this.sx(e.x), this.sy(e.y), INK, 30, 0.7);
        this.flashWith(DANGER, 0.45);
        this.shake(0.6);
        this.pause(0.08);
        buzz([30, 40, 60]);
        sound.play("hurt");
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

  /** A meadow: pale grass with tufts and tiny flowers that scroll past as the bee climbs. */
  protected drawBackdrop(): void {
    const { ctx } = this;
    const u = this.unit;
    ctx.fillStyle = MEADOW;
    ctx.fillRect(0, 0, this.width, this.height);
    const scrollY = -this.game.camY * u;
    ctx.lineCap = "round";
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i]!;
      const x = s.x;
      const y =
        (((s.y + scrollY * s.z * 0.5) % this.height) + this.height) %
        this.height;
      if (i % 9 === 0) {
        ctx.fillStyle = i % 2 ? "#f6f1e2" : "#f2c9cf";
        ctx.beginPath();
        ctx.arc(x, y, u * 0.55 * s.z + 1, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.strokeStyle = s.z > 0.6 ? "#c3cf9a" : "#d3dcb0";
      ctx.lineWidth = Math.max(1, u * 0.3 * s.z);
      const h = u * (1.2 + s.z * 1.4);
      ctx.beginPath();
      ctx.moveTo(x - h * 0.45, y - h);
      ctx.lineTo(x, y);
      ctx.lineTo(x + h * 0.15, y - h * 1.15);
      ctx.moveTo(x, y);
      ctx.lineTo(x + h * 0.55, y - h * 0.8);
      ctx.stroke();
    }
  }

  protected drawWorld(clock: number): void {
    const { ctx, game } = this;
    const u = this.unit;
    const p = game.player;
    const current = planetById(game, p.planet);
    const line = Math.max(1.5, u * 0.35);

    // Thistle burrs: the things not to fly into.
    for (const r of game.rocks) {
      const x = this.sx(r.x);
      const y = this.sy(r.y);
      const rr = r.r * u;
      ctx.beginPath();
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2 + clock * 0.4;
        const k = i % 2 ? 0.72 : 1.08;
        ctx.lineTo(x + Math.cos(a) * rr * k, y + Math.sin(a) * rr * k);
      }
      ctx.closePath();
      ctx.fillStyle = "#7a4f86";
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = line;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.fillStyle = "#9b74a6";
      ctx.beginPath();
      ctx.arc(x - rr * 0.25, y - rr * 0.25, rr * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pollen to collect.
    for (const d of game.dust) {
      const bob = Math.sin(clock * 4 + d.x) * u * 0.4;
      ctx.fillStyle = GOLD;
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1, u * 0.22);
      ctx.beginPath();
      ctx.arc(this.sx(d.x), this.sy(d.y) + bob, u * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    for (const q of game.planets) this.drawPlanet(q, q === current, clock);

    if (p.state !== "gone") {
      const x = this.sx(p.x);
      const y = this.sy(p.y);
      let heading = Math.atan2(p.vy, p.vx);
      if (p.state === "orbit") {
        const t = tangent(p);
        heading = Math.atan2(t.y, t.x);
        if (this.mode === "play" || this.mode === "attract") {
          ctx.save();
          ctx.strokeStyle = "rgba(43,38,32,0.4)";
          ctx.lineWidth = Math.max(1, u * 0.3);
          ctx.setLineDash([u * 0.9, u * 1.3]);
          ctx.lineDashOffset = -clock * u * 10;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(this.sx(p.x + t.x * 14), this.sy(p.y + t.y * 14));
          ctx.stroke();
          ctx.restore();
        }
      }
      this.drawBee(x, y, heading, clock);
    }
  }

  /** A bumblebee: a striped body, a dark head and two quick wings. */
  private drawBee(x: number, y: number, heading: number, clock: number): void {
    const { ctx } = this;
    const r = ORBIT.PLAYER_R * this.unit * 1.6;
    const line = Math.max(1.2, r * 0.18);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    const flap = 0.55 + 0.45 * Math.abs(Math.sin(clock * 38));
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.strokeStyle = INK;
    ctx.lineWidth = line * 0.8;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(
        -r * 0.2,
        side * r * 0.85,
        r * 0.75,
        r * 0.42 * flap,
        side * 0.5,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.25, r * 0.9, 0, 0, Math.PI * 2);
    ctx.fillStyle = COMET;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = INK;
    ctx.fillRect(-r * 0.55, -r, r * 0.35, r * 2);
    ctx.fillRect(r * 0.1, -r, r * 0.35, r * 2);
    ctx.restore();
    ctx.lineWidth = line;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(r * 1.2, 0, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPlanet(q: Planet, current: boolean, clock: number): void {
    const { ctx, game } = this;
    const u = this.unit;
    const x = this.sx(q.x);
    const y = this.sy(q.y);
    if (y < -q.orbit * u * 2 || y > this.height + q.orbit * u * 2) return;
    const petal = PETALS[q.look]!;
    const heart = HEARTS[q.look]!;
    const p = game.player;
    const line = Math.max(1.5, u * 0.35);

    // Where the bee loops, or where this flower will catch it.
    ctx.save();
    if (current) {
      const danger = p.decaying;
      ctx.strokeStyle = danger
        ? `rgba(226,88,62,${0.55 + 0.4 * Math.sin(clock * 18)})`
        : "rgba(43,38,32,0.28)";
      ctx.lineWidth = Math.max(1, u * (danger ? 0.5 : 0.3));
      ctx.beginPath();
      ctx.arc(x, y, p.radius * u, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = q.visited
        ? "rgba(43,38,32,0.06)"
        : "rgba(43,38,32,0.2)";
      ctx.lineWidth = Math.max(1, u * 0.25);
      ctx.setLineDash([u * 0.6, u * 1.4]);
      ctx.lineDashOffset = clock * u * 3;
      ctx.beginPath();
      ctx.arc(x, y, (q.orbit + ORBIT.CAPTURE_PAD) * u, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    const r = q.r * u;
    const petals = 5 + (q.look % 4);
    const spin = clock * 0.25 * (q.look % 2 ? 1 : -1) + q.index;
    ctx.fillStyle = petal;
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    for (let i = 0; i < petals; i++) {
      const a = spin + (i / petals) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(
        x + Math.cos(a) * r * 0.62,
        y + Math.sin(a) * r * 0.62,
        r * 0.55,
        r * 0.3,
        a,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = heart;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(43,38,32,0.35)";
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + q.index;
      ctx.beginPath();
      ctx.arc(
        x + Math.cos(a) * r * 0.2,
        y + Math.sin(a) * r * 0.2,
        Math.max(0.8, r * 0.05),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
}
