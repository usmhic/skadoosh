import {
  createGame,
  hop,
  speedOf,
  step,
  SWITCHBACK,
  type Lane,
  type SwitchbackEvent,
  type SwitchbackState,
  type Thing,
} from '@skaddosh/switchback';
import { buzz } from '../../lib/haptics';
import { sound } from '../../lib/sound';
import { ArcadeRunner } from '../shared/arcade-runner';
import { Juice, mix, smooth } from '../shared/juice';
import type { QuickHud, QuickRunner, QuickRunnerOptions } from '../shared/quick-page';

/**
 * Draws Switchback as a neon road running to a striped sun on the horizon: a glowing grid on
 * the ground, mountains, and the ball rolling towards you in perspective. The engine
 * (packages/switchback) moves the road and keeps score; this is all feel. The ball arcs up as it
 * hops and leaves a light trail, walls are solid neon blocks, gems spin and burst, a close call
 * kicks the camera, and every level repaints the whole scene in a new set of colours.
 */

export const NIGHT = '#0d0628';
export const BALL = '#ffd84a';
export const WALL = '#ff3d6e';
export const GEM = '#38e8ff';

interface Palette {
  skyTop: string;
  skyLow: string;
  sunTop: string;
  sunLow: string;
  grid: string;
  ground: string;
  road: string;
  edge: string;
  hills: string;
  wall: string;
  gem: string;
}

/** One look per level, in turn: night, sea, sunset, ultraviolet. */
const PALETTES: Palette[] = [
  {
    skyTop: '#0d0628',
    skyLow: '#4a1370',
    sunTop: '#ffe05a',
    sunLow: '#ff3d8b',
    grid: '#ff3df0',
    ground: '#12062a',
    road: '#1b0b3d',
    edge: '#ff5ce1',
    hills: '#2a0b4a',
    wall: WALL,
    gem: GEM,
  },
  {
    skyTop: '#021626',
    skyLow: '#0c5a6e',
    sunTop: '#d8ff6a',
    sunLow: '#20d6c0',
    grid: '#27e3ff',
    ground: '#031522',
    road: '#06263a',
    edge: '#3ff0ff',
    hills: '#06324a',
    wall: '#ff6a3d',
    gem: '#ffe14a',
  },
  {
    skyTop: '#1a0718',
    skyLow: '#8a2440',
    sunTop: '#fff27a',
    sunLow: '#ff6a3d',
    grid: '#ff8f3d',
    ground: '#1a0814',
    road: '#2a0d22',
    edge: '#ffb347',
    hills: '#4a1230',
    wall: '#ff2f6d',
    gem: '#7cf5ff',
  },
  {
    skyTop: '#060220',
    skyLow: '#2e137d',
    sunTop: '#ffa8f7',
    sunLow: '#7a5cff',
    grid: '#a285ff',
    ground: '#07031c',
    road: '#120a33',
    edge: '#c3a2ff',
    hills: '#1c0c52',
    wall: '#ff3d6e',
    gem: '#5cffb0',
  },
];

const mixPalette = (a: Palette, b: Palette, t: number): Palette =>
  Object.fromEntries(
    Object.keys(a).map((k) => [k, mix(a[k as keyof Palette], b[k as keyof Palette], t)]),
  ) as unknown as Palette;

/** The badges a run can earn, by the game's own ids. */
export function featsOf(game: SwitchbackState): string[] {
  const feats: string[] = [];
  if (game.bestCombo >= 10) feats.push('gem-streak');
  if (game.closeCalls >= 10) feats.push('daredevil');
  return feats;
}

/** How fast the perspective falls off: smaller is a steeper road. */
const DEPTH = 0.55;
/** How far ahead the road is drawn. */
const FAR = 3.2;

