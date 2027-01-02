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
import { Juice, mix } from '../shared/juice';
import type { QuickHud, QuickRunner, QuickRunnerOptions } from '../shared/quick-page';

/**
 * Draws Star Jar: a night sky with an aurora and a big moon over pine hills, and a glass jar
 * that follows the finger. The engine (packages/starjar) moves everything and keeps score; this
 * is the feel. Stars fall with sparkling tails and tumble into the jar, where they pile up and
 * light it from inside; at the end of a level they shoot out as fireworks. Rocks fall burning,
 * and one in the jar cracks the glass with a bang. The jar leans as it slides and bounces as it
 * catches.
 */

export const SKY = '#070b24';
export const STAR = '#ffe066';
export const GOLD = '#ffb020';
const ROCK = '#8a8f9c';
const FIRE = '#ff7a2f';
const GLASS = '#bfe6ff';
const AURORA = ['#35ffb5', '#3ad6ff', '#b36bff'];
const FIREWORKS = ['#ffe066', '#ff6fd8', '#6bd7ff', '#7bff9a', '#ffffff'];

export function featsOf(game: StarJarState): string[] {
  const feats: string[] = [];
  if (game.bestStreak >= 40) feats.push('forty-winks');
  if (game.cracks === 0 && game.cleared.length >= 5) feats.push('not-a-scratch');
  return feats;
}

/** A caught star inside the jar, dropping onto the pile. */
interface Kept {
  /** Across the jar, -1 to 1, and where it will come to rest, as a height above the bottom. */
  x: number;
  rest: number;
  y: number;
  vy: number;
  spin: number;
  gold: boolean;
}

export class StarJarRunner extends ArcadeRunner implements QuickRunner {
  private game: StarJarState = createGame();
  private juice = new Juice();
  private lastHud = '';
  private keys = { left: false, right: false };
  /** The jar bounces when something lands in it, and leans the way it slides. */
  private bounce = 0;
  private lean = 0;
  private lastX = 0.5;
  private kept: Kept[] = [];
  private cracks: Array<{ x: number; seed: number }> = [];
  private shooting: { x: number; y: number; life: number } | null = null;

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
    this.juice.clear();
    this.kept = [];
    this.cracks = [];
    this.mode = 'play';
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

  private get ground(): number {
    return this.height * 0.92;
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
    this.juice.update(dt);
    const g = this.game;
    // Spring the bounce back and lean into the slide.
    this.bounce *= Math.max(0, 1 - dt * 7);
    const v = (g.x - this.lastX) / dt;
    this.lastX = g.x;
    this.lean += (Math.max(-0.3, Math.min(0.3, v * 0.12)) - this.lean) * Math.min(1, dt * 10);
    for (const k of this.kept) {
      if (k.y <= k.rest) continue;
      k.vy += dt * 3;
      k.y -= k.vy * dt;
      k.spin += dt * 6;
      if (k.y < k.rest) {
        k.y = k.rest;
        k.vy = 0;
      }
    }
    this.tails(dt);

    if (this.mode === 'attract') {
      const lowest = g.fallers
        .filter((f) => f.kind !== 'rock' && f.y < STARJAR.RIM)
        .sort((a, b) => b.y - a.y)[0];
      if (lowest) aim(g, lowest.x);
      this.handle(step(g, dt), true);
      if (g.over) this.game = createGame();
      return;
    }
    if (this.mode !== 'play') return;
    if (this.keys.left !== this.keys.right) aim(g, g.x + (this.keys.left ? -0.2 : 0.2));
    this.handle(step(g, dt), false);
  }

  /** Tails behind everything falling, and now and then a shooting star. */
  private tails(dt: number): void {
    const { unit } = this;
    for (const f of this.game.fallers) {
      const x = this.sx(f.x);
      const y = this.sy(f.y);
      const r = f.r * this.skyWidth;
      if (f.kind === 'rock') {
        if (Math.random() < 0.7) {
          this.juice.trail(
            x + (Math.random() - 0.5) * r * 0.8,
            y - r * 0.9,
            0,
            -20 * unit,
            Math.random() < 0.5 ? FIRE : '#ffcf5a',
            r * 0.4,
            0.3,
          );
        }
      } else if (Math.random() < 0.35) {
        this.juice.trail(
          x + (Math.random() - 0.5) * r,
          y,
          (Math.random() - 0.5) * 10,
          -8 * unit,
          f.kind === 'gold' ? GOLD : STAR,
          unit * 0.7,
          0.5,
        );
      }
    }
    if (this.shooting) {
      this.shooting.life -= dt;
      this.shooting.x += dt * this.width * 1.4;
      this.shooting.y += dt * this.height * 0.35;
      this.juice.trail(this.shooting.x, this.shooting.y, 0, 0, '#ffffff', unit * 0.6, 0.5);
      if (this.shooting.life <= 0) this.shooting = null;
    } else if (Math.random() < dt * 0.15) {
      this.shooting = {
        x: Math.random() * this.width * 0.4,
        y: Math.random() * this.height * 0.2,
        life: 0.7,
      };
    }
  }

