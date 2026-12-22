import {
  beltLength,
  beltPoints,
  bitsOf,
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
  type Label,
  type Rng,
  type Switch,
} from '@skaddosh/conveyor';
import { buzz } from '../../lib/haptics';
import { sound } from '../../lib/sound';
import { ArcadeRunner } from '../shared/arcade-runner';

/**
 * Draws Conveyor Panic and runs its loop. The engine (packages/conveyor) moves the crates and
 * keeps score; here it's a factory floor seen from above: painted concrete, black rubber belts
 * with rollers ticking past, yellow turntables at the points and steel chutes along the bottom,
 * each with a plate that says which crates it takes.
 *
 * The belt a turntable isn't pointing at is drawn faded, so the route each crate will take reads
 * at a glance. Tap a turntable (or press its number on a keyboard) to swing it.
 *
 * Crates and bays are marked by the shift's label: a colour with a row of lamps, the lamps alone
 * on plain cardboard, or a stencilled number. "Show the maths" adds 0 and 1 beside each
 * turntable's two belts and each bay's number in the other notation.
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

export const FLOOR = '#d8d2c4';
export const HAZARD = '#f6c02d';
export const BLACK = '#1b1b1b';
const STEEL = '#9aa0a3';
const STEEL_DARK = '#6d7376';
const BELT = '#2a2a2a';
const RED = '#d8452b';
const PAINT = '#ece6d8';
/** A lit lamp, and the plain cardboard of crates with no colour. */
export const LAMP = '#f28a1e';
/** A dark lamp is drawn hollow, as ○ is beside ● in the reports. */
const LAMP_OFF = '#f4efe3';
const CARDBOARD = '#c99d62';

/** Crate colours, for the first shifts; the lamps beside them are the second clue. */
export const CRATE_COLOURS = [
  { fill: '#d8452b', name: 'red' },
  { fill: '#2f6fb3', name: 'blue' },
  { fill: '#3d9a5b', name: 'green' },
  { fill: '#8a4fb0', name: 'purple' },
  { fill: '#e47c1e', name: 'orange' },
  { fill: '#2a9a9a', name: 'teal' },
] as const;
const GOLD = '#e8b923';

export const STENCIL = '"Saira Stencil One", "Geist Variable", sans-serif';

/** How a turntable's arrow swings between its two ways. */
interface Swing {
  angle: number;
}

/** A crate that fell into a chute, sinking out of sight. */
interface Sinker {
  x: number;
  y: number;
  crate: Crate;
  t: number;
  wrong: boolean;
}

