import {
  createGame,
  drain,
  DROP,
  foamLevel,
  glassOf,
  GLASSES,
  levelOf,
  LIQUIDS,
  liquidLevel,
  pressure,
  seeded,
  setPouring,
  step,
  type DropEvent,
  type DropState,
  type Glass,
  type Rng,
  type Verdict,
} from "@skaddosh/lastdrop";
import { buzz } from "../../lib/haptics";
import { sound } from "../../lib/sound";
import { ArcadeRunner } from "../shared/arcade-runner";

/**
 * Draws Last Drop and runs its loop. The engine (packages/lastdrop) pours, foams and judges;
 * here it's a soda bar after dark: a brick wall with a pink neon sign, a chrome tap, a glass on
 * a counter lit by a cyan strip, and a dashed neon line on the glass where the drink should
 * settle. The pour gurgles higher as the glass fills, which is a clue in itself.
 */

export interface Hud {
  score: number;
  round: number;
  drink: number;
  misses: number;
  combo: number;
  liquid: string;
}

export interface RunnerOptions {
  onHud: (hud: Hud) => void;
  onOver: (game: DropState) => void;
  reducedMotion: boolean;
}

export const NIGHT = "#15112b";
const BRICK = "#1d1838";
const MORTAR = "#110d24";
export const PINK = "#ff4fa3";
export const CYAN = "#3ee6f0";
const CHROME = "#cfd6e4";
const CHROME_DARK = "#7c86a0";
const COUNTER = "#2a1f3d";
const GLASS_EDGE = "rgba(220,235,255,0.75)";
export const NEON = '"Monoton", "Geist Variable", sans-serif';

/** Stems under the bowls that have them, as a share of the glass height unit. */
const STEM: Record<string, number> = { cone: 0.3, goblet: 0.24, flute: 0.2 };

const VERDICT_TEXT: Record<Verdict, { text: string; colour: string }> = {
  perfect: { text: "PERFECT", colour: CYAN },
  good: { text: "GOOD", colour: "#b5f56a" },
  short: { text: "SHORT", colour: "#ffb347" },
  over: { text: "TOO MUCH", colour: PINK },
  spill: { text: "SPILL", colour: PINK },
};

interface Bubble {
  x: number;
  y: number;
  r: number;
  v: number;
}

