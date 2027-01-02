/**
 * Extra feel for the quick games, on top of what ArcadeRunner gives every game: confetti that
 * tumbles under gravity, glowing embers drawn with light that adds up, and big banner words that
 * bounce in with an outline so they read over anything. A runner owns one Juice, steps it in
 * `tick` and draws it at the end of `drawWorld`.
 */

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  turn: number;
  life: number;
  max: number;
  size: number;
  color: string;
  /** Confetti tumbles and falls; an ember glows and drifts. */
  kind: 'confetti' | 'ember';
  gravity: number;
}

interface Banner {
  text: string;
  x: number;
  y: number;
  size: number;
  color: string;
  life: number;
  max: number;
  /** Small ones rise a little; big ones stay put and fade. */
  rise: number;
}

const MAX_BITS = 500;

export class Juice {
  private bits: Bit[] = [];
  private banners: Banner[] = [];

  constructor(private font = '"Fraunces Variable", system-ui, sans-serif') {}

  clear(): void {
    this.bits = [];
    this.banners = [];
  }

  /** Paper bits in several colours, thrown out and falling. `unit` sizes them to the screen. */
  confetti(
    x: number,
    y: number,
    colors: readonly string[],
    count: number,
    unit: number,
    speed = 1,
    up = 0.6,
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (25 + Math.random() * 70) * unit * speed;
      this.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - up * 60 * unit,
        spin: Math.random() * Math.PI,
        turn: (Math.random() * 2 - 1) * 14,
        life: 0.9 + Math.random() * 0.8,
        max: 1.7,
        size: unit * (0.8 + Math.random() * 1.1),
        color: colors[i % colors.length]!,
        kind: 'confetti',
        gravity: 90 * unit,
      });
    }
  }

  /** Glowing sparks that drift and fade, brightest where they overlap. */
  embers(
    x: number,
    y: number,
    color: string,
    count: number,
    unit: number,
    speed = 1,
    gravity = 0,
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (10 + Math.random() * 60) * unit * speed;
      const life = 0.35 + Math.random() * 0.55;
      this.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        spin: 0,
        turn: 0,
        life,
        max: life,
        size: unit * (0.5 + Math.random() * 1),
        color,
        kind: 'ember',
        gravity: gravity * unit,
      });
    }
  }

  /** One ember moving a set way: a trail behind something fast. */
  trail(x: number, y: number, vx: number, vy: number, color: string, size: number, life = 0.4) {
    this.push({
      x,
      y,
      vx,
      vy,
      spin: 0,
      turn: 0,
      life,
      max: life,
      size,
      color,
      kind: 'ember',
      gravity: 0,
    });
  }

  /** A word that bounces in big, like "Bullseye!", and fades. `size` is in pixels. */
  banner(text: string, x: number, y: number, size: number, color: string, life = 0.9, rise = 0) {
    if (this.banners.length > 6) this.banners.shift();
    this.banners.push({ text, x, y, size, color, life, max: life, rise });
  }

  /** Moves everything along with a scrolling camera. */
  scroll(dx: number, dy: number): void {
    for (const b of this.bits) {
      b.x += dx;
      b.y += dy;
    }
  }

  update(dt: number): void {
    for (const b of this.bits) {
      if (b.kind === 'confetti') {
        b.vx *= 1 - 1.6 * dt;
        b.vy = b.vy * (1 - 1.6 * dt) + b.gravity * dt;
      } else {
        b.vx *= 1 - 2.5 * dt;
        b.vy = b.vy * (1 - 2.5 * dt) + b.gravity * dt;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += b.turn * dt;
      b.life -= dt;
    }
    this.bits = this.bits.filter((b) => b.life > 0);
    for (const b of this.banners) {
      b.life -= dt;
      b.y -= b.rise * dt;
    }
    this.banners = this.banners.filter((b) => b.life > 0);
  }

  /**
   * Draws the bits and then the banners; pass `part` to draw only one, when the bits belong
   * under something (like sparks behind a falling rock) and the words over everything.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    glow: (x: number, y: number, r: number, c: string) => void,
    part: 'all' | 'bits' | 'banners' = 'all',
  ) {
    ctx.save();
    if (part !== 'banners') this.drawBits(ctx, glow);
    if (part !== 'bits') this.drawBanners(ctx);
    ctx.restore();
  }

  private drawBits(
    ctx: CanvasRenderingContext2D,
    glow: (x: number, y: number, r: number, c: string) => void,
  ) {
    for (const b of this.bits) {
      if (b.kind !== 'confetti') continue;
      const t = Math.min(1, b.life / 0.4);
      ctx.globalAlpha = t;
      ctx.fillStyle = b.color;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.spin);
      // A tumbling strip: its width swings as it turns, like paper catching the light.
      ctx.fillRect(-b.size / 2, (-b.size / 2) * Math.abs(Math.cos(b.spin * 1.3)), b.size, b.size);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.bits) {
      if (b.kind !== 'ember') continue;
      const t = b.life / b.max;
      ctx.globalAlpha = t;
      glow(b.x, b.y, b.size * (1.5 + t * 2), b.color);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  private drawBanners(ctx: CanvasRenderingContext2D) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const b of this.banners) {
      const age = 1 - b.life / b.max;
      // Overshoots to 125% and settles, then fades out over the last third.
      const pop = age < 0.18 ? 0.4 + (age / 0.18) * 0.85 : 1.25 - Math.min(0.25, (age - 0.18) * 2);
      ctx.globalAlpha = Math.min(1, (b.life / b.max) * 3);
      const size = Math.round(b.size * pop);
      ctx.font = `900 ${size}px ${this.font}`;
      ctx.lineWidth = Math.max(2, size * 0.16);
      ctx.strokeStyle = 'rgba(10, 6, 30, 0.85)';
      ctx.strokeText(b.text, b.x, b.y);
      ctx.fillStyle = b.color;
      ctx.fillText(b.text, b.x, b.y);
    }
    ctx.globalAlpha = 1;
  }

  private push(bit: Bit): void {
    if (this.bits.length >= MAX_BITS) this.bits.shift();
    this.bits.push(bit);
  }
}

/** Mixes two #rrggbb colours: 0 gives `a`, 1 gives `b`. */
export function mix(a: string, b: string, t: number): string {
  const p = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  const k = Math.max(0, Math.min(1, t));
  const part = (i: number) =>
    Math.round(p(a, i) + (p(b, i) - p(a, i)) * k)
      .toString(16)
      .padStart(2, '0');
  return `#${part(0)}${part(1)}${part(2)}`;
}

/** Eases a value in and out: 0 to 1 with a soft start and end. */
export const smooth = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};
