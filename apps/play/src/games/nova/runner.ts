import {
  createGame,
  isDanger,
  novaProgress,
  NOVA,
  resize,
  step,
  type Game,
  type Input,
  type NovaEvent,
  type RunStats,
} from "@skaddosh/nova";
import { buzz } from "../../lib/haptics";

/**
 * Draws Nova Rush on a canvas and runs its loop. The engine in @skaddosh/nova decides what
 * happens; this file makes it feel good: a fixed 120 Hz simulation, hit-stop on big moments,
 * screen shake scaled to the impact, particles that fly into the star when it eats, a flash and
 * shockwave on supernova, and a slow-motion end.
 */

export interface Hud {
  score: number;
  combo: number;
  galaxy: number;
  progress: number;
}

export interface RunnerOptions {
  onHud: (hud: Hud) => void;
  onOver: (stats: RunStats, galaxy: number) => void;
  reducedMotion: boolean;
}

/** Each galaxy gets its own sky and food colours; dangers are always the same warm red. */
const GALAXIES = [
  {
    sky: ["#120c2e", "#2a1356"],
    food: ["#8b7bff", "#5ad1ff", "#7cf5c8", "#c79bff", "#9fb4ff"],
  },
  {
    sky: ["#071a2b", "#0d3a52"],
    food: ["#5ad1ff", "#7cf5c8", "#b8f36b", "#68a8ff", "#a0fff0"],
  },
  {
    sky: ["#1e0b24", "#4a1240"],
    food: ["#ff9ee8", "#c79bff", "#ffd36b", "#ffb2c8", "#e7a6ff"],
  },
  {
    sky: ["#0b1d14", "#164a35"],
    food: ["#7cf5c8", "#b8f36b", "#ffe680", "#5ad1ff", "#d4ff9a"],
  },
  {
    sky: ["#221405", "#4d2a08"],
    food: ["#ffd36b", "#ffe680", "#ffb86b", "#fff3b0", "#c7ff7a"],
  },
];
const DANGER = "#ff4d6d";
const DANGER_CORE = "#ff7a8f";
const PLAYER = "#fff6d8";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  /** Pulled into the star, like a pickup being collected. */
  home: boolean;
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
}

const MAX_PARTICLES = 700;

export class NovaRunner {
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
  private dpr = 1;
  private width = 0;
  private height = 0;
  private particles: Particle[] = [];
  private floaters: Floater[] = [];
  private rings: Ring[] = [];
  private trail: Array<{ x: number; y: number; r: number }> = [];
  private stars: Array<{ x: number; y: number; z: number }> = [];
  private sprites = new Map<string, HTMLCanvasElement>();
  private sky: HTMLCanvasElement | null = null;
  private skyGalaxy = -1;
  private input: Input = { target: null, keys: { x: 0, y: 0 } };
  private drag: { fx: number; fy: number; px: number; py: number } | null =
    null;
  private keys = new Set<string>();
  private hudAt = 0;
  private dyingFor = 0;
  private paused = false;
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

