import {
  aim,
  createGame,
  multiplierOf,
  step,
  STARJAR,
  type Faller,
  type StarJarEvent,
  type StarJarState,
} from '@skaddosh/starjar';
import { buzz } from '../../lib/haptics';
import { sound } from '../../lib/sound';
import { ArcadeRunner } from '../shared/arcade-runner';
import type { QuickHud, QuickRunner, QuickRunnerOptions } from '../shared/quick-page';

/**
 * Draws Star Jar: a night sky over a dark hill, a glass jar that follows the finger, stars and
 * rocks falling. The engine (packages/starjar) moves everything and keeps score; this adds the
 * feel: the jar fills with light as a level goes on, caught stars burst, a rock cracks the glass
 * with a shake. Before the first run the jar catches stars by itself behind the title.
 */

export const SKY = '#0b1530';
export const STAR = '#ffe066';
export const GOLD = '#ffb020';
const ROCK = '#8a8f9c';
const ROCK_DARK = '#4d5260';
const HILL = '#070d1f';
const GLASS = '#bfe6ff';

export function featsOf(game: StarJarState): string[] {
  const feats: string[] = [];
  if (game.bestStreak >= 40) feats.push('forty-winks');
  if (game.cracks === 0 && game.cleared.length >= 5) feats.push('not-a-scratch');
  return feats;
}

