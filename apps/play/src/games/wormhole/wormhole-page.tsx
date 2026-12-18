import { starsForShots, WORMHOLE, type RunStats } from "@skaddosh/wormhole";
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
import { WormholeRunner, type Hud } from "./runner";

export const WORMHOLE_ID = "wormhole";

interface Result {
  stats: RunStats;
  award: RunAward;
}

const EMPTY_HUD: Hud = {
  score: 0,
  level: 1,
  comets: WORMHOLE.COMETS,
  shots: 0,
};

export function WormholePage() {
  const { state, finishRun } = usePlay();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runnerRef = useRef<WormholeRunner | null>(null);
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;
  const [phase, setPhase] = useState<"ready" | "play" | "over">("ready");
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [result, setResult] = useState<Result | null>(null);
  const best = gameOf(state, WORMHOLE_ID).best?.score ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const runner = new WormholeRunner(canvas, {
      onHud: setHud,
      onOver: (stats) => {
        const award = finishRef.current({
          gameId: WORMHOLE_ID,
          score: stats.score,
          galaxy: stats.levels + 1,
          stageName: "Holes",
          clears: stats.cleared.map((c) => ({
            id: `level-${c.level}`,
            stars: starsForShots(c.shots),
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

  const stars = result?.stats.cleared.length
    ? Math.max(...result.stats.cleared.map((c) => starsForShots(c.shots)))
    : 0;

  return (
    <ArcadeFrame
      ref={canvasRef}
      mood="golf"
      label="Magnet Golf"
      background="#3a332b"
      center={
        phase === "play" ? (
          <>
            <span className="font-display text-4xl font-bold tabular-nums short:text-3xl">
              {hud.score.toLocaleString()}
            </span>
            <span className="mt-0.5 text-sm font-semibold opacity-70">
              Hole {hud.level}
            </span>
          </>
        ) : null
      }
      bottom={
        phase === "play" ? (
          <div
            className="flex items-center justify-center gap-2"
            aria-label={`${hud.comets} balls left`}
          >
            {Array.from({ length: WORMHOLE.COMETS }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "size-3.5 rounded-full border-2 border-[var(--paper)] transition-all duration-300",
                  i < hud.comets ? "bg-[#e9e6df]" : "scale-75 opacity-30",
                )}
              />
            ))}
          </div>
        ) : null
      }
    >
      {phase === "ready" ? (
        <Overlay>
          <h1 className="font-display text-5xl font-bold tracking-tight sm:text-6xl short:text-4xl">
            Magnet Golf
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 text-xs font-semibold sm:text-sm short:mt-3">
            <Legend label="Pull back, let go">
              <span className="flex items-center gap-1">
                <span className="size-3 rounded-full border-2 border-[var(--ink)] bg-[#e9e6df]" />
                <span className="h-0.5 w-5 bg-white/70" />
              </span>
            </Legend>
            <Legend label="Magnets bend it">
              <span className="grid size-5 overflow-hidden rounded-full border-2 border-[var(--ink)]">
                <span className="bg-[#e2583e]" />
                <span className="bg-[var(--paper)]" />
              </span>
            </Legend>
            <Legend label="Sink it">
              <span className="size-4 rounded-full border-2 border-[var(--paper)] bg-[#1d1a16]" />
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
          title={`Hole ${result.stats.levels + 1}`}
          score={result.stats.score}
          award={result.award}
          stars={stars}
          starLabel={`${result.stats.holesInOne} ${
            result.stats.holesInOne === 1 ? "hole" : "holes"
          } in one`}
          onAgain={start}
        />
      ) : null}
    </ArcadeFrame>
  );
}
