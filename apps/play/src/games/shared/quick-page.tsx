import { badgeKey, gameOf, type RunAward } from '@skaddosh/play-core';
import type { MoodName } from '@skaddosh/sound';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { buzz } from '../../lib/haptics';
import { usePlay } from '../../lib/play-store';
import { ArcadeFrame, Legend, Overlay, PlayButton, RunResult, useStartKeys } from './arcade-shell';

/**
 * The page every quick game shares: a title and one line on how to play, a big Play button,
 * the run itself with its score on top, and the result with Again. Nothing to read, choose or
 * set up first, so the first tap is already play. The game itself is a canvas runner.
 */

export interface QuickHud {
  score: number;
  level: number;
  /** The combo or multiplier, when it's worth showing (2 and up). */
  combo: number;
  /** Lives left, for games that have them. */
  lives?: number;
}

export interface QuickRun {
  score: number;
  level: number;
  cleared: Array<{ level: number; stars: 1 | 2 | 3 }>;
  /** Ids of the game's own badges this run earned. */
  feats: string[];
}

export interface QuickRunnerOptions {
  onHud: (hud: QuickHud) => void;
  onOver: (run: QuickRun) => void;
  reducedMotion: boolean;
}

export interface QuickRunner {
  start(): void;
  destroy(): void;
}

export interface QuickGame {
  id: string;
  label: string;
  title: ReactNode;
  background: string;
  mood?: MoodName;
  /** Up to three pictures with a few words each: all there is to learn. */
  legend: Array<{ label: string; icon: ReactNode }>;
  /** The HUD colour for the score and chips. */
  accent: string;
  /** Two colours for the title's gradient. */
  titleColours: [string, string];
  maxLives?: number;
  /** What the combo chip says, like "×3". */
  comboLabel?: (combo: number) => string;
  makeRunner: (canvas: HTMLCanvasElement, options: QuickRunnerOptions) => QuickRunner;
}

const EMPTY: QuickHud = { score: 0, level: 1, combo: 0 };

export function QuickPage({ game }: { game: QuickGame }) {
  const { state, finishRun } = usePlay();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runnerRef = useRef<QuickRunner | null>(null);
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;
  const [phase, setPhase] = useState<'ready' | 'play' | 'over'>('ready');
  const [hud, setHud] = useState<QuickHud>({ ...EMPTY, lives: game.maxLives });
  const [result, setResult] = useState<{ run: QuickRun; award: RunAward } | null>(null);
  const best = gameOf(state, game.id).best?.score ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const runner = game.makeRunner(canvas, {
      onHud: setHud,
      onOver: (run) => {
        const award = finishRef.current({
          gameId: game.id,
          score: run.score,
          galaxy: run.level,
          stageName: 'Levels',
          clears: run.cleared.map((c) => ({ id: `level-${c.level}`, stars: c.stars })),
          feats: run.feats.map((id) => badgeKey(id, game.id)),
        });
        setResult({ run, award });
        setPhase('over');
        buzz([30, 40, 30]);
      },
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    runnerRef.current = runner;
    return () => runner.destroy();
  }, [game]);

  const start = () => {
    runnerRef.current?.start();
    setResult(null);
    setHud({ ...EMPTY, lives: game.maxLives });
    setPhase('play');
    buzz(8);
  };
  useStartKeys(phase !== 'play', start);

  const cleared = result?.run.cleared ?? [];
  return (
    <ArcadeFrame
      ref={canvasRef}
      mood={game.mood}
      label={game.label}
      background={game.background}
      center={
        phase === 'play' ? (
          <>
            <span
              // A fresh key on every point replays the pop, so each score feels like a hit.
              key={hud.score}
              className="animate-pop font-display text-4xl font-extrabold tabular-nums short:text-3xl"
              style={{ textShadow: `0 0 18px ${game.accent}, 0 2px 0 rgba(0,0,0,0.5)` }}
            >
              {hud.score.toLocaleString()}
            </span>
            {hud.combo >= 2 ? (
              <span
                key={hud.combo}
                className="animate-pop mt-0.5 rounded-full px-2.5 py-0.5 text-sm font-extrabold text-black"
                style={{ background: game.accent }}
              >
                {game.comboLabel?.(hud.combo) ?? `×${hud.combo}`}
              </span>
            ) : null}
          </>
        ) : null
      }
      bottom={
        phase === 'play' ? (
          <div className="mx-auto flex max-w-md items-center justify-between px-5 pb-1 text-sm font-bold">
            <span key={hud.level} className="animate-pop hud-chip rounded-full px-3 py-1">
              Level {hud.level}
            </span>
            {game.maxLives ? (
              <span className="flex gap-1.5" aria-label={`${hud.lives ?? 0} lives`}>
                {Array.from({ length: game.maxLives }, (_, i) => (
                  <span
                    key={i}
                    className="size-3.5 rounded-full border-2 transition-colors"
                    style={{
                      borderColor: game.accent,
                      background: i < (hud.lives ?? 0) ? game.accent : 'transparent',
                    }}
                  />
                ))}
              </span>
            ) : null}
          </div>
        ) : null
      }
    >
      {phase === 'ready' ? (
        <Overlay>
          <h1
            className="animate-pop font-display text-6xl font-extrabold leading-none tracking-tight sm:text-7xl short:text-5xl"
            style={{
              backgroundImage: `linear-gradient(180deg, ${game.titleColours[0]}, ${game.titleColours[1]})`,
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
              filter: `drop-shadow(0 0 24px ${game.accent}88) drop-shadow(0 4px 0 rgba(0,0,0,0.45))`,
            }}
          >
            {game.title}
          </h1>
          <div className="mt-6 flex justify-center gap-6 text-sm font-semibold short:mt-3">
            {game.legend.map((item) => (
              <Legend key={item.label} label={item.label}>
                {item.icon}
              </Legend>
            ))}
          </div>
          <PlayButton onClick={start} label="Play" />
          {best ? <p className="mt-4 text-sm opacity-70">Best {best.toLocaleString()}</p> : null}
        </Overlay>
      ) : null}

      {phase === 'over' && result ? (
        <RunResult
          title={`Level ${result.run.level}`}
          score={result.run.score}
          award={result.award}
          stars={cleared.length ? Math.max(...cleared.map((c) => c.stars)) : 0}
          starLabel={`${cleared.length} ${cleared.length === 1 ? 'level' : 'levels'} done`}
          onAgain={start}
        />
      ) : null}
    </ArcadeFrame>
  );
}