/** What a shift's first banner says, beyond "faster". */
const SHIFT_NEWS: Record<number, string> = {
  1: 'match the colours',
  3: 'no colours now: follow the lamps',
  4: 'eight bays: the first lamp is the top point',
  7: 'the crates come numbered',
  10: 'red points swing after every crate',
};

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
  private maths = false;

  constructor(
    canvas: HTMLCanvasElement,
    private options: RunnerOptions,
  ) {
    super(canvas, options.reducedMotion, [FLOOR, FLOOR]);
    this.rng = seeded(Date.now() & 0xffff);
    this.game = createGame(this.rng);
    this.showKeys = matchMedia('(pointer: fine)').matches;
    void document.fonts?.load(`20px ${STENCIL}`);
    this.boot();
  }

  /** Shows 0 and 1 on the belts and each bay's number in the other notation. */
  setMaths(on: boolean): void {
    this.maths = on;
  }

  start(firstShift = 1): void {
    this.rng = seeded((Date.now() * 7) & 0xfffffff);
    this.game = createGame(this.rng, firstShift);
    drain(this.game);
    this.swings.clear();
    this.lit.clear();
    this.sinkers = [];
    this.appear = 0;
    this.banner = {
      text: `Shift ${firstShift}`,
      sub: SHIFT_NEWS[firstShift] ?? 'faster',
      t: 1.8,
    };
    this.mode = 'play';
    this.resetEffects();
    this.flash = 0;
    this.pushHud();
    sound.play('start');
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
      .filter((n): n is Switch => n.kind === 'switch')
      .sort((a, b) => a.y - b.y || a.x - b.x);
  }

  private tap(node: number): void {
    if (!flip(this.game, node)) return;
    sound.play('clack');
    buzz(6);
  }

  protected onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    if (type !== 'down' || this.mode !== 'play') return;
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
    if (!down || this.mode !== 'play' || e.repeat) return;
    const n = Number(e.key);
    if (!Number.isInteger(n) || n < 1) return;
    const target = this.switches()[n - 1];
    if (!target) return;
    e.preventDefault();
    this.tap(target.id);
  }

  // ── Loop ───────────────────────────────────────────────────────────────

  protected tick(dt: number): void {
    if (this.mode === 'attract') this.autoplay();
    if (this.mode === 'play' || this.mode === 'attract') step(this.game, dt, this.rng);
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
    const nearest = new Map<number, { value: number; left: number }>();
    for (const c of g.crates) {
      const n = g.layout.nodes[c.to]!;
      if (n.kind !== 'switch') continue;
      const left = beltLength(beltPoints(g.layout, c.from, c.to)) - c.d;
      const seen = nearest.get(n.id);
      if (!seen || left < seen.left) nearest.set(n.id, { value: c.value, left });
    }
    for (const [id, { value, left }] of nearest) {
      if (left > 9) continue;
      const n = g.layout.nodes[id] as Switch;
      const want = this.leads(n.out[0], value) ? 0 : 1;
      if (n.way !== want) flip(g, id);
    }
  }

  private leads(node: number, value: number): boolean {
    const m = this.game.layout.nodes[node]!;
    return m.kind === 'chute'
      ? m.value === value
      : this.leads(m.out[0], value) || this.leads(m.out[1], value);
  }

  private react(e: ConveyorEvent): void {
    const quiet = this.mode !== 'play';
    switch (e.type) {
      case 'flip':
        return;
      case 'auto-flip': {
        const n = this.game.layout.nodes[e.node]!;
        this.ring(this.sx(n.x), this.sy(n.y), RED, this.disc, 0.3, 0.6, 2);
        if (!quiet) sound.play('tick');
        return;
      }
      case 'deliver':
      case 'wrong': {
        const chute = this.game.layout.nodes[e.chute] as Chute;
        const good = e.type === 'deliver';
        const x = this.sx(chute.x);
        const y = this.sy(chute.y);
        this.sinkers.push({ x, y, crate: e.crate, t: 0, wrong: !good });
        this.lit.set(chute.id, { t: 0.45, good });
        if (good) {
          const colour = e.crate.gold ? GOLD : (CRATE_COLOURS[e.crate.colour]?.fill ?? LAMP);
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
            e.crate.gold ? '#a87a00' : BLACK,
            e.crate.gold ? 6 : 4.5,
          );
          sound.play('thud', { pitch: 1 + Math.min(12, e.streak) * 0.03 });
          if (e.crate.gold) sound.play('coin');
          if (e.streak > 0 && e.streak % 10 === 0) {
            sound.play('right', {
              pitch: 1 + Math.min(5, e.streak / 10) * 0.05,
            });
            this.floater(this.width / 2, this.sy(4), `${e.streak} in a row`, BLACK, 6, 1.1);
          }
          buzz(4);
        } else {
          if (quiet) return;
          sound.play('klaxon');
          this.shake(0.45);
          this.flashWith(RED, 0.22);
          this.floater(x, y - this.crate * 1.6, 'wrong bay', RED, 5, 1);
          buzz([25, 40, 25]);
        }
        return;
      }
      case 'shift-clear':
        if (quiet) return;
        sound.play('clear');
        this.banner = {
          text: `Shift ${e.shift} done`,
          sub: e.mistakes === 0 ? `perfect · +${e.bonus}` : `+${e.bonus}`,
          t: CONVEYOR.INTERMISSION,
        };
        buzz([10, 30, 10]);
        return;
      case 'shift-start':
        this.appear = 0;
        this.swings.clear();
        if (e.shift > 1 && !quiet) {
          sound.play('start');
          const news = SHIFT_NEWS[e.shift];
          this.banner = { text: `Shift ${e.shift}`, sub: news ?? 'faster', t: news ? 2.2 : 1.4 };
        }
        return;
      case 'over':
        if (!quiet) {
          sound.play('over');
          this.die(1.1);
        }
        return;
    }
  }

  protected finish(): void {
    this.options.onOver(this.game);
  }

  protected afterFrame(now: number): void {
    if (this.mode === 'play' && now - this.hudAt > 90) {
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
    ctx.strokeStyle = '#c9c2b2';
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
    ctx.fillStyle = 'rgba(60,50,40,0.05)';
    for (const st of this.stars.slice(0, 24)) {
      ctx.beginPath();
      ctx.ellipse(st.x * width, st.y * height, 18 * st.z + 6, 4 + 4 * st.z, st.t, 0, Math.PI * 2);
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
      if (n.kind !== 'switch') continue;
      for (const side of [0, 1] as const) {
        const to = n.out[side];
        this.drawBelt(n.id, to, live.has(`${n.id}>${to}`));
      }
    }
    this.drawBelt(-1, g.layout.root, true);
    for (const n of g.layout.nodes) if (n.kind === 'chute') this.drawChute(n);
    for (const s of this.sinkers) this.drawSinker(s);
    for (const n of g.layout.nodes) if (n.kind === 'switch') this.drawTurntable(n, clock);
    ctx.restore();

    for (const c of g.crates) this.drawCrate(c);
    if (this.banner) this.drawBanner(this.banner);
  }

  /** Belts on the route of the turntables as they stand now. */
  private liveBelts(): Set<string> {
    const live = new Set<string>();
    for (const n of this.game.layout.nodes)
      if (n.kind === 'switch') live.add(`${n.id}>${n.out[n.way]}`);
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
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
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
    ctx.strokeStyle = live ? '#4a4a4a' : '#3a3a3a';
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
    const { label, depth } = this.game.layout;
    const x = this.sx(c.x);
    const y = this.sy(c.y);
    const size = this.crate;
    const spacing = (this.area.w / 100) * this.chuteSpacing();
    const w = Math.min(size * 1.9, spacing * 0.86);
    const h = size * 1.5;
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
    ctx.fillStyle = '#151515';
    roundRect(ctx, x - w / 2 + 4, y + 4, w - 8, h * 0.52, 3);
    ctx.fill();
    // The bay's mark on a plate as wide as the bay allows.
    const plateW = Math.max(w - 4, Math.min(spacing * 0.94, size * 2.2));
    const plateH = h * 0.4;
    const plateY = y + h * 0.6;
    const colour = CRATE_COLOURS[c.colour];
    ctx.fillStyle = label === 'colour' && colour ? colour.fill : PAINT;
    ctx.strokeStyle = BLACK;
    ctx.lineWidth = 1.5;
    roundRect(ctx, x - plateW / 2, plateY, plateW, plateH, 3);
    ctx.fill();
    ctx.stroke();
    const mid = plateY + plateH / 2;
    if (label === 'number') this.digits(String(c.value), x, mid, plateH * 0.86, BLACK);
    else
      this.lamps(
        bitsOf(c.value, depth),
        x,
        mid,
        Math.min(plateH * 0.32, (plateW - 6) / (depth * 2.5)),
      );
    if (this.maths) {
      // The other notation in the mouth: the number for lamps, the bits for a number.
      const text = label === 'number' ? c.value.toString(2).padStart(depth, '0') : String(c.value);
      this.digits(text, x, y + 4 + h * 0.26, h * 0.34, PAINT, '600 ', true);
    }
    if (glow) {
      const t = glow.t / 0.45;
      ctx.strokeStyle = glow.good ? '#2f9e4f' : RED;
      ctx.globalAlpha = t;
      ctx.lineWidth = 4;
      roundRect(ctx, x - w / 2 - 3, y - 3, w + 6, h + 6, 6);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  /** A row of lamps, left to right: lit for 1, dark for 0. */
  private lamps(bits: boolean[], x: number, y: number, r: number): void {
    const { ctx } = this;
    const step = r * 2.5;
    const left = x - ((bits.length - 1) * step) / 2;
    bits.forEach((lit, i) => {
      const cx = left + i * step;
      ctx.beginPath();
      ctx.arc(cx, y, r, 0, Math.PI * 2);
      ctx.fillStyle = lit ? LAMP : LAMP_OFF;
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * 0.32);
      ctx.strokeStyle = BLACK;
      ctx.stroke();
      if (lit) {
        ctx.beginPath();
        ctx.arc(cx - r * 0.3, y - r * 0.3, r * 0.3, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd9a0';
        ctx.fill();
      }
    });
  }

  /** Text centred on a point, in the stencil face unless `plain`. */
  private digits(
    text: string,
    x: number,
    y: number,
    height: number,
    fill: string,
    weight = '',
    plain = false,
  ): void {
    const { ctx } = this;
    ctx.font = plain
      ? `${weight}${Math.round(height)}px "Geist Variable", sans-serif`
      : `${Math.round(height)}px ${STENCIL}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y + height * 0.04);
  }

  private chuteSpacing(): number {
    const chutes = this.game.layout.nodes.filter((n) => n.kind === 'chute');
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
    if (this.maths) {
      // 0 on the left belt, 1 on the right.
      ctx.save();
      ctx.font = `700 ${Math.round(r * 0.62)}px "Geist Variable", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const side of [0, 1] as const) {
        const tx = x + (side === 0 ? -1 : 1) * r * 0.95;
        const ty = y + r * 1.5;
        ctx.fillStyle = BLACK;
        ctx.beginPath();
        ctx.arc(tx, ty, r * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = side === 1 ? LAMP : PAINT;
        ctx.fillText(String(side), tx, ty + 1);
      }
      ctx.restore();
    }
    if (this.showKeys && this.mode === 'play') {
      const index = this.switches().indexOf(s) + 1;
      if (index <= 9) {
        ctx.font = `${Math.round(r * 0.7)}px ${STENCIL}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = BLACK;
        ctx.fillText(String(index), x + r * 1.15, y - r * 0.6);
      }
    }
  }

  private drawCrate(c: Crate): void {
    const [wx, wy] = crateAt(this.game.layout, c);
    this.box(this.sx(wx), this.sy(wy), c, 1);
  }

  private drawSinker(s: Sinker): void {
    const t = s.t / 0.5;
    this.box(s.x, s.y + this.crate * 0.5 * t, s.crate, 1 - t, 1 - t * 0.5);
  }

  /** How wide a crate is: wide enough for its lamps. */
  private crateWidth(label: Label, depth: number, size: number): number {
    return label === 'number' ? size : Math.max(size, size * (0.3 + depth * 0.4));
  }

  private box(x: number, y: number, crate: Crate, alpha: number, scale = 1): void {
    const { ctx } = this;
    const { label, depth } = this.game.layout;
    const size = this.crate * scale;
    const w = this.crateWidth(label, depth, size);
    const colour = CRATE_COLOURS[crate.colour];
    const fill = crate.gold ? GOLD : label === 'colour' && colour ? colour.fill : CARDBOARD;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x - w / 2 + 3, y - size / 2 + 4, w, size);
    ctx.fillStyle = fill;
    ctx.strokeStyle = BLACK;
    ctx.lineWidth = 2;
    roundRect(ctx, x - w / 2, y - size / 2, w, size, size * 0.12);
    ctx.fill();
    ctx.stroke();
    if (crate.gold && label === 'colour' && colour) {
      // The crate's real colour as a band, so a gold crate still says where it goes.
      ctx.fillStyle = colour.fill;
      ctx.fillRect(x - w / 2 + 2, y - size / 2 + 2, w - 4, size * 0.2);
    }
    if (label === 'number') {
      this.digits(String(crate.value), x, y, size * 0.78, BLACK);
    } else {
      // A strip of tape with the lamps on it.
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x - w / 2 + 2, y - size * 0.22, w - 4, size * 0.44);
      this.lamps(bitsOf(crate.value, depth), x, y, size * 0.16);
    }
    ctx.restore();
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
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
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