export class SwitchbackRunner extends ArcadeRunner implements QuickRunner {
  private game: SwitchbackState = createGame();
  private juice = new Juice();
  private lastHud = '';
  private squash = 0;
  private trail: Array<[number, number]> = [];
  /** The colours now, easing from the last level's look to this one's. */
  private from: Palette = PALETTES[0]!;
  private to: Palette = PALETTES[0]!;
  private fade = 1;
  /** The sun throbs on a level up. */
  private throb = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private options: QuickRunnerOptions,
  ) {
    super(canvas, options.reducedMotion, [NIGHT, '#2a1760']);
    this.boot();
  }

  start(): void {
    this.game = createGame();
    this.resetEffects();
    this.juice.clear();
    this.trail = [];
    this.from = this.to = PALETTES[0]!;
    this.fade = 1;
    this.mode = 'play';
    this.lastHud = '';
    this.emitHud();
  }

  private get look(): Palette {
    return this.fade >= 1 ? this.to : mixPalette(this.from, this.to, smooth(this.fade));
  }

  // ── Layout: a road seen from just behind the ball ──────────────────────

  private get horizon(): number {
    return this.height * 0.36;
  }

  private get ballY(): number {
    return this.height * 0.8;
  }

  /** Half the road's width where the ball is. */
  private get half(): number {
    return Math.min(this.width * 0.46, this.height * 0.34);
  }

  /** How big things are that far ahead: 1 at the ball, shrinking to 0 at the horizon. */
  private scaleAt(ahead: number): number {
    return DEPTH / (DEPTH + Math.max(-DEPTH * 0.7, ahead));
  }

  private yAt(ahead: number): number {
    return this.horizon + (this.ballY - this.horizon) * this.scaleAt(ahead);
  }

  /** Across the road: 0 is the middle of the left lane, 1 the right. */
  private xAt(x: number, ahead: number): number {
    return this.width / 2 + (x - 0.5) * this.half * this.scaleAt(ahead);
  }

  // ── Input ──────────────────────────────────────────────────────────────

  protected onPointer(type: 'down' | 'move' | 'up'): void {
    if (type === 'down') this.tap();
  }

  protected onKey(e: KeyboardEvent, down: boolean): void {
    if (!down || this.mode !== 'play' || e.repeat) return;
    const lane: Lane | null =
      e.key === 'ArrowLeft' || e.key === 'a'
        ? 0
        : e.key === 'ArrowRight' || e.key === 'd'
          ? 1
          : null;
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') {
      e.preventDefault();
      this.tap();
    } else if (lane !== null) {
      e.preventDefault();
      if (this.game.lane !== lane) this.tap();
    }
  }

  private tap(): void {
    if (this.mode !== 'play') return;
    this.handle(hop(this.game));
  }

  // ── Simulation ─────────────────────────────────────────────────────────

  protected tick(dt: number): void {
    this.squash = Math.max(0, this.squash - dt * 5);
    this.throb = Math.max(0, this.throb - dt * 1.5);
    this.fade = Math.min(1, this.fade + dt * 0.8);
    this.juice.update(dt);
    const g = this.game;
    if (this.mode === 'attract') {
      this.autopilot();
      step(g, dt);
      if (g.over) this.game = createGame();
      return;
    }
    if (this.mode !== 'play') return;
    this.handle(step(g, dt));
    // Sparks thrown off the back of the ball, more the faster it goes.
    if (Math.random() < 0.3 + speedOf(g.level) * 0.3) {
      const x = this.xAt(g.x, 0) + (Math.random() - 0.5) * this.unit * 3;
      this.juice.trail(
        x,
        this.ballY + this.unit * 3,
        (Math.random() - 0.5) * 30,
        120 * this.unit,
        this.look.edge,
        this.unit * 0.8,
        0.3,
      );
    }
  }

  /** The ghost ball behind the title hops in good time, so the road looks alive. */
  private autopilot(): void {
    const g = this.game;
    const next = g.things.find(
      (t) => t.kind === 'wall' && !t.done && t.at > g.at && t.lane === g.lane,
    );
    if (next && (next.at - g.at) / speedOf(g.level) < 0.24) hop(g);
  }

  private handle(events: SwitchbackEvent[]): void {
    const look = this.look;
    for (const e of events) {
      const y = this.ballY;
      switch (e.type) {
        case 'hop': {
          this.squash = 1;
          sound.play('hop', { pitch: 0.92 + Math.random() * 0.16 });
          buzz(6);
          const x = this.xAt(this.game.x, 0);
          this.juice.embers(x, y + this.unit * 2, look.edge, 6, this.unit, 0.6);
          break;
        }
        case 'gem': {
          const x = this.xAt(e.lane, 0);
          this.juice.embers(x, y - this.unit * 4, look.gem, 22, this.unit, 1.2);
          this.ring(x, y - this.unit * 4, look.gem, this.unit * 3, 0.4, 1.4, 3);
          this.juice.banner(
            `+${e.points}`,
            x,
            y - this.unit * 14,
            this.unit * 6,
            look.gem,
            0.7,
            this.unit * 30,
          );
          sound.play('gem', { pitch: 1 + Math.min(9, e.combo - 1) * 0.07 });
          if (e.combo % 5 === 0) {
            this.juice.banner(
              `×${e.combo} combo!`,
              this.width / 2,
              this.height * 0.5,
              this.unit * 11,
              look.gem,
              1.1,
            );
            this.punch(0.45);
            sound.play('combo');
            buzz(12);
          }
          break;
        }
        case 'gemMissed':
          sound.play('tick');
          break;
        case 'pass':
          if (e.close) {
            const x = this.xAt(e.lane, 0);
            this.juice.banner(
              'Close!',
              x,
              y - this.unit * 9,
              this.unit * 8,
              look.wall,
              0.6,
              this.unit * 20,
            );
            this.juice.embers(x, y, look.wall, 14, this.unit, 1);
            this.shake(0.15);
            this.punch(0.3);
            this.pause(0.03);
            sound.play('whoosh', { pitch: 1.3 });
          }
          break;
        case 'level':
          this.from = this.look;
          this.to = PALETTES[e.level % PALETTES.length]!;
          this.fade = 0;
          this.throb = 1;
          this.flashWith(this.to.sunTop, 0.35);
          this.juice.banner(
            `Level ${e.level + 1}`,
            this.width / 2,
            this.height * 0.5,
            this.unit * 13,
            '#ffffff',
            1.3,
          );
          this.juice.embers(this.width / 2, this.horizon, this.to.sunTop, 40, this.unit, 2);
          sound.play('clear');
          buzz(14);
          break;
        case 'crash': {
          const cx = this.xAt(this.game.x, 0);
          this.shards(cx, y, BALL, 30, 1.4);
          this.juice.embers(cx, y, BALL, 50, this.unit, 2.2);
          this.juice.confetti(
            this.xAt(e.lane, 0),
            y - this.unit * 3,
            [look.wall, '#ffffff'],
            26,
            this.unit,
            1.2,
          );
          this.ring(cx, y, look.wall, this.unit * 2, 0.6, 2.4, 5);
          this.shake(1);
          this.punch(1);
          this.flashWith(look.wall, 0.55);
          this.pause(0.1);
          sound.play('boom');
          buzz([40, 30, 80]);
          this.die(1.1);
          break;
        }
      }
    }
    this.emitHud();
  }

  private emitHud(): void {
    const g = this.game;
    const hud: QuickHud = { score: g.score, level: g.level, combo: g.combo };
    const key = `${hud.score}/${hud.level}/${hud.combo}`;
    if (key === this.lastHud) return;
    this.lastHud = key;
    this.options.onHud(hud);
  }

  protected finish(): void {
    const g = this.game;
    this.options.onOver({ score: g.score, level: g.level, cleared: g.cleared, feats: featsOf(g) });
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  /** The sky, the striped sun and the mountains: everything beyond the road. */
  protected drawBackdrop(clock: number): void {
    const { ctx } = this;
    const look = this.look;
    const h = this.horizon;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, look.skyTop);
    sky.addColorStop(1, look.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, h + 1);

    ctx.fillStyle = '#ffffff';
    for (const s of this.stars) {
      if (s.y > h * 0.9) continue;
      ctx.globalAlpha = (0.2 + s.z * 0.6) * (0.5 + 0.5 * Math.sin(clock * 2 + s.t));
      ctx.fillRect(s.x, s.y * 0.9, s.z * 1.6, s.z * 1.6);
    }
    ctx.globalAlpha = 1;

    // The sun, sinking into the horizon, cut by the classic stripes.
    const r = Math.min(this.width, this.height) * 0.2 * (1 + this.throb * 0.12);
    const cx = this.width / 2;
    ctx.globalCompositeOperation = 'lighter';
    this.glow(cx, h - r * 0.35, r * 2.2, look.sunLow);
    ctx.globalCompositeOperation = 'source-over';
    const sun = ctx.createLinearGradient(0, h - r * 1.35, 0, h);
    sun.addColorStop(0, look.sunTop);
    sun.addColorStop(1, look.sunLow);
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(cx, h - r * 0.35, r, Math.PI, 0);
    ctx.lineTo(cx + r, h);
    ctx.lineTo(cx - r, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = look.skyLow;
    for (let i = 0; i < 6; i++) {
      const y = h - r * 0.35 - r * 0.05 + i * r * 0.13 + ((clock * r * 0.05) % (r * 0.13));
      ctx.fillRect(cx - r, y, r * 2, r * (0.02 + i * 0.012));
    }

    // Two ridges of mountains, the far one paler.
    for (const [layer, rise] of [
      [0, 0.09],
      [1, 0.05],
    ] as const) {
      ctx.fillStyle = layer === 0 ? mix(look.hills, look.skyLow, 0.45) : look.hills;
      ctx.beginPath();
      ctx.moveTo(0, h + 1);
      const peaks = 9;
      for (let i = 0; i <= peaks; i++) {
        const x = (i / peaks) * this.width;
        const k = Math.sin(i * 2.7 + layer * 1.3) * 0.5 + 0.5;
        const near = Math.abs(x - cx) < r * 1.1 ? 0.25 : 1;
        ctx.lineTo(x, h - this.height * rise * k * near);
      }
      ctx.lineTo(this.width, h + 1);
      ctx.closePath();
      ctx.fill();
    }
  }

  protected drawWorld(clock: number): void {
    const { ctx, unit } = this;
    const g = this.game;
    const look = this.look;
    const h = this.horizon;
    const cx = this.width / 2;

    // The ground.
    ctx.fillStyle = look.ground;
    ctx.fillRect(0, h, this.width, this.height - h);

    // The glowing grid: cross lines that scroll towards you, and lines running to the sun.
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = look.grid;
    const step = 0.35;
    for (let d = step - (g.at % step) - step; d < FAR * 2; d += step) {
      const y = this.yAt(d);
      if (y > this.height + 4) continue;
      ctx.globalAlpha = 0.5 * Math.min(1, (y - h) / (this.height * 0.18));
      ctx.lineWidth = Math.max(1, unit * 0.45 * this.scaleAt(d));
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = Math.max(1, unit * 0.3);
    ctx.beginPath();
    for (let i = -8; i <= 8; i++) {
      ctx.moveTo(cx, h);
      ctx.lineTo(cx + i * this.width * 0.28, this.height);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // The road, over the grid.
    const near = -DEPTH * 0.69;
    const half = (d: number) => this.half * this.scaleAt(d);
    ctx.fillStyle = look.road;
    ctx.beginPath();
    ctx.moveTo(cx - half(near), this.yAt(near));
    ctx.lineTo(cx + half(near), this.yAt(near));
    ctx.lineTo(cx, h);
    ctx.closePath();
    ctx.fill();
    // Its glowing edges, and dashes down the middle that rush past.
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      for (const [w, a] of [
        [unit * 2.2, 0.25],
        [unit * 0.7, 1],
      ] as const) {
        ctx.strokeStyle = look.edge;
        ctx.globalAlpha = a;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(cx + side * half(near), this.yAt(near));
        ctx.lineTo(cx, h);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = look.edge;
    const dash = 0.2;
    for (let d = -(g.at % (dash * 2)); d < FAR; d += dash * 2) {
      const y1 = this.yAt(d);
      const y2 = this.yAt(d + dash * 0.6);
      const w = Math.max(1, unit * 0.6 * this.scaleAt(d));
      ctx.beginPath();
      ctx.moveTo(cx - w, y1);
      ctx.lineTo(cx + w, y1);
      ctx.lineTo(cx + w * 0.7, y2);
      ctx.lineTo(cx - w * 0.7, y2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // Walls and gems, farthest first, with the ball drawn where it belongs among them.
    const ahead = g.things
      .filter((t) => !(t.done && t.kind === 'gem') && t.at - g.at < FAR && t.at - g.at > near)
      .sort((a, b) => b.at - a.at);
    let ballDrawn = false;
    for (const t of ahead) {
      if (!ballDrawn && t.at - g.at < 0) {
        this.drawBall();
        ballDrawn = true;
      }
      if (t.kind === 'wall') this.drawWall(t, look);
      else this.drawGem(t, look, clock);
    }
    if (!ballDrawn) this.drawBall();

    // Speed streaks out of the sun once it gets fast.
    const speed = speedOf(g.level);
    if (this.mode === 'play' && speed > 0.95) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      const n = Math.round((speed - 0.9) * 14);
      for (let i = 0; i < n; i++) {
        const a = ((i * 2.399 + Math.floor(clock * 6) * 0.7) % (Math.PI * 2)) - Math.PI;
        const t = (clock * 2.2 + i * 0.37) % 1;
        const r1 = this.width * (0.3 + t * 0.8);
        const r2 = r1 + this.width * 0.12;
        ctx.globalAlpha = 0.18 * t;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, h + Math.abs(Math.sin(a)) * r1 * 0.9);
        ctx.lineTo(cx + Math.cos(a) * r2, h + Math.abs(Math.sin(a)) * r2 * 0.9);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    this.juice.draw(ctx, (x, y, r, c) => this.glow(x, y, r, c));

    // A soft dark edge keeps the eye on the road.
    const v = ctx.createRadialGradient(
      cx,
      this.height * 0.6,
      this.height * 0.3,
      cx,
      this.height * 0.6,
      this.height * 0.85,
    );
    v.addColorStop(0, '#00000000');
    v.addColorStop(1, '#000000aa');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  /** A wall: a solid neon block across its lane, with a lit top face. */
  private drawWall(t: Thing, look: Palette): void {
    const { ctx, unit } = this;
    const d = t.at - this.game.at;
    const front = d - SWITCHBACK.WALL;
    const back = d + SWITCHBACK.WALL;
    const s = this.scaleAt(front);
    const yF = this.yAt(front);
    const yB = this.yAt(back);
    const tall = unit * 9 * s;
    const inset = 0.42;
    const xl = (dd: number) => this.xAt(t.lane - inset, dd);
    const xr = (dd: number) => this.xAt(t.lane + inset, dd);
    ctx.globalCompositeOperation = 'lighter';
    this.glow((xl(front) + xr(front)) / 2, yF - tall / 2, (xr(front) - xl(front)) * 0.5, look.wall);
    ctx.globalCompositeOperation = 'source-over';
    // Top face.
    ctx.fillStyle = mix(look.wall, '#ffffff', 0.45);
    ctx.beginPath();
    ctx.moveTo(xl(front), yF - tall);
    ctx.lineTo(xr(front), yF - tall);
    ctx.lineTo(xr(back), yB - tall * (this.scaleAt(back) / s));
    ctx.lineTo(xl(back), yB - tall * (this.scaleAt(back) / s));
    ctx.closePath();
    ctx.fill();
    // Front face, darker towards the ground.
    const face = ctx.createLinearGradient(0, yF - tall, 0, yF);
    face.addColorStop(0, look.wall);
    face.addColorStop(1, mix(look.wall, '#000000', 0.45));
    ctx.fillStyle = face;
    ctx.fillRect(xl(front), yF - tall, xr(front) - xl(front), tall);
    // Bright bands across it, like a barrier.
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.35;
    ctx.fillRect(xl(front), yF - tall * 0.72, xr(front) - xl(front), tall * 0.12);
    ctx.fillRect(xl(front), yF - tall * 0.42, xr(front) - xl(front), tall * 0.12);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = mix(look.wall, '#ffffff', 0.6);
    ctx.lineWidth = Math.max(1, unit * 0.35 * s);
    ctx.strokeRect(xl(front), yF - tall, xr(front) - xl(front), tall);
  }

  /** A gem: a two-tone diamond spinning and bobbing over its shadow. */
  private drawGem(t: Thing, look: Palette, clock: number): void {
    const { ctx, unit } = this;
    const d = t.at - this.game.at;
    const s = this.scaleAt(d);
    const x = this.xAt(t.lane, d);
    const ground = this.yAt(d);
    const size = unit * 6 * s;
    const bob = (Math.sin(clock * 5 + t.id) * 0.5 + 0.5) * size * 0.5;
    const y = ground - size * 1.6 - bob;
    ctx.fillStyle = '#000000';
    ctx.globalAlpha = 0.3;
    ctx.beginPath();
    ctx.ellipse(x, ground, size * 0.8, size * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    this.glow(x, y, size * 2.6, look.gem);
    ctx.globalCompositeOperation = 'source-over';
    const w = size * 0.8 * Math.abs(Math.cos(clock * 3 + t.id));
    const light = mix(look.gem, '#ffffff', 0.55);
    const dark = mix(look.gem, '#000000', 0.25);
    const turned = Math.cos(clock * 3 + t.id) > 0;
    ctx.fillStyle = turned ? light : dark;
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x - w, y);
    ctx.lineTo(x, y + size);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = turned ? dark : light;
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x, y + size);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = look.gem;
    ctx.fillRect(x - Math.max(1, w * 0.15), y - size, Math.max(2, w * 0.3), size * 2);
  }

  /** The ball: a glossy sphere that arcs up as it hops and leaves a trail of light. */
  private drawBall(): void {
    if (this.mode === 'over' || this.mode === 'dying') return;
    const { ctx } = this;
    const g = this.game;
    const r = SWITCHBACK.BALL * this.height * 1.15;
    const x = this.xAt(g.x, 0);
    const moving = Math.abs(g.lane - g.x);
    const lift = Math.sin(Math.PI * (1 - moving)) * (moving > 0.001 ? 1 : 0) * r * 1.2;
    const y = this.ballY - r - lift;

    this.trail.unshift([x, y]);
    if (this.trail.length > 12) this.trail.pop();

    // Shadow on the road, smaller while in the air.
    ctx.fillStyle = '#000000';
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.ellipse(x, this.ballY, r * (1 - lift / (r * 3)), r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // The trail, fading and thinning behind it.
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i < this.trail.length; i++) {
      const [x1, y1] = this.trail[i - 1]!;
      const [x2, y2] = this.trail[i]!;
      ctx.strokeStyle = BALL;
      ctx.globalAlpha = 0.5 * (1 - i / this.trail.length);
      ctx.lineWidth = r * 1.4 * (1 - i / this.trail.length);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1 + (i - 1) * r * 0.25);
      ctx.lineTo(x2, y2 + i * r * 0.25);
      ctx.stroke();
    }
    ctx.globalAlpha = this.mode === 'attract' ? 0.6 : 1;
    this.glow(x, y, r * 2.8, BALL);
    ctx.globalCompositeOperation = 'source-over';

    const sx = 1 + this.squash * 0.16;
    const sy = 1 - this.squash * 0.12;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    const shade = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    shade.addColorStop(0, '#fffbe0');
    shade.addColorStop(0.45, BALL);
    shade.addColorStop(1, '#d4881a');
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // A hard little shine, so it reads as a glossy ball.
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha *= 0.85;
    ctx.beginPath();
    ctx.ellipse(-r * 0.38, -r * 0.42, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}
