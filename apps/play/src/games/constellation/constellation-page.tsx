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
      label="Constellation"
      background="#060a1c"
      center={
        phase === "play" ? (
          <>
            <span className="font-display text-4xl font-extrabold tabular-nums drop-shadow short:text-3xl">
              {hud.score.toLocaleString()}
            </span>
            <span className="mt-0.5 text-sm font-semibold text-white/70">
              Constellation {hud.level}
            </span>
          </>
        ) : null
      }
      bottom={
        phase === "play" ? (
          <div className="mx-auto flex max-w-md items-center gap-3">
            <span
              className={cn(
                "w-12 shrink-0 text-right font-display text-xl font-extrabold tabular-nums",
                low && "animate-pulse text-[#ff4d6d]",
              )}
            >
              {timeLabel(hud.time)}
            </span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/15">
              <div
                className={cn(
                  "h-full rounded-full transition-[width] duration-150",
                  low ? "bg-[#ff4d6d]" : "bg-[#9fd4ff]",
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
          <h1 className="font-display text-5xl font-extrabold tracking-tight sm:text-6xl short:text-4xl">
            Constellation
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 text-xs font-semibold text-white/85 sm:text-sm short:mt-3">
            <Legend label="Join every star">
              <span className="flex items-center">
                <span className="size-2 rounded-full bg-white" />
                <span className="h-0.5 w-3 bg-[#9fd4ff]" />
                <span className="size-2 rounded-full bg-white" />
                <span className="h-0.5 w-3 bg-[#9fd4ff]" />
                <span className="size-2 rounded-full bg-white" />
              </span>
            </Legend>
            <Legend label="In one line">
              <span className="size-5 rounded-sm border-2 border-[#9fd4ff] border-l-transparent" />
            </Legend>
            <Legend label="Beat the clock">
              <span className="font-display text-base font-extrabold text-[#ffd36b]">
                {START_TIME}s
              </span>
            </Legend>
          </div>
          <PlayButton onClick={start} label="Play" />
          {best ? (
            <p className="mt-4 text-sm text-white/70 short:mt-2">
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
            result.stats.solved === 1 ? "constellation" : "constellations"
          }`}
          onAgain={start}
        />
      ) : null}
    </ArcadeFrame>
  );
}