export class DropRunner extends ArcadeRunner {
  private game: DropState;
  private rng: Rng;
  private bubbles: Bubble[] = [];
  private gulpAt = 0;
  /** -1 → 0 as a glass slides in; 0 → 1 as it slides out. */
  private slide = -1;
  private verdict: { v: Verdict; t: number; combo: number } | null = null;
  private hudAt = 0;
  private holding = false;
  private attractHold = 0;
  private wall: HTMLCanvasElement | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    private options: RunnerOptions,
  ) {
    super(canvas, options.reducedMotion, [NIGHT, NIGHT]);
    this.rng = seeded(Date.now() & 0xffff);
    this.game = createGame(this.rng);
    void document.fonts?.load(`20px ${NEON}`).then(() => (this.wall = null));
    this.boot();
  }

  start(): void {
    this.rng = seeded((Date.now() * 13) & 0xfffffff);
    this.game = createGame(this.rng);
    drain(this.game);
    this.bubbles = [];
    this.slide = -1;
    this.verdict = null;
    this.holding = false;
    this.mode = "play";
    this.resetEffects();
    this.flash = 0;
    this.pushHud();
    sound.play("start");
  }

  // ── Space and scale ────────────────────────────────────────────────────

  /** Pixels per glass unit. */
  private get G(): number {
    return Math.min(this.height * 0.4, this.width * 0.95);
  }
  private get counterY(): number {
    return this.height * 0.78;
  }
  private get nozzleY(): number {
    return this.counterY - this.G * 1.32;
  }
  private get cx(): number {
    return this.width / 2 + this.slideOffset();
  }
  private slideOffset(): number {
    // In from the right while -1 → 0, out to the left while 0 → 1.
    const s = this.slide;
    return (s < 0 ? s * s : -s * s) * this.width * 0.7;
  }
  /** The y of the bottom of the bowl. */
  private bowlBase(glass: Glass): number {
    return this.counterY - (STEM[glass.kind] ?? 0.03) * this.G;
  }
  /** Screen y of a fill height in the glass. */
  private yAt(glass: Glass, level: number): number {
    return this.bowlBase(glass) - level * glass.height * this.G;
  }

  // ── Input ──────────────────────────────────────────────────────────────

  private hold(on: boolean): void {
    if (this.mode !== "play") return;
    this.holding = on;
    setPouring(this.game, on);
    if (on) buzz(4);
  }

  protected onPointer(type: "down" | "move" | "up"): void {
    if (type === "down") this.hold(true);
    else if (type === "up") this.hold(false);
  }

  protected onKey(e: KeyboardEvent, down: boolean): void {
    if (e.key !== " " && e.key !== "Enter" && e.key !== "ArrowDown") return;
    if (this.mode !== "play") return;
    e.preventDefault();
    if (down && e.repeat) return;
    this.hold(down);
  }

  // ── Loop ───────────────────────────────────────────────────────────────

  protected tick(dt: number): void {
    const g = this.game;
    if (this.mode === "attract") this.autoplay(dt);
    if (this.mode === "play" || this.mode === "attract") {
      // Holding through the next glass doesn't pour into it: let go and press again.
      if (
        this.mode === "play" &&
        this.holding &&
        g.pause <= 0 &&
        !g.pouring &&
        !g.started
      )
        this.holding = false;
      step(g, dt);
    }
    for (const e of drain(g)) this.react(e);

    // Slide the glass out during the pause, and the next one in.
    if (g.pause > 0)
      this.slide =
        g.pause < 0.6
          ? Math.min(1, this.slide + dt * 2.4)
          : Math.max(0, this.slide);
    else if (this.slide > 0) this.slide = -1;
    else this.slide = Math.min(0, this.slide + dt * 3);

    // Gurgles while it pours, higher as the glass fills.
    if (g.pouring && this.mode === "play") {
      this.gulpAt -= dt;
      if (this.gulpAt <= 0) {
        this.gulpAt = 0.11;
        sound.play("pour", { pitch: 0.8 + liquidLevel(g) * 1.3, volume: 0.9 });
      }
    } else this.gulpAt = 0;

    // Bubbles in fizzy drinks.
    const glass = glassOf(g);
    const liquid = LIQUIDS[g.order.layers[g.layer]!.liquid];
    if (
      liquid.fizz > 0 &&
      liquidLevel(g) > 0.05 &&
      Math.random() < liquid.fizz * 0.6
    ) {
      const level = Math.random() * liquidLevel(g);
      const r = glass.radius(level) * this.G * 0.8;
      this.bubbles.push({
        x: (Math.random() * 2 - 1) * r,
        y: level,
        r: 1 + Math.random() * 2,
        v: 0.15 + Math.random() * 0.25,
      });
    }
    const top = liquidLevel(g);
    for (const b of this.bubbles) b.y += b.v * dt;
    this.bubbles = this.bubbles.filter((b) => b.y < top).slice(-80);
    if (this.verdict) {
      this.verdict.t -= dt;
      if (this.verdict.t <= 0) this.verdict = null;
    }
  }

  /** On the start screen a ghost bartender pours, not always well. */
  private autoplay(dt: number): void {
    const g = this.game;
    if (g.over || g.round > 2) {
      this.game = createGame(this.rng);
      drain(this.game);
      return;
    }
    if (g.pause > 0) return;
    if (!g.started) {
      this.attractHold += dt;
      if (this.attractHold > 0.8) {
        this.attractHold = 0;
        setPouring(g, true);
      }
      return;
    }
    const layer = g.order.layers[g.layer]!;
    const inAir = g.air.reduce((a, d) => a + d.volume, 0);
    const level = levelOf(
      glassOf(g),
      g.volumes.reduce((a, b) => a + b, 0) + inAir + g.foam * 0.25,
    );
    if (g.pouring && level >= layer.target - 0.005) setPouring(g, false);
  }

  private react(e: DropEvent): void {
    const quiet = this.mode !== "play";
    switch (e.type) {
      case "verdict": {
        this.verdict = { v: e.verdict, t: 1.6, combo: this.game.combo };
        this.holding = false;
        if (quiet) return;
        const x = this.width / 2;
        const y = this.yAt(
          glassOf(this.game),
          this.game.order.layers[e.layer]!.target,
        );
        if (e.verdict === "perfect" || e.verdict === "good") {
          sound.play(e.verdict === "perfect" ? "right" : "place", {
            pitch: 1 + Math.min(5, this.game.combo) * 0.06,
          });
          if (e.verdict === "perfect") {
            this.ring(x, y, CYAN, this.G * 0.3, 0.5, 1.2, 3);
            if (this.game.combo >= 2) sound.play("coin");
          }
          this.floater(x, y - this.G * 0.12, `+${e.points}`, "#ffffff", 5);
          buzz(e.verdict === "perfect" ? [8, 30, 8] : 8);
        } else {
          sound.play(e.verdict === "spill" ? "splash" : "wrong");
          if (e.verdict === "spill") {
            const glass = glassOf(this.game);
            const colour =
              LIQUIDS[this.game.order.layers[e.layer]!.liquid].colour;
            for (const side of [-1, 1])
              for (let i = 0; i < 10; i++)
                this.spark(
                  this.width / 2 + side * glass.radius(1) * this.G,
                  this.yAt(glass, 1),
                  side * (10 + Math.random() * 30) * this.unit,
                  (10 + Math.random() * 40) * this.unit,
                  colour,
                  0.6,
                );
          }
          this.shake(0.3);
          this.flashWith(PINK, 0.18);
          buzz([20, 40, 20]);
        }
        return;
      }
      case "round":
        if (quiet) return;
        sound.play("clear");
        this.floater(
          this.width / 2,
          this.height * 0.3,
          e.misses === 0
            ? `round ${e.round} clean · +${e.bonus}`
            : `round ${e.round} · +${e.bonus}`,
          CYAN,
          6,
          1.4,
        );
        return;
      case "next":
        this.bubbles = [];
        return;
      case "drink":
        return;
      case "over":
        if (!quiet) {
          sound.play("over");
          this.die(1.1);
        }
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
      round: g.round,
      drink: g.drink,
      misses: g.misses,
      combo: g.combo,
      liquid: LIQUIDS[g.order.layers[g.layer]!.liquid].name,
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  protected onResize(): void {
    this.wall = null;
  }

  /** The wall and the sign don't move, so they're drawn once to a canvas of their own. */
  private wallCanvas(): HTMLCanvasElement {
    if (this.wall) return this.wall;
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(this.width * this.dpr));
    c.height = Math.max(1, Math.round(this.height * this.dpr));
    const ctx = c.getContext("2d")!;
    ctx.scale(this.dpr, this.dpr);
    const { width, height } = this;
    ctx.fillStyle = NIGHT;
    ctx.fillRect(0, 0, width, height);
    const bw = Math.max(36, width / 9);
    const bh = bw * 0.38;
    for (let row = 0, y = 0; y < this.counterY; row++, y += bh) {
      for (let x = row % 2 ? -bw / 2 : 0; x < width; x += bw) {
        ctx.fillStyle = BRICK;
        ctx.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
      }
    }
    ctx.fillStyle = MORTAR;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, 0, width, this.counterY);
    ctx.globalAlpha = 1;
    // The neon sign, on the front of the counter.
    const size = Math.min(width * 0.1, (height - this.counterY) * 0.3);
    const y = this.counterY + (height - this.counterY) * 0.36;
    ctx.fillStyle = COUNTER;
    ctx.fillRect(0, this.counterY, width, height - this.counterY);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${Math.round(size)}px ${NEON}`;
    ctx.shadowColor = PINK;
    ctx.shadowBlur = size * 0.6;
    ctx.fillStyle = PINK;
    ctx.fillText("LAST DROP", width / 2, y);
    ctx.shadowBlur = size * 0.25;
    ctx.fillStyle = "#ffd3ea";
    ctx.fillText("LAST DROP", width / 2, y);
    ctx.shadowBlur = 0;
    this.wall = c;
    return c;
  }

  protected drawBackdrop(): void {
    const { ctx } = this;
    ctx.drawImage(this.wallCanvas(), 0, 0, this.width, this.height);
  }

  protected drawWorld(clock: number): void {
    const { ctx, width, height } = this;
    const g = this.game;
    const glass = glassOf(g);

    // Counter, with a neon strip along its edge.
    const top = this.counterY;
    ctx.save();
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 14;
    ctx.fillStyle = CYAN;
    ctx.fillRect(0, top - 1, width, 3);
    ctx.restore();
    ctx.fillStyle = "rgba(62,230,240,0.07)";
    ctx.fillRect(0, top + 2, width, height * 0.03);
    void height;

    this.drawTap(clock);
    this.drawStream(glass);
    this.drawGlass(glass, clock);
    if (this.verdict) this.drawVerdict();
  }

  private drawTap(clock: number): void {
    const { ctx } = this;
    const x = this.width / 2;
    const y = this.nozzleY;
    const G = this.G;
    // Pipe from the top, the body, the nozzle and a handle that tips forward while pouring.
    ctx.fillStyle = CHROME_DARK;
    const pipeY = y - G * 0.3;
    ctx.fillRect(x - G * 0.03, pipeY, G * 0.06, G * 0.2);
    ctx.fillRect(x - G * 0.03, pipeY - G * 0.03, this.width, G * 0.06);
    ctx.beginPath();
    ctx.arc(x, pipeY, G * 0.03, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createLinearGradient(x - G * 0.1, 0, x + G * 0.1, 0);
    body.addColorStop(0, CHROME_DARK);
    body.addColorStop(0.45, CHROME);
    body.addColorStop(1, CHROME_DARK);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(x - G * 0.09, y - G * 0.16, G * 0.18, G * 0.12, G * 0.03);
    ctx.fill();
    ctx.fillRect(x - G * 0.025, y - G * 0.05, G * 0.05, G * 0.05);
    const tilt = this.game.pouring ? -0.5 : 0;
    ctx.save();
    ctx.translate(x + G * 0.06, y - G * 0.16);
    ctx.rotate(tilt);
    ctx.fillStyle = PINK;
    ctx.beginPath();
    ctx.roundRect(-G * 0.022, -G * 0.2, G * 0.044, G * 0.2, G * 0.02);
    ctx.fill();
    ctx.restore();
    // Pressure gauge, when the tap surges.
    if (this.game.order.surge > 0) {
      const gx = x - G * 0.24;
      const gy = y - G * 0.1;
      const r = G * 0.07;
      ctx.fillStyle = "#0c0a1c";
      ctx.strokeStyle = CHROME;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const p = pressure(this.game);
      const a = Math.PI * (0.75 + (p - 0.55) * 1.3);
      ctx.strokeStyle = p > 1.05 ? PINK : CYAN;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(a) * r * 0.8, gy + Math.sin(a) * r * 0.8);
      ctx.stroke();
    }
    void clock;
  }

  private drawStream(glass: Glass): void {
    const { ctx } = this;
    const g = this.game;
    if (!g.air.length) return;
    const colour = LIQUIDS[g.order.layers[g.layer]!.liquid].colour;
    const x = this.width / 2;
    const from = this.nozzleY;
    const to = this.yAt(glass, Math.min(1, liquidLevel(g)));
    ctx.strokeStyle = colour;
    ctx.lineCap = "round";
    // Each drop falls with gravity; join them into a stream that thins as it falls.
    let prev: number | null = null;
    for (const d of g.air) {
      const p = 1 - (d.at - g.clock) / DROP.FALL;
      const y = from + p * p * (to - from);
      if (prev !== null && Math.abs(y - prev) < this.G * 0.12) {
        ctx.lineWidth = this.G * (0.035 - p * 0.012);
        ctx.beginPath();
        ctx.moveTo(x, prev);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      prev = y;
    }
  }

  /** Traces one side of the bowl from `from` to `to` fill height. */
  private side(
    glass: Glass,
    cx: number,
    from: number,
    to: number,
    dir: 1 | -1,
    inset = 0,
  ): void {
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const t =
        dir === 1
          ? from + ((to - from) * i) / steps
          : to - ((to - from) * i) / steps;
      const r = Math.max(0, glass.radius(t) * this.G - inset);
      this.ctx.lineTo(cx + (dir === 1 ? -r : r), this.yAt(glass, t));
    }
  }

  private fill(
    glass: Glass,
    cx: number,
    from: number,
    to: number,
    colour: string,
  ): void {
    if (to <= from) return;
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(cx - glass.radius(from) * this.G + 2, this.yAt(glass, from));
    this.side(glass, cx, from, to, 1, 2);
    this.side(glass, cx, from, to, -1, 2);
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  }

  private drawGlass(glass: Glass, clock: number): void {
    const { ctx } = this;
    const g = this.game;
    const cx = this.cx;
    const G = this.G;
    const base = this.bowlBase(glass);

    // Stem and foot.
    if (STEM[glass.kind]) {
      ctx.strokeStyle = GLASS_EDGE;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, base);
      ctx.lineTo(cx, this.counterY - 2);
      ctx.moveTo(cx - G * 0.14, this.counterY - 1.5);
      ctx.lineTo(cx + G * 0.14, this.counterY - 1.5);
      ctx.stroke();
    }

    // Glass body, faintly lit.
    ctx.beginPath();
    ctx.moveTo(cx - glass.radius(0) * G, base);
    this.side(glass, cx, 0, 1, 1);
    this.side(glass, cx, 0, 1, -1);
    ctx.closePath();
    ctx.fillStyle = "rgba(180,210,255,0.08)";
    ctx.fill();

    // Drink: each layer in its colour, then foam above.
    let below = 0;
    g.order.layers.forEach((layer, i) => {
      const volume = g.volumes[i] ?? 0;
      if (volume <= 0) return;
      const top = levelOf(
        glass,
        g.volumes.slice(0, i + 1).reduce((a, b) => a + b, 0),
      );
      this.fill(
        glass,
        cx,
        below,
        Math.min(1, top),
        LIQUIDS[layer.liquid].colour,
      );
      below = top;
    });
    const liquidTop = Math.min(1, liquidLevel(g));
    const foamTop = Math.min(1.02, foamLevel(g));
    if (foamTop > liquidTop + 0.003) {
      this.fill(
        glass,
        cx,
        liquidTop,
        Math.min(1, foamTop),
        "rgba(255,250,240,0.92)",
      );
      // A lumpy top edge.
      const r = glass.radius(Math.min(1, foamTop)) * G - 3;
      const y = this.yAt(glass, Math.min(1, foamTop));
      ctx.fillStyle = "rgba(255,250,240,0.92)";
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(
          cx + (i / 3) * r * 0.85,
          y,
          Math.max(2, r * 0.16) * (0.8 + 0.3 * Math.sin(clock * 6 + i)),
          Math.PI,
          0,
        );
        ctx.fill();
      }
    }
    // Bubbles.
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (const b of this.bubbles) {
      ctx.beginPath();
      ctx.arc(cx + b.x, this.yAt(glass, b.y), b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // The target line for the layer being poured, its band, and lines already met.
    g.order.layers.forEach((layer, i) => {
      if (i > g.layer) return;
      const y = this.yAt(glass, layer.target);
      const r = glass.radius(layer.target) * G;
      const current = i === g.layer;
      if (current) {
        const band = g.order.band * glass.height * G;
        ctx.fillStyle = "rgba(62,230,240,0.13)";
        ctx.fillRect(cx - r, y - band, r * 2, band * 2);
      }
      ctx.save();
      ctx.strokeStyle = current ? CYAN : "rgba(62,230,240,0.45)";
      ctx.shadowColor = CYAN;
      ctx.shadowBlur = current ? 10 : 0;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(cx - r - G * 0.06, y);
      ctx.lineTo(cx + r + G * 0.06, y);
      ctx.stroke();
      ctx.restore();
    });

    // Glass outline and a highlight down one side.
    ctx.beginPath();
    ctx.moveTo(cx - glass.radius(1) * G, this.yAt(glass, 1));
    this.side(glass, cx, 0, 1, -1 as 1 | -1);
    ctx.lineTo(cx + glass.radius(0) * G, base);
    ctx.lineTo(cx - glass.radius(0) * G, base);
    this.side(glass, cx, 0, 1, 1);
    ctx.strokeStyle = GLASS_EDGE;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.beginPath();
    for (let t = 0.12; t <= 0.9; t += 0.04) {
      const x = cx - glass.radius(t) * G * 0.72;
      const y = this.yAt(glass, t);
      if (t === 0.12) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 4;
    ctx.stroke();

    // The customer's patience, as a ring by the glass once the pour has begun.
    if (g.started && g.pause <= 0 && this.mode === "play") {
      const share = Math.max(0, g.patience / DROP.PATIENCE);
      const px = cx + Math.max(glass.radius(1), 0.3) * G + G * 0.14;
      const py = this.yAt(glass, 0.85);
      ctx.strokeStyle = "rgba(255,255,255,0.15)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(px, py, G * 0.05, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = share < 0.3 ? PINK : "rgba(255,255,255,0.7)";
      ctx.beginPath();
      ctx.arc(
        px,
        py,
        G * 0.05,
        -Math.PI / 2,
        -Math.PI / 2 + share * Math.PI * 2,
      );
      ctx.stroke();
    }
    void GLASSES;
  }

  private drawVerdict(): void {
    const { ctx } = this;
    const v = this.verdict!;
    const look = VERDICT_TEXT[v.v];
    const age = 1.6 - v.t;
    const pop = Math.min(1, age * 8);
    // The verdict lights up in place of the sign on the counter.
    const y = this.counterY + (this.height - this.counterY) * 0.36;
    ctx.fillStyle = COUNTER;
    ctx.fillRect(
      0,
      this.counterY + 3,
      this.width,
      (this.height - this.counterY) * 0.7,
    );
    const size =
      Math.min(this.width * 0.1, (this.height - this.counterY) * 0.3) *
      (0.7 + 0.3 * pop);
    const text =
      v.v === "perfect" && v.combo >= 2
        ? `${look.text} x${v.combo}`
        : look.text;
    ctx.save();
    ctx.globalAlpha = Math.min(1, v.t * 3);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${Math.round(size)}px ${NEON}`;
    ctx.shadowColor = look.colour;
    ctx.shadowBlur = size * 0.5;
    ctx.fillStyle = look.colour;
    ctx.fillText(
      text,
      this.width / 2,
      this.counterY + (this.height - this.counterY) * 0.42,
    );
    ctx.restore();
  }
}
