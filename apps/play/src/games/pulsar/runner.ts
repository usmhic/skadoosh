import {
  beginCharge,
  createGame,
  previewReach,
  PULSAR,
  release,
  resize,
  step,
  type Game,
  type Meteor,
  type MeteorKind,
  type PulsarEvent,
  type RunStats,
} from "@skaddosh/pulsar";
import { buzz } from "../../lib/haptics";
import { sound } from "../../lib/sound";

/**
 * Draws Pulsar on a canvas and runs its loop. The engine in @skaddosh/pulsar decides what
 * happens; this file makes it feel good: a fixed 120 Hz simulation, a preview of how far the
 * wave will reach while you hold, hit-stop and shake scaled to each catch, shards that fly out
 * of every broken meteor, a red flash when one gets through, and a slow-motion end.
 */

export interface Hud {
  score: number;
  wave: number;
  shields: number;
  streak: number;
  /** 0..1 progress through the current wave. */
  progress: number;
}

export interface RunnerOptions {
  onHud: (hud: Hud) => void;
  onOver: (stats: RunStats, wave: number) => void;
  reducedMotion: boolean;
}

const INK = "#2b2620";
const PAPER = "#fbf6ea";
const WATER = "#8fc3b8";
const PAD = "#5d8f3c";
const FROG = "#86b84a";
const CORE = PAPER;
const WAVE = "#eef6ef";
const CHARGED = "#f2b33d";
const DANGER = "#e2583e";
// Gnats, beetles, wasps and fireflies, in the engine's terms.
const COLORS: Record<MeteorKind, string> = {
  rock: "#3a332b",
  boulder: "#8a6142",
  streak: "#f2c14e",
  gold: "#f2b33d",
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  size: number;
  color: string;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  speed: number;
  life: number;
  max: number;
  color: string;
  width: number;
}

const MAX_PARTICLES = 600;

