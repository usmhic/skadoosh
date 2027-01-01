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
import type { QuickHud, QuickRunner, QuickRunnerOptions } from '../shared/quick-page';

/**
 * Draws Puff: one balloon in the middle of a dusk sky, with a gold ring around it. Hold and it
 * swells, with a squeak that climbs as it grows and a shiver once it's near the ring; let go
 * and it's tied off and floats away, or fizzles off in a zigzag, or bursts. The engine
 * (packages/puff) grows the balloon and judges it; this is the feel.
 */

export const DUSK = '#2b1240';
export const RING = '#ffcf3f';
export const COLOURS = ['#ff4f7b', '#46c2ff', '#7be36b', '#ffa63d', '#b57bff', '#ff6fd8'];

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
  private lastHud = '';
  private leaving: Leaving[] = [];
  /** Seconds before the next balloon can be blown, so the last one is seen to go. */
  private rest = 0;
  private squeak = 0;
  /** The new balloon grows in from nothing. */
  private appear = 1;
  private demo = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private options: QuickRunnerOptions,
  ) {
    super(canvas, options.reducedMotion, [DUSK, '#6b2a6e']);
    this.boot();
  }

  start(): void {
    this.game = createGame();
    this.resetEffects();
    this.leaving = [];
    this.rest = 0.2;
    this.appear = 0;
    this.mode = 'play';
    this.lastHud = '';
    this.emitHud();
  }

  // ── Layout ─────────────────────────────────────────────────────────────

  private get centre(): { x: number; y: number } {
    return { x: this.width / 2, y: this.height * 0.5 };
  }

  /** The radius of the biggest balloon: a size of 1. */
  private get full(): number {
    return Math.min(this.width, this.height * 0.8) * 0.44;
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
    for (const l of this.leaving) {
      l.life -= dt;
      if (l.fizzle) {
        l.spin += dt * 14;
        l.vx += Math.cos(l.spin * 1.7) * this.unit * 300 * dt;
        l.vy += Math.sin(l.spin) * this.unit * 300 * dt;
        l.size = Math.max(0.02, l.size - dt * 0.5);
      } else {
        l.vy -= this.unit * 40 * dt;
        l.x += Math.sin(l.life * 3) * this.unit * 0.2;
      }
      l.x += l.vx * dt;
      l.y += l.vy * dt;
    }
    this.leaving = this.leaving.filter((l) => l.life > 0);

    const g = this.game;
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
        this.squeak = 0.07;
        sound.play('tick', { pitch: 0.4 + g.balloon.size * 1.3 });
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
          this.floater(x, top - this.unit * 4, `+${e.points}`, RING, e.bullseye ? 8 : 6);
          if (e.bullseye) {
            this.floater(x, y, 'Bullseye!', '#ffffff', 8, 1);
            this.ring(x, y, RING, e.size * this.full, 0.5, 1.5, 4);
            this.flashWith(RING, 0.25);
            sound.play('star');
          }
          this.shards(x, top, colour, 10, 0.6);
          sound.play('right', { pitch: 1 + Math.min(4, e.multiplier - 1) * 0.12 });
          buzz(10);
          this.settle();
          break;
        }
        case 'fizzle':
          this.depart(judged, e.size, true);
          this.floater(x, y + this.full * 0.5, 'Too small', '#ffffff', 5, 0.8);
          sound.play('whoosh', { pitch: 1.4 });
          buzz(20);
          this.settle();
          break;
        case 'pop': {
          const r = e.size * this.full;
          this.shards(x, y, colour, 50, 1.6);
          this.shards(x, y, '#ffffff', 14, 1.2);
          this.ring(x, y, colour, r * 0.9, 0.35, 3, 6);
          this.floater(x, y + this.full * 0.5, 'Pop!', '#ffffff', 9, 0.8);
          this.shake(0.7);
          this.flashWith('#ffffff', 0.5);
          this.pause(0.07);
          sound.play('thud');
          sound.play('release', { pitch: 0.6 });
          buzz([40, 20, 40]);
          this.settle();
          break;
        }
        case 'mend':
          this.floater(x, this.height * 0.2, 'Balloon back!', RING, 6, 1.1);
          sound.play('coin');
          break;
        case 'level':
          this.floater(x, this.height * 0.15, `Level ${e.level + 1}`, '#ffffff', 9, 1.2);
          sound.play('clear');
          break;
        case 'over':
          this.die(0.9);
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

  protected drawWorld(clock: number): void {
    const { ctx, unit } = this;
    const { x, y } = this.centre;
    const g = this.game;
    const b = g.balloon;

    for (const l of this.leaving) {
      ctx.globalAlpha = Math.min(1, l.life * 2);
      this.drawBalloon(
        l.x,
        l.y,
        l.size * this.full,
        COLOURS[l.hue]!,
        l.fizzle ? l.spin : 0,
        !l.fizzle,
      );
    }
    ctx.globalAlpha = 1;
    if (this.mode === 'over' || this.mode === 'dying') return;

    // The ring: where to let go. It glows brighter as the balloon comes up to it.
    const inner = b.ring.from * this.full;
    const outer = b.ring.to * this.full;
    const near = Math.max(0, Math.min(1, 1 - (b.ring.from - b.size) / 0.2));
    ctx.globalAlpha = 0.18 + 0.3 * near;
    ctx.fillStyle = RING;
    ctx.beginPath();
    ctx.arc(x, y, outer, 0, Math.PI * 2);
    ctx.arc(x, y, inner, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = RING;
    ctx.lineWidth = unit * 0.5;
    ctx.setLineDash([unit * 1.6, unit * 1.2]);
    ctx.lineDashOffset = -clock * unit * 6;
    ctx.beginPath();
    ctx.arc(x, y, outer, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(x, y, inner, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // The balloon, with a shiver once it's inside the ring.
    const ease = 1 - (1 - this.appear) ** 3;
    const size = b.size * this.full * ease;
    const inRing = b.size >= b.ring.from;
    const shiver = g.blowing && inRing ? unit * 0.5 * Math.sin(clock * 70) : 0;
    this.drawBalloon(x + shiver, y, size, COLOURS[b.hue]!, 0, true);

    if (this.mode === 'play' && !g.blowing && this.rest === 0 && b.size <= PUFF.START + 0.001) {
      ctx.globalAlpha = 0.6 + 0.3 * Math.sin(clock * 4);
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(unit * 4)}px "Geist Variable", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        g.score === 0 && g.lives === PUFF.LIVES ? 'Hold to blow' : 'Hold',
        x,
        y + this.full * 0.78,
      );
      ctx.globalAlpha = 1;
    }
  }

  private drawBalloon(
    x: number,
    y: number,
    r: number,
    colour: string,
    spin: number,
    string: boolean,
  ): void {
    if (r <= 0.5) return;
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    if (string) {
      ctx.strokeStyle = '#ffffffaa';
      ctx.lineWidth = Math.max(1, r * 0.02);
      ctx.beginPath();
      ctx.moveTo(0, r * 1.02);
      ctx.quadraticCurveTo(r * 0.15, r * 1.3, 0, r * 1.6);
      ctx.stroke();
    }
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.94, r, 0, 0, Math.PI * 2);
    ctx.fill();
    // The knot.
    ctx.beginPath();
    ctx.moveTo(0, r * 0.96);
    ctx.lineTo(-r * 0.08, r * 1.08);
    ctx.lineTo(r * 0.08, r * 1.08);
    ctx.closePath();
    ctx.fill();
    // A shine that stretches as it grows.
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha *= 0.45;
    ctx.beginPath();
    ctx.ellipse(-r * 0.38, -r * 0.42, r * 0.16, r * 0.26, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
