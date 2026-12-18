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
      label="Orbit Hop"
      background="#070b1f"
      center={
        phase === "play" ? (
          <>
            <span className="font-display text-4xl font-extrabold tabular-nums drop-shadow short:text-3xl">
              {hud.score.toLocaleString()}
            </span>
            {hud.chain >= 2 ? (
              <span
                key={hud.chain}
                className="animate-pop mt-0.5 rounded-full bg-white/15 px-2.5 py-0.5 text-sm font-bold"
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
            <span className="shrink-0 text-sm font-semibold text-white/80">
              Sector {hud.sector}
            </span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-[#7c9cff] transition-[width] duration-150"
                style={{ width: `${Math.round(hud.progress * 100)}%` }}
              />
            </div>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-white/80">
              {hud.hops}
            </span>
          </div>
        ) : null
      }
    >
      {phase === "ready" ? (
        <Overlay>
          <h1 className="font-display text-5xl font-extrabold tracking-tight sm:text-6xl short:text-4xl">
            Orbit Hop
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 text-xs font-semibold text-white/85 sm:text-sm short:mt-3">
            <Legend label="Tap to leap">
              <span className="relative size-6 rounded-full border-2 border-[#7c9cff]">
                <span className="absolute -right-1 top-0 size-2 rounded-full bg-white" />
              </span>
            </Legend>
            <Legend label="Get caught">
              <span className="size-6 rounded-full border-2 border-dashed border-[#5ad1c8]" />
            </Legend>
            <Legend label="Hit dead centre">
              <span className="size-4 rounded-full bg-[#ffd36b] shadow-[0_0_12px_#ffd36b]" />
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
          title={`${result.stats.hops} ${result.stats.hops === 1 ? "planet" : "planets"}`}
          score={result.stats.score}
          award={result.award}
          stars={stars}
          starLabel={`${result.stats.cleared.length} ${
            result.stats.cleared.length === 1 ? "sector" : "sectors"
          } cleared`}
          onAgain={start}
        />
      ) : null}
    </ArcadeFrame>
  );
}