  private handle(events: StarJarEvent[], quiet: boolean): void {
    const rim = this.sy(STARJAR.RIM);
    for (const e of events) {
      switch (e.type) {
        case 'catch': {
          const x = this.sx(e.x);
          const colour = e.kind === 'gold' ? GOLD : STAR;
          this.keep(e.kind === 'gold');
          this.bounce = 1;
          if (quiet) break;
          this.juice.embers(x, rim, colour, e.kind === 'gold' ? 36 : 16, this.unit, 1.1, -20);
          this.ring(x, rim, colour, this.unit * 2, 0.35, 1.3, 2);
          this.juice.banner(
            `+${e.points}`,
            x,
            rim - this.unit * 10,
            this.unit * (e.kind === 'gold' ? 8 : 6),
            colour,
            0.7,
            this.unit * 30,
          );
          const streak = this.game.streak;
          sound.play('chime', { pitch: 1 + Math.min(12, streak % 25) * 0.045 });
          buzz(6);
          if (e.kind === 'gold') {
            this.flashWith(GOLD, 0.3);
            this.juice.banner(
              'Jar mended!',
              this.width / 2,
              this.height * 0.4,
              this.unit * 9,
              GOLD,
              1,
            );
            this.cracks.pop();
            sound.play('star');
          }
          if (e.multiplier > 1 && streak % STARJAR.PER_MULTIPLIER === 0) {
            this.juice.banner(
              `×${e.multiplier}!`,
              this.width / 2,
              this.height * 0.32,
              this.unit * 14,
              colour,
              1,
            );
            this.juice.embers(this.width / 2, this.height * 0.32, colour, 30, this.unit, 1.8);
            this.punch(0.5);
            sound.play('combo');
          }
          break;
        }
        case 'crack':
          if (quiet) break;
          this.cracks.push({ x: (e.x - this.game.x) / STARJAR.JAR, seed: Math.random() * 100 });
          this.juice.confetti(this.sx(e.x), rim, [GLASS, '#ffffff', ROCK], 24, this.unit, 1.2, 0.8);
          this.juice.embers(this.sx(e.x), rim, FIRE, 24, this.unit, 1.4);
          this.shake(0.6);
          this.punch(0.5);
          this.flashWith('#ff4a4a', 0.4);
          this.pause(0.07);
          this.bounce = 1.5;
          sound.play('crack');
          buzz([30, 20, 50]);
          break;
        case 'miss':
          if (quiet) break;
          this.juice.embers(this.sx(e.x), this.ground, '#7f95d6', 8, this.unit, 0.5, -10);
          if (e.streak >= 5)
            this.juice.banner(
              'Missed',
              this.sx(e.x),
              this.ground - this.unit * 6,
              this.unit * 5,
              '#9fb4e8',
              0.7,
              this.unit * 12,
            );
          sound.play('tick');
          break;
        case 'level': {
          // The stars in the jar shoot up as fireworks.
          for (const k of this.kept) {
            const x = this.sx(this.game.x) + k.x * STARJAR.JAR * this.skyWidth;
            const y = this.height * (0.15 + Math.random() * 0.3);
            this.juice.embers(
              x + (Math.random() - 0.5) * this.width * 0.5,
              y,
              FIREWORKS[Math.floor(Math.random() * FIREWORKS.length)]!,
              18,
              this.unit,
              1.6,
              25,
            );
          }
          this.kept = [];
          if (quiet) break;
          this.juice.confetti(this.width / 2, this.height * 0.3, FIREWORKS, 50, this.unit, 1.3);
          this.juice.banner(
            `Level ${e.level + 1}`,
            this.width / 2,
            this.height * 0.45,
            this.unit * 13,
            '#ffffff',
            1.3,
          );
          this.punch(0.4);
          sound.play('clear');
          buzz(14);
          break;
        }
        case 'over': {
          const x = this.sx(this.game.x);
          this.juice.confetti(
            x,
            rim + this.unit * 5,
            [GLASS, '#ffffff', STAR],
            60,
            this.unit,
            1.6,
            1,
          );
          this.juice.embers(x, rim + this.unit * 5, STAR, 40, this.unit, 2);
          this.shake(1);
          this.punch(1);
          sound.play('boom');
          this.die(1.1);
          break;
        }
      }
    }
    if (!quiet) this.emitHud();
  }

