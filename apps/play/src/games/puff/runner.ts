import {
  createGame,
  letGo,
  multiplierOf,
  press,
  PUFF,
  step,
  type Balloon,
  type PuffEvent,
  type PuffState,
} from '@skaddosh/puff';
import { buzz } from '../../lib/haptics';
import { sound } from '../../lib/sound';
import { ArcadeRunner } from '../shared/arcade-runner';
import { Juice, mix } from '../shared/juice';
import type { QuickHud, QuickRunner, QuickRunnerOptions } from '../shared/quick-page';

/**
 * Draws Puff at a fair at sunset: bunting overhead, a big wheel turning on the hill, and a
 * hand pump in the middle with a balloon on its hose. Hold and the pump works and the balloon
 * swells, with a squeak that climbs as it grows and a shiver once it's near the ring; let go and
 * it's tied off and floats away, or fizzles off in a zigzag, or bursts into scraps. The engine
 * (packages/puff) grows the balloon and judges it; this is the feel.
 */

export const DUSK = '#3b1d6e';
export const RING = '#ffcf3f';
export const COLOURS = ['#ff4f7b', '#46c2ff', '#7be36b', '#ffa63d', '#b57bff', '#ff6fd8'];
const DANGER = '#ff4a4a';

export function featsOf(game: PuffState): string[] {
  const feats: string[] = [];
  if (game.bestBullseyeRun >= 3) feats.push('hat-trick');
  if (game.bestStreak >= 15) feats.push('steady-hands');
  return feats;
}

/** A balloon on its way out: floating up when tied, zipping about when it fizzled. */
interface Leaving {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  hue: number;
  life: number;
  fizzle: boolean;
  spin: number;
}

