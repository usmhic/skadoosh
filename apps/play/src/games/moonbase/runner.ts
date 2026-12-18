import {
  craneHeight,
  craneX,
  createGame,
  drain,
  drop,
  MOON,
  PAD,
  step,
  targetFor,
  towerHeight,
  windFor,
  type Module,
  type MoonEvent,
  type MoonState,
} from "@skaddosh/moonbase";
import { buzz } from "../../lib/haptics";
import { sound } from "../../lib/sound";
import { ArcadeRunner } from "../shared/arcade-runner";

/**
 * Draws Moon Base and runs its loop. The engine (packages/moonbase) stacks modules and decides
 * what stands; here it's a printed night: a ringed planet, a grey moon, a crane on a rail and
 * little modules with lit windows. Modules that miss or topple tumble away, and a finished base
 * lifts off on a flat orange flame while the camera drops back to the next pad.
 */

export interface Hud {
  score: number;
  level: number;
  lives: number;
  built: number;
  target: number;
  combo: number;
  wind: number;
}

export interface RunnerOptions {
  onHud: (hud: Hud) => void;
  onOver: (game: MoonState) => void;
  reducedMotion: boolean;
}

export const NIGHT = "#202b45";
const INK = "#2b2620";
const PAPER = "#f3ead6";
const MOON_GREY = "#cfc8b8";
const MOON_SHADE = "#b6ae9c";
const CORAL = "#e2583e";
const MUSTARD = "#e9b949";
const TEAL = "#3f8f8a";
const GLASS = "#bcd7e0";
const LIT = "#f2c14e";
const DUST = "#e9dcc0";

/** A module that has come loose, in world units, tumbling away. */
interface Tumbler {
  m: Module;
  x: number;
  h: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
}

/** A finished base on its way up. */
interface Liftoff {
  modules: Module[];
  rise: number;
  speed: number;
}