export class PulsarRunner {
  private ctx: CanvasRenderingContext2D;
  private game: Game;
  private mode: "attract" | "play" | "dying" | "over" = "attract";
  private raf = 0;
  private last = 0;
  private acc = 0;
  private hitStop = 0;
  private timeScale = 1;
  private trauma = 0;
  private flash = 0;
  private flashColor = PAPER;
  private dpr = 1;
  private width = 0;
  private height = 0;
  private particles: Particle[] = [];
  private floaters: Floater[] = [];
  private rings: Ring[] = [];
  private stars: Array<{ x: number; y: number; z: number; t: number }> = [];
  private sky: HTMLCanvasElement | null = null;
  private holding = false;
  private hudAt = 0;
  private dyingFor = 0;
  private paused = false;
  private attractAt = 0;
  private disposers: Array<() => void> = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private options: RunnerOptions,
  ) {
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Canvas 2D isn't available.");
    this.ctx = ctx;
    this.measure();
    this.game = this.attractGame();
    this.makeStars();
    this.listen();
    this.raf = requestAnimationFrame(this.frame);
  }

  start(): void {
    this.game = createGame({ width: this.width, height: this.height });
    this.mode = "play";
    this.particles = [];
    this.floaters = [];
    this.rings = [];
    this.acc = 0;
    this.hitStop = 0;
    this.timeScale = 1;
    this.flash = 0.3;
    this.flashColor = PAPER;
    this.holding = false;
    this.paused = false;
    this.ring(this.game.cx, this.game.cy, CORE, 0.6, 1.2, 3);
    this.pushHud(true);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.last = performance.now();
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    for (const dispose of this.disposers) dispose();
  }

  // ── Setup ────────────────────────────────────────────────────────────────

  private attractGame(): Game {
    const game = createGame({
      width: this.width,
      height: this.height,
      seed: 5,
    });
    game.shields = Infinity;
    return game;
  }

  private measure(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, Math.round(rect.width));
    this.height = Math.max(1, Math.round(rect.height));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.sky = null;
  }

  private makeStars(): void {
    this.stars = Array.from({ length: 120 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      z: 0.2 + Math.random() * 0.8,
      t: Math.random() * 10,
    }));
  }

  private listen(): void {
    const on = (
      el: EventTarget,
      type: string,
      fn: (e: never) => void,
      opts?: AddEventListenerOptions,
    ) => {
      el.addEventListener(type, fn as EventListener, opts);
      this.disposers.push(() =>
        el.removeEventListener(type, fn as EventListener, opts),
      );
    };
    const press = () => {
      if (this.mode !== "play" || this.holding) return;
      this.holding = true;
      beginCharge(this.game);
    };
    const letGo = () => {
      if (this.mode !== "play" || !this.holding) return;
      this.holding = false;
      const wave = release(this.game);
      if (wave) {
        buzz(wave.charged ? 18 : 6);
        sound.play(wave.charged ? "croakBig" : "croak");
        if (wave.charged) this.shake(0.15);
      } else {
        // Out of energy: the core sputters.
        this.floater(
          this.game.cx,
          this.game.cy - this.unit * 12,
          "out of breath",
          "#2b262099",
          2.4,
          0.6,
        );
        buzz([4, 30, 4]);
        sound.play("wrong");
      }
    };
    on(this.canvas, "pointerdown", (e: PointerEvent) => {
      this.canvas.setPointerCapture(e.pointerId);
      press();
    });
    on(this.canvas, "pointerup", letGo);
    on(this.canvas, "pointercancel", letGo);
    on(window, "keydown", (e: KeyboardEvent) => {
      if (e.key !== " " && e.key !== "Enter") return;
      if (this.mode !== "play") return;
      e.preventDefault();
      if (!e.repeat) press();
    });
    on(window, "keyup", (e: KeyboardEvent) => {
      if (e.key !== " " && e.key !== "Enter") return;
      letGo();
    });
    const observer = new ResizeObserver(() => {
      const rect = this.canvas.getBoundingClientRect();
      if (
        Math.round(rect.width) === this.width &&
        Math.round(rect.height) === this.height
      )
        return;
      this.measure();
      resize(this.game, this.width, this.height);
      this.makeStars();
    });
    observer.observe(this.canvas);
    this.disposers.push(() => observer.disconnect());
    on(document, "visibilitychange", () => this.setPaused(document.hidden));
  }

  private get unit(): number {
    return this.game.unit;
  }

  // ── Loop ─────────────────────────────────────────────────────────────────

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const real = Math.min(0.1, (now - (this.last || now)) / 1000);
    this.last = now;
    if (this.paused) return;

    if (this.hitStop > 0) {
      this.hitStop -= real;
    } else {
      this.acc += real * this.timeScale;
      let steps = 0;
      while (this.acc >= PULSAR.STEP && steps < 24) {
        if (this.mode === "attract") this.autoplay();
        const events = step(this.game, PULSAR.STEP);
        if (this.mode === "play") for (const e of events) this.react(e);
        else if (this.mode === "attract")
          for (const e of events)
            if (e.type === "break")
              this.shards(e.x, e.y, COLORS[e.kind], 10, e.r);
        this.acc -= PULSAR.STEP;
        steps++;
      }
    }

    if (this.mode === "dying") {
      this.dyingFor += real;
      this.timeScale = Math.min(1, 0.2 + this.dyingFor);
      if (this.dyingFor > 0.9) {
        this.mode = "over";
        this.timeScale = 1;
        this.options.onOver(this.game.stats, this.game.wave.number);
      }
    }

    this.updateEffects(real);
    this.draw(now / 1000);
    if (this.mode === "play" && now - this.hudAt > 90) {
      this.hudAt = now;
      this.pushHud();
    }
  };

  /** Behind the start screen the pulsar defends itself, so the game explains itself. */
  private autoplay(): void {
    const g = this.game;
    const near = g.meteors.some(
      (m) => m.warn <= 0 && Math.hypot(m.x - g.cx, m.y - g.cy) < 24 * g.unit,
    );
    if (near && g.waves.length === 0 && g.time - this.attractAt > 0.3) {
      this.attractAt = g.time;
      release(g);
    }
  }

  private pushHud(force = false): void {
    if (this.mode !== "play" && !force) return;
    const w = this.game.wave;
    const size = 7 + w.number * 3;
    this.options.onHud({
      score: this.game.stats.score,
      wave: w.number,
      shields: Math.max(0, this.game.shields),
      streak: this.game.streak,
      progress:
        w.pause > 0
          ? 0
          : Math.min(1, (size - w.toSpawn - this.game.meteors.length) / size),
    });
  }

  private react(e: PulsarEvent): void {
    const g = this.game;
    if (e.type === "pulse") return;
    if (e.type === "break") {
      const color = COLORS[e.kind];
      this.shards(e.x, e.y, color, e.destroyed ? 18 : 8, e.r);
      sound.play("bonk", {
        pitch: 1 + Math.min(e.chain, 8) * 0.08,
        volume: 0.8,
      });
      if (e.chain >= 2) {
        this.floater(
          e.x,
          e.y - e.r * 2,
          `x${e.chain}`,
          INK,
          2.6 + e.chain * 0.5,
        );
        this.hitStop = Math.max(this.hitStop, 0.02 + 0.015 * e.chain);
        this.shake(0.12 * e.chain);
        buzz(6 + e.chain * 3);
      }
      if (e.clutch) {
        this.floater(e.x, e.y - e.r * 3, "close one!", INK, 3.4, 1);
        this.ring(e.x, e.y, PAPER, 0.4, 0.8, 2);
        this.hitStop = Math.max(this.hitStop, 0.06);
        this.shake(0.3);
        buzz(16);
      }
      if (e.kind === "gold") {
        this.floater(e.x, e.y, `+${e.points}`, CHARGED, 3.2, 1.1);
        this.ring(g.cx, g.cy, CHARGED, 0.5, 0.9, 3);
        buzz([10, 30, 14]);
        sound.play("coin");
      }
      if (!e.destroyed) this.ring(e.x, e.y, color, 0.3, 0.6, 2);
    } else if (e.type === "multi") {
      this.floater(
        g.cx,
        g.cy - this.unit * 16,
        `${e.count} in one!`,
        CHARGED,
        4 + e.count * 0.4,
        1.2,
      );
      this.hitStop = Math.max(this.hitStop, 0.05);
      buzz([12, 20, 18]);
      sound.play("right");
    } else if (e.type === "fizzle") {
      // Nothing to show: the wave simply fades out.
    } else if (e.type === "hit") {
      this.flash = 0.55;
      this.flashColor = DANGER;
      this.hitStop = 0.1;
      this.shake(0.85);
      buzz([40, 30, 60]);
      sound.play("hurt");
      this.shards(e.x, e.y, DANGER, 30, this.unit * 3);
      this.ring(g.cx, g.cy, DANGER, 0.8, 1.6, 4);
      // The core throws everything nearby back out as it takes the hit.
      for (const m of g.meteors)
        if (Math.hypot(m.x - g.cx, m.y - g.cy) < 18 * this.unit) {
          const a = Math.atan2(m.y - g.cy, m.x - g.cx);
          m.x = g.cx + Math.cos(a) * 22 * this.unit;
          m.y = g.cy + Math.sin(a) * 22 * this.unit;
        }
    } else if (e.type === "waveClear") {
      this.floater(
        g.cx,
        g.cy - this.unit * 18,
        `Pond ${e.wave} clear`,
        INK,
        5,
        1.5,
      );
      if (e.perfect)
        this.floater(g.cx, g.cy + this.unit * 18, "Perfect", INK, 4.4, 1.5);
      this.ring(g.cx, g.cy, CORE, 1.4, 2.4, 4);
      this.ring(g.cx, g.cy, e.perfect ? CHARGED : WAVE, 1.1, 1.8, 3);
      this.flash = 0.35;
      this.flashColor = PAPER;
      this.hitStop = 0.08;
      this.shake(0.3);
      buzz([20, 40, 60]);
      sound.play("clear");
    } else if (e.type === "waveStart") {
      this.floater(
        g.cx,
        g.cy - this.unit * 18,
        `Pond ${e.wave}`,
        "#2b2620cc",
        4.4,
        1,
      );
    } else if (e.type === "over") {
      this.mode = "dying";
      this.dyingFor = 0;
      this.timeScale = 0.2;
      this.hitStop = 0.2;
      this.flash = 0.7;
      this.flashColor = DANGER;
      this.shake(1);
      buzz(120);
      sound.play("splash");
      this.shards(g.cx, g.cy, CORE, 80, this.unit * 6);
    }
  }

  // ── Effects ──────────────────────────────────────────────────────────────

  private shards(
    x: number,
    y: number,
    color: string,
    count: number,
    r: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (25 + Math.random() * 90) * this.unit;
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const life = 0.45 + Math.random() * 0.5;
      this.particles.push({
        x: x + Math.cos(a) * r * 0.5,
        y: y + Math.sin(a) * r * 0.5,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life,
        max: life,
        size: this.unit * (0.35 + Math.random() * 0.7),
        color: i % 4 === 0 ? PAPER : color,
      });
    }
  }

  private floater(
    x: number,
    y: number,
    text: string,
    color: string,
    size: number,
    life = 0.8,
  ): void {
    if (this.floaters.length > 8) this.floaters.shift();
    this.floaters.push({
      x,
      y,
      text,
      color,
      size: size * this.unit,
      life,
      max: life,
    });
  }

  private ring(
    x: number,
    y: number,
    color: string,
    life: number,
    speed: number,
    width: number,
  ): void {
    this.rings.push({
      x,
      y,
      r: PULSAR.CORE_RADIUS * this.unit,
      speed: speed * 60 * this.unit,
      life,
      max: life,
      color,
      width,
    });
  }

  private shake(amount: number): void {
    if (this.options.reducedMotion) return;
    this.trauma = Math.min(1, this.trauma + amount);
  }

  private updateEffects(dt: number): void {
    const t = dt * (this.hitStop > 0 ? 0.15 : 1);
    for (const q of this.particles) {
      q.vx *= 1 - 2 * t;
      q.vy *= 1 - 2 * t;
      q.x += q.vx * t;
      q.y += q.vy * t;
      q.life -= t;
    }
    this.particles = this.particles.filter((q) => q.life > 0);
    for (const f of this.floaters) {
      f.y -= 10 * this.unit * t;
      f.life -= t;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const r of this.rings) {
      r.r += r.speed * t;
      r.life -= t;
    }
    this.rings = this.rings.filter((r) => r.life > 0);
    this.trauma = Math.max(0, this.trauma - 1.8 * dt);
    this.flash = Math.max(0, this.flash - 2.2 * dt);
  }

  // ── Drawing ──────────────────────────────────────────────────────────────

  /** The pond, drawn once per size: flat water, shallows, lily pads and reeds. */
  private pondCanvas(): HTMLCanvasElement {
    if (this.sky) return this.sky;
    const pond = document.createElement("canvas");
    pond.width = Math.max(1, Math.round(this.width * this.dpr));
    pond.height = Math.max(1, Math.round(this.height * this.dpr));
    const g = pond.getContext("2d")!;
    g.scale(this.dpr, this.dpr);
    const { unit, cx, cy } = this.game;
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    g.fillStyle = WATER;
    g.fillRect(0, 0, this.width, this.height);
    // Darker shallows, like shadows of weed under the surface.
    g.fillStyle = "#82b8ad";
    for (let i = 0; i < 14; i++) {
      const x = rnd() * this.width;
      const y = rnd() * this.height;
      g.beginPath();
      g.ellipse(
        x,
        y,
        unit * (5 + rnd() * 10),
        unit * (2 + rnd() * 4),
        rnd() * 3,
        0,
        Math.PI * 2,
      );
      g.fill();
    }
    // Lily pads round the edge, kept clear of the frog's patch of water.
    const pads: Array<[number, number, number]> = [];
    for (let tries = 0; pads.length < 9 && tries < 200; tries++) {
      const x = rnd() * this.width;
      const y = rnd() * this.height;
      const r = unit * (4 + rnd() * 5);
      if (Math.hypot(x - cx, y - cy) < unit * 38 + r) continue;
      if (
        pads.some(([px, py, pr]) => Math.hypot(px - x, py - y) < pr + r + unit)
      )
        continue;
      pads.push([x, y, r]);
    }
    for (const [x, y, r] of pads) {
      this.drawPad(g, x, y, r, rnd() * Math.PI * 2, "#6f9f4c");
      if (rnd() < 0.3) this.drawLily(g, x + r * 0.2, y - r * 0.1, r * 0.45);
    }
    // Reeds in two corners.
    g.lineCap = "round";
    for (const [bx, by, dir] of [
      [0, this.height * 0.78, 1],
      [this.width, this.height * 0.22, -1],
    ] as const) {
      for (let i = 0; i < 7; i++) {
        const x = bx + dir * unit * (2 + i * 2.6 + rnd() * 2);
        const len = unit * (10 + rnd() * 12);
        g.strokeStyle = INK;
        g.lineWidth = Math.max(2, unit * 0.9);
        g.beginPath();
        g.moveTo(x, by);
        g.quadraticCurveTo(
          x + dir * unit * 2,
          by - dir * len * 0.6,
          x + dir * unit * 3,
          by - dir * len,
        );
        g.stroke();
        g.strokeStyle = "#7a9a3c";
        g.lineWidth = Math.max(1, unit * 0.5);
        g.stroke();
      }
    }
    g.lineCap = "butt";
    this.sky = pond;
    return pond;
  }

  private drawPad(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    notch: number,
    fill: string,
  ): void {
    g.save();
    g.translate(x, y);
    g.rotate(notch);
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, r, 0.28, Math.PI * 2 - 0.28);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = Math.max(1.5, r * 0.07);
    g.lineJoin = "round";
    g.stroke();
    g.strokeStyle = "rgba(43,38,32,0.25)";
    g.lineWidth = Math.max(1, r * 0.04);
    for (let i = 1; i < 6; i++) {
      const a = 0.28 + (i * (Math.PI * 2 - 0.56)) / 6;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
      g.stroke();
    }
    g.restore();
  }

  private drawLily(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
  ): void {
    g.save();
    g.translate(x, y);
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3);
      g.beginPath();
      g.ellipse(r * 0.55, 0, r * 0.6, r * 0.28, 0, 0, Math.PI * 2);
      g.fillStyle = i % 2 ? "#f4c6c0" : PAPER;
      g.fill();
      g.strokeStyle = INK;
      g.lineWidth = Math.max(1, r * 0.1);
      g.stroke();
    }
    g.beginPath();
    g.arc(0, 0, r * 0.25, 0, Math.PI * 2);
    g.fillStyle = "#f2c14e";
    g.fill();
    g.stroke();
    g.restore();
  }

  private draw(clock: number): void {
    const { ctx, game } = this;
    const { unit, cx, cy } = game;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.drawImage(this.pondCanvas(), 0, 0, this.width, this.height);

    // Glints drifting on the surface.
    ctx.strokeStyle = PAPER;
    ctx.lineCap = "round";
    for (let i = 0; i < this.stars.length; i += 3) {
      const s = this.stars[i]!;
      const bob = Math.sin(clock * 0.8 + s.t);
      ctx.globalAlpha = 0.25 + 0.35 * Math.max(0, bob);
      ctx.lineWidth = Math.max(1, unit * 0.35 * s.z);
      const x = s.x + Math.sin(clock * 0.3 + s.t) * unit * 2;
      ctx.beginPath();
      ctx.moveTo(x - unit * 1.6 * s.z, s.y);
      ctx.lineTo(x + unit * 1.6 * s.z, s.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = "butt";

    const shake = this.trauma * this.trauma * 2.4 * unit;
    ctx.save();
    if (shake > 0)
      ctx.translate(
        (Math.random() * 2 - 1) * shake,
        (Math.random() * 2 - 1) * shake,
      );

    const core = PULSAR.CORE_RADIUS * unit;
    const charge = game.charge ?? 0;

    // Charging: show exactly how far this croak will carry.
    if (this.mode === "play" && game.charge !== null) {
      const reach = previewReach(game);
      const full = charge >= 1 && game.energy >= 2;
      ctx.save();
      ctx.strokeStyle = full ? CHARGED : "rgba(43,38,32,0.45)";
      ctx.lineWidth = Math.max(1.5, unit * (full ? 0.55 : 0.35));
      ctx.setLineDash([unit * 1.6, unit * 1.4]);
      ctx.lineDashOffset = -clock * unit * 10;
      ctx.beginPath();
      ctx.arc(cx, cy, reach, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ripples: a bright edge with a fainter one trailing behind it.
    for (const w of game.waves) {
      const fade = Math.max(0, 1 - (w.r - core) / Math.max(1, w.reach - core));
      const color = w.charged ? CHARGED : WAVE;
      const edge = PULSAR.WAVE_EDGE * unit * (w.charged ? 0.9 : 0.6);
      ctx.globalAlpha = 0.3 + 0.7 * fade;
      ctx.strokeStyle = "rgba(43,38,32,0.35)";
      ctx.lineWidth = edge + 2;
      ctx.beginPath();
      ctx.arc(cx, cy, w.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = edge;
      ctx.stroke();
      ctx.globalAlpha = 0.45 * fade;
      ctx.lineWidth = Math.max(1, edge * 0.4);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(core, w.r - unit * 2.4), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const m of game.meteors) this.drawMeteor(m, clock);

    // The frog's pad, with its three lives as lilies round the rim.
    const padR = core * 1.75;
    this.drawPad(ctx, cx, cy, padR, Math.PI / 2, PAD);
    if (this.mode !== "attract") {
      const shields = Math.max(0, Math.min(PULSAR.SHIELDS, game.shields));
      for (let i = 0; i < PULSAR.SHIELDS; i++) {
        const a = -Math.PI / 2 + Math.PI + (i - 1) * 0.55;
        const lx = cx + Math.cos(a) * padR * 0.78;
        const ly = cy + Math.sin(a) * padR * 0.78;
        if (i < shields) this.drawLily(ctx, lx, ly, core * 0.32);
        else {
          ctx.strokeStyle = "rgba(226,88,62,0.7)";
          ctx.lineWidth = Math.max(1.5, unit * 0.35);
          ctx.beginPath();
          ctx.moveTo(lx - core * 0.18, ly - core * 0.18);
          ctx.lineTo(lx + core * 0.18, ly + core * 0.18);
          ctx.moveTo(lx + core * 0.18, ly - core * 0.18);
          ctx.lineTo(lx - core * 0.18, ly + core * 0.18);
          ctx.stroke();
        }
      }
    }
    this.drawFrog(cx, cy - core * 0.15, core, charge, clock);

    // Breath for croaking: four beads under the pad, filled with gold.
    if (this.mode !== "attract") {
      const n = PULSAR.ENERGY_MAX;
      const gap = core * 0.42;
      for (let i = 0; i < n; i++) {
        const fill = Math.max(0, Math.min(1, game.energy - i));
        const bx = cx + (i - (n - 1) / 2) * gap;
        const by = cy + padR + core * 0.45;
        ctx.beginPath();
        ctx.arc(bx, by, core * 0.14, 0, Math.PI * 2);
        ctx.fillStyle = fill >= 1 ? CHARGED : fill > 0 ? "#f6d98f" : PAPER;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1, unit * 0.25);
        ctx.stroke();
      }
    }

    for (const r of this.rings) {
      ctx.globalAlpha = Math.max(0, r.life / r.max);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1.5, unit * 0.3 * r.width * (r.life / r.max));
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const q of this.particles) {
      ctx.globalAlpha = Math.min(1, q.life / q.max + 0.1);
      ctx.fillStyle = q.color;
      const s = q.size * (0.4 + 0.6 * (q.life / q.max));
      ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const f of this.floaters) {
      const t = f.life / f.max;
      const pop = t > 0.8 ? 1 + (t - 0.8) * 2 : 1;
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.font = `700 ${Math.round(f.size * pop)}px "Fraunces Variable", Georgia, serif`;
      ctx.lineWidth = Math.max(2, unit * 0.6);
      ctx.strokeStyle = PAPER;
      ctx.lineJoin = "round";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    if (this.flash > 0) {
      ctx.globalAlpha = this.flash * 0.5;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
    }
  }

  /** A frog seen from above, facing up, with a throat that swells as you hold. */
  private drawFrog(
    x: number,
    y: number,
    core: number,
    charge: number,
    clock: number,
  ): void {
    const { ctx, game } = this;
    const line = Math.max(1.5, game.unit * 0.4);
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    // Back legs, folded.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(
        side * core * 0.62,
        core * 0.45,
        core * 0.42,
        core * 0.2,
        side * 0.9,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = FROG;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(
        side * core * 0.25,
        -core * 0.55,
        core * 0.16,
        core * 0.26,
        side * -0.5,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
    }
    // Throat sac, under the chin.
    const sac =
      core * (0.18 + charge * 0.42 + (this.mode === "dying" ? 0.3 : 0));
    if (sac > core * 0.2) {
      ctx.beginPath();
      ctx.arc(0, -core * 0.62, sac, 0, Math.PI * 2);
      ctx.fillStyle = "#f3e4b0";
      ctx.fill();
      ctx.stroke();
    }
    // Body.
    const breathe = 1 + 0.03 * Math.sin(clock * 3);
    ctx.beginPath();
    ctx.ellipse(0, 0, core * 0.55 * breathe, core * 0.66, 0, 0, Math.PI * 2);
    ctx.fillStyle = FROG;
    ctx.fill();
    ctx.stroke();
    // Spots.
    ctx.fillStyle = PAD;
    for (const [sx, sy, sr] of [
      [-0.2, 0.15, 0.1],
      [0.18, 0.3, 0.08],
      [0.05, -0.05, 0.07],
    ] as const) {
      ctx.beginPath();
      ctx.arc(sx * core, sy * core, sr * core, 0, Math.PI * 2);
      ctx.fill();
    }
    // Eyes, looking at the nearest bug.
    let look = -Math.PI / 2;
    let nearest = Infinity;
    for (const m of game.meteors) {
      if (m.warn > 0) continue;
      const d = Math.hypot(m.x - game.cx, m.y - game.cy);
      if (d < nearest) {
        nearest = d;
        look = Math.atan2(m.y - game.cy, m.x - game.cx);
      }
    }
    const blink = Math.sin(clock * 0.9) > 0.985;
    for (const side of [-1, 1]) {
      const ex = side * core * 0.3;
      const ey = -core * 0.42;
      ctx.beginPath();
      ctx.arc(ex, ey, core * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = FROG;
      ctx.fill();
      ctx.stroke();
      if (blink) {
        ctx.beginPath();
        ctx.moveTo(ex - core * 0.12, ey);
        ctx.lineTo(ex + core * 0.12, ey);
        ctx.stroke();
        continue;
      }
      ctx.beginPath();
      ctx.arc(ex, ey, core * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(
        ex + Math.cos(look) * core * 0.05,
        ey + Math.sin(look) * core * 0.05,
        core * 0.07,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = INK;
      ctx.fill();
    }
    ctx.restore();
  }

  private drawMeteor(m: Meteor, clock: number): void {
    const { ctx, game } = this;
    const { unit, cx, cy } = game;
    const a = Math.atan2(m.y - cy, m.x - cx);
    if (m.warn > 0) {
      // A wasp's warning: a blinking line along the path it will take.
      const blink = Math.sin(m.warn * 30) > 0 ? 0.6 : 0.2;
      ctx.save();
      ctx.globalAlpha = blink;
      ctx.strokeStyle = DANGER;
      ctx.lineWidth = Math.max(1.5, unit * 0.4);
      ctx.setLineDash([unit * 2, unit * 1.5]);
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(
        cx + Math.cos(a) * PULSAR.CORE_RADIUS * unit,
        cy + Math.sin(a) * PULSAR.CORE_RADIUS * unit,
      );
      ctx.stroke();
      ctx.restore();
      return;
    }
    const r = m.r;
    const line = Math.max(1.2, unit * 0.3);
    const flap = 0.6 + 0.4 * Math.abs(Math.sin(clock * 38 + m.id));
    ctx.save();
    ctx.translate(m.x, m.y);
    // Every bug flies head-first at the frog.
    ctx.rotate(a + Math.PI);
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    const wings = (len: number, wide: number, back: number) => {
      ctx.fillStyle = "rgba(251,246,234,0.85)";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(
          -back,
          side * wide * flap,
          len,
          wide * 0.55 * flap + 0.5,
          side * 0.5,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.stroke();
      }
    };
    if (m.kind === "rock") {
      wings(r * 0.7, r * 0.7, r * 0.2);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.9, r * 0.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.rock;
      ctx.fill();
    } else if (m.kind === "boulder") {
      for (const side of [-1, 1])
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(i * r * 0.4, side * r * 0.6);
          ctx.lineTo(i * r * 0.5 - r * 0.15, side * r * 1.05);
          ctx.stroke();
        }
      ctx.beginPath();
      ctx.ellipse(r * 0.95, 0, r * 0.3, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05, r * 0.85, 0, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.boulder;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.7, 0);
      ctx.lineTo(-r * 1.05, 0);
      ctx.stroke();
      if (m.hp === 1) {
        // Cracked shell: one more ripple flips it.
        ctx.strokeStyle = PAPER;
        ctx.lineWidth = line * 1.2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.5, -r * 0.6);
        ctx.lineTo(-r * 0.1, -r * 0.15);
        ctx.lineTo(r * 0.35, -r * 0.5);
        ctx.stroke();
      }
    } else if (m.kind === "streak") {
      // Speed lines behind a striped wasp.
      ctx.globalAlpha = 0.45;
      for (const off of [-0.4, 0, 0.4]) {
        ctx.beginPath();
        ctx.moveTo(-r * 1.6, off * r);
        ctx.lineTo(-r * 3.2, off * r);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      wings(r * 0.8, r * 0.75, r * 0.1);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.35, r * 0.55, 0, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.streak;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = INK;
      for (let i = -2; i <= 1; i++)
        ctx.fillRect(i * r * 0.55, -r, r * 0.22, r * 2);
      ctx.restore();
      ctx.stroke();
    } else {
      // A firefly: a soft disc of light, then the bug with its lit tail.
      const pulse = 0.5 + 0.5 * Math.sin(clock * 6 + m.id);
      ctx.globalAlpha = 0.25 + 0.2 * pulse;
      ctx.beginPath();
      ctx.arc(-r * 0.4, 0, r * (1.7 + 0.3 * pulse), 0, Math.PI * 2);
      ctx.fillStyle = "#fbe7a1";
      ctx.fill();
      ctx.globalAlpha = 1;
      wings(r * 0.55, r * 0.55, -r * 0.1);
      ctx.beginPath();
      ctx.ellipse(-r * 0.5, 0, r * 0.6, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.gold;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(r * 0.35, 0, r * 0.45, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();
    }
    ctx.restore();
  }
}