export class PuffRunner extends ArcadeRunner implements QuickRunner {
  private game: PuffState = createGame();
  private juice = new Juice();
  private lastHud = '';
  private leaving: Leaving[] = [];
  /** Seconds before the next balloon can be blown, so the last one is seen to go. */
  private rest = 0;
  private squeak = 0;
  /** The new balloon grows in from nothing. */
  private appear = 1;
  private demo = 0;
  /** How far the pump's handle is pushed down, and its stroke phase. */
  private pump = 0;
  private stroke = 0;
  /** A comic burst behind "Pop!", for a moment. */
  private burst = 0;
  /** The bunting lights up on a level or a streak. */
  private party = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private options: QuickRunnerOptions,
  ) {
    super(canvas, options.reducedMotion, [DUSK, '#c2457a']);
    this.boot();
  }

  start(): void {
    this.game = createGame();
    this.resetEffects();
    this.juice.clear();
    this.leaving = [];
    this.rest = 0.2;
    this.appear = 0;
    this.mode = 'play';
    this.lastHud = '';
    this.emitHud();
  }

  // ── Layout ─────────────────────────────────────────────────────────────

  private get centre(): { x: number; y: number } {
    return { x: this.width / 2, y: this.height * 0.45 };
  }

  /** The radius of the biggest balloon: a size of 1. */
  private get full(): number {
    return Math.min(this.width, this.height * 0.78) * 0.4;
  }

  private get floor(): number {
    return this.height * 0.9;
  }

  // ── Input ──────────────────────────────────────────────────────────────

  protected onPointer(type: 'down' | 'move' | 'up'): void {
    if (type === 'down') this.down();
    else if (type === 'up') this.up();
  }

  protected onKey(e: KeyboardEvent, down: boolean): void {
    if (e.key !== ' ' || this.mode !== 'play') return;
    e.preventDefault();
    if (e.repeat) return;
    if (down) this.down();
    else this.up();
  }

  private down(): void {
    if (this.mode !== 'play' || this.rest > 0) return;
    press(this.game);
  }

  private up(): void {
    if (this.mode !== 'play') return;
    const judged = this.game.balloon;
    this.handle(letGo(this.game), judged);
  }

  // ── Simulation ─────────────────────────────────────────────────────────

  protected tick(dt: number): void {
    this.rest = Math.max(0, this.rest - dt);
    this.appear = Math.min(1, this.appear + dt * 5);
    this.burst = Math.max(0, this.burst - dt * 3);
    this.party = Math.max(0, this.party - dt * 0.8);
    this.juice.update(dt);
    const g = this.game;
    // The pump works while blowing, faster as the balloon fills.
    if (g.blowing) {
      this.stroke += dt * (7 + g.balloon.size * 8);
      this.pump = 0.5 - 0.5 * Math.cos(this.stroke);
    } else {
      this.pump += (0 - this.pump) * Math.min(1, dt * 10);
    }
    for (const l of this.leaving) {
      l.life -= dt;
      if (l.fizzle) {
        l.spin += dt * 14;
        l.vx += Math.cos(l.spin * 1.7) * this.unit * 300 * dt;
        l.vy += Math.sin(l.spin) * this.unit * 300 * dt;
        l.size = Math.max(0.02, l.size - dt * 0.5);
        if (Math.random() < 0.5) this.juice.trail(l.x, l.y, 0, 0, '#ffffff', this.unit * 0.8, 0.3);
      } else {
        l.vy -= this.unit * 40 * dt;
        l.x += Math.sin(l.life * 3) * this.unit * 0.2;
      }
      l.x += l.vx * dt;
      l.y += l.vy * dt;
    }
    this.leaving = this.leaving.filter((l) => l.life > 0);

    if (this.mode === 'attract') {
      // Behind the title a balloon swells to its ring and floats off, again and again.
      this.demo += dt;
      if (!g.blowing && this.demo > 0.8) press(g);
      step(g, dt);
      const middle = (g.balloon.ring.from + g.balloon.ring.to) / 2;
      if (g.blowing && g.balloon.size >= middle) {
        this.depart(g.balloon, g.balloon.size, false);
        letGo(g);
        this.demo = 0;
        this.appear = 0;
      }
      if (g.over) this.game = createGame();
      return;
    }
    if (this.mode !== 'play') return;
    if (g.blowing) {
      this.squeak -= dt;
      if (this.squeak <= 0) {
        this.squeak = 0.065;
        sound.play('squeak', { pitch: 0.6 + g.balloon.size * 1.6 });
      }
    }
    const judged = g.balloon;
    this.handle(step(g, dt), judged);
  }

  /** Sends a balloon off the screen: up and away when tied, zipping about when it fizzled. */
  private depart(balloon: Balloon, size: number, fizzle: boolean): void {
    const { x, y } = this.centre;
    this.leaving.push({
      x,
      y,
      vx: fizzle ? 0 : (Math.random() - 0.5) * this.unit * 10,
      vy: -this.unit * (fizzle ? 20 : 55),
      size,
      hue: balloon.hue,
      life: fizzle ? 0.9 : 2,
      fizzle,
      spin: Math.random() * 6,
    });
  }

  /** `judged` is the balloon the events are about: the engine has already moved on to the next. */
  private handle(events: PuffEvent[], judged: Balloon): void {
    const { x, y } = this.centre;
    const colour = COLOURS[judged.hue]!;
    for (const e of events) {
      switch (e.type) {
        case 'tie': {
          this.depart(judged, e.size, false);
          const top = y - e.size * this.full;
          this.juice.banner(
            `+${e.points}`,
            x,
            top - this.unit * 5,
            this.unit * (e.bullseye ? 9 : 7),
            RING,
            0.8,
            this.unit * 25,
          );
          this.juice.embers(x, top, RING, 14, this.unit, 0.8);
          if (e.bullseye) {
            this.juice.banner('Bullseye!', x, y, this.unit * 12, '#ffffff', 1);
            this.juice.confetti(x, y, COLOURS, 50, this.unit, 1.3);
            this.ring(x, y, RING, e.size * this.full, 0.5, 1.5, 5);
            this.flashWith(RING, 0.25);
            this.punch(0.5);
            sound.play('star');
          }
          const before = multiplierOf(this.game.streak - 1);
          if (e.multiplier > before) {
            this.juice.banner(
              `×${e.multiplier} streak`,
              x,
              this.height * 0.16,
              this.unit * 9,
              RING,
              1.1,
            );
            this.party = 1;
            sound.play('combo');
          }
          sound.play('right', { pitch: 1 + Math.min(4, e.multiplier - 1) * 0.12 });
          buzz(10);
          this.settle();
          break;
        }
        case 'fizzle':
          this.depart(judged, e.size, true);
          this.juice.banner(
            'Too small',
            x,
            y + this.full * 0.45,
            this.unit * 7,
            '#ffffff',
            0.9,
            this.unit * 10,
          );
          sound.play('fizzle');
          buzz(20);
          this.settle();
          break;
        case 'pop': {
          const r = e.size * this.full;
          // Rubber scraps in the balloon's colour, and a bang.
          this.juice.confetti(
            x,
            y,
            [colour, mix(colour, '#ffffff', 0.35), mix(colour, '#000000', 0.2)],
            45,
            this.unit,
            1.8,
            0.2,
          );
          this.juice.embers(x, y, '#ffffff', 20, this.unit, 2);
          this.ring(x, y, colour, r * 0.9, 0.35, 3, 7);
          this.burst = 1;
          this.juice.banner('Pop!', x, y, this.unit * 16, '#ffffff', 0.8);
          this.shake(0.8);
          this.punch(0.9);
          this.flashWith('#ffffff', 0.5);
          this.pause(0.08);
          sound.play('pop');
          buzz([40, 20, 40]);
          this.settle();
          break;
        }
        case 'mend':
          this.juice.banner('Balloon back!', x, this.height * 0.24, this.unit * 8, RING, 1.2);
          sound.play('coin');
          break;
        case 'level':
          this.juice.banner(
            `Level ${e.level + 1}`,
            x,
            this.height * 0.28,
            this.unit * 13,
            '#ffffff',
            1.3,
          );
          for (let i = 0; i < 4; i++) {
            this.juice.embers(
              this.width * (0.2 + i * 0.2),
              this.height * (0.12 + (i % 2) * 0.08),
              COLOURS[i]!,
              20,
              this.unit,
              1.5,
              20,
            );
          }
          this.party = 1;
          sound.play('clear');
          break;
        case 'over':
          this.die(1);
          break;
      }
    }
    this.emitHud();
  }

  /** A short rest, and the next balloon grows in. */
  private settle(): void {
    this.rest = 0.2;
    this.appear = 0;
  }

  private emitHud(): void {
    const g = this.game;
    const multiplier = multiplierOf(g.streak);
    const hud: QuickHud = {
      score: g.score,
      level: g.level,
      combo: multiplier > 1 ? multiplier : 0,
      lives: g.lives,
    };
    const key = `${hud.score}/${hud.level}/${hud.combo}/${hud.lives}`;
    if (key === this.lastHud) return;
    this.lastHud = key;
    this.options.onHud(hud);
  }

  protected finish(): void {
    const g = this.game;
    this.options.onOver({ score: g.score, level: g.level, cleared: g.cleared, feats: featsOf(g) });
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  /** The fair at sunset: sky, sun, clouds, a turning wheel on the hill and bunting overhead. */
  protected drawBackdrop(clock: number): void {
    const { ctx, unit } = this;
    const W = this.width;
    const H = this.height;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#2a1a63');
    sky.addColorStop(0.45, '#a43f86');
    sky.addColorStop(0.75, '#ff8a6a');
    sky.addColorStop(1, '#ffc27a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#ffffff';
    for (const s of this.stars) {
      if (s.y > H * 0.35) continue;
      ctx.globalAlpha = (0.15 + s.z * 0.4) * (0.5 + 0.5 * Math.sin(clock * 2 + s.t));
      ctx.fillRect(s.x, s.y, s.z * 1.4, s.z * 1.4);
    }
    ctx.globalAlpha = 1;

    // The low sun, behind the hills.
    ctx.globalCompositeOperation = 'lighter';
    this.glow(W * 0.72, H * 0.78, unit * 40, '#ffb35a');
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ffe29a';
    ctx.beginPath();
    ctx.arc(W * 0.72, H * 0.78, unit * 11, 0, Math.PI * 2);
    ctx.fill();

    // Soft clouds drifting by.
    ctx.fillStyle = '#ffd6e6';
    for (let i = 0; i < 4; i++) {
      const x = ((i * 0.31 + clock * (0.008 + i * 0.003)) % 1.3) * W * 1.1 - W * 0.15;
      const y = H * (0.1 + i * 0.09);
      const s = unit * (5 + (i % 2) * 2);
      ctx.globalAlpha = 0.25 + (i % 2) * 0.1;
      ctx.beginPath();
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.arc(x + s * 1.2, y - s * 0.4, s * 1.2, 0, Math.PI * 2);
      ctx.arc(x + s * 2.5, y, s * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // A big wheel on the far hill, turning slowly, its lights coming on.
    const hillY = H * 0.8;
    const wx = W * 0.2;
    const wr = unit * 16;
    const wy = hillY - wr - unit * 3;
    ctx.strokeStyle = '#5a2a6e';
    ctx.lineWidth = unit * 0.6;
    ctx.beginPath();
    ctx.arc(wx, wy, wr, 0, Math.PI * 2);
    for (let i = 0; i < 8; i++) {
      const a = clock * 0.2 + (i * Math.PI) / 4;
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr);
    }
    ctx.moveTo(wx - wr * 0.5, hillY);
    ctx.lineTo(wx, wy);
    ctx.lineTo(wx + wr * 0.5, hillY);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const a = clock * 0.2 + (i * Math.PI) / 4;
      this.glow(
        wx + Math.cos(a) * wr,
        wy + Math.sin(a) * wr,
        unit * 1.8,
        COLOURS[i % COLOURS.length]!,
      );
    }
    ctx.globalCompositeOperation = 'source-over';

    ctx.fillStyle = '#6a2f70';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, hillY);
    ctx.bezierCurveTo(W * 0.3, hillY - unit * 6, W * 0.6, hillY + unit * 4, W, hillY - unit * 2);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3b1a4f';
    ctx.fillRect(0, this.floor, W, H - this.floor);
    ctx.fillStyle = '#4e2463';
    ctx.fillRect(0, this.floor, W, unit * 1.2);

    // Bunting across the top, swaying, brighter in a party.
    const sag = unit * 6;
    ctx.strokeStyle = '#ffffff88';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const curve = (t: number) =>
      H * 0.05 + Math.sin(t * Math.PI) * sag + Math.sin(clock * 1.5) * unit * 0.5;
    for (let k = 0; k <= 20; k++) {
      const t = k / 20;
      if (k === 0) ctx.moveTo(t * W, curve(t));
      else ctx.lineTo(t * W, curve(t));
    }
    ctx.stroke();
    const flags = 11;
    for (let i = 0; i < flags; i++) {
      const t = (i + 0.5) / flags;
      const fx = t * W;
      const fy = curve(t);
      const swing = Math.sin(clock * 2.2 + i) * 0.12;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(swing);
      ctx.fillStyle = mix(COLOURS[i % COLOURS.length]!, '#ffffff', this.party * 0.5);
      ctx.beginPath();
      ctx.moveTo(-unit * 2.6, 0);
      ctx.lineTo(unit * 2.6, 0);
      ctx.lineTo(0, unit * 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  protected drawWorld(clock: number): void {
    const { ctx, unit } = this;
    const { x, y } = this.centre;
    const g = this.game;
    const b = g.balloon;
    const glow = (gx: number, gy: number, r: number, c: string) => this.glow(gx, gy, r, c);

    for (const l of this.leaving) {
      ctx.globalAlpha = Math.min(1, l.life * 2);
      this.drawBalloon(
        l.x,
        l.y,
        l.size * this.full,
        COLOURS[l.hue]!,
        l.fizzle ? l.spin : 0,
        !l.fizzle,
        0,
      );
    }
    ctx.globalAlpha = 1;
    this.juice.draw(ctx, glow, 'bits');
    if (this.burst > 0) this.drawBurst(x, y, clock);

    if (this.mode !== 'over' && this.mode !== 'dying') {
      const ease = 1 - (1 - this.appear) ** 3;
      const size = b.size * this.full * ease;
      this.drawPump(x, y + size * 1.16);
      this.drawRing(b, clock);
      const inRing = b.size >= b.ring.from;
      // How close it is to bursting: the balloon shivers and flushes as it nears the edge.
      const tension = inRing ? (b.size - b.ring.from) / (b.ring.to - b.ring.from) : 0;
      const shiver = g.blowing && inRing ? unit * (0.3 + tension * 0.8) * Math.sin(clock * 70) : 0;
      const wobble = g.blowing ? Math.sin(clock * 18) * 0.025 : 0;
      this.drawBalloon(
        x + shiver,
        y,
        size,
        mix(COLOURS[b.hue]!, '#ffffff', tension * 0.25),
        0,
        false,
        wobble,
      );

      // Only the very first balloon of a run says what to do.
      const first = g.level === 1 && g.levelDone === 0 && g.lives === PUFF.LIVES;
      if (this.mode === 'play' && first && !g.blowing && b.size <= PUFF.START + 0.001) {
        ctx.globalAlpha = 0.65 + 0.35 * Math.sin(clock * 4);
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(unit * 4.5)}px "Fraunces Variable", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Hold to blow', x, y - this.full * 0.35);
        ctx.globalAlpha = 1;
      }
    }
    this.juice.draw(ctx, glow, 'banners');
  }

  /** The ring: where to let go. Gold, glowing brighter as the balloon comes up to it, with a red
   * edge that is the bursting point. */
  private drawRing(b: Balloon, clock: number): void {
    const { ctx, unit } = this;
    const { x, y } = this.centre;
    const inner = b.ring.from * this.full;
    const outer = b.ring.to * this.full;
    const near = Math.max(0, Math.min(1, 1 - (b.ring.from - b.size) / 0.2));
    const inside = b.size >= b.ring.from;
    ctx.globalAlpha = 0.16 + 0.3 * near + (inside ? 0.15 * Math.sin(clock * 20) : 0);
    ctx.fillStyle = RING;
    ctx.beginPath();
    ctx.arc(x, y, outer, 0, Math.PI * 2);
    ctx.arc(x, y, inner, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    if (inside) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5;
      this.glow(x, y - outer, unit * 6, RING);
      this.glow(x, y + outer, unit * 6, RING);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = RING;
    ctx.lineWidth = unit * 0.5;
    ctx.setLineDash([unit * 1.6, unit * 1.2]);
    ctx.lineDashOffset = -clock * unit * 6;
    ctx.beginPath();
    ctx.arc(x, y, inner, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = DANGER;
    ctx.lineWidth = unit * 0.6;
    ctx.beginPath();
    ctx.arc(x, y, outer, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** The hand pump under the balloon, its handle going up and down while you hold. */
  private drawPump(x: number, knot: number): void {
    const { ctx, unit } = this;
    const base = this.floor;
    const bodyH = unit * 12;
    const bodyW = unit * 5;
    const bx = x + this.full * 0.55;
    // The hose from the pump's foot to the knot.
    ctx.strokeStyle = '#2d2440';
    ctx.lineWidth = unit * 1.3;
    ctx.beginPath();
    ctx.moveTo(bx, base - unit);
    ctx.quadraticCurveTo(x, base + unit * 2, x, Math.min(base - unit * 2, knot + unit));
    ctx.stroke();
    // Body.
    const body = ctx.createLinearGradient(bx - bodyW / 2, 0, bx + bodyW / 2, 0);
    body.addColorStop(0, '#d94a4a');
    body.addColorStop(0.4, '#ff7a6a');
    body.addColorStop(1, '#a8323a');
    ctx.fillStyle = body;
    ctx.fillRect(bx - bodyW / 2, base - bodyH, bodyW, bodyH);
    ctx.fillStyle = '#2d2440';
    ctx.fillRect(bx - bodyW * 0.9, base - unit * 1.4, bodyW * 1.8, unit * 1.4);
    // Rod and handle.
    const top = base - bodyH - unit * 5 + this.pump * unit * 4.5;
    ctx.fillStyle = '#c9cbd6';
    ctx.fillRect(bx - unit * 0.5, top, unit, base - bodyH - top);
    ctx.fillStyle = '#ffcf3f';
    ctx.fillRect(bx - unit * 4, top - unit * 1.2, unit * 8, unit * 2);
  }

  /** A jagged comic burst, the shape of a bang. */
  private drawBurst(x: number, y: number, clock: number): void {
    const { ctx } = this;
    const r = this.full * (0.6 + (1 - this.burst) * 0.3);
    ctx.globalAlpha = this.burst;
    for (const [scale, colour] of [
      [1, '#ffe14a'],
      [0.75, '#ffffff'],
    ] as const) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + clock;
        const rr = r * scale * (i % 2 ? 0.62 : 1);
        if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawBalloon(
    x: number,
    y: number,
    r: number,
    colour: string,
    spin: number,
    string: boolean,
    wobble: number,
  ): void {
    if (r <= 0.5) return;
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    if (string) {
      ctx.strokeStyle = '#ffffffcc';
      ctx.lineWidth = Math.max(1, r * 0.025);
      ctx.beginPath();
      ctx.moveTo(0, r * 1.1);
      ctx.bezierCurveTo(r * 0.2, r * 1.35, -r * 0.2, r * 1.6, r * 0.05, r * 1.9);
      ctx.stroke();
    }
    const rx = r * 0.93 * (1 + wobble);
    const ry = r * 1.04 * (1 - wobble);
    // Rubber, lit from the top left.
    const shade = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r * 1.05);
    shade.addColorStop(0, mix(colour, '#ffffff', 0.55));
    shade.addColorStop(0.5, colour);
    shade.addColorStop(1, mix(colour, '#000000', 0.35));
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // The knot.
    ctx.fillStyle = mix(colour, '#000000', 0.2);
    ctx.beginPath();
    ctx.moveTo(0, ry * 0.97);
    ctx.lineTo(-r * 0.09, ry + r * 0.12);
    ctx.lineTo(r * 0.09, ry + r * 0.12);
    ctx.closePath();
    ctx.fill();
    // A shine that stretches as it grows, and a softer one opposite.
    ctx.fillStyle = '#ffffff';
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * 0.7;
    ctx.beginPath();
    ctx.ellipse(-r * 0.4, -r * 0.45, r * 0.13, r * 0.24, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha * 0.2;
    ctx.beginPath();
    ctx.ellipse(r * 0.35, r * 0.4, r * 0.18, r * 0.1, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
