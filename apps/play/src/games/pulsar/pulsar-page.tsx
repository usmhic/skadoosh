import { starsForWave, type RunStats } from "@skaddosh/pulsar";
import { gameOf, type RunAward } from "@skaddosh/play-core";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { buzz } from "../../lib/haptics";
import { usePlay } from "../../lib/play-store";
import {
  ArcadeFrame,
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
      label="Pulsar"
      background="#06121f"
      center={
        phase === "play" ? (
          <>
            <span className="font-display text-4xl font-extrabold tabular-nums drop-shadow short:text-3xl">
              {hud.score.toLocaleString()}
            </span>
            {hud.streak >= 3 ? (
              <span
                key={hud.streak}
                className="animate-pop mt-0.5 rounded-full bg-white/15 px-2.5 py-0.5 text-sm font-bold"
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
            <span className="shrink-0 text-sm font-semibold text-white/80">
              Wave {hud.wave}
            </span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-[#8fd8ff] transition-[width] duration-150"
                style={{ width: `${Math.round(hud.progress * 100)}%` }}
              />
            </div>
          </div>
        ) : null
      }
    >
      {phase === "ready" ? (
        <Overlay>
          <h1 className="font-display text-5xl font-extrabold tracking-tight sm:text-6xl short:text-4xl">
            Pulsar
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 text-xs font-semibold text-white/85 sm:text-sm short:mt-3">
            <Legend label="Tap to pulse">
              <span className="size-6 rounded-full border-[3px] border-[#8fd8ff] shadow-[0_0_14px_#8fd8ff]" />
            </Legend>
            <Legend label="Hold to reach far">
              <span className="size-6 rounded-full border-2 border-dashed border-[#ffd36b]" />
            </Legend>
            <Legend label="Line them up">
              <span className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="size-2.5 rounded-full bg-[#b9a6ff]"
                  />
                ))}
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
          title={`Wave ${result.wave}`}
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
            result.stats.cleared.length === 1 ? "wave" : "waves"
          } cleared`}
          onAgain={start}
        />
      ) : null}
    </ArcadeFrame>
  );
}

function Legend({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="flex flex-col items-center gap-2">
      <span className="grid h-6 place-items-center">{children}</span>
      {label}
    </span>
  );
}
