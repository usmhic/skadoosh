import {
  createGame,
  hop,
  speedOf,
  step,
  SWITCHBACK,
  type Lane,
  type SwitchbackEvent,
  type SwitchbackState,
} from '@skaddosh/switchback';
import { buzz } from '../../lib/haptics';
import { sound } from '../../lib/sound';
import { ArcadeRunner } from '../shared/arcade-runner';
import type { QuickHud, QuickRunner, QuickRunnerOptions } from '../shared/quick-page';

/**
 * Draws Switchback: a neon road at night seen from behind the ball, two lanes, pink walls and
 * cyan gems rushing down at it. The engine (packages/switchback) moves the road and keeps score;
 * this adds the feel: a squash on every hop, a trail, sparks for gems, a shake and a slow-motion
 * beat on the crash. Before the first run a ghost ball plays by itself behind the title.
 */

export const NIGHT = '#120b2a';
export const BALL = '#ffd84a';
export const WALL = '#ff3d8b';
export const GEM = '#38e8ff';
const ROAD = '#1d1442';
const LINE = '#4b3a8f';

/** The badges a run can earn, by the game's own ids. */
export function featsOf(game: SwitchbackState): string[] {
  const feats: string[] = [];
  if (game.bestCombo >= 10) feats.push('gem-streak');
  if (game.closeCalls >= 10) feats.push('daredevil');
  return feats;
}

