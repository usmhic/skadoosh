import {
  beltLength,
  beltPoints,
  CONVEYOR,
  crateAt,
  createGame,
  drain,
  flip,
  seeded,
  step,
  type Chute,
  type ConveyorEvent,
  type ConveyorState,
  type Crate,
  type Rng,
  type Switch,
} from "@skaddosh/conveyor";
import { buzz } from "../../lib/haptics";
import { sound } from "../../lib/sound";
import { ArcadeRunner } from "../shared/arcade-runner";

/**
 * Draws Conveyor Panic and runs its loop. The engine (packages/conveyor) moves the crates and
 * keeps score; here it's a factory floor seen from above: painted concrete, black rubber belts
 * with rollers ticking past, yellow turntables at the points and steel chutes along the bottom,
 * each painted with its colour and a stencilled shape so colour isn't the only clue.
 *
 * The belt a turntable isn't pointing at is drawn faded, so the route each crate will take reads
 * at a glance. Tap a turntable (or press its number on a keyboard) to swing it.
 */

export interface Hud {
  score: number;
  shift: number;
  lives: number;
  delivered: number;
  total: number;
  streak: number;
}

export interface RunnerOptions {
  onHud: (hud: Hud) => void;
  onOver: (game: ConveyorState) => void;
  reducedMotion: boolean;
}

export const FLOOR = "#d8d2c4";
export const HAZARD = "#f6c02d";
export const BLACK = "#1b1b1b";
const STEEL = "#9aa0a3";
const STEEL_DARK = "#6d7376";
const BELT = "#2a2a2a";
const RED = "#d8452b";
const PAINT = "#ece6d8";

/** Crate colours, each with a shape stencilled on it. */
export const CRATE_COLOURS = [
  { fill: "#d8452b", name: "red", shape: "circle" },
  { fill: "#2f6fb3", name: "blue", shape: "square" },
  { fill: "#3d9a5b", name: "green", shape: "triangle" },
  { fill: "#8a4fb0", name: "purple", shape: "diamond" },
  { fill: "#e47c1e", name: "orange", shape: "cross" },
  { fill: "#2a9a9a", name: "teal", shape: "bar" },
] as const;
const GOLD = "#e8b923";

export const STENCIL = '"Saira Stencil One", "Geist Variable", sans-serif';

/** How a turntable's arrow swings between its two ways. */
interface Swing {
  angle: number;
}

/** A crate that fell into a chute, sinking out of sight. */
interface Sinker {
  x: number;
  y: number;
  colour: number;
  gold: boolean;
  t: number;
  wrong: boolean;
}

export class ConveyorRunner extends ArcadeRunner {
  private game: ConveyorState;
  private rng: Rng;
  private swings = new Map<number, Swing>();
  private lit = new Map<number, { t: number; good: boolean }>();
  private sinkers: Sinker[] = [];
  private roll = 0;
  /** 0 → 1 as a new layout swings in. */
  private appear = 1;
  private banner: { text: string; sub: string; t: number } | null = null;
  private hudAt = 0;
  private showKeys = false;

  constructor(
    canvas: HTMLCanvasElement,
    private options: RunnerOptions,
  ) {
    super(canvas, options.reducedMotion, [FLOOR, FLOOR]);
    this.rng = seeded(Date.now() & 0xffff);
    this.game = createGame(this.rng);
    this.showKeys = matchMedia("(pointer: fine)").matches;
    void document.fonts?.load(`20px ${STENCIL}`);
    this.boot();
  }

  start(): void {
    this.rng = seeded((Date.now() * 7) & 0xfffffff);
    this.game = createGame(this.rng);
    drain(this.game);
    this.swings.clear();
    this.lit.clear();
    this.sinkers = [];
    this.appear = 0;
    this.banner = { text: "Shift 1", sub: "match the colours", t: 1.6 };
    this.mode = "play";
    this.resetEffects();
    this.flash = 0;
    this.pushHud();
    sound.play("start");
  }

