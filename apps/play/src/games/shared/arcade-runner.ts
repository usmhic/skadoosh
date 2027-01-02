/**
 * The loop and the juice every canvas game shares: a fixed-step simulation, a sharp canvas at up
 * to 2x pixel density, a starry sky, sparks, floating text, rings, hit-stop, screen shake and
 * flashes. A game extends this, simulates in `tick`, draws its world in `drawWorld`, and answers
 * the pointer and the keys. Shake and slow motion stay off when the system asks for reduced
 * motion, and the loop pauses while the tab is hidden.
 */

export const STEP = 1 / 120;
const MAX_PARTICLES = 600;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  size: number;
  color: string;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  speed: number;
  life: number;
  max: number;
  color: string;
  width: number;
}

export type Mode = 'attract' | 'play' | 'dying' | 'over';

export abstract class ArcadeRunner {
  protected ctx: CanvasRenderingContext2D;
  protected mode: Mode = 'attract';
  protected width = 0;
  protected height = 0;
  protected dpr = 1;
  protected hitStop = 0;
  protected timeScale = 1;
  protected trauma = 0;
  protected flash = 0;
  /** A quick zoom towards the middle on a big moment; decays by itself. Off unless a game punches. */
  protected zoom = 0;
  protected flashColor = '#ffffff';
  protected particles: Particle[] = [];
  protected floaters: Floater[] = [];
  protected rings: Ring[] = [];
  protected stars: Array<{ x: number; y: number; z: number; t: number }> = [];
  private sprites = new Map<string, HTMLCanvasElement>();
  private sky: HTMLCanvasElement | null = null;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private dyingFor = 0;
  private dyingLength = 0.9;
  private paused = false;
  private disposers: Array<() => void> = [];