export class SwitchbackRunner extends ArcadeRunner implements QuickRunner {
  private game: SwitchbackState = createGame();
  private squash = 0;
  private lastHud = '';
  /** Where the ball was drawn last frame, for its trail. */
  private trailX = 0;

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
    this.mode = 'play';
    this.lastHud = '';
    this.emitHud();
  }

  // ── Layout ─────────────────────────────────────────────────────────────

  /** The road's width: most of a phone, a column on a wide screen. */
  private get roadWidth(): number {
    return Math.min(this.width * 0.86, this.height * 0.62);
  }

  private get ballY(): number {
    return this.height * 0.8;
  }

  private laneX(x: number): number {
    const w = this.roadWidth;
    return this.width / 2 - w / 4 + (x * w) / 2;
  }

  /** Where a point on the road that far ahead of the ball is on screen. */
  private roadY(ahead: number): number {
    return this.ballY - ahead * this.height;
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
    this.squash = Math.max(0, this.squash - dt * 6);
    if (this.mode === 'attract') {
      this.autopilot();
      step(this.game, dt);
      if (this.game.over) this.game = createGame();
      return;
    }
    if (this.mode !== 'play') return;
    this.handle(step(this.game, dt));
    const x = this.laneX(this.game.x);
    if (Math.random() < 0.6) {
      this.spark(
        x,
        this.ballY + this.unit * 3,
        (Math.random() - 0.5) * 20,
        90 * this.unit,
        BALL,
        0.25,
      );
    }
  }

  /** The ghost ball behind the title hops in good time, so the road looks alive. */
  private autopilot(): void {
    const g = this.game;
    const next = g.things.find(
      (t) => t.kind === 'wall' && !t.done && t.at > g.at && t.lane === g.lane,
    );
    if (next && (next.at - g.at) / speedOf(g.level) < 0.22) hop(g);
  }

  private handle(events: SwitchbackEvent[]): void {
    for (const e of events) {
      const x = this.laneX(
        e.type === 'gemMissed' || e.type === 'level' ? this.game.x : 'lane' in e ? e.lane : 0,
      );
      const y = this.ballY;
      switch (e.type) {
        case 'hop':
          this.squash = 1;
          sound.play('pick', { pitch: e.lane === 0 ? 0.9 : 1.05 });
          buzz(6);
          break;
        case 'gem':
          this.shards(x, y - this.unit * 4, GEM, 14, 0.8);
          this.ring(x, y - this.unit * 4, GEM, this.unit * 3, 0.35, 1.2, 2);
          this.floater(x, y - this.unit * 12, `+${e.points}`, GEM, 5);
          sound.play('coin', { pitch: 1 + Math.min(9, e.combo - 1) * 0.06 });
          break;
        case 'gemMissed':
          sound.play('tick');
          break;
        case 'pass':
          if (e.close) {
            this.floater(this.laneX(e.lane), y - this.unit * 6, 'Close!', WALL, 5, 0.6);
            this.shards(this.laneX(e.lane), y, WALL, 8, 0.6);
            this.shake(0.12);
            sound.play('release', { pitch: 1.2 });
          }
          break;
        case 'level':
          this.flashWith(GEM, 0.35);
          this.floater(
            this.width / 2,
            this.height * 0.42,
            `Level ${e.level + 1}`,
            '#ffffff',
            9,
            1.2,
          );
          this.ring(this.width / 2, this.height * 0.42, '#ffffff', this.unit * 4, 0.7, 1.6, 3);
          sound.play('star');
          buzz(14);
          break;
        case 'crash': {
          const cx = this.laneX(this.game.x);
          this.shards(cx, y, BALL, 40, 1.4);
          this.shards(this.laneX(e.lane), y - this.unit * 2, WALL, 30, 1.2);
          this.ring(cx, y, WALL, this.unit * 2, 0.6, 2, 4);
          this.shake(0.9);
          this.flashWith(WALL, 0.5);
          this.pause(0.08);
          sound.play('thud');
          buzz([40, 30, 60]);
          this.die(0.9);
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

  protected drawWorld(clock: number): void {
    const { ctx, unit } = this;
    const g = this.game;
    const w = this.roadWidth;
    const left = this.width / 2 - w / 2;

    // The road, fading into the dark at the top.
    const grad = ctx.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, NIGHT + '00');
    grad.addColorStop(0.35, ROAD);
    grad.addColorStop(1, ROAD);
    ctx.fillStyle = grad;
    ctx.fillRect(left, 0, w, this.height);

    // Edge lines and the dashed middle, scrolling with the road.
    ctx.strokeStyle = LINE;
    ctx.lineWidth = unit * 0.6;
    ctx.beginPath();
    ctx.moveTo(left, 0);
    ctx.lineTo(left, this.height);
    ctx.moveTo(left + w, 0);
    ctx.lineTo(left + w, this.height);
    ctx.stroke();
    const dash = 0.12;
    ctx.lineWidth = unit * 0.8;
    ctx.beginPath();
    for (let d = Math.floor(g.at / dash) * dash - dash; d < g.at + 1.2; d += dash) {
      if (Math.round(d / dash) % 2) continue;
      const y1 = this.roadY(d - g.at);
      ctx.moveTo(this.width / 2, y1);
      ctx.lineTo(this.width / 2, y1 - (dash / 2) * this.height);
    }
    ctx.stroke();

    // Walls and gems.
    for (const t of g.things) {
      if (t.done && t.kind === 'gem') continue;
      const y = this.roadY(t.at - g.at);
      if (y < -unit * 10 || y > this.height + unit * 10) continue;
      const x = this.laneX(t.lane);
      if (t.kind === 'wall') {
        const half = w / 4 - unit * 1.5;
        // Drawn as deep as it hits: what you see is what you crash into.
        const depth = SWITCHBACK.WALL * 2 * this.height;
        this.glow(x, y, half * 1.2, WALL);
        ctx.fillStyle = WALL;
        ctx.fillRect(x - half, y - depth / 2, half * 2, depth);
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.6;
        ctx.fillRect(x - half, y - depth / 2, half * 2, depth * 0.3);
        ctx.globalAlpha = 1;
      } else {
        const s = unit * 3.6 * (1 + 0.12 * Math.sin(clock * 8 + t.id));
        this.glow(x, y, s * 2.6, GEM);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(clock * 2 + t.id);
        ctx.fillStyle = GEM;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.75, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.75, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.7;
        ctx.fillRect(-s * 0.15, -s * 0.5, s * 0.3, s * 0.4);
        ctx.globalAlpha = 1;
        ctx.restore();
      }
    }

    // The ball: squashed sideways as it hops, with a faint trail.
    if (this.mode !== 'over' && this.mode !== 'dying') {
      const x = this.laneX(g.x);
      this.trailX += (x - this.trailX) * 0.35;
      const r = SWITCHBACK.BALL * this.height * 0.9;
      const sx = 1 + this.squash * 0.35;
      const sy = 1 - this.squash * 0.25;
      this.glow(x, this.ballY, r * 2.6, BALL);
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = BALL;
      ctx.beginPath();
      ctx.arc(this.trailX, this.ballY + r * 0.8, r * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = this.mode === 'attract' ? 0.55 : 1;
      ctx.beginPath();
      ctx.ellipse(x, this.ballY, r * sx, r * sy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x - r * 0.3, this.ballY - r * 0.35, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Speed lines at the edges once it gets quick.
    const speed = speedOf(g.level);
    if (this.mode === 'play' && speed > 1.2) {
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = Math.min(0.25, (speed - 1.2) * 0.3);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const x = (i % 2 ? left - unit * 3 : left + w + unit * 3) + (i - 3) * unit * 0.8;
        const y =
          (((clock * speed * this.height * 1.5 + i * 137) % this.height) + this.height) %
          this.height;
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + unit * 8);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}