  /** Starts a fresh run straight away. */
  start(): void {
    this.game = createGame({ width: this.width, height: this.height });
    this.mode = "play";
    this.particles = [];
    this.floaters = [];
    this.rings = [];
    this.trail = [];
    this.acc = 0;
    this.hitStop = 0;
    this.timeScale = 1;
    this.flash = 0.35;
    this.drag = null;
    this.input = { target: null, keys: { x: 0, y: 0 } };
    this.paused = false;
    this.ring(this.game.player.x, this.game.player.y, PLAYER, 0.6);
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
      seed: 12,
    });
    game.player.shield = Infinity;
    return game;
  }

  private measure(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, Math.round(rect.width));
    this.height = Math.max(1, Math.round(rect.height));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.skyGalaxy = -1;
  }

  private makeStars(): void {
    this.stars = Array.from({ length: 140 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      z: 0.2 + Math.random() * 0.8,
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
    const point = (e: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    on(this.canvas, "pointerdown", (e: PointerEvent) => {
      if (this.mode !== "play") return;
      const p = point(e);
      this.canvas.setPointerCapture(e.pointerId);
      if (e.pointerType === "mouse") {
        this.input.target = p;
      } else {
        // Touch steers by dragging anywhere, so a finger never hides the star.
        this.drag = {
          fx: p.x,
          fy: p.y,
          px: this.game.player.x,
          py: this.game.player.y,
        };
        this.input.target = { x: this.game.player.x, y: this.game.player.y };
      }
    });
    on(this.canvas, "pointermove", (e: PointerEvent) => {
      if (this.mode !== "play") return;
      const p = point(e);
      if (e.pointerType === "mouse") {
        this.input.target = p;
        return;
      }
      if (!this.drag) return;
      const gain = 1.35;
      this.input.target = {
        x: this.drag.px + (p.x - this.drag.fx) * gain,
        y: this.drag.py + (p.y - this.drag.fy) * gain,
      };
    });
    const release = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") {
        this.drag = null;
        this.input.target = { x: this.game.player.x, y: this.game.player.y };
      }
    };
    on(this.canvas, "pointerup", release);
    on(this.canvas, "pointercancel", release);
    on(window, "keydown", (e: KeyboardEvent) => {
      const k = keyOf(e.key);
      if (!k) return;
      e.preventDefault();
      this.keys.add(k);
      this.input.target = null;
      this.syncKeys();
    });
    on(window, "keyup", (e: KeyboardEvent) => {
      const k = keyOf(e.key);
      if (!k) return;
      this.keys.delete(k);
      this.syncKeys();
    });
    // The canvas changes size with the window, a rotation, or full screen.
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
    on(document, "visibilitychange", () => {
      if (document.hidden) this.setPaused(true);
      else this.setPaused(false);
    });
  }

  private syncKeys(): void {
    const x =
      (this.keys.has("right") ? 1 : 0) - (this.keys.has("left") ? 1 : 0);
    const y = (this.keys.has("down") ? 1 : 0) - (this.keys.has("up") ? 1 : 0);
    const len = Math.hypot(x, y) || 1;
    this.input.keys = { x: x / len, y: y / len };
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
      while (this.acc >= NOVA.STEP && steps < 24) {
        const events = step(
          this.game,
          NOVA.STEP,
          this.mode === "play" ? this.input : attractInput(this.game),
        );
        if (this.mode === "play") for (const e of events) this.react(e);
        else if (this.mode === "attract" && this.game.over)
          this.game = this.attractGame();
        this.acc -= NOVA.STEP;
        steps++;
      }
    }

    if (this.mode === "dying") {
      this.dyingFor += real;
      this.timeScale = Math.min(1, 0.2 + this.dyingFor);
      if (this.dyingFor > 0.9) {
        this.mode = "over";
        this.timeScale = 1;
        this.options.onOver(this.game.stats, this.game.galaxy.number);
      }
    }

    this.updateEffects(real);
    this.draw();
    if (this.mode === "play" && now - this.hudAt > 90) {
      this.hudAt = now;
      this.pushHud();
    }
  };

  private pushHud(force = false): void {
    if (this.mode !== "play" && !force) return;
    this.options.onHud({
      score: this.game.stats.score,
      combo: this.game.combo,
      galaxy: this.game.galaxy.number,
      progress: novaProgress(this.game),
    });
  }

  private react(e: NovaEvent): void {
    const palette = galaxyOf(this.game.galaxy.number);
    const p = this.game.player;
    if (e.type === "eat") {
      const color = palette.food[e.hue]!;
      const big = e.r > p.r * 0.55;
      for (let i = 0; i < (big ? 14 : 7); i++) {
        const a = Math.random() * Math.PI * 2;
        const s = (20 + Math.random() * 60) * this.game.unit * 0.1;
        this.particle(
          e.x,
          e.y,
          Math.cos(a) * s * 6,
          Math.sin(a) * s * 6,
          0.45 + Math.random() * 0.3,
          this.game.unit * (0.35 + Math.random() * 0.5),
          color,
          true,
        );
      }
      if (big) {
        this.hitStop = Math.max(this.hitStop, 0.035);
        this.shake(0.18);
      }
      if (e.combo >= 2) {
        this.floater(
          e.x,
          e.y - e.r,
          `x${e.combo}`,
          color,
          1.6 + e.combo * 0.25,
        );
        if (e.combo >= 3) buzz(5);
      }
    } else if (e.type === "nearMiss") {
      this.floater(e.x, e.y, "close!", "#ffffff", 2.2);
      this.ring(e.x, e.y, "#ffffff", 0.35, 0.6);
      this.hitStop = Math.max(this.hitStop, 0.045);
      this.shake(0.22);
      buzz(12);
    } else if (e.type === "supernova") {
      this.hitStop = 0.14;
      this.flash = 1;
      this.shake(0.75);
      buzz([25, 40, 70]);
      this.ring(e.x, e.y, PLAYER, 1.6, 2.2);
      this.ring(e.x, e.y, palette.food[0]!, 1.2, 1.6);
      for (const orb of e.cleared) {
        const color = isDanger(this.game, orb)
          ? DANGER
          : palette.food[orb.hue]!;
        for (let i = 0; i < 8; i++) {
          const a =
            Math.atan2(orb.y - e.y, orb.x - e.x) + (Math.random() - 0.5) * 1.2;
          const s = (40 + Math.random() * 90) * this.game.unit;
          this.particle(
            orb.x,
            orb.y,
            Math.cos(a) * s,
            Math.sin(a) * s,
            0.8 + Math.random() * 0.6,
            this.game.unit * (0.4 + Math.random() * 0.7),
            color,
            false,
          );
        }
      }
      for (let i = 0; i < 90; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = (30 + Math.random() * 140) * this.game.unit;
        this.particle(
          e.x,
          e.y,
          Math.cos(a) * s,
          Math.sin(a) * s,
          0.7 + Math.random() * 0.9,
          this.game.unit * (0.3 + Math.random() * 0.8),
          i % 3 ? PLAYER : palette.food[i % 5]!,
          false,
        );
      }
      this.floater(
        this.width / 2,
        this.height / 2,
        `Galaxy ${e.galaxy + 1}`,
        "#ffffff",
        7,
        1.6,
      );
    } else if (e.type === "death") {
      this.mode = "dying";
      this.dyingFor = 0;
      this.hitStop = 0.22;
      this.timeScale = 0.2;
      this.flash = 0.5;
      this.shake(0.9);
      buzz(90);
      for (let i = 0; i < 70; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = (20 + Math.random() * 110) * this.game.unit;
        this.particle(
          e.x,
          e.y,
          Math.cos(a) * s,
          Math.sin(a) * s,
          0.8 + Math.random() * 0.8,
          this.game.unit * (0.3 + Math.random() * 0.8),
          i % 2 ? PLAYER : DANGER,
          false,
        );
      }
      this.ring(e.x, e.y, DANGER, 1, 1.2);
    }
  }

  // ── Effects ──────────────────────────────────────────────────────────────

  private particle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    size: number,
    color: string,
    home: boolean,
  ): void {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push({ x, y, vx, vy, life, max: life, size, color, home });
  }

  private floater(
    x: number,
    y: number,
    text: string,
    color: string,
    size: number,
    life = 0.8,
  ): void {
    if (this.floaters.length > 10) this.floaters.shift();
    this.floaters.push({
      x,
      y,
      text,
      color,
      size: size * this.game.unit,
      life,
      max: life,
    });
  }

  private ring(
    x: number,
    y: number,
    color: string,
    life: number,
    speed = 1,
  ): void {
    this.rings.push({
      x,
      y,
      r: this.game.player.r,
      speed: speed * 60 * this.game.unit,
      life,
      max: life,
      color,
    });
  }

  private shake(amount: number): void {
    if (this.options.reducedMotion) return;
    this.trauma = Math.min(1, this.trauma + amount);
  }

  private updateEffects(dt: number): void {
    const p = this.game.player;
    const slow = this.hitStop > 0 ? 0.15 : 1;
    const t = dt * slow;
    for (const q of this.particles) {
      if (q.home && this.mode === "play") {
        // Collected: curve into the star, faster as it gets close.
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const d = Math.hypot(dx, dy) || 1;
        const pull = 900 * this.game.unit * 0.1;
        q.vx += (dx / d) * pull * t * 10;
        q.vy += (dy / d) * pull * t * 10;
        q.vx *= 0.9;
        q.vy *= 0.9;
        if (d < p.r) q.life = 0;
      } else {
        q.vx *= 1 - 1.6 * t;
        q.vy *= 1 - 1.6 * t;
      }
      q.x += q.vx * t;
      q.y += q.vy * t;
      q.life -= t;
    }
    this.particles = this.particles.filter((q) => q.life > 0);
    for (const f of this.floaters) {
      f.y -= 12 * this.game.unit * t;
      f.life -= t;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const r of this.rings) {
      r.r += r.speed * t;
      r.life -= t;
    }
    this.rings = this.rings.filter((r) => r.life > 0);
    this.trauma = Math.max(0, this.trauma - 1.7 * dt);
    this.flash = Math.max(0, this.flash - 2.2 * dt);
    if (this.mode !== "dying" && this.mode !== "over") {
      this.trail.push({ x: p.x, y: p.y, r: p.r });
      if (this.trail.length > 16) this.trail.shift();
    } else if (this.trail.length) this.trail.shift();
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

  private skyFor(galaxy: number): HTMLCanvasElement {
    if (this.sky && this.skyGalaxy === galaxy) return this.sky;
    const sky = this.sky ?? document.createElement("canvas");
    sky.width = Math.max(1, Math.round(this.width / 2));
    sky.height = Math.max(1, Math.round(this.height / 2));
    const g = sky.getContext("2d")!;
    const { sky: colors } = galaxyOf(galaxy);
    g.fillStyle = colors[0]!;
    g.fillRect(0, 0, sky.width, sky.height);
    const neb = g.createRadialGradient(
      sky.width * 0.3,
      sky.height * 0.25,
      0,
      sky.width * 0.3,
      sky.height * 0.25,
      Math.max(sky.width, sky.height) * 0.9,
    );
    neb.addColorStop(0, colors[1]!);
    neb.addColorStop(1, colors[0]!);
    g.fillStyle = neb;
    g.fillRect(0, 0, sky.width, sky.height);
    this.sky = sky;
    this.skyGalaxy = galaxy;
    return sky;
  }

  private draw(): void {
    const { ctx, game } = this;
    const { player: p, unit } = game;
    const palette = galaxyOf(game.galaxy.number);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.drawImage(
      this.skyFor(game.galaxy.number),
      0,
      0,
      this.width,
      this.height,
    );

    // Parallax stars drift against the star's motion.
    ctx.fillStyle = "#ffffff";
    for (const s of this.stars) {
      s.x -= p.vx * 0.004 * s.z;
      s.y -= p.vy * 0.004 * s.z + 0.05 * s.z;
      if (s.x < 0) s.x += this.width;
      if (s.x > this.width) s.x -= this.width;
      if (s.y < 0) s.y += this.height;
      if (s.y > this.height) s.y -= this.height;
      ctx.globalAlpha = 0.25 + s.z * 0.55;
      ctx.fillRect(s.x, s.y, s.z * 1.8, s.z * 1.8);
    }
    ctx.globalAlpha = 1;

    // Shake: trauma squared, so small bumps stay small.
    const shake = this.trauma * this.trauma * 2.2 * unit;
    ctx.save();
    if (shake > 0)
      ctx.translate(
        (Math.random() * 2 - 1) * shake,
        (Math.random() * 2 - 1) * shake,
      );

    const pulse = 0.5 + 0.5 * Math.sin(game.time * 7);
    for (const o of game.orbs) {
      const danger = isDanger(game, o);
      const color = danger ? DANGER : palette.food[o.hue]!;
      ctx.drawImage(
        this.sprite(color),
        o.x - o.r * 2.2,
        o.y - o.r * 2.2,
        o.r * 4.4,
        o.r * 4.4,
      );
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      ctx.fillStyle = danger ? DANGER_CORE : color;
      ctx.fill();
      if (danger) {
        ctx.lineWidth = Math.max(1.5, unit * 0.35);
        ctx.strokeStyle = `rgba(255,255,255,${0.35 + pulse * 0.4})`;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r + unit * (0.5 + pulse * 0.5), 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // The star's trail.
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i]!;
      const a = (i + 1) / this.trail.length;
      ctx.globalAlpha = a * 0.25;
      ctx.drawImage(
        this.sprite(PLAYER),
        t.x - t.r * 1.6 * a,
        t.y - t.r * 1.6 * a,
        t.r * 3.2 * a,
        t.r * 3.2 * a,
      );
    }
    ctx.globalAlpha = 1;

    if (this.mode !== "dying" && this.mode !== "over") {
      const progress = novaProgress(game);
      const glow = p.r * (3 + progress * 2.5);
      ctx.drawImage(
        this.sprite(PLAYER),
        p.x - glow,
        p.y - glow,
        glow * 2,
        glow * 2,
      );
      drawStar(ctx, p.x, p.y, p.r * 1.25, game.time * (1 + progress * 3));
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
      if (p.shield > 0 && this.mode === "play" && Number.isFinite(p.shield)) {
        ctx.strokeStyle = `rgba(255,255,255,${0.3 + 0.5 * pulse})`;
        ctx.lineWidth = Math.max(1.5, unit * 0.3);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + unit * 1.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    for (const r of this.rings) {
      ctx.globalAlpha = Math.max(0, r.life / r.max);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(2, unit * 0.6 * (r.life / r.max));
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const q of this.particles) {
      ctx.globalAlpha = Math.min(1, q.life / q.max + 0.15);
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
      ctx.globalAlpha = this.flash * 0.85;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
    }
  }
}

function galaxyOf(n: number) {
  return GALAXIES[(n - 1) % GALAXIES.length]!;
}

/** The four-point star from the skaddosh mark, spinning gently. */
function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  spin: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin * 0.4);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const d = i % 2 === 0 ? r : r * 0.32;
    ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fillStyle = PLAYER;
  ctx.fill();
  ctx.restore();
}

function keyOf(key: string): "up" | "down" | "left" | "right" | null {
  switch (key) {
    case "ArrowUp":
    case "w":
    case "W":
      return "up";
    case "ArrowDown":
    case "s":
    case "S":
      return "down";
    case "ArrowLeft":
    case "a":
    case "A":
      return "left";
    case "ArrowRight":
    case "d":
    case "D":
      return "right";
    default:
      return null;
  }
}

/** Behind the start screen, the star wanders on its own. */
function attractInput(game: Game): Input {
  const t = game.time * 0.35;
  return {
    target: {
      x: game.width / 2 + Math.cos(t) * game.width * 0.25,
      y: game.height / 2 + Math.sin(t * 1.3) * game.height * 0.2,
    },
    keys: { x: 0, y: 0 },
  };
}
