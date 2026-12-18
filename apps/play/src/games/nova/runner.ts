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
  type Orb,
  type PowerKind,
  type RunStats,
} from "@skaddosh/nova";
import { buzz } from "../../lib/haptics";
import { sound } from "../../lib/sound";

/**
 * Draws Big Fish on a canvas and runs its loop. The engine in @skaddosh/nova decides what
 * happens (its "orbs" are fish, its "supernova" is growing big enough to swim down to the next
 * sea); this file makes it feel good: a fixed 120 Hz simulation, hit-stop on big moments,
 * screen shake scaled to the impact, crumbs that drift into your fish as it eats, and a
 * slow-motion end.
 */

export interface Hud {
  score: number;
  combo: number;
  galaxy: number;
  progress: number;
  /** Seconds left on timed powers, and whether the bubble is up. */
  magnet: number;
  slow: number;
  fever: number;
  bubble: boolean;
}

export interface RunnerOptions {
  onHud: (hud: Hud) => void;
  onOver: (stats: RunStats, galaxy: number) => void;
  reducedMotion: boolean;
}

/** Each sea is deeper than the last: its own water and its own little fish. Danger is always coral. */
const SEAS = [
  {
    water: ["#8ccbc8", "#a6d8d2"],
    food: ["#f2c14e", "#fbf6ea", "#a6c86b", "#f4c6c0", "#e98a5b"],
  },
  {
    water: ["#7cbec0", "#93cdca"],
    food: ["#f2c14e", "#fbf6ea", "#c6d96b", "#f4c6c0", "#b9a6e0"],
  },
  {
    water: ["#6cb0b8", "#82c0c2"],
    food: ["#fbf6ea", "#f2c14e", "#c6d96b", "#e8b7d4", "#e98a5b"],
  },
  {
    water: ["#5fa3b0", "#72b4bb"],
    food: ["#fbf6ea", "#f6d98f", "#d6e6a0", "#f4c6c0", "#e98a5b"],
  },
  {
    water: ["#5497a8", "#65a8b3"],
    food: ["#f6d98f", "#fbf6ea", "#d6e6a0", "#f4c6c0", "#e98a5b"],
  },
];
const INK = "#2b2620";
const PAPER = "#fbf6ea";
const DANGER = "#e2583e";
const PLAYER = "#f29b38";
const GOLD = "#f2b33d";
export const POWER_COLORS: Record<PowerKind, string> = {
  magnet: "#e2583e",
  bubble: "#8fd3e0",
  slow: "#6f9e4c",
};
const POWER_NAMES: Record<PowerKind, string> = {
  magnet: "Lure",
  bubble: "Bubble",
  slow: "Kelp",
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
  private facing = 0;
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
      magnet: this.game.player.magnet,
      slow: this.game.player.slow,
      fever: this.game.player.fever,
      bubble: this.game.player.bubble,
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
      sound.play(big ? "bigGulp" : "gulp", {
        pitch: 1 + Math.min(e.combo, 8) * 0.05,
      });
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
    } else if (e.type === "golden") {
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = (25 + Math.random() * 70) * this.game.unit;
        this.particle(
          e.x,
          e.y,
          Math.cos(a) * s,
          Math.sin(a) * s,
          0.5 + Math.random() * 0.4,
          this.game.unit * (0.4 + Math.random() * 0.6),
          i % 3 ? GOLD : PLAYER,
          true,
        );
      }
      this.ring(e.x, e.y, GOLD, 0.6, 1.4);
      this.floater(e.x, e.y - e.r, `+${e.points}`, GOLD, 3.2, 1.1);
      this.hitStop = Math.max(this.hitStop, 0.06);
      this.shake(0.3);
      buzz([10, 30, 14]);
      sound.play("coin");
    } else if (e.type === "power") {
      const color = POWER_COLORS[e.power];
      this.ring(e.x, e.y, color, 0.7, 1.6);
      this.ring(p.x, p.y, color, 0.5, 0.9);
      this.floater(
        e.x,
        e.y - this.game.unit * 3,
        POWER_NAMES[e.power],
        color,
        3.4,
        1.2,
      );
      this.hitStop = Math.max(this.hitStop, 0.05);
      buzz(15);
      sound.play("bubble");
    } else if (e.type === "shatter") {
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = (30 + Math.random() * 110) * this.game.unit;
        this.particle(
          e.x,
          e.y,
          Math.cos(a) * s,
          Math.sin(a) * s,
          0.6 + Math.random() * 0.6,
          this.game.unit * (0.4 + Math.random() * 0.8),
          i % 2 ? DANGER : POWER_COLORS.bubble,
          false,
        );
      }
      this.ring(e.x, e.y, POWER_COLORS.bubble, 0.8, 1.8);
      this.floater(e.x, e.y, "pop!", PAPER, 3.6, 1);
      this.hitStop = Math.max(this.hitStop, 0.09);
      this.shake(0.55);
      buzz([20, 30, 40]);
      sound.play("splash");
    } else if (e.type === "fever") {
      this.floater(
        this.width / 2,
        this.height * 0.3,
        "Frenzy x2",
        GOLD,
        6,
        1.4,
      );
      this.ring(p.x, p.y, GOLD, 0.9, 2);
      this.flash = Math.max(this.flash, 0.25);
      buzz([12, 20, 12, 20, 30]);
      sound.play("right");
    } else if (e.type === "comet") {
      buzz(6);
      sound.play("whoosh");
    } else if (e.type === "nearMiss") {
      this.floater(e.x, e.y, "close!", PAPER, 2.2);
      this.ring(e.x, e.y, PAPER, 0.35, 0.6);
      this.hitStop = Math.max(this.hitStop, 0.045);
      this.shake(0.22);
      buzz(12);
      sound.play("pick");
    } else if (e.type === "supernova") {
      this.hitStop = 0.14;
      this.flash = 1;
      this.shake(0.75);
      buzz([25, 40, 70]);
      sound.play("clear");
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
        `Sea ${e.galaxy + 1}`,
        PAPER,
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
      sound.play("hurt");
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

  /** The sea, drawn once per size and depth: flat water, a sandy floor and rocks. */
  private seaFor(depth: number): HTMLCanvasElement {
    if (this.sky && this.skyGalaxy === depth) return this.sky;
    const sea = this.sky ?? document.createElement("canvas");
    sea.width = Math.max(1, Math.round(this.width * this.dpr));
    sea.height = Math.max(1, Math.round(this.height * this.dpr));
    const g = sea.getContext("2d")!;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const { water } = galaxyOf(depth);
    const { unit } = this.game;
    const w = this.width;
    const h = this.height;
    g.fillStyle = water[0]!;
    g.fillRect(0, 0, w, h);
    // A band of lighter water near the surface, flat like a print.
    g.fillStyle = water[1]!;
    g.fillRect(0, 0, w, h * 0.18);
    g.fillStyle = water[0]!;
    g.beginPath();
    g.moveTo(0, h * 0.18);
    for (let x = 0; x <= w + unit * 6; x += unit * 6)
      g.quadraticCurveTo(
        x + unit * 3,
        h * 0.18 - unit * 1.6,
        x + unit * 6,
        h * 0.18,
      );
    g.lineTo(w, h * 0.3);
    g.lineTo(0, h * 0.3);
    g.fill();
    // The sandy floor, with a few rocks.
    let seed = depth * 31 + 5;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const floor = h - unit * 7;
    g.fillStyle = "#d9c28f";
    g.strokeStyle = INK;
    g.lineWidth = Math.max(1.5, unit * 0.4);
    g.beginPath();
    g.moveTo(0, h);
    g.lineTo(0, floor);
    for (let x = 0; x <= w + unit * 14; x += unit * 14)
      g.quadraticCurveTo(
        x + unit * 7,
        floor - unit * (1 + rnd() * 3),
        x + unit * 14,
        floor,
      );
    g.lineTo(w, h);
    g.closePath();
    g.fill();
    g.stroke();
    for (let i = 0; i < Math.ceil(w / (unit * 30)); i++) {
      const x = rnd() * w;
      const r = unit * (2.5 + rnd() * 4);
      g.beginPath();
      g.ellipse(x, floor + r * 0.2, r * 1.3, r, 0, Math.PI, 0);
      g.closePath();
      g.fillStyle = "#8c8578";
      g.fill();
      g.stroke();
    }
    this.sky = sea;
    this.skyGalaxy = depth;
    return sea;
  }

  private draw(): void {
    const { ctx, game } = this;
    const { player: p, unit } = game;
    const palette = galaxyOf(game.galaxy.number);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.drawImage(
      this.seaFor(game.galaxy.number),
      0,
      0,
      this.width,
      this.height,
    );

    // Seaweed swaying on the floor.
    const floor = this.height - unit * 6;
    ctx.lineCap = "round";
    for (let i = 0; i < this.stars.length; i += 12) {
      const s = this.stars[i]!;
      const len = unit * (8 + s.z * 14);
      const sway = Math.sin(game.time * 1.2 + i) * unit * 2.5;
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(3, unit * 1.3);
      ctx.beginPath();
      ctx.moveTo(s.x, floor);
      ctx.quadraticCurveTo(
        s.x - sway,
        floor - len * 0.5,
        s.x + sway,
        floor - len,
      );
      ctx.stroke();
      ctx.strokeStyle = i % 24 ? "#6f9e4c" : "#a6c86b";
      ctx.lineWidth = Math.max(1.5, unit * 0.8);
      ctx.stroke();
    }
    // Bubbles rising, drifting a little against the fish's motion.
    ctx.strokeStyle = PAPER;
    for (let i = 0; i < this.stars.length; i += 4) {
      const s = this.stars[i]!;
      s.x -= p.vx * 0.003 * s.z;
      s.y -= 0.25 * s.z + p.vy * 0.002 * s.z;
      if (s.x < 0) s.x += this.width;
      if (s.x > this.width) s.x -= this.width;
      if (s.y < 0) s.y += this.height;
      if (s.y > this.height) s.y -= this.height;
      ctx.globalAlpha = 0.25 + s.z * 0.35;
      ctx.lineWidth = Math.max(1, unit * 0.2);
      ctx.beginPath();
      ctx.arc(s.x, s.y, unit * 0.5 * s.z + 1, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = "butt";

    // Shake: trauma squared, so small bumps stay small.
    const shake = this.trauma * this.trauma * 2.2 * unit;
    ctx.save();
    if (shake > 0)
      ctx.translate(
        (Math.random() * 2 - 1) * shake,
        (Math.random() * 2 - 1) * shake,
      );

    const pulse = 0.5 + 0.5 * Math.sin(game.time * 7);
    for (const o of game.orbs) this.drawOrb(o, palette.food, pulse);

    // A wake of small bubbles behind your fish.
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = Math.max(1, unit * 0.2);
    for (let i = 0; i < this.trail.length; i += 3) {
      const t = this.trail[i]!;
      const a = (i + 1) / this.trail.length;
      ctx.globalAlpha = a * 0.6;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r * 0.18 * a + 1, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (this.mode !== "dying" && this.mode !== "over") {
      if (Math.hypot(p.vx, p.vy) > unit * 2)
        this.facing = Math.atan2(p.vy, p.vx);
      if (p.magnet > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.magnet) * 0.6;
        ctx.strokeStyle = PAPER;
        ctx.lineWidth = Math.max(1, unit * 0.25);
        ctx.setLineDash([unit * 1.5, unit * 2]);
        ctx.lineDashOffset = -game.time * unit * 12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, NOVA.MAGNET_RANGE * unit, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const body =
        p.fever > 0 ? palette.food[Math.floor(game.time * 8) % 5]! : PLAYER;
      drawFish(ctx, p.x, p.y, p.r, this.facing, body, {
        stripes: true,
        wag: game.time * 12,
        line: Math.max(1.5, Math.min(unit * 0.5, p.r * 0.14)),
      });
      if (p.bubble) {
        ctx.globalAlpha = 0.25 + 0.1 * pulse;
        ctx.fillStyle = POWER_COLORS.bubble;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 1.9 + unit, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = PAPER;
        ctx.lineWidth = Math.max(1.5, unit * 0.35);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.x - p.r, p.y - p.r, p.r * 0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (p.shield > 0 && this.mode === "play" && Number.isFinite(p.shield)) {
        ctx.strokeStyle = `rgba(251,246,234,${0.3 + 0.5 * pulse})`;
        ctx.lineWidth = Math.max(1.5, unit * 0.3);
        ctx.setLineDash([unit, unit]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 1.6 + unit, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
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
      ctx.beginPath();
      ctx.arc(q.x, q.y, s / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    for (const f of this.floaters) {
      const t = f.life / f.max;
      const pop = t > 0.8 ? 1 + (t - 0.8) * 2 : 1;
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.font = `700 ${Math.round(f.size * pop)}px "Fraunces Variable", Georgia, serif`;
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2, unit * 0.7);
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    if (p.slow > 0 && this.mode === "play") {
      ctx.globalAlpha = Math.min(1, p.slow) * 0.14;
      ctx.fillStyle = POWER_COLORS.slow;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
    }

    if (this.flash > 0) {
      ctx.globalAlpha = this.flash * 0.7;
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
    }
  }

  private drawOrb(o: Orb, food: readonly string[], pulse: number): void {
    const { ctx, game } = this;
    const { unit } = game;
    const line = Math.max(1.2, Math.min(unit * 0.45, o.r * 0.16));
    const heading = Math.atan2(o.vy, o.vx);
    const wag = game.time * 10 + o.id;
    if (o.kind === "comet") {
      if (o.warn > 0) {
        // The warning: a blinking arrow on the edge where the swordfish will burst in.
        const m = unit * 3.5;
        const x = Math.max(m, Math.min(this.width - m, o.x));
        const y = Math.max(m, Math.min(this.height - m, o.y));
        const blink = Math.sin(o.warn * 28) > 0 ? 1 : 0.35;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(heading);
        ctx.globalAlpha = blink;
        ctx.fillStyle = DANGER;
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.5, unit * 0.35);
        ctx.beginPath();
        ctx.moveTo(unit * 2.4, 0);
        ctx.lineTo(-unit * 1.4, -unit * 1.8);
        ctx.lineTo(-unit * 0.6, 0);
        ctx.lineTo(-unit * 1.4, unit * 1.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.globalAlpha = 0.2 * blink;
        ctx.setLineDash([unit * 2, unit * 2]);
        ctx.strokeStyle = PAPER;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.hypot(this.width, this.height), 0);
        ctx.stroke();
        ctx.restore();
        return;
      }
      // Speed lines, then a long silver swordfish.
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(heading);
      ctx.strokeStyle = PAPER;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = Math.max(1, unit * 0.3);
      for (const off of [-0.6, 0, 0.6]) {
        ctx.beginPath();
        ctx.moveTo(-o.r * 2.6, off * o.r);
        ctx.lineTo(-o.r * 2.6 - unit * 8, off * o.r);
        ctx.stroke();
      }
      ctx.restore();
      drawFish(ctx, o.x, o.y, o.r, heading, "#9fb4c4", {
        long: 1.6,
        sword: true,
        mean: true,
        wag,
        line,
      });
      return;
    }
    if (o.kind === "power") {
      const color = POWER_COLORS[o.power!];
      const fade = o.life < 2 && Math.sin(o.life * 20) < 0 ? 0.35 : 1;
      const bob = 1 + 0.12 * pulse;
      ctx.globalAlpha = fade;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r * bob, 0, Math.PI * 2);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = line;
      ctx.stroke();
      drawPowerGlyph(ctx, o.power!, o.x, o.y, o.r * 0.62, color);
      ctx.globalAlpha = 1;
      return;
    }
    if (o.kind === "golden") {
      const fade = o.life < 2 && Math.sin(o.life * 20) < 0 ? 0.35 : 1;
      ctx.globalAlpha = fade;
      drawFish(ctx, o.x, o.y, o.r, heading, GOLD, {
        fancy: true,
        wag: wag * 1.5,
        line,
      });
      ctx.globalAlpha = 1;
      return;
    }
    const danger = isDanger(game, o);
    const color = danger ? DANGER : food[o.hue]!;
    if (o.kind === "hunter") {
      // A pike: long, spiny, and it follows you.
      drawFish(ctx, o.x, o.y, o.r, heading, danger ? DANGER : "#7a9a3c", {
        long: 1.4,
        spines: true,
        mean: danger,
        wag,
        line,
      });
      return;
    }
    drawFish(ctx, o.x, o.y, o.r, heading, color, { mean: danger, wag, line });
  }
}

function galaxyOf(n: number) {
  return SEAS[(n - 1) % SEAS.length]!;
}

interface FishLook {
  /** Body length as a multiple of the usual. */
  long?: number;
  stripes?: boolean;
  spines?: boolean;
  /** Angry brow and teeth: this one eats you. */
  mean?: boolean;
  fancy?: boolean;
  sword?: boolean;
  /** Phase of the tail's wag. */
  wag: number;
  line: number;
}

/** A fish seen side-on, facing `angle`, never upside down. */
function drawFish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  body: string,
  look: FishLook,
): void {
  const L = look.long ?? 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (Math.cos(angle) < 0) ctx.scale(1, -1);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = look.line;
  ctx.fillStyle = body;
  // Tail.
  const tail = look.fancy ? 1.2 : 0.75;
  const flick = Math.sin(look.wag) * r * 0.18;
  ctx.beginPath();
  ctx.moveTo(-r * 0.8 * L, 0);
  ctx.lineTo(-r * (0.8 * L + tail), -r * tail * 0.85 + flick);
  ctx.quadraticCurveTo(
    -r * (0.6 * L + tail),
    flick,
    -r * (0.8 * L + tail),
    r * tail * 0.85 + flick,
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Back fin, spiny for a pike.
  ctx.beginPath();
  if (look.spines) {
    for (let i = 0; i <= 6; i++) {
      const fx = -r * 0.5 * L + (i * r * 0.9 * L) / 6;
      ctx.lineTo(fx, i % 2 ? -r * 1.05 : -r * 0.6);
    }
  } else {
    ctx.moveTo(-r * 0.35 * L, -r * 0.6);
    ctx.quadraticCurveTo(-r * 0.05 * L, -r * 1.15, r * 0.3 * L, -r * 0.62);
  }
  ctx.fill();
  ctx.stroke();
  if (look.sword) {
    ctx.beginPath();
    ctx.moveTo(r * 0.9 * L, -r * 0.05);
    ctx.lineTo(r * 2.1 * L, -r * 0.02);
    ctx.stroke();
  }
  // Body.
  ctx.beginPath();
  ctx.ellipse(0, 0, r * L, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  if (look.stripes) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = PAPER;
    ctx.fillRect(r * 0.25 * L, -r, r * 0.24, r * 2);
    ctx.fillRect(-r * 0.35 * L, -r, r * 0.24, r * 2);
    ctx.restore();
  }
  ctx.stroke();
  // Gill and eye.
  ctx.beginPath();
  ctx.arc(r * 0.2 * L, 0, r * 0.5, -0.7, 0.7);
  ctx.stroke();
  const ex = r * 0.6 * L;
  const ey = -r * 0.18;
  ctx.beginPath();
  ctx.arc(ex, ey, r * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.lineWidth = look.line * 0.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ex + r * 0.05, ey, r * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  if (look.mean) {
    ctx.lineWidth = look.line;
    ctx.beginPath();
    ctx.moveTo(ex - r * 0.25, ey - r * 0.32);
    ctx.lineTo(ex + r * 0.22, ey - r * 0.16);
    ctx.stroke();
    // Teeth.
    ctx.beginPath();
    ctx.moveTo(r * 0.98 * L, r * 0.18);
    for (let i = 1; i <= 4; i++)
      ctx.lineTo(r * (0.98 * L - i * 0.12), r * (i % 2 ? 0.34 : 0.2));
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** A small picture of each power, drawn on its shell. */
function drawPowerGlyph(
  ctx: CanvasRenderingContext2D,
  power: PowerKind,
  x: number,
  y: number,
  r: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = r * 0.36;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (power === "magnet") {
    // A fishing lure's hook.
    ctx.moveTo(r * 0.2, -r * 0.8);
    ctx.lineTo(r * 0.2, r * 0.25);
    ctx.arc(-r * 0.15, r * 0.25, r * 0.35, 0, Math.PI);
    ctx.stroke();
  } else if (power === "bubble") {
    ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-r * 0.22, -r * 0.22, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // A kelp frond: everything slows down.
    ctx.moveTo(0, r * 0.8);
    ctx.quadraticCurveTo(-r * 0.6, 0, 0, -r * 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, 0);
    ctx.lineTo(r * 0.4, -r * 0.3);
    ctx.stroke();
  }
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
