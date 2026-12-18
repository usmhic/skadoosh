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

const SKY = ["#06121f", "#122a4a"];
const CORE = "#bfe8ff";
const WAVE = "#8fd8ff";
const CHARGED = "#ffd36b";
const DANGER = "#ff4d6d";
const COLORS: Record<MeteorKind, string> = {
  rock: "#b9a6ff",
  boulder: "#ff9e7a",
  streak: "#ff4d6d",
  gold: "#ffd36b",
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
  private flashColor = "#ffffff";
  private dpr = 1;
  private width = 0;
  private height = 0;
  private particles: Particle[] = [];
  private floaters: Floater[] = [];
  private rings: Ring[] = [];
  private stars: Array<{ x: number; y: number; z: number; t: number }> = [];
  private sprites = new Map<string, HTMLCanvasElement>();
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
    this.flashColor = "#ffffff";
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
        if (wave.charged) this.shake(0.15);
      } else {
        // Out of energy: the core sputters.
        this.floater(
          this.game.cx,
          this.game.cy - this.unit * 12,
          "recharging",
          "#ffffff99",
          2.4,
          0.6,
        );
        buzz([4, 30, 4]);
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
      if (e.chain >= 2) {
        this.floater(
          e.x,
          e.y - e.r * 2,
          `x${e.chain}`,
          "#ffffff",
          2.6 + e.chain * 0.5,
        );
        this.hitStop = Math.max(this.hitStop, 0.02 + 0.015 * e.chain);
        this.shake(0.12 * e.chain);
        buzz(6 + e.chain * 3);
      }
      if (e.clutch) {
        this.floater(e.x, e.y - e.r * 3, "clutch!", "#ffffff", 3.4, 1);
        this.ring(e.x, e.y, "#ffffff", 0.4, 0.8, 2);
        this.hitStop = Math.max(this.hitStop, 0.06);
        this.shake(0.3);
        buzz(16);
      }
      if (e.kind === "gold") {
        this.floater(e.x, e.y, `+${e.points}`, CHARGED, 3.2, 1.1);
        this.ring(g.cx, g.cy, CHARGED, 0.5, 0.9, 3);
        buzz([10, 30, 14]);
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
    } else if (e.type === "fizzle") {
      // Nothing to show: the wave simply fades out.
    } else if (e.type === "hit") {
      this.flash = 0.55;
      this.flashColor = DANGER;
      this.hitStop = 0.1;
      this.shake(0.85);
      buzz([40, 30, 60]);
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
        `Wave ${e.wave} clear`,
        "#ffffff",
        5,
        1.5,
      );
      if (e.perfect)
        this.floater(g.cx, g.cy + this.unit * 18, "Perfect", CHARGED, 4.4, 1.5);
      this.ring(g.cx, g.cy, CORE, 1.4, 2.4, 4);
      this.ring(g.cx, g.cy, e.perfect ? CHARGED : WAVE, 1.1, 1.8, 3);
      this.flash = 0.35;
      this.flashColor = "#ffffff";
      this.hitStop = 0.08;
      this.shake(0.3);
      buzz([20, 40, 60]);
    } else if (e.type === "waveStart") {
      this.floater(
        g.cx,
        g.cy - this.unit * 18,
        `Wave ${e.wave}`,
        "#ffffffcc",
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
        color: i % 4 === 0 ? "#ffffff" : color,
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

  private sprite(color: string): HTMLCanvasElement {
    let s = this.sprites.get(color);
    if (s) return s;
    s = document.createElement("canvas");
    s.width = s.height = 128;
    const g = s.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, color);
    grad.addColorStop(0.35, color + "aa");
    grad.addColorStop(1, color + "00");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    this.sprites.set(color, s);
    return s;
  }

  private skyCanvas(): HTMLCanvasElement {
    if (this.sky) return this.sky;
    const sky = document.createElement("canvas");
    sky.width = Math.max(1, Math.round(this.width / 2));
    sky.height = Math.max(1, Math.round(this.height / 2));
    const g = sky.getContext("2d")!;
    const grad = g.createRadialGradient(
      sky.width / 2,
      sky.height / 2,
      0,
      sky.width / 2,
      sky.height / 2,
      Math.hypot(sky.width, sky.height) / 2,
    );
    grad.addColorStop(0, SKY[1]!);
    grad.addColorStop(1, SKY[0]!);
    g.fillStyle = grad;
    g.fillRect(0, 0, sky.width, sky.height);
    this.sky = sky;
    return sky;
  }

  private draw(clock: number): void {
    const { ctx, game } = this;
    const { unit, cx, cy } = game;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.drawImage(this.skyCanvas(), 0, 0, this.width, this.height);

    ctx.fillStyle = "#ffffff";
    for (const s of this.stars) {
      ctx.globalAlpha =
        (0.2 + s.z * 0.5) * (0.6 + 0.4 * Math.sin(clock * 2 + s.t));
      ctx.fillRect(s.x, s.y, s.z * 1.7, s.z * 1.7);
    }
    ctx.globalAlpha = 1;

    const shake = this.trauma * this.trauma * 2.4 * unit;
    ctx.save();
    if (shake > 0)
      ctx.translate(
        (Math.random() * 2 - 1) * shake,
        (Math.random() * 2 - 1) * shake,
      );

    // The pulsar's beams sweep slowly, faster as a wave charges.
    const core = PULSAR.CORE_RADIUS * unit;
    const charge = game.charge ?? 0;
    const spin = clock * (0.8 + charge * 3);
    ctx.save();
    ctx.translate(cx, cy);
    for (const side of [0, Math.PI]) {
      const a = spin + side;
      const len = Math.hypot(this.width, this.height);
      const grad = ctx.createLinearGradient(
        0,
        0,
        Math.cos(a) * len * 0.5,
        Math.sin(a) * len * 0.5,
      );
      grad.addColorStop(0, "rgba(191,232,255,0.22)");
      grad.addColorStop(1, "rgba(191,232,255,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, len, a - 0.09, a + 0.09);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Charging: show exactly how far this wave will reach.
    if (this.mode === "play" && game.charge !== null) {
      const reach = previewReach(game);
      const full = charge >= 1 && game.energy >= 2;
      ctx.save();
      ctx.strokeStyle = full ? CHARGED : "rgba(143,216,255,0.75)";
      ctx.lineWidth = Math.max(1.5, unit * (full ? 0.5 : 0.3));
      ctx.setLineDash([unit * 1.6, unit * 1.4]);
      ctx.lineDashOffset = -clock * unit * 10;
      ctx.beginPath();
      ctx.arc(cx, cy, reach, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Waves.
    for (const w of game.waves) {
      const fade = Math.max(0, 1 - (w.r - core) / Math.max(1, w.reach - core));
      const color = w.charged ? CHARGED : WAVE;
      ctx.globalAlpha = 0.25 + 0.75 * fade;
      ctx.strokeStyle = color;
      ctx.lineWidth = PULSAR.WAVE_EDGE * unit * (w.charged ? 1.2 : 0.8);
      ctx.beginPath();
      ctx.arc(cx, cy, w.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.9 * fade;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(1, unit * 0.3);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const m of game.meteors) this.drawMeteor(m, clock);

    // The core: glow, shields as an outer ring of three arcs, energy as an inner ring.
    const glow = core * (2.6 + charge * 1.6 + (this.mode === "dying" ? 2 : 0));
    ctx.drawImage(this.sprite(CORE), cx - glow, cy - glow, glow * 2, glow * 2);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx, cy, core * (0.62 + 0.06 * Math.sin(clock * 6)), 0, Math.PI * 2);
    ctx.fill();
    if (this.mode !== "attract") {
      const shields = Math.max(0, Math.min(PULSAR.SHIELDS, game.shields));
      for (let i = 0; i < PULSAR.SHIELDS; i++) {
        const start = -Math.PI / 2 + (i * Math.PI * 2) / PULSAR.SHIELDS + 0.12;
        const end = start + (Math.PI * 2) / PULSAR.SHIELDS - 0.24;
        ctx.strokeStyle = i < shields ? CORE : "rgba(255,77,109,0.35)";
        ctx.lineWidth = unit * 0.8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(cx, cy, core + unit * 1.3, start, end);
        ctx.stroke();
      }
      for (let i = 0; i < PULSAR.ENERGY_MAX; i++) {
        const fill = Math.max(0, Math.min(1, game.energy - i));
        const start =
          Math.PI / 2 + (i * Math.PI * 2) / PULSAR.ENERGY_MAX + 0.18;
        const span = (Math.PI * 2) / PULSAR.ENERGY_MAX - 0.36;
        ctx.strokeStyle = "rgba(255,255,255,0.15)";
        ctx.lineWidth = unit * 0.5;
        ctx.beginPath();
        ctx.arc(cx, cy, core * 0.9, start, start + span);
        ctx.stroke();
        if (fill > 0) {
          ctx.strokeStyle = fill >= 1 ? CHARGED : "rgba(255,211,107,0.55)";
          ctx.beginPath();
          ctx.arc(cx, cy, core * 0.9, start, start + span * fill);
          ctx.stroke();
        }
      }
      ctx.lineCap = "butt";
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
      ctx.font = `800 ${Math.round(f.size * pop)}px "Bricolage Grotesque Variable", system-ui, sans-serif`;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    if (this.flash > 0) {
      ctx.globalAlpha = this.flash * 0.6;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
    }
  }

  private drawMeteor(m: Meteor, clock: number): void {
    const { ctx, game } = this;
    const { unit, cx, cy } = game;
    const color = COLORS[m.kind];
    const a = Math.atan2(m.y - cy, m.x - cx);
    if (m.warn > 0) {
      // A streak's warning: a blinking line along the path it will take.
      const blink = Math.sin(m.warn * 30) > 0 ? 0.55 : 0.2;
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
    // A short tail pointing away from the core.
    const tail = m.r * (m.kind === "streak" ? 7 : 3.2);
    const grad = ctx.createLinearGradient(
      m.x,
      m.y,
      m.x + Math.cos(a) * tail,
      m.y + Math.sin(a) * tail,
    );
    grad.addColorStop(0, color + "aa");
    grad.addColorStop(1, color + "00");
    ctx.strokeStyle = grad;
    ctx.lineCap = "round";
    ctx.lineWidth = m.r * 1.3;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(m.x + Math.cos(a) * tail, m.y + Math.sin(a) * tail);
    ctx.stroke();
    ctx.lineCap = "butt";
    ctx.drawImage(
      this.sprite(color),
      m.x - m.r * 2.4,
      m.y - m.r * 2.4,
      m.r * 4.8,
      m.r * 4.8,
    );

    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(clock * (m.kind === "gold" ? 3 : 1) + m.id);
    ctx.beginPath();
    const corners = m.kind === "gold" ? 8 : 7;
    for (let i = 0; i < corners; i++) {
      const ang = (i * Math.PI * 2) / corners;
      const d =
        m.kind === "gold"
          ? i % 2 === 0
            ? m.r * 1.2
            : m.r * 0.5
          : m.r * (0.8 + 0.25 * Math.sin(m.id * 7 + i * 2.3));
      ctx.lineTo(Math.cos(ang) * d, Math.sin(ang) * d);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (m.kind === "boulder" && m.hp === 1) {
      // Cracked: one more hit breaks it.
      ctx.strokeStyle = "#2a0f14";
      ctx.lineWidth = Math.max(1, unit * 0.3);
      ctx.beginPath();
      ctx.moveTo(-m.r * 0.6, -m.r * 0.2);
      ctx.lineTo(0, m.r * 0.1);
      ctx.lineTo(m.r * 0.5, -m.r * 0.4);
      ctx.stroke();
    }
    ctx.restore();
  }
}