  // ── Space and scale ────────────────────────────────────────────────────

  /** The floor area the layout fills, clear of the top bar and the bottom strip. */
  private get area(): { x: number; y: number; w: number; h: number } {
    const top = Math.max(100, this.height * 0.12);
    const bottom = Math.max(56, this.height * 0.08);
    const h = this.height - top - bottom;
    const w = Math.min(this.width - 16, h * 0.95, 760);
    return { x: (this.width - w) / 2, y: top, w, h };
  }
  private sx(x: number): number {
    const a = this.area;
    return a.x + (x / 100) * a.w;
  }
  private sy(y: number): number {
    const a = this.area;
    return a.y + ((y - CONVEYOR.ENTRY) / (100 - CONVEYOR.ENTRY)) * a.h;
  }
  /** Size of one crate, in pixels. */
  private get crate(): number {
    const a = this.area;
    return Math.min(a.w * 0.075, a.h * 0.055);
  }
  private get disc(): number {
    return this.crate * 0.95;
  }

  // ── Input ──────────────────────────────────────────────────────────────

  private switches(): Switch[] {
    return this.game.layout.nodes
      .filter((n): n is Switch => n.kind === "switch")
      .sort((a, b) => a.y - b.y || a.x - b.x);
  }

  private tap(node: number): void {
    if (!flip(this.game, node)) return;
    sound.play("clack");
    buzz(6);
  }

