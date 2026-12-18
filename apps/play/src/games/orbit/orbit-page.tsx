import { starsForSector, type RunStats } from "@skaddosh/orbit";
import { gameOf, type RunAward } from "@skaddosh/play-core";
import { useEffect, useRef, useState } from "react";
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
import { OrbitRunner, type Hud } from "./runner";

export const ORBIT_ID = "orbit";

interface Result {
  stats: RunStats;
  award: RunAward;
}

const EMPTY_HUD: Hud = { score: 0, hops: 0, chain: 0, sector: 1, progress: 0 };

export function OrbitPage() {
  const { state, finishRun } = usePlay();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runnerRef = useRef<OrbitRunner | null>(null);
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;
  const [phase, setPhase] = useState<"ready" | "play" | "over">("ready");
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [result, setResult] = useState<Result | null>(null);
  const best = gameOf(state, ORBIT_ID).best?.score ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const runner = new OrbitRunner(canvas, {
      onHud: setHud,
      onOver: (stats) => {
        const award = finishRef.current({
          gameId: ORBIT_ID,
          score: stats.score,
          galaxy: stats.cleared.length + 1,
          stageName: "Fields",
          clears: stats.cleared.map((c) => ({
            id: `sector-${c.sector}`,
            stars: starsForSector(c.seconds),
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
    ? Math.max(...result.stats.cleared.map((c) => starsForSector(c.seconds)))
    : 0;

  return (
    <ArcadeFrame
      ref={canvasRef}
      mood="meadow"
      label="Bumble"
      background="#e6ebcd"
      tone="light"
      center={
        phase === "play" ? (
          <>
            <span className="font-display text-4xl font-bold tabular-nums short:text-3xl">
              {hud.score.toLocaleString()}
            </span>
            {hud.chain >= 2 ? (
              <span
                key={hud.chain}
                className="animate-pop hud-chip mt-0.5 rounded-full px-2.5 py-0.5 text-sm font-bold"
              >
                chain {hud.chain}
              </span>
            ) : null}
          </>
        ) : null
      }
      bottom={
        phase === "play" ? (
          <div className="mx-auto flex max-w-md items-center gap-3">
            <span className="shrink-0 text-sm font-semibold opacity-80">
              Field {hud.sector}
            </span>
            <div className="h-3 flex-1 overflow-hidden rounded-full border-2 border-[var(--ink)] bg-[var(--paper)]">
              <div
                className="h-full bg-[#f2c14e] transition-[width] duration-150"
                style={{ width: `${Math.round(hud.progress * 100)}%` }}
              />
            </div>
            <span className="shrink-0 text-sm font-semibold tabular-nums opacity-80">
              {hud.hops}
            </span>
          </div>
        ) : null
      }
    >
      {phase === "ready" ? (
        <Overlay>
          <h1 className="font-display text-5xl font-bold tracking-tight sm:text-6xl short:text-4xl">
            Bumble
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 text-xs font-semibold sm:text-sm short:mt-3">
            <Legend label="Tap to dart">
              <span className="relative h-4 w-6 rounded-full border-2 border-[var(--ink)] bg-[#f2c14e]">
                <span className="absolute inset-y-0 left-2 w-1 bg-[var(--ink)]" />
              </span>
            </Legend>
            <Legend label="Land on a flower">
              <span className="size-6 rounded-full border-2 border-dashed border-[var(--ink)]/50" />
            </Legend>
            <Legend label="Hit the middle">
              <span className="size-4 rounded-full border-2 border-[var(--ink)] bg-[#e2583e]" />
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
          title={`${result.stats.hops} ${result.stats.hops === 1 ? "flower" : "flowers"}`}
          score={result.stats.score}
          award={result.award}
          stars={stars}
          starLabel={`${result.stats.cleared.length} ${
            result.stats.cleared.length === 1 ? "field" : "fields"
          } cleared`}
          onAgain={start}
        />
      ) : null}
    </ArcadeFrame>
  );
}