export class StarJarRunner extends ArcadeRunner implements QuickRunner {
  private game: StarJarState = createGame();
  private lastHud = '';
  private keys = { left: false, right: false };
  /** The jar wobbles when something lands in it. */
  private wobble = 0;
  private fill = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private options: QuickRunnerOptions,
  ) {
    super(canvas, options.reducedMotion, [SKY, '#1d2f63']);
    // A mouse steers without a press; a finger steers while it's down.
    this.on(canvas, 'pointermove', (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const rect = canvas.getBoundingClientRect();
      this.steer(e.clientX - rect.left);
    });
    this.boot();
  }

  start(): void {
    this.game = createGame();
    this.resetEffects();
    this.mode = 'play';
    this.fill = 0;
    this.lastHud = '';
    this.emitHud();
  }

  // ── Layout: the sky is a column, one unit wide ─────────────────────────

  private get skyWidth(): number {
    return Math.min(this.width, this.height * 0.8);
  }

  private sx(x: number): number {
    return (this.width - this.skyWidth) / 2 + x * this.skyWidth;
  }

  private sy(y: number): number {
    return y * this.height;
  }

  // ── Input ──────────────────────────────────────────────────────────────

  private steer(px: number): void {
    if (this.mode !== 'play') return;
    aim(this.game, (px - (this.width - this.skyWidth) / 2) / this.skyWidth);
  }

  protected onPointer(type: 'down' | 'move' | 'up', x: number): void {
    if (type !== 'up') this.steer(x);
  }

  protected onKey(e: KeyboardEvent, down: boolean): void {
    if (e.key === 'ArrowLeft' || e.key === 'a') this.keys.left = down;
    else if (e.key === 'ArrowRight' || e.key === 'd') this.keys.right = down;
    else return;
    if (this.mode === 'play') e.preventDefault();
  }

  // ── Simulation ─────────────────────────────────────────────────────────

  protected tick(dt: number): void {
    this.wobble = Math.max(0, this.wobble - dt * 4);
    const g = this.game;
    this.fill += (g.levelCaught / STARJAR.PER_LEVEL - this.fill) * Math.min(1, dt * 6);
    if (this.mode === 'attract') {
      const lowest = g.fallers
        .filter((f) => f.kind !== 'rock' && f.y < STARJAR.RIM)
        .sort((a, b) => b.y - a.y)[0];
      if (lowest) aim(g, lowest.x);
      step(g, dt);
      if (g.over) this.game = createGame();
      return;
    }
    if (this.mode !== 'play') return;
    if (this.keys.left !== this.keys.right) aim(g, g.x + (this.keys.left ? -0.2 : 0.2));
    this.handle(step(g, dt));
  }

  private handle(events: StarJarEvent[]): void {
    const rim = this.sy(STARJAR.RIM);
    for (const e of events) {
      switch (e.type) {
        case 'catch': {
          const x = this.sx(e.x);
          const colour = e.kind === 'gold' ? GOLD : STAR;
          this.shards(x, rim, colour, e.kind === 'gold' ? 30 : 12, 0.8);
          this.ring(x, rim, colour, this.unit * 2, 0.35, 1.3, 2);
          this.floater(x, rim - this.unit * 8, `+${e.points}`, colour, e.kind === 'gold' ? 7 : 5);
          this.wobble = 0.6;
          sound.play('coin', { pitch: 1 + Math.min(12, this.game.streak % 20) * 0.035 });
          if (e.kind === 'gold') {
            this.flashWith(GOLD, 0.3);
            sound.play('star');
          }
          if (e.multiplier > 1 && this.game.streak % STARJAR.PER_MULTIPLIER === 0) {
            this.floater(this.width / 2, this.height * 0.35, `×${e.multiplier}`, STAR, 9, 0.9);
          }
          break;
        }
        case 'crack':
          this.shards(this.sx(e.x), rim, ROCK, 26, 1.2);
          this.shards(this.sx(e.x), rim, GLASS, 16, 1);
          this.shake(0.55);
          this.flashWith('#ff5a5a', 0.35);
          this.pause(0.06);
          this.wobble = 1;
          sound.play('thud');
          buzz([30, 20, 30]);
          break;
        case 'miss':
          if (e.streak >= 5) {
            this.floater(this.sx(e.x), this.height * 0.94, 'Missed', '#9fb4e8', 4, 0.6);
          }
          sound.play('tick');
          break;
        case 'level':
          this.floater(
            this.width / 2,
            this.height * 0.42,
            `Level ${e.level + 1}`,
            '#ffffff',
            9,
            1.2,
          );
          this.ring(this.sx(this.game.x), rim, STAR, this.unit * 6, 0.8, 2, 4);
          this.shards(this.sx(this.game.x), rim - this.unit * 6, STAR, 40, 1.2);
          sound.play('clear');
          buzz(14);
          break;
        case 'over':
          this.shards(this.sx(this.game.x), rim, GLASS, 50, 1.6);
          this.shake(1);
          this.die(1);
          break;
      }
    }
    this.emitHud();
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
    const { ctx } = this;
    const g = this.game;

    for (const f of g.fallers) this.drawFaller(f, clock);

    // The hill the jar stands on.
    ctx.fillStyle = HILL;
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    ctx.lineTo(0, this.height * 0.93);
    ctx.quadraticCurveTo(this.width * 0.5, this.height * 0.86, this.width, this.height * 0.93);
    ctx.lineTo(this.width, this.height);
    ctx.closePath();
    ctx.fill();

    if (this.mode === 'over') return;
    this.drawJar(clock);
  }

  private drawFaller(f: Faller, clock: number): void {
    const { ctx } = this;
    const x = this.sx(f.x);
    const y = this.sy(f.y);
    const r = f.r * this.skyWidth;
    if (f.kind === 'rock') {
      // A faint hot trail so a rock reads as trouble at a glance.
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#ff7a4a';
      ctx.beginPath();
      ctx.moveTo(x - r * 0.6, y);
      ctx.lineTo(x, y - r * 3.2);
      ctx.lineTo(x + r * 0.6, y);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(f.spin);
      ctx.fillStyle = ROCK;
      ctx.strokeStyle = ROCK_DARK;
      ctx.lineWidth = r * 0.18;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const rr = r * (0.82 + ((f.id * 7 + i * 3) % 5) * 0.06);
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ROCK_DARK;
      ctx.beginPath();
      ctx.arc(r * 0.25, -r * 0.2, r * 0.22, 0, Math.PI * 2);
      ctx.arc(-r * 0.3, r * 0.3, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    const colour = f.kind === 'gold' ? GOLD : STAR;
    this.glow(
      x,
      y,
      r * (f.kind === 'gold' ? 4.5 : 3) * (1 + 0.1 * Math.sin(clock * 6 + f.id)),
      colour,
    );
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(f.spin);
    starPath(ctx, r);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.restore();
  }

  private drawJar(clock: number): void {
    const { ctx, unit } = this;
    const g = this.game;
    const x = this.sx(g.x);
    const rim = this.sy(STARJAR.RIM);
    const half = STARJAR.JAR * this.skyWidth;
    const depth = this.height * 0.1;
    const tilt = Math.sin(clock * 30) * this.wobble * 0.05;
    ctx.save();
    ctx.translate(x, rim);
    ctx.rotate(tilt);

    // The light of the stars caught this level, filling the jar from the bottom.
    const level = Math.max(0.04, this.fill);
    this.glow(0, depth * (1 - level / 2), half * (1.2 + level), STAR);
    ctx.fillStyle = STAR;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(-half * 0.9, depth * (1 - level), half * 1.8, depth * level);
    ctx.globalAlpha = 1;

    // The glass.
    ctx.strokeStyle = GLASS;
    ctx.lineWidth = unit * 0.7;
    ctx.beginPath();
    ctx.moveTo(-half, 0);
    ctx.lineTo(-half * 0.95, depth);
    ctx.quadraticCurveTo(0, depth * 1.12, half * 0.95, depth);
    ctx.lineTo(half, 0);
    ctx.stroke();
    ctx.lineWidth = unit * 1.1;
    ctx.beginPath();
    ctx.moveTo(-half - unit, 0);
    ctx.lineTo(half + unit, 0);
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-half * 0.7, depth * 0.15, unit * 0.8, depth * 0.55);
    ctx.globalAlpha = 1;

    // One crack for every life lost.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = unit * 0.35;
    const lost = STARJAR.LIVES - g.lives;
    for (let i = 0; i < lost; i++) {
      const cx = (i - 1) * half * 0.55;
      ctx.beginPath();
      ctx.moveTo(cx, depth * 0.1);
      ctx.lineTo(cx + half * 0.15, depth * 0.35);
      ctx.lineTo(cx - half * 0.1, depth * 0.55);
      ctx.lineTo(cx + half * 0.12, depth * 0.8);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** A five-pointed star of outer radius `r`, centred on the origin. */
export function starPath(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
}