  protected onPointer(
    type: "down" | "move" | "up",
    x: number,
    y: number,
  ): void {
    if (type !== "down" || this.mode !== "play") return;
    // Nearest turntable on screen, with a generous reach for thumbs.
    const reach = Math.max(44, this.disc * 2.6);
    let best: Switch | null = null;
    let bestD = reach;
    for (const s of this.switches()) {
      const d = Math.hypot(this.sx(s.x) - x, this.sy(s.y) - y);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (best) this.tap(best.id);
  }

  protected onKey(e: KeyboardEvent, down: boolean): void {
    if (!down || this.mode !== "play" || e.repeat) return;
    const n = Number(e.key);
    if (!Number.isInteger(n) || n < 1) return;
    const target = this.switches()[n - 1];
    if (!target) return;
    e.preventDefault();
    this.tap(target.id);
  }

  // ── Loop ───────────────────────────────────────────────────────────────

  protected tick(dt: number): void {
    if (this.mode === "attract") this.autoplay();
    if (this.mode === "play" || this.mode === "attract")
      step(this.game, dt, this.rng);
    for (const e of drain(this.game)) this.react(e);

    if (this.game.pause <= 0) this.roll += this.game.speed * dt;
    this.appear = Math.min(1, this.appear + dt * 2.2);
    for (const s of this.switches()) {
      const target = s.way === 0 ? -1 : 1;
      const swing = this.swings.get(s.id) ?? { angle: target };
      swing.angle += (target - swing.angle) * Math.min(1, dt * 22);
      this.swings.set(s.id, swing);
    }
    for (const [id, g] of this.lit) {
      g.t -= dt;
      if (g.t <= 0) this.lit.delete(id);
    }
    for (const s of this.sinkers) s.t += dt;
    this.sinkers = this.sinkers.filter((s) => s.t < 0.5);
    if (this.banner) {
      this.banner.t -= dt;
      if (this.banner.t <= 0) this.banner = null;
    }
  }

  /** On the start screen the line runs itself, with the odd slip. */
  private autoplay(): void {
    const g = this.game;
    if (g.over || g.shift > 3) {
      this.game = createGame(this.rng);
      drain(this.game);
      this.appear = 0;
      return;
    }
    const nearest = new Map<number, { colour: number; left: number }>();
    for (const c of g.crates) {
      const n = g.layout.nodes[c.to]!;
      if (n.kind !== "switch") continue;
      const left = beltLength(beltPoints(g.layout, c.from, c.to)) - c.d;
      const seen = nearest.get(n.id);
      if (!seen || left < seen.left)
        nearest.set(n.id, { colour: c.colour, left });
    }
    for (const [id, { colour, left }] of nearest) {
      if (left > 9) continue;
      const n = g.layout.nodes[id] as Switch;
      const want = this.leads(n.out[0], colour) ? 0 : 1;
      if (n.way !== want) flip(g, id);
    }
  }

  private leads(node: number, colour: number): boolean {
    const m = this.game.layout.nodes[node]!;
    return m.kind === "chute"
      ? m.colour === colour
      : this.leads(m.out[0], colour) || this.leads(m.out[1], colour);
  }

  private react(e: ConveyorEvent): void {
    const quiet = this.mode !== "play";
    switch (e.type) {
      case "flip":
        return;
      case "auto-flip": {
        const n = this.game.layout.nodes[e.node]!;
        this.ring(this.sx(n.x), this.sy(n.y), RED, this.disc, 0.3, 0.6, 2);
        if (!quiet) sound.play("tick");
        return;
      }
      case "deliver":
      case "wrong": {
        const chute = this.game.layout.nodes[e.chute] as Chute;
        const good = e.type === "deliver";
        const x = this.sx(chute.x);
        const y = this.sy(chute.y);
        this.sinkers.push({
          x,
          y,
          colour: e.crate.colour,
          gold: e.crate.gold,
          t: 0,
          wrong: !good,
        });
        this.lit.set(chute.id, { t: 0.45, good });
        if (good) {
          const colour = e.crate.gold
            ? GOLD
            : CRATE_COLOURS[e.crate.colour]!.fill;
          for (let i = 0; i < (e.crate.gold ? 14 : 6); i++)
            this.spark(
              x + (Math.random() - 0.5) * this.crate,
              y - this.crate * 0.4,
              (Math.random() - 0.5) * 50 * this.unit,
              -(20 + Math.random() * 30) * this.unit,
              colour,
              0.5,
            );
          if (quiet) return;
          this.floater(
            x,
            y - this.crate * 1.6,
            `+${e.points}`,
            e.crate.gold ? "#a87a00" : BLACK,
            e.crate.gold ? 6 : 4.5,
          );
          sound.play("thud", { pitch: 1 + Math.min(12, e.streak) * 0.03 });
          if (e.crate.gold) sound.play("coin");
          if (e.streak > 0 && e.streak % 10 === 0) {
            sound.play("right", {
              pitch: 1 + Math.min(5, e.streak / 10) * 0.05,
            });
            this.floater(
              this.width / 2,
              this.sy(4),
              `${e.streak} in a row`,
              BLACK,
              6,
              1.1,
            );
          }
          buzz(4);
        } else {
          if (quiet) return;
          sound.play("klaxon");
          this.shake(0.45);
          this.flashWith(RED, 0.22);
          this.floater(x, y - this.crate * 1.6, "wrong chute", RED, 5, 1);
          buzz([25, 40, 25]);
        }
        return;
      }
      case "shift-clear":
        if (quiet) return;
        sound.play("clear");
        this.banner = {
          text: `Shift ${e.shift} done`,
          sub: e.mistakes === 0 ? `perfect · +${e.bonus}` : `+${e.bonus}`,
          t: CONVEYOR.INTERMISSION,
        };
        buzz([10, 30, 10]);
        return;
      case "shift-start":
        this.appear = 0;
        this.swings.clear();
        if (e.shift > 1 && !quiet) {
          sound.play("start");
          const flippers = this.switches().some((s) => s.flipper);
          this.banner = {
            text: `Shift ${e.shift}`,
            sub:
              flippers && e.shift === 4
                ? "red points swing by themselves"
                : "faster",
            t: 1.4,
          };
        }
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
      shift: g.shift,
      lives: g.lives,
      delivered: g.delivered,
      total: g.total,
      streak: g.streak,
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  protected drawBackdrop(): void {
    const { ctx, width, height } = this;
    ctx.fillStyle = FLOOR;
    ctx.fillRect(0, 0, width, height);
    // Concrete slabs.
    const slab = Math.max(60, Math.min(width, height) / 5);
    ctx.strokeStyle = "#c9c2b2";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = slab / 2; x < width; x += slab) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = slab / 2; y < height; y += slab) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
    // A few scuffs, fixed in place.
    ctx.fillStyle = "rgba(60,50,40,0.05)";
    for (const st of this.stars.slice(0, 24)) {
      ctx.beginPath();
      ctx.ellipse(
        st.x * width,
        st.y * height,
        18 * st.z + 6,
        4 + 4 * st.z,
        st.t,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  protected drawWorld(clock: number): void {
    const { ctx } = this;
    const g = this.game;
    const a = this.area;
    const ease = 1 - (1 - this.appear) ** 3;
    ctx.save();
    ctx.globalAlpha = ease;
    ctx.translate(0, (1 - ease) * -24);

    this.drawHopper(a);
    // Belts first, faded where the turntable isn't pointing.
    const live = this.liveBelts();
    for (const n of g.layout.nodes) {
      if (n.kind !== "switch") continue;
      for (const side of [0, 1] as const) {
        const to = n.out[side];
        this.drawBelt(n.id, to, live.has(`${n.id}>${to}`));
      }
    }
    this.drawBelt(-1, g.layout.root, true);
    for (const n of g.layout.nodes) if (n.kind === "chute") this.drawChute(n);
    for (const s of this.sinkers) this.drawSinker(s);
    for (const n of g.layout.nodes)
      if (n.kind === "switch") this.drawTurntable(n, clock);
    ctx.restore();

    for (const c of g.crates) this.drawCrate(c);
    if (this.banner) this.drawBanner(this.banner);
  }

  /** Belts on the route of the turntables as they stand now. */
  private liveBelts(): Set<string> {
    const live = new Set<string>();
    for (const n of this.game.layout.nodes)
      if (n.kind === "switch") live.add(`${n.id}>${n.out[n.way]}`);
    return live;
  }

  private path(from: number, to: number): void {
    const { ctx } = this;
    const points = beltPoints(this.game.layout, from, to);
    const r = this.crate * 0.6;
    ctx.beginPath();
    ctx.moveTo(this.sx(points[0]![0]), this.sy(points[0]![1]));
    for (let i = 1; i < points.length - 1; i++) {
      const [x, y] = points[i]!;
      const [nx, ny] = points[i + 1]!;
      ctx.arcTo(this.sx(x), this.sy(y), this.sx(nx), this.sy(ny), r);
    }
    const last = points[points.length - 1]!;
    ctx.lineTo(this.sx(last[0]), this.sy(last[1]));
  }

  private drawBelt(from: number, to: number, live: boolean): void {
    const { ctx } = this;
    const w = this.crate * 1.25;
    ctx.save();
    ctx.lineCap = "butt";
    ctx.lineJoin = "round";
    ctx.globalAlpha *= live ? 1 : 0.32;
    // Steel frame, rubber, then rollers ticking past.
    this.path(from, to);
    ctx.strokeStyle = STEEL_DARK;
    ctx.lineWidth = w + 6;
    ctx.stroke();
    ctx.strokeStyle = BELT;
    ctx.lineWidth = w;
    ctx.stroke();
    const scale = this.area.h / (100 - CONVEYOR.ENTRY);
    ctx.setLineDash([2, this.crate * 0.45]);
    ctx.lineDashOffset = -this.roll * scale;
    ctx.strokeStyle = live ? "#4a4a4a" : "#3a3a3a";
    ctx.lineWidth = w * 0.86;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawHopper(a: { x: number; w: number }): void {
    const { ctx } = this;
    const root = this.game.layout.nodes[this.game.layout.root]!;
    const x = this.sx(root.x);
    const y = this.sy(CONVEYOR.ENTRY) + this.crate * 0.2;
    const w = this.crate * 2.4;
    const h = this.crate * 0.9;
    this.hazardRect(x - w / 2, y - h, w, h);
    ctx.strokeStyle = BLACK;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - w / 2, y - h, w, h);
    void a;
  }

  private hazardRect(x: number, y: number, w: number, h: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = HAZARD;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = BLACK;
    const stripe = Math.max(6, h * 0.7);
    for (let s = -h; s < w + h; s += stripe * 2) {
      ctx.beginPath();
      ctx.moveTo(x + s, y + h);
      ctx.lineTo(x + s + h, y);
      ctx.lineTo(x + s + h + stripe, y);
      ctx.lineTo(x + s + stripe, y + h);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawChute(c: Chute): void {
    const { ctx } = this;
    const x = this.sx(c.x);
    const y = this.sy(c.y);
    const size = this.crate;
    const w = Math.min(
      size * 1.9,
      (this.area.w / 100) * this.chuteSpacing() * 0.86,
    );
    const h = size * 1.5;
    const colour = CRATE_COLOURS[c.colour]!;
    const glow = this.lit.get(c.id);
    // Painted bay on the floor.
    ctx.fillStyle = PAINT;
    ctx.fillRect(x - w / 2 - 4, y - 4, w + 8, h + 12);
    // The steel lip and the dark mouth.
    ctx.fillStyle = STEEL;
    ctx.strokeStyle = BLACK;
    ctx.lineWidth = 2;
    roundRect(ctx, x - w / 2, y, w, h, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#151515";
    roundRect(ctx, x - w / 2 + 4, y + 4, w - 8, h * 0.52, 3);
    ctx.fill();
    // The colour band and its shape.
    ctx.fillStyle = colour.fill;
    ctx.fillRect(x - w / 2 + 2, y + h * 0.62, w - 4, h * 0.36);
    this.shape(colour.shape, x, y + h * 0.8, h * 0.13, PAINT);
    if (glow) {
      const t = glow.t / 0.45;
      ctx.strokeStyle = glow.good ? "#2f9e4f" : RED;
      ctx.globalAlpha = t;
      ctx.lineWidth = 4;
      roundRect(ctx, x - w / 2 - 3, y - 3, w + 6, h + 6, 6);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  private chuteSpacing(): number {
    const chutes = this.game.layout.nodes.filter((n) => n.kind === "chute");
    if (chutes.length < 2) return 40;
    const xs = chutes.map((c) => c.x).sort((p, q) => p - q);
    return xs[1]! - xs[0]!;
  }

  private drawTurntable(s: Switch, clock: number): void {
    const { ctx } = this;
    const x = this.sx(s.x);
    const y = this.sy(s.y);
    const r = this.disc;
    const swing = this.swings.get(s.id)?.angle ?? (s.way === 0 ? -1 : 1);
    // Plate.
    ctx.fillStyle = s.flipper ? RED : HAZARD;
    ctx.strokeStyle = BLACK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (s.flipper) {
      // A ticking dash ring: it swings by itself.
      ctx.save();
      ctx.strokeStyle = PAINT;
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 4]);
      ctx.lineDashOffset = clock * 10;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Arrow pointing down the live belt.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(swing * 0.62);
    ctx.fillStyle = s.flipper ? PAINT : BLACK;
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, -r * 0.45);
    ctx.lineTo(r * 0.2, -r * 0.45);
    ctx.lineTo(r * 0.2, r * 0.1);
    ctx.lineTo(r * 0.45, r * 0.1);
    ctx.lineTo(0, r * 0.62);
    ctx.lineTo(-r * 0.45, r * 0.1);
    ctx.lineTo(-r * 0.2, r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (this.showKeys && this.mode === "play") {
      const index = this.switches().indexOf(s) + 1;
      if (index <= 9) {
        ctx.font = `${Math.round(r * 0.7)}px ${STENCIL}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = BLACK;
        ctx.fillText(String(index), x + r * 1.15, y - r * 0.6);
      }
    }
  }

  private drawCrate(c: Crate): void {
    const [wx, wy] = crateAt(this.game.layout, c);
    this.box(this.sx(wx), this.sy(wy), c.colour, c.gold, 1);
  }

  private drawSinker(s: Sinker): void {
    const t = s.t / 0.5;
    this.box(
      s.x,
      s.y + this.crate * 0.5 * t,
      s.colour,
      s.gold,
      1 - t,
      1 - t * 0.5,
    );
  }

  private box(
    x: number,
    y: number,
    colour: number,
    gold: boolean,
    alpha: number,
    scale = 1,
  ): void {
    const { ctx } = this;
    const size = this.crate * scale;
    const c = CRATE_COLOURS[colour]!;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(x - size / 2 + 3, y - size / 2 + 4, size, size);
    ctx.fillStyle = gold ? GOLD : c.fill;
    ctx.strokeStyle = BLACK;
    ctx.lineWidth = 2;
    roundRect(ctx, x - size / 2, y - size / 2, size, size, size * 0.12);
    ctx.fill();
    ctx.stroke();
    // Tape across the lid.
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(x - size / 2 + 2, y - size * 0.08, size - 4, size * 0.16);
    if (gold) {
      // The crate's real colour as a band, so a gold crate still says where it goes.
      ctx.fillStyle = c.fill;
      ctx.fillRect(x - size / 2 + 2, y - size / 2 + 2, size - 4, size * 0.22);
    }
    this.shape(
      c.shape,
      x,
      y + (gold ? size * 0.08 : 0),
      size * 0.2,
      gold ? BLACK : PAINT,
    );
    ctx.restore();
  }

  private shape(
    kind: string,
    x: number,
    y: number,
    r: number,
    fill: string,
  ): void {
    const { ctx } = this;
    ctx.fillStyle = fill;
    ctx.beginPath();
    switch (kind) {
      case "circle":
        ctx.arc(x, y, r, 0, Math.PI * 2);
        break;
      case "square":
        ctx.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
        break;
      case "triangle":
        ctx.moveTo(x, y - r);
        ctx.lineTo(x + r, y + r * 0.8);
        ctx.lineTo(x - r, y + r * 0.8);
        break;
      case "diamond":
        ctx.moveTo(x, y - r * 1.1);
        ctx.lineTo(x + r, y);
        ctx.lineTo(x, y + r * 1.1);
        ctx.lineTo(x - r, y);
        break;
      case "cross":
        ctx.rect(x - r, y - r * 0.32, r * 2, r * 0.64);
        ctx.rect(x - r * 0.32, y - r, r * 0.64, r * 2);
        break;
      default:
        ctx.rect(x - r * 1.1, y - r * 0.4, r * 2.2, r * 0.8);
    }
    ctx.fill();
  }

  private drawBanner(b: { text: string; sub: string; t: number }): void {
    const { ctx } = this;
    const fade = Math.min(1, b.t * 3);
    const w = Math.min(this.width * 0.84, 420);
    const h = Math.max(64, this.crate * 3.2);
    const x = (this.width - w) / 2;
    const y = this.height * 0.4 - h / 2;
    ctx.save();
    ctx.globalAlpha = fade;
    this.hazardRect(x, y, w, 8);
    this.hazardRect(x, y + h - 8, w, 8);
    ctx.fillStyle = BLACK;
    ctx.fillRect(x, y + 8, w, h - 16);
    ctx.fillStyle = HAZARD;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${Math.round(h * 0.36)}px ${STENCIL}`;
    ctx.fillText(b.text.toUpperCase(), this.width / 2, y + h * 0.42);
    ctx.fillStyle = PAINT;
    ctx.font = `600 ${Math.round(h * 0.17)}px "Geist Variable", sans-serif`;
    ctx.fillText(b.sub, this.width / 2, y + h * 0.72);
    ctx.restore();
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