  constructor(
    protected canvas: HTMLCanvasElement,
    protected reducedMotion: boolean,
    private skyColors: [string, string],
  ) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error("Canvas 2D isn't available.");
    this.ctx = ctx;
    this.measure();
    this.makeStars();
    this.listen();
  }

  /** Call at the end of the subclass constructor, once its own state exists. */
  protected boot(): void {
    this.last = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  /** A unit is a hundredth of the short side, so sizes read the same on every screen. */
  protected get unit(): number {
    return Math.min(this.width, this.height) / 100;
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    for (const dispose of this.disposers) dispose();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.last = performance.now();
  }

  /** Resets the shared effects for a new run. */
  protected resetEffects(): void {
    this.particles = [];
    this.floaters = [];
    this.rings = [];
    this.acc = 0;
    this.hitStop = 0;
    this.timeScale = 1;
    this.trauma = 0;
    this.flash = 0.3;
    this.zoom = 0;
    this.flashColor = '#ffffff';
    this.paused = false;
    this.dyingFor = 0;
  }

  /** Ends a run with a short slow-motion beat, then calls `finish`. */
  protected die(length = 0.9): void {
    if (this.mode !== 'play') return;
    this.mode = 'dying';
    this.dyingFor = 0;
    this.dyingLength = length;
  }

  // ── What a game provides ───────────────────────────────────────────────

  /** One fixed simulation step of `STEP` seconds. */
  protected abstract tick(dt: number): void;
  /** Draws the game, after the sky and before the shared effects. */
  protected abstract drawWorld(clock: number): void;
  /** The run is over and the slow-motion beat has played. */
  protected abstract finish(): void;
  protected onResize(): void {}
  protected onPointer(_type: 'down' | 'move' | 'up', _x: number, _y: number): void {}
  protected onKey(_e: KeyboardEvent, _down: boolean): void {}
  /** Drawn over the effects, without shake: aim lines and the like. */
  protected drawOverlay(_clock: number): void {}
  /** Called every frame with the real time passed, for HUD updates. */
  protected afterFrame(_now: number): void {}

  // ── Setup ──────────────────────────────────────────────────────────────

  private measure(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, Math.round(rect.width));
    this.height = Math.max(1, Math.round(rect.height));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.sky = null;
  }

  private makeStars(): void {
    this.stars = Array.from({ length: 120 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      z: 0.2 + Math.random() * 0.8,
      t: Math.random() * 10,
    }));
  }

  protected on(
    el: EventTarget,
    type: string,
    fn: (e: never) => void,
    opts?: AddEventListenerOptions,
  ): void {
    el.addEventListener(type, fn as EventListener, opts);
    this.disposers.push(() => el.removeEventListener(type, fn as EventListener, opts));
  }

  private listen(): void {
    const at = (e: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top] as const;
    };
    let down = false;
    this.on(this.canvas, 'pointerdown', (e: PointerEvent) => {
      this.canvas.setPointerCapture(e.pointerId);
      down = true;
      this.onPointer('down', ...at(e));
    });
    this.on(this.canvas, 'pointermove', (e: PointerEvent) => {
      if (down) this.onPointer('move', ...at(e));
    });
    const up = (e: PointerEvent) => {
      if (!down) return;
      down = false;
      this.onPointer('up', ...at(e));
    };
    this.on(this.canvas, 'pointerup', up);
    this.on(this.canvas, 'pointercancel', up);
    this.on(window, 'keydown', (e: KeyboardEvent) => this.onKey(e, true));
    this.on(window, 'keyup', (e: KeyboardEvent) => this.onKey(e, false));
    const observer = new ResizeObserver(() => {
      const rect = this.canvas.getBoundingClientRect();
      if (Math.round(rect.width) === this.width && Math.round(rect.height) === this.height) return;
      this.measure();
      this.makeStars();
      this.onResize();
    });
    observer.observe(this.canvas);
    this.disposers.push(() => observer.disconnect());
    this.on(document, 'visibilitychange', () => this.setPaused(document.hidden));
  }

  // ── Loop ───────────────────────────────────────────────────────────────

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const real = Math.min(0.1, (now - (this.last || now)) / 1000);
    this.last = now;
    if (this.paused) return;

    if (this.hitStop > 0) {
      this.hitStop -= real;
    } else {
      this.acc += real * this.timeScale;
      let steps = 0;
      while (this.acc >= STEP && steps < 24) {
        this.tick(STEP);
        this.acc -= STEP;
        steps++;
      }
    }

    if (this.mode === 'dying') {
      this.dyingFor += real;
      this.timeScale = this.reducedMotion ? 1 : Math.min(1, 0.2 + this.dyingFor);
      if (this.dyingFor > this.dyingLength) {
        this.mode = 'over';
        this.timeScale = 1;
        this.finish();
      }
    }

    this.updateEffects(real);
    this.draw(now / 1000);
    this.afterFrame(now);
  };

  // ── Effects ────────────────────────────────────────────────────────────

  protected shards(x: number, y: number, color: string, count: number, speed = 1): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (20 + Math.random() * 80) * this.unit * speed;
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const life = 0.4 + Math.random() * 0.5;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life,
        max: life,
        size: this.unit * (0.35 + Math.random() * 0.7),
        color: i % 4 === 0 ? '#ffffff' : color,
      });
    }
  }

  /** A short trail spark, for things in motion. */
  protected spark(x: number, y: number, vx: number, vy: number, color: string, life = 0.35): void {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push({
      x,
      y,
      vx,
      vy,
      life,
      max: life,
      size: this.unit * (0.3 + Math.random() * 0.5),
      color,
    });
  }

  protected floater(
    x: number,
    y: number,
    text: string,
    color: string,
    size: number,
    life = 0.8,
  ): void {
    if (this.floaters.length > 8) this.floaters.shift();
    this.floaters.push({
      x,
      y,
      text,
      color,
      size: size * this.unit,
      life,
      max: life,
    });
  }

  protected ring(
    x: number,
    y: number,
    color: string,
    from: number,
    life = 0.5,
    speed = 1,
    width = 3,
  ): void {
    this.rings.push({
      x,
      y,
      r: from,
      speed: speed * 60 * this.unit,
      life,
      max: life,
      color,
      width,
    });
  }

  protected shake(amount: number): void {
    if (this.reducedMotion) return;
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /** Kicks the camera in a little, for a hit that should feel heavy. */
  protected punch(amount: number): void {
    if (this.reducedMotion) return;
    this.zoom = Math.min(1, this.zoom + amount);
  }

  protected pause(seconds: number): void {
    if (this.reducedMotion) return;
    this.hitStop = Math.max(this.hitStop, seconds);
  }

  protected flashWith(color: string, amount = 0.4): void {
    this.flashColor = color;
    this.flash = Math.max(this.flash, amount);
  }

  /** Moves effects that live in world space along with a scrolling camera. */
  protected scrollEffects(dx: number, dy: number): void {
    for (const q of this.particles) {
      q.x += dx;
      q.y += dy;
    }
    for (const f of this.floaters) {
      f.x += dx;
      f.y += dy;
    }
    for (const r of this.rings) {
      r.x += dx;
      r.y += dy;
    }
  }

  private updateEffects(dt: number): void {
    const t = dt * (this.hitStop > 0 ? 0.15 : 1);
    for (const q of this.particles) {
      q.vx *= 1 - 2 * t;
      q.vy *= 1 - 2 * t;
      q.x += q.vx * t;
      q.y += q.vy * t;
      q.life -= t;
    }
    this.particles = this.particles.filter((q) => q.life > 0);
    for (const f of this.floaters) {
      f.y -= 10 * this.unit * t;
      f.life -= t;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const r of this.rings) {
      r.r += r.speed * t;
      r.life -= t;
    }
    this.rings = this.rings.filter((r) => r.life > 0);
    this.trauma = Math.max(0, this.trauma - 1.8 * dt);
    this.flash = Math.max(0, this.flash - 2.2 * dt);
    this.zoom = Math.max(0, this.zoom - 4 * dt);
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  /** A soft round glow in one colour, drawn once and reused. */
  protected sprite(color: string): HTMLCanvasElement {
    let s = this.sprites.get(color);
    if (s) return s;
    s = document.createElement('canvas');
    s.width = s.height = 128;
    const g = s.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, color);
    grad.addColorStop(0.35, color + 'aa');
    grad.addColorStop(1, color + '00');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    this.sprites.set(color, s);
    return s;
  }

  protected glow(x: number, y: number, r: number, color: string): void {
    this.ctx.drawImage(this.sprite(color), x - r, y - r, r * 2, r * 2);
  }

  private skyCanvas(): HTMLCanvasElement {
    if (this.sky) return this.sky;
    const sky = document.createElement('canvas');
    sky.width = Math.max(1, Math.round(this.width / 2));
    sky.height = Math.max(1, Math.round(this.height / 2));
    const g = sky.getContext('2d')!;
    const grad = g.createRadialGradient(
      sky.width / 2,
      sky.height * 0.4,
      0,
      sky.width / 2,
      sky.height * 0.4,
      Math.hypot(sky.width, sky.height) / 2,
    );
    grad.addColorStop(0, this.skyColors[1]);
    grad.addColorStop(1, this.skyColors[0]);
    g.fillStyle = grad;
    g.fillRect(0, 0, sky.width, sky.height);
    this.sky = sky;
    return sky;
  }

  /**
   * The scene behind the game. The default is a night sky with drifting stars; a game with its
   * own world (a pond, a meadow) draws that instead.
   */
  protected drawBackdrop(clock: number): void {
    const { ctx } = this;
    ctx.drawImage(this.skyCanvas(), 0, 0, this.width, this.height);
    const scroll = this.starScroll();
    ctx.fillStyle = '#ffffff';
    for (const s of this.stars) {
      const x = (((s.x + scroll.x * s.z * 0.3) % this.width) + this.width) % this.width;
      const y = (((s.y + scroll.y * s.z * 0.3) % this.height) + this.height) % this.height;
      ctx.globalAlpha = (0.2 + s.z * 0.5) * (0.6 + 0.4 * Math.sin(clock * 2 + s.t));
      ctx.fillRect(x, y, s.z * 1.7, s.z * 1.7);
    }
    ctx.globalAlpha = 1;
  }

  /** How far the starfield has scrolled, for a little parallax. */
  protected starScroll(): { x: number; y: number } {
    return { x: 0, y: 0 };
  }

  private draw(clock: number): void {
    const { ctx } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawBackdrop(clock);

    const shake = this.trauma * this.trauma * 2.4 * this.unit;
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() * 2 - 1) * shake, (Math.random() * 2 - 1) * shake);
    if (this.zoom > 0) {
      const z = 1 + this.zoom * this.zoom * 0.06;
      ctx.translate(this.width / 2, this.height / 2);
      ctx.scale(z, z);
      ctx.translate(-this.width / 2, -this.height / 2);
    }

    this.drawWorld(clock);

    for (const r of this.rings) {
      ctx.globalAlpha = Math.max(0, r.life / r.max);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width;
      ctx.beginPath();
      ctx.arc(r.x, r.y, Math.max(0, r.r), 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const q of this.particles) {
      const t = q.life / q.max;
      ctx.globalAlpha = t;
      ctx.fillStyle = q.color;
      const s = q.size * (0.5 + t);
      ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floaters) {
      const t = f.life / f.max;
      const pop = t > 0.8 ? 1 + (t - 0.8) * 2 : 1;
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.font = `800 ${Math.round(f.size * pop)}px "Fraunces Variable", system-ui, sans-serif`;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    this.drawOverlay(clock);

    if (this.flash > 0) {
      ctx.globalAlpha = this.flash * 0.6;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
    }
  }
}
