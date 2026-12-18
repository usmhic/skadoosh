import { starsFor, type RunStats } from "@skaddosh/constellation";
import { gameOf, type RunAward } from "@skaddosh/play-core";
import { useEffect, useRef, useState } from "react";
import { cn } from "../../lib/cn";
import { buzz } from "../../lib/haptics";
import { usePlay } from "../../lib/play-store";
import {
  ArcadeFrame,
  Legend,
  Overlay,
  PlayButton,
  RunResult,
  useStartKeys,
} from "../shared/arcade-shell";
import { ConstellationRunner, START_TIME, timeLabel, type Hud } from "./runner";

export const CONSTELLATION_ID = "constellation";

interface Result {
  stats: RunStats;
  award: RunAward;
}

const EMPTY_HUD: Hud = { score: 0, time: START_TIME, level: 1, solved: 0 };

export function ConstellationPage() {
  const { state, finishRun } = usePlay();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runnerRef = useRef<ConstellationRunner | null>(null);
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;
  const [phase, setPhase] = useState<"ready" | "play" | "over">("ready");
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [result, setResult] = useState<Result | null>(null);
  const best = gameOf(state, CONSTELLATION_ID).best?.score ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const runner = new ConstellationRunner(canvas, {
      onHud: setHud,
      onOver: (stats) => {
        const award = finishRef.current({
          gameId: CONSTELLATION_ID,
          score: stats.score,
          galaxy: stats.solved + 1,
          stageName: "Lawns",
          clears: stats.cleared.map((c) => ({
            id: `puzzle-${c.level}`,
            stars: starsFor(c.seconds, c.level),
          })),
        });
        setResult({ stats, award });
        setPhase("over");
      },
      reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
    runnerRef.current = runner;
    return () => runner.destroy();
  }, []);

  const start = () => {
    runnerRef.current?.start();
    setResult(null);
    setHud(EMPTY_HUD);
    setPhase("play");
    buzz(8);
  };
  useStartKeys(phase !== "play", start);

  const low = hud.time <= 10;
  const stars = result?.stats.cleared.length
    ? Math.max(...result.stats.cleared.map((c) => starsFor(c.seconds, c.level)))
    : 0;

  return (
    <ArcadeFrame
      ref={canvasRef}
      mood="garden"
      label="Mow"
      background="#e4e8c8"
      tone="light"
      center={
        phase === "play" ? (
          <>
            <span className="font-display text-4xl font-bold tabular-nums short:text-3xl">
              {hud.score.toLocaleString()}
            </span>
            <span className="mt-0.5 text-sm font-semibold opacity-70">
              Lawn {hud.level}
            </span>
          </>
        ) : null
      }
      bottom={
        phase === "play" ? (
          <div className="mx-auto flex max-w-md items-center gap-3">
            <span
              className={cn(
                "w-12 shrink-0 text-right font-display text-xl font-bold tabular-nums",
                low && "animate-pulse text-[#e2583e]",
              )}
            >
              {timeLabel(hud.time)}
            </span>
            <div className="h-3 flex-1 overflow-hidden rounded-full border-2 border-[var(--ink)] bg-[var(--paper)]">
              <div
                className={cn(
                  "h-full transition-[width] duration-150",
                  low ? "bg-[#e2583e]" : "bg-[#6f9e4c]",
                )}
                style={{
                  width: `${Math.min(100, (hud.time / START_TIME) * 100)}%`,
                }}
              />
            </div>
          </div>
        ) : null
      }
    >
      {phase === "ready" ? (
        <Overlay>
          <h1 className="font-display text-5xl font-bold tracking-tight sm:text-6xl short:text-4xl">
            Mow
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 text-xs font-semibold sm:text-sm short:mt-3">
            <Legend label="Cut every patch">
              <span className="flex gap-0.5">
                <span className="size-4 rounded-[4px] border-2 border-[var(--ink)] bg-[#b6d27e]" />
                <span className="size-4 rounded-[4px] border-2 border-[var(--ink)] bg-[#b6d27e]" />
                <span className="size-4 rounded-[4px] border-2 border-[var(--ink)] bg-[#6f9e4c]" />
              </span>
            </Legend>
            <Legend label="In one go">
              <span className="size-5 rounded-sm border-2 border-dashed border-[var(--ink)] border-l-transparent" />
            </Legend>
            <Legend label="Beat the clock">
              <span className="font-display text-base font-bold text-[#e2583e]">
                {START_TIME}s
              </span>
            </Legend>
          </div>
          <PlayButton onClick={start} label="Play" />
          {best ? (
            <p className="mt-4 text-sm opacity-70 short:mt-2">
              Best {best.toLocaleString()}
            </p>
          ) : null}
        </Overlay>
      ) : null}

      {phase === "over" && result ? (
        <RunResult
          title="Time's up"
          score={result.stats.score}
          award={result.award}
          stars={stars}
          starLabel={`${result.stats.solved} ${
            result.stats.solved === 1 ? "lawn" : "lawns"
          }`}
          onAgain={start}
        />
      ) : null}
    </ArcadeFrame>
  );
}
