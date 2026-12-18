import { starsForWave, type RunStats } from "@skaddosh/pulsar";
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
import { PulsarRunner, type Hud } from "./runner";

export const PULSAR_ID = "pulsar";

interface Result {
  stats: RunStats;
  wave: number;
  award: RunAward;
}

const EMPTY_HUD: Hud = {
  score: 0,
  wave: 1,
  shields: 3,
  streak: 0,
  progress: 0,
};

export function PulsarPage() {
  const { state, finishRun } = usePlay();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runnerRef = useRef<PulsarRunner | null>(null);
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;
  const [phase, setPhase] = useState<"ready" | "play" | "over">("ready");
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [result, setResult] = useState<Result | null>(null);
  const best = gameOf(state, PULSAR_ID).best?.score ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const runner = new PulsarRunner(canvas, {
      onHud: setHud,
      onOver: (stats, wave) => {
        const award = finishRef.current({
          gameId: PULSAR_ID,
          score: stats.score,
          galaxy: wave,
          stageName: "Ponds",
          clears: stats.cleared.map((c) => ({
            id: `wave-${c.wave}`,
            stars: starsForWave(c.lost),
          })),
        });
        setResult({ stats, wave, award });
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

  return (
    <ArcadeFrame
      ref={canvasRef}
      mood="pond"
      label="Croak"
      background="#8fc3b8"
      tone="light"
      center={
        phase === "play" ? (
          <>
            <span className="font-display text-4xl font-bold tabular-nums short:text-3xl">
              {hud.score.toLocaleString()}
            </span>
            {hud.streak >= 3 ? (
              <span
                key={hud.streak}
                className="animate-pop hud-chip mt-0.5 rounded-full px-2.5 py-0.5 text-sm font-bold"
              >
                streak {hud.streak}
              </span>
            ) : null}
          </>
        ) : null
      }
      bottom={
        phase === "play" ? (
          <div className="mx-auto flex max-w-md items-center gap-3">
            <span className="shrink-0 text-sm font-semibold opacity-80">
              Pond {hud.wave}
            </span>
            <div className="h-3 flex-1 overflow-hidden rounded-full border-2 border-[var(--ink)] bg-[var(--paper)]">
              <div
                className="h-full bg-[#86b84a] transition-[width] duration-150"
                style={{ width: `${Math.round(hud.progress * 100)}%` }}
              />
            </div>
          </div>
        ) : null
      }
    >
      {phase === "ready" ? (
        <Overlay>
          <h1 className="font-display text-5xl font-bold tracking-tight sm:text-6xl short:text-4xl">
            Croak
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 text-xs font-semibold sm:text-sm short:mt-3">
            <Legend label="Tap to croak">
              <span className="size-6 rounded-full border-[3px] border-[var(--ink)] bg-[#86b84a]" />
            </Legend>
            <Legend label="Hold to croak louder">
              <span className="size-6 rounded-full border-2 border-dashed border-[var(--ink)]/60" />
            </Legend>
            <Legend label="Knock bugs in a row">
              <span className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-2 w-3 rounded-full border border-[var(--ink)] bg-[#3a332b]"
                  />
                ))}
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
          title={`Pond ${result.wave}`}
          score={result.stats.score}
          award={result.award}
          stars={
            result.stats.cleared.length
              ? Math.max(
                  ...result.stats.cleared.map((c) => starsForWave(c.lost)),
                )
              : 0
          }
          starLabel={`${result.stats.cleared.length} ${
            result.stats.cleared.length === 1 ? "pond" : "ponds"
          } cleared`}
          onAgain={start}
        />
      ) : null}
    </ArcadeFrame>
  );
}
