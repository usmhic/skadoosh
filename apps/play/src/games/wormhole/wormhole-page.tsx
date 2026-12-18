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
      label="Wormhole"
      background="#08051a"
      center={
        phase === "play" ? (
          <>
            <span className="font-display text-4xl font-extrabold tabular-nums drop-shadow short:text-3xl">
              {hud.score.toLocaleString()}
            </span>
            <span className="mt-0.5 text-sm font-semibold text-white/70">
              Level {hud.level}
            </span>
          </>
        ) : null
      }
      bottom={
        phase === "play" ? (
          <div
            className="flex items-center justify-center gap-2"
            aria-label={`${hud.comets} comets left`}
          >
            {Array.from({ length: WORMHOLE.COMETS }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "size-3 rounded-full transition-all duration-300",
                  i < hud.comets
                    ? "bg-[#dff6ff] shadow-[0_0_10px_#8fd8ff]"
                    : "scale-75 bg-white/15",
                )}
              />
            ))}
          </div>
        ) : null
      }
    >
      {phase === "ready" ? (
        <Overlay>
          <h1 className="font-display text-5xl font-extrabold tracking-tight sm:text-6xl short:text-4xl">
            Wormhole
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 text-xs font-semibold text-white/85 sm:text-sm short:mt-3">
            <Legend label="Pull back, let go">
              <span className="flex items-center gap-1">
                <span className="size-2.5 rounded-full bg-[#dff6ff]" />
                <span className="h-0.5 w-5 bg-white/60" />
              </span>
            </Legend>
            <Legend label="Gravity bends it">
              <span className="size-5 rounded-full bg-[radial-gradient(circle_at_35%_35%,#fff,#ff9e7a_35%,#3a1d1d)]" />
            </Legend>
            <Legend label="Sink it">
              <span className="size-5 rounded-full border-[3px] border-[#d46bff] bg-[#05020f] shadow-[0_0_12px_#d46bff]" />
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
          title={`Level ${result.stats.levels + 1}`}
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