export class MoonRunner extends ArcadeRunner {
  private game: MoonState;
  private cam = 0;
  private tumblers: Tumbler[] = [];
  private liftoffs: Liftoff[] = [];
  private claw = 0;
  private autoAt = 0;
  private hudAt = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private options: RunnerOptions,
  ) {
    super(canvas, options.reducedMotion, [NIGHT, NIGHT]);
    this.game = createGame();
    this.boot();
  }

  start(): void {
    this.game = createGame();
    this.cam = 0;
    this.tumblers = [];
    this.liftoffs = [];
    this.mode = "play";
    this.resetEffects();
    this.flash = 0;
    this.pushHud();
  }

  // ── Space and scale ────────────────────────────────────────────────────

  private get s(): number {
    return Math.min(this.width / MOON.WIDTH, this.height / 112);
  }
  private get groundY(): number {
    return this.height * 0.82;
  }
  private sx(x: number): number {
    return (this.width - MOON.WIDTH * this.s) / 2 + x * this.s;
  }
  private sy(h: number): number {
    return this.groundY - (h - this.cam) * this.s;
  }

  // ── Input ──────────────────────────────────────────────────────────────

  private release(): void {
    if (this.mode !== "play" || this.game.falling) return;
    drop(this.game);
    this.claw = 1;
    sound.play("release");
    buzz(5);
  }

  protected onPointer(type: "down" | "move" | "up"): void {
    if (type === "down") this.release();
  }

  protected onKey(e: KeyboardEvent, down: boolean): void {
    if (!down || this.mode !== "play") return;
    if (e.key !== " " && e.key !== "Enter" && e.key !== "ArrowDown") return;
    e.preventDefault();
    if (!e.repeat) this.release();
  }

  // ── Loop ───────────────────────────────────────────────────────────────

  protected tick(dt: number): void {
    if (this.mode === "attract") this.autoplay(dt);
    if (this.mode === "play" || this.mode === "attract") step(this.game, dt);
    for (const e of drain(this.game)) this.react(e);

    // Keep the crane in the top quarter of the screen as the base grows.
    const want = Math.max(
      0,
      craneHeight(this.game) +
        MOON.MODULE_HEIGHT -
        (this.groundY - this.height * 0.28) / this.s,
    );
    const before = this.cam;
    this.cam += (want - this.cam) * Math.min(1, dt * 3);
    this.scrollEffects(0, (this.cam - before) * this.s);

    this.claw = Math.max(0, this.claw - dt * 3);
    for (const t of this.tumblers) {
      t.vy -= MOON.GRAVITY * 0.6 * dt;
      t.h += t.vy * dt;
      t.x += t.vx * dt;
      t.vx *= 1 - 0.2 * dt;
      t.angle += t.spin * dt;
    }
    this.tumblers = this.tumblers.filter((t) => t.h > this.cam - 60);
    for (const l of this.liftoffs) {
      l.speed += 40 * dt;
      l.rise += l.speed * dt;
      if (Math.random() < 0.6) {
        const x = this.sx(PAD.x) + (Math.random() - 0.5) * 6 * this.s;
        const y = this.sy(l.rise) + 2 * this.s;
        this.spark(
          x,
          y,
          (Math.random() - 0.5) * 20 * this.unit,
          (20 + Math.random() * 30) * this.unit,
          Math.random() < 0.5 ? CORAL : LIT,
          0.5,
        );
      }
    }
    this.liftoffs = this.liftoffs.filter(
      (l) => this.sy(l.rise + 200) < this.height + 200 && l.rise < 600,
    );
  }

  /** On the start screen the crane builds by itself, dropping when it lines up. */
  private autoplay(dt: number): void {
    const g = this.game;
    if (g.over) {
      this.game = createGame();
      return;
    }
    this.autoAt -= dt;
    if (g.falling || this.autoAt > 0) return;
    const top = g.tower.at(-1) ?? PAD;
    if (Math.abs(craneX(g) - top.x) < 1.2) {
      drop(g);
      this.claw = 1;
      this.autoAt = 0.8;
    }
  }

  private react(e: MoonEvent): void {
    const quiet = this.mode !== "play";
    const s = this.s;
    switch (e.type) {
      case "land": {
        const x = this.sx(e.x);
        const y = this.sy(e.y);
        for (let i = 0; i < 10; i++)
          this.spark(
            x + (Math.random() - 0.5) * 20 * s,
            y,
            (Math.random() - 0.5) * 40 * this.unit,
            -Math.random() * 10 * this.unit,
            DUST,
            0.5,
          );
        if (quiet) return;
        sound.play("dock", { pitch: e.perfect ? 1 + e.combo * 0.04 : 1 });
        if (e.perfect) {
          sound.play("right", { pitch: 1 + Math.min(6, e.combo) * 0.06 });
          this.ring(x, y, PAPER, 4 * s, 0.4, 0.8, 2);
          this.floater(
            x,
            y - 10 * s,
            e.combo > 1 ? `perfect x${e.combo}` : "perfect",
            PAPER,
            5.5,
          );
          buzz(10);
        } else buzz(6);
        this.shake(0.12);
        return;
      }
      case "miss":
        this.tumblers.push({
          m: e.module,
          x: e.module.x,
          h: e.module.y,
          vx: e.side * 14,
          vy: 6,
          angle: 0,
          spin: e.side * 3,
        });
        if (quiet) return;
        sound.play("hurt");
        this.shake(0.35);
        this.flashWith(CORAL, 0.25);
        buzz([20, 40, 20]);
        return;
      case "topple":
        e.modules.forEach((m, i) =>
          this.tumblers.push({
            m,
            x: m.x,
            h: e.fromHeight + i * MOON.MODULE_HEIGHT,
            vx: e.side * (10 + i * 4),
            vy: 4 + i,
            angle: 0,
            spin: e.side * (1.5 + i * 0.6),
          }),
        );
        if (quiet) return;
        sound.play("hurt");
        sound.play("bonk");
        this.shake(0.6);
        this.flashWith(CORAL, 0.3);
        buzz([30, 40, 30]);
        return;
      case "launch":
        this.liftoffs.push({ modules: e.modules, rise: 0, speed: 8 });
        if (quiet) return;
        sound.play("thrust");
        this.floater(
          this.width / 2,
          this.height * 0.42,
          `base ${e.level} launched`,
          LIT,
          7,
          1.4,
        );
        this.shake(0.3);
        buzz([10, 30, 10, 30, 10]);
        return;
      case "over":
        if (!quiet) this.die(1.1);
        return;
      case "drop":
        return;
    }
  }

  protected finish(): void {
    this.options.onOver(this.game);
  }

  protected afterFrame(now: number): void {
    if (this.mode === "play" && now - this.hudAt > 90) {
      this.hudAt = now;
      this.pushHud();
    }
  }

  private pushHud(): void {
    const g = this.game;
    this.options.onHud({
      score: g.score,
      level: g.level,
      lives: g.lives,
      built: g.tower.length,
      target: targetFor(g.level),
      combo: g.combo,
      wind: windFor(g.level),
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  protected drawBackdrop(clock: number): void {
    const { ctx, width, height } = this;
    ctx.fillStyle = NIGHT;
    ctx.fillRect(0, 0, width, height);

    // Printed stars: small crosses that drift a little as the camera climbs.
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 1;
    const drift = this.cam * this.s * 0.25;
    for (const st of this.stars) {
      const y = (((st.y + drift * st.z) % height) + height) % height;
      const r = 1 + st.z * 2;
      ctx.globalAlpha =
        0.35 + 0.4 * st.z * (0.7 + 0.3 * Math.sin(clock + st.t));
      ctx.beginPath();
      ctx.moveTo(st.x - r, y);
      ctx.lineTo(st.x + r, y);
      ctx.moveTo(st.x, y - r);
      ctx.lineTo(st.x, y + r);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // A ringed planet, high and to one side, sinking slowly as the base climbs.
    const pr = Math.min(width, height) * 0.13;
    const px = width * 0.8;
    const py = height * 0.2 + drift * 0.5;
    this.planetRing(px, py, pr, false);
    ctx.fillStyle = MUSTARD;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#d39a35";
    ctx.fillRect(px - pr, py - pr * 0.35, pr * 2, pr * 0.22);
    ctx.fillRect(px - pr, py + pr * 0.2, pr * 2, pr * 0.14);
    ctx.restore();
    ctx.stroke();
    this.planetRing(px, py, pr, true);

    this.drawMoon();
  }

  private planetRing(x: number, y: number, r: number, front: boolean): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.35);
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      r * 1.75,
      r * 0.42,
      0,
      front ? 0 : Math.PI,
      front ? Math.PI : Math.PI * 2,
    );
    ctx.strokeStyle = INK;
    ctx.lineWidth = r * 0.16 + 3;
    ctx.stroke();
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = r * 0.16;
    ctx.stroke();
    ctx.restore();
  }

  /** The moon's surface under the pad, with a few craters. */
  private drawMoon(): void {
    const { ctx, width, height, s } = this;
    const top = this.sy(-7);
    if (top > height) return;
    ctx.fillStyle = MOON_GREY;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, top + 4 * s);
    ctx.quadraticCurveTo(width * 0.25, top - 3 * s, width * 0.5, top);
    ctx.quadraticCurveTo(width * 0.78, top + 3 * s, width, top - 2 * s);
    ctx.lineTo(width, height + 10);
    ctx.lineTo(0, height + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = MOON_SHADE;
    for (const [fx, dy, r] of [
      [0.12, 9, 4],
      [0.3, 15, 2.5],
      [0.74, 10, 5],
      [0.9, 18, 3],
      [0.55, 20, 3.5],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(
        width * fx,
        top + dy * s,
        r * s,
        r * s * 0.4,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
    }
  }

  protected drawWorld(clock: number): void {
    const { ctx, s } = this;
    const g = this.game;

    this.drawWind(clock);

    // The launch pad, on short legs.
    const padTop = this.sy(0);
    const padLeft = this.sx(PAD.x - PAD.w / 2);
    const padW = PAD.w * s;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillStyle = "#8b8578";
    for (const f of [0.12, 0.88]) {
      ctx.fillRect(padLeft + padW * f - 1.5 * s, padTop, 3 * s, 7 * s);
      ctx.strokeRect(padLeft + padW * f - 1.5 * s, padTop, 3 * s, 7 * s);
    }
    ctx.fillStyle = "#a39d90";
    this.box(padLeft, padTop, padW, 2.6 * s, s * 0.6);
    ctx.fillStyle = LIT;
    for (let i = 0; i < 5; i++)
      ctx.fillRect(
        padLeft + padW * (0.1 + i * 0.2) - s * 0.5,
        padTop + s * 0.9,
        s,
        s * 0.8,
      );

    for (const l of this.liftoffs)
      l.modules.forEach((m, i) =>
        this.drawModule(
          m,
          this.sx(m.x),
          this.sy(l.rise + i * MOON.MODULE_HEIGHT),
        ),
      );

    g.tower.forEach((m, i) =>
      this.drawModule(m, this.sx(m.x), this.sy(i * MOON.MODULE_HEIGHT)),
    );

    if (g.falling)
      this.drawModule(g.falling, this.sx(g.falling.x), this.sy(g.falling.y));

    for (const t of this.tumblers)
      this.drawModule(t.m, this.sx(t.x), this.sy(t.h), t.angle);

    this.drawCrane();
  }

  /** Solar wind: faint dashes blowing across the sky, from base 4 on. */
  private drawWind(clock: number): void {
    const wind = windFor(this.game.level);
    if (!wind || this.mode !== "play") return;
    const { ctx, width, height } = this;
    ctx.strokeStyle = PAPER;
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {
      const speed = Math.abs(wind) * this.s * 6;
      const len = 8 + (i % 4) * 6;
      const raw = (clock * speed + i * 97) % (width + 60);
      const x = wind > 0 ? raw - 30 : width - raw + 30;
      const y = (((i * 53) % 100) / 100) * height * 0.7 + height * 0.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - Math.sign(wind) * len, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** A rail across the sky, a trolley and the module on its cable. */
  private drawCrane(): void {
    const { ctx, s, width } = this;
    const g = this.game;
    const hold = craneHeight(g);
    const railY = this.sy(hold + MOON.MODULE_HEIGHT + 7);
    // Line work on the night sky is drawn in paper, so it reads against the dark.
    ctx.strokeStyle = PAPER;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, railY);
    ctx.lineTo(width, railY);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = PAPER;
    for (let x = s * 4; x < width; x += s * 12) {
      ctx.beginPath();
      ctx.arc(x, railY, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    const x = this.sx(craneX(g));
    const moduleTop = this.sy(hold + MOON.MODULE_HEIGHT);
    ctx.fillStyle = MUSTARD;
    ctx.lineWidth = 2;
    this.box(x - 4 * s, railY - 2 * s, 8 * s, 4 * s, s);
    ctx.strokeStyle = PAPER;
    ctx.beginPath();
    ctx.moveTo(x, railY + 2 * s);
    ctx.lineTo(x, moduleTop - 1.5 * s);
    ctx.stroke();
    // The claw: two hooks that spring open when a module is let go.
    const open = this.claw * 2.5 * s;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 2.5 * s - open, moduleTop + 0.5 * s);
    ctx.lineTo(x - 2.5 * s, moduleTop - 1.8 * s);
    ctx.lineTo(x + 2.5 * s, moduleTop - 1.8 * s);
    ctx.lineTo(x + 2.5 * s + open, moduleTop + 0.5 * s);
    ctx.stroke();

    if (!g.falling && !g.over) {
      this.drawModule(g.held, x, this.sy(hold));
      // Where it would land, as a faint tick on the top of the stack.
      const top = g.tower.at(-1) ?? PAD;
      const topY = this.sy(towerHeight(g));
      const over = Math.abs(craneX(g) - top.x) <= top.w / 2;
      ctx.strokeStyle = over ? PAPER : CORAL;
      ctx.globalAlpha = 0.35;
      ctx.setLineDash([3, 5]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, this.sy(hold) + 2);
      ctx.lineTo(x, topY - 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }

  /** A filled, ink-outlined rounded box with a hard printed shadow under it. */
  private box(x: number, y: number, w: number, h: number, r: number): void {
    const { ctx } = this;
    const fill = ctx.fillStyle;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(x, y + 2, w, h, r);
    ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /** A module with its bottom centre at (x, bottom), in screen space. */
  private drawModule(m: Module, x: number, bottom: number, angle = 0): void {
    const { ctx, s } = this;
    const w = m.w * s;
    const h = MOON.MODULE_HEIGHT * s;
    ctx.save();
    ctx.translate(x, bottom - h / 2);
    if (angle) ctx.rotate(angle);
    const l = -w / 2;
    const t = -h / 2;
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    switch (m.kind) {
      case "hab": {
        ctx.fillStyle = PAPER;
        this.box(l, t, w, h, h * 0.3);
        ctx.fillStyle = CORAL;
        ctx.fillRect(l + 1, t + h * 0.72, w - 2, h * 0.16);
        const n = Math.max(2, Math.round(w / (h * 0.9)));
        for (let i = 0; i < n; i++) {
          const cx = l + (w * (i + 0.5)) / n;
          ctx.fillStyle = LIT;
          ctx.beginPath();
          ctx.arc(cx, t + h * 0.4, h * 0.16, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        break;
      }
      case "lab": {
        ctx.fillStyle = CORAL;
        this.box(l, t, w, h, h * 0.12);
        const n = Math.max(2, Math.round(w / (h * 0.8)));
        ctx.fillStyle = PAPER;
        for (let i = 0; i < n; i++) {
          const cx = l + (w * (i + 0.5)) / n;
          ctx.fillRect(cx - h * 0.14, t + h * 0.25, h * 0.28, h * 0.3);
          ctx.strokeRect(cx - h * 0.14, t + h * 0.25, h * 0.28, h * 0.3);
        }
        ctx.beginPath();
        ctx.moveTo(l + w * 0.82, t);
        ctx.lineTo(l + w * 0.82, t - h * 0.35);
        ctx.stroke();
        ctx.fillStyle = LIT;
        ctx.beginPath();
        ctx.arc(l + w * 0.82, t - h * 0.38, h * 0.08, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case "dome": {
        ctx.fillStyle = GLASS;
        ctx.beginPath();
        ctx.ellipse(0, t + h * 0.45, w * 0.36, h * 0.48, 0, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = MUSTARD;
        this.box(l, t + h * 0.45, w, h * 0.55, h * 0.1);
        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(0, t + h * 0.45, w * 0.24, Math.PI * 1.15, Math.PI * 1.4);
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
      case "tank": {
        ctx.fillStyle = TEAL;
        this.box(l, t, w, h, h * 0.45);
        ctx.strokeStyle = PAPER;
        ctx.lineWidth = Math.max(1.5, s * 0.7);
        for (const f of [0.33, 0.66]) {
          ctx.beginPath();
          ctx.moveTo(l + w * f, t + h * 0.18);
          ctx.lineTo(l + w * f, t + h * 0.82);
          ctx.stroke();
        }
        break;
      }
    }
    ctx.restore();
  }
}