  /** A caught star drops into the jar and finds its place on the pile. */
  private keep(gold: boolean): void {
    const i = this.kept.length;
    if (i >= 30) return;
    const row = Math.floor(i / 4);
    const col = i % 4;
    this.kept.push({
      x: -0.6 + col * 0.4 + (row % 2) * 0.2 + (Math.random() - 0.5) * 0.15,
      rest: 0.12 + row * 0.2,
      y: 1.1,
      vy: 0,
      spin: Math.random() * 6,
      gold,
    });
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

  protected drawBackdrop(clock: number): void {
    const { ctx, unit } = this;
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, '#050821');
    sky.addColorStop(0.55, '#1b1a52');
    sky.addColorStop(0.85, '#4a2866');
    sky.addColorStop(1, '#6a3068');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.fillStyle = '#ffffff';
    for (const s of this.stars) {
      ctx.globalAlpha = (0.2 + s.z * 0.7) * (0.45 + 0.55 * Math.sin(clock * (1 + s.z * 2) + s.t));
      const size = s.z * 1.8;
      ctx.fillRect(s.x, s.y * 0.85, size, size);
    }
    ctx.globalAlpha = 1;

    // The aurora: soft ribbons of light that ripple slowly.
    ctx.globalCompositeOperation = 'lighter';
    AURORA.forEach((colour, i) => {
      const base = this.height * (0.16 + i * 0.07);
      const band = ctx.createLinearGradient(
        0,
        base - this.height * 0.08,
        0,
        base + this.height * 0.12,
      );
      band.addColorStop(0, colour + '00');
      band.addColorStop(0.5, colour + '30');
      band.addColorStop(1, colour + '00');
      ctx.fillStyle = band;
      ctx.beginPath();
      const steps = 16;
      for (let k = 0; k <= steps; k++) {
        const x = (k / steps) * this.width;
        const y = base + Math.sin(k * 0.7 + clock * 0.5 + i * 2) * this.height * 0.04;
        if (k === 0) ctx.moveTo(x, y - this.height * 0.08);
        else ctx.lineTo(x, y - this.height * 0.08);
      }
      for (let k = steps; k >= 0; k--) {
        const x = (k / steps) * this.width;
        const y = base + Math.sin(k * 0.7 + clock * 0.5 + i * 2 + 0.6) * this.height * 0.04;
        ctx.lineTo(x, y + this.height * 0.12);
      }
      ctx.closePath();
      ctx.fill();
    });

    // The moon.
    const mx = this.width * 0.78;
    const my = this.height * 0.12;
    const mr = unit * 9;
    this.glow(mx, my, mr * 4, '#a8b8ff');
    ctx.globalCompositeOperation = 'source-over';
    const moon = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
    moon.addColorStop(0, '#fffbe8');
    moon.addColorStop(1, '#d9d2b8');
    ctx.fillStyle = moon;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c4bb9e';
    for (const [dx, dy, r] of [
      [0.3, -0.2, 0.22],
      [-0.35, 0.25, 0.16],
      [0.1, 0.45, 0.12],
    ] as const) {
      ctx.beginPath();
      ctx.arc(mx + dx * mr, my + dy * mr, r * mr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Two ridges of hills, the near one with pines and a few lit windows.
    ctx.fillStyle = '#231a4a';
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    ctx.lineTo(0, this.height * 0.84);
    ctx.bezierCurveTo(
      this.width * 0.3,
      this.height * 0.78,
      this.width * 0.6,
      this.height * 0.9,
      this.width,
      this.height * 0.8,
    );
    ctx.lineTo(this.width, this.height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0b0a22';
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    ctx.lineTo(0, this.ground);
    ctx.quadraticCurveTo(this.width * 0.5, this.height * 0.86, this.width, this.ground);
    ctx.lineTo(this.width, this.height);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 7; i++) {
      const x = ((i * 0.37 + 0.05) % 1) * this.width;
      if (Math.abs(x - this.width / 2) < this.width * 0.15) continue;
      const base =
        this.ground - (1 - Math.abs(x / this.width - 0.5) * 2) * this.height * 0.055 + unit;
      const tall = unit * (6 + (i % 3) * 2);
      ctx.beginPath();
      ctx.moveTo(x, base - tall);
      ctx.lineTo(x + tall * 0.35, base);
      ctx.lineTo(x - tall * 0.35, base);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const wx of [0.12, 0.86]) {
      this.glow(this.width * wx, this.ground + unit * 2, unit * 2.5, '#ffc56a');
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  protected drawWorld(clock: number): void {
    const g = this.game;
    const glow = (x: number, y: number, r: number, c: string) => this.glow(x, y, r, c);
    this.juice.draw(this.ctx, glow, 'bits');
    for (const f of g.fallers) this.drawFaller(f, clock);
    if (this.mode !== 'over') this.drawJar();
    this.juice.draw(this.ctx, glow, 'banners');
  }

  private drawFaller(f: Faller, clock: number): void {
    const { ctx } = this;
    const x = this.sx(f.x);
    const y = this.sy(f.y);
    const r = f.r * this.skyWidth;
    if (f.kind === 'rock') {
      ctx.globalCompositeOperation = 'lighter';
      this.glow(x, y - r * 0.6, r * 1.7, FIRE);
      ctx.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(f.spin);
      const shade = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      shade.addColorStop(0, '#c9ccd6');
      shade.addColorStop(0.6, ROCK);
      shade.addColorStop(1, '#3d404c');
      ctx.fillStyle = shade;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rr = r * (0.8 + ((f.id * 7 + i * 3) % 5) * 0.06);
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4a4d59';
      ctx.beginPath();
      ctx.arc(r * 0.25, -r * 0.15, r * 0.2, 0, Math.PI * 2);
      ctx.arc(-r * 0.3, r * 0.3, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    const gold = f.kind === 'gold';
    const colour = gold ? GOLD : STAR;
    const pulse = 1 + 0.12 * Math.sin(clock * 7 + f.id);
    ctx.globalCompositeOperation = 'lighter';
    this.glow(x, y, r * (gold ? 4 : 3) * pulse, colour);
    if (gold) {
      // Slow rays turning behind a gold star.
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(clock * 0.8);
      ctx.fillStyle = GOLD;
      ctx.globalAlpha = 0.35;
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r * 2.6, -r * 0.18);
        ctx.lineTo(r * 2.6, r * 0.18);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(f.spin);
    starPath(ctx, r * pulse);
    const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    fill.addColorStop(0, '#ffffff');
    fill.addColorStop(0.4, mix(colour, '#ffffff', 0.4));
    fill.addColorStop(1, colour);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  }

  private drawJar(): void {
    const { ctx, unit } = this;
    const g = this.game;
    const x = this.sx(g.x);
    const rim = this.sy(STARJAR.RIM);
    const half = STARJAR.JAR * this.skyWidth;
    const depth = this.ground - rim + unit;
    const squash = 1 - this.bounce * 0.1;
    ctx.save();
    ctx.translate(x, this.ground);
    ctx.rotate(this.lean);
    ctx.scale(1 + this.bounce * 0.06, squash);
    ctx.translate(0, -depth);

    // Light from the stars inside, brighter the more there are.
    const light = Math.min(1, this.kept.length / 12);
    ctx.globalCompositeOperation = 'lighter';
    this.glow(0, depth * 0.7, half * (1.4 + light * 1.6), STAR);
    ctx.globalCompositeOperation = 'source-over';

    // The glass: a rounded jar with a thick rim and a shine down one side.
    const body = (grow = 0) => {
      ctx.beginPath();
      ctx.moveTo(-half * 0.92 - grow, 0);
      ctx.bezierCurveTo(
        -half * 1.18 - grow,
        depth * 0.35,
        -half * 1.12 - grow,
        depth * 0.95,
        -half * 0.7,
        depth + grow,
      );
      ctx.lineTo(half * 0.7, depth + grow);
      ctx.bezierCurveTo(
        half * 1.12 + grow,
        depth * 0.95,
        half * 1.18 + grow,
        depth * 0.35,
        half * 0.92 + grow,
        0,
      );
      ctx.closePath();
    };
    body();
    const glass = ctx.createLinearGradient(-half, 0, half, 0);
    glass.addColorStop(0, '#bfe6ff40');
    glass.addColorStop(0.5, '#bfe6ff14');
    glass.addColorStop(1, '#bfe6ff33');
    ctx.fillStyle = glass;
    ctx.fill();

    // The pile of caught stars.
    for (const k of this.kept) {
      const kx = k.x * half * 0.85;
      const ky = depth - k.y * depth * 0.9;
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(k.spin);
      starPath(ctx, unit * 2.2);
      ctx.fillStyle = k.gold ? GOLD : STAR;
      ctx.fill();
      ctx.restore();
    }

    body();
    ctx.strokeStyle = GLASS;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = unit * 0.7;
    ctx.stroke();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-half * 0.72, depth * 0.18, unit * 0.9, depth * 0.55);
    ctx.globalAlpha = 1;
    // The rim.
    ctx.fillStyle = '#d9f0ff';
    ctx.fillRect(-half - unit, -unit * 1.2, half * 2 + unit * 2, unit * 2.2);
    ctx.fillStyle = '#8fb8d6';
    ctx.fillRect(-half - unit, unit * 0.3, half * 2 + unit * 2, unit * 0.7);

    // Cracks where rocks hit.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = unit * 0.4;
    for (const c of this.cracks) {
      const cx = Math.max(-0.7, Math.min(0.7, c.x)) * half;
      let px = cx;
      let py = depth * 0.08;
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (let i = 1; i <= 4; i++) {
        px += Math.sin(c.seed + i * 2.1) * half * 0.22;
        py += depth * 0.2;
        ctx.lineTo(px, py);
      }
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
